import Accelerate
import Foundation

/// Finds feedback howls in the outgoing sound and says what to cut. The same method as `mic/chain.js`.
///
/// A howl is a few pure tones that stay put and have nothing to do with each other, while the tones of a
/// voice are all multiples of one pitch. Each howl gets a narrow notch. When notches are not enough the
/// whole sound is turned down a little.
final class HowlGuard {
    struct Notch: Equatable { var hz: Float = 1000; var depth: Float = 0; var at: Double = 0 }

    static let notchCount = 10
    private static let size = 4096
    private static let hold = 6          // looks in a row at the same pitch before it counts as a howl
    private static let holdOne = 12      // the same for a lone tone, which may be a soft hum
    private static let pinnedLimit = 30  // looks in a row at full loudness before the volume drops
    private static let release = 30.0    // seconds without a howl until a notch is let go

    private(set) var notches = [Notch](repeating: Notch(), count: HowlGuard.notchCount)
    private(set) var level: Float = 0    // 0-1, how loud the outgoing sound is
    var gain: Float { ceiling * dip }
    private(set) var ceiling: Float = 1  // comes back slowly
    private var dip: Float = 1           // comes back within a second or two

    private let sampleRate: Float
    private let binHz: Float
    private let hop: Int
    private let low: Int, high: Int
    private let setup: FFTSetup
    private let window: [Float]
    private var samples: [Float] = []
    private var time = 0.0
    private var held: [(hz: Float, looks: Int)] = []
    private var pinned = 0

    init(sampleRate: Double) {
        let n = HowlGuard.size
        self.sampleRate = Float(sampleRate)
        binHz = Float(sampleRate) / Float(n)
        hop = Int(sampleRate / 20)
        low = Int((150 / binHz).rounded())
        high = min(n / 2 - 8, Int((10000 / binHz).rounded()))
        setup = vDSP_create_fftsetup(12, FFTRadix(kFFTRadix2))!
        var w = [Float](repeating: 0, count: n)
        vDSP_blkman_window(&w, vDSP_Length(n), 0)
        window = w
    }
    deinit { vDSP_destroy_fftsetup(setup) }

    func feed(_ input: UnsafeBufferPointer<Float>) {
        samples.append(contentsOf: input)
        while samples.count >= HowlGuard.size {
            look(Array(samples.prefix(HowlGuard.size)))
            samples.removeFirst(min(hop, samples.count))
        }
    }

    private func look(_ frame: [Float]) {
        time += Double(hop) / Double(sampleRate)
        var loud: Float = 0
        frame.withUnsafeBufferPointer { vDSP_rmsqv($0.baseAddress! + frame.count - 1024, 1, &loud, 1024) }
        level = min(1, max(0, (20 * log10(loud + 1e-6) + 55) / 45))

        let now = tones(frame)
        let alone = now.count == 1
        let missed = held.filter { h in h.looks > 2 && !now.contains { same(h.hz, $0) } }.map { (hz: $0.hz, looks: $0.looks - 2) }
        held = now.map { hz in
            guard let before = held.first(where: { same($0.hz, hz) }) else { return (hz: hz, looks: 1) }
            return (hz: before.hz * 0.8 + hz * 0.2, looks: before.looks + 1)
        } + missed
        for i in held.indices {
            if !alone && voiced(held[i].hz, now) { held[i].looks = 0 }
            if held[i].looks >= (alone ? HowlGuard.holdOne : HowlGuard.hold) { cut(held[i].hz); held[i].looks = 0 }
        }

        // Loud without a breath: the whole room is ringing, not one tone. Speech dips between syllables.
        let singing = now.count > 2 && now.allSatisfy { voiced($0, now) }
        pinned = loud > 0.2 && !singing ? pinned + 1 : 0
        if pinned >= HowlGuard.pinnedLimit { lower(); pinned = 0 }

        for i in notches.indices where notches[i].depth < 0 && time - notches[i].at > HowlGuard.release { notches[i].depth = 0 }
        if now.isEmpty && pinned == 0 { ceiling = min(1, ceiling * 1.0005) }
        dip = min(1, dip * 1.03)
    }

