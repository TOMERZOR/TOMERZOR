// swiftc -O mic-ios/Mic/HowlGuard.swift mic-ios/test/main.swift -o /tmp/howl && /tmp/howl
import Foundation

let rate = 48000.0
var failed = false
func check(_ name: String, _ ok: Bool, _ info: String) {
    if !ok { failed = true }
    print(ok ? "ok  " : "FAIL", name, info)
}
func listen(_ seconds: Double, _ wave: (Double) -> Double) -> HowlGuard {
    let guardian = HowlGuard(sampleRate: rate)
    let all = (0..<Int(seconds * rate)).map { Float(wave(Double($0) / rate) + Double.random(in: -0.001...0.001)) }
    for start in stride(from: 0, to: all.count, by: 2048) {
        all[start..<min(all.count, start + 2048)].withUnsafeBufferPointer(guardian.feed)
    }
    return guardian
}
func cuts(_ g: HowlGuard) -> [Int] { g.notches.filter { $0.depth < 0 }.map { Int($0.hz.rounded()) } }
func voice(_ t: Double, pitch: Double, loud: Double) -> Double {
    let phase = 2 * .pi * pitch * t + 0.8 * sin(2 * .pi * 5.5 * t)
    return loud * zip(1..., [1, 0.8, 0.9, 0.4, 0.3, 0.15]).reduce(0) { $0 + $1.1 * sin(phase * Double($1.0)) }
}

let one = listen(3) { 0.2 * sin(2 * .pi * 2713 * $0) }
check("a howl is cut at its own pitch", cuts(one).count == 1 && abs(cuts(one)[0] - 2713) < 8, "\(cuts(one))")
let two = listen(3) { 0.1 * sin(2 * .pi * 1153 * $0) + 0.1 * sin(2 * .pi * 2713 * $0) }
check("two howls are both cut", cuts(two).count == 2, "\(cuts(two))")
let song = listen(8) { voice($0, pitch: 220, loud: 0.05) }
check("singing is left alone", cuts(song).isEmpty && song.ceiling == 1, "\(cuts(song)) \(song.ceiling)")
let belt = listen(8) { voice($0, pitch: 330, loud: 0.3) }
check("loud singing is left alone", cuts(belt).isEmpty && belt.ceiling == 1, "\(cuts(belt)) \(belt.ceiling)")
let ring = listen(4) { _ in Double.random(in: -0.6...0.6) }
check("a whole room ringing is turned down", ring.ceiling < 0.8, "\(ring.ceiling)")
let quiet = listen(4) { _ in 0 }
check("a quiet room changes nothing", cuts(quiet).isEmpty && quiet.gain == 1 && quiet.level < 0.1, "\(quiet.level)")
exit(failed ? 1 : 0)