    /// The pitches of the few narrow peaks that make up most of the sound, strongest first.
    /// Speech and noise spread their energy wider than that and give an empty list.
    private func tones(_ frame: [Float]) -> [Float] {
        var power = spectrum(frame)
        let total = power[low...high].reduce(0, +)
        guard total > 0 else { return [] }
        var peaks: [Float] = [], inPeaks: Float = 0, top: Float = -.infinity
        for _ in 0..<5 {
            var peak = low
            for i in low...high where power[i] > power[peak] { peak = i }
            let db = decibels(power[peak])
            top = max(top, db)
            if db <= -50 || db < top - 25 { break }
            // The true pitch lies between bins; a parabola through the peak finds it to about 1 Hz.
            let l = decibels(power[peak - 1]), r = decibels(power[peak + 1])
            let bend = l - 2 * db + r
            let shift = l.isFinite && r.isFinite && bend != 0 ? (l - r) / (2 * bend) : 0
            let hz = (Float(peak) + shift) * binHz
            // Peaks crowded around a stronger one are the same ring.
            if peak > low && !peaks.contains(where: { abs($0 - hz) < $0 * 0.06 }) { peaks.append(hz) }
            for i in max(0, peak - 5)...(peak + 5) { inPeaks += power[i]; power[i] = 0 }
        }
        return inPeaks / total > 0.7 ? peaks : []
    }

    private func spectrum(_ frame: [Float]) -> [Float] {
        let n = HowlGuard.size, half = n / 2
        var x = [Float](repeating: 0, count: n)
        vDSP_vmul(frame, 1, window, 1, &x, 1, vDSP_Length(n))
        var re = [Float](repeating: 0, count: half), im = re, power = re
        re.withUnsafeMutableBufferPointer { r in
            im.withUnsafeMutableBufferPointer { i in
                var split = DSPSplitComplex(realp: r.baseAddress!, imagp: i.baseAddress!)
                x.withUnsafeBytes { raw in
                    vDSP_ctoz(raw.bindMemory(to: DSPComplex.self).baseAddress!, 2, &split, 1, vDSP_Length(half))
                }
                vDSP_fft_zrip(setup, &split, 1, 12, FFTDirection(FFT_FORWARD))
                vDSP_zvmags(&split, 1, &power, 1, vDSP_Length(half))
            }
        }
        var scale = 1 / Float(4 * n * n)   // zrip doubles, and the result is per sample
        vDSP_vsmul(power, 1, &scale, &power, 1, vDSP_Length(half))
        return power
    }

    private func decibels(_ power: Float) -> Float { power > 0 ? 10 * log10(power) : -.infinity }

    /// A howl wanders a little between the neighbouring tones that a long echo allows.
    private func same(_ a: Float, _ b: Float) -> Bool { abs(a - b) < a * 0.015 }

    /// Pitches that relate as small whole numbers, like two harmonics of one voice.
    private func related(_ a: Float, _ b: Float, slack: Float) -> Bool {
        let ratio = max(a, b) / min(a, b)
        for q in 1...4 {
            let p = (ratio * Float(q)).rounded()
            if p > Float(q) && p <= 7 && abs(ratio * Float(q) - p) < slack * p { return true }
        }
        return false
    }

    /// Two tones can fit by chance, so a pair has to fit closely. Three that fit are a voice.
    private func voiced(_ hz: Float, _ all: [Float]) -> Bool {
        all.count > 2
            ? all.filter { related($0, hz, slack: 0.008) }.count >= 2
            : all.contains { related($0, hz, slack: 0.003) }
    }

    private func cut(_ hz: Float) {
        if let i = notches.firstIndex(where: { $0.depth < 0 && abs(log2($0.hz / hz)) < 0.1 }) {
            if notches[i].depth <= -30 { return lower() }
            notches[i].depth -= 15
            notches[i].at = time
        } else if let i = notches.firstIndex(where: { $0.depth == 0 }) {
            notches[i] = Notch(hz: hz, depth: -15, at: time)
        } else {
            return lower()
        }
        dip = 0.3   // the sound already in the air has to die out too
    }

    private func lower() {
        ceiling = max(0.1, ceiling * 0.7)
        dip = 0.3
    }
}
