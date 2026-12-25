import AVFoundation
import UIKit

/// iPhone microphone -> notches and volume -> limiter -> the connected speaker.
@MainActor
final class Microphone: ObservableObject {
    enum State: Equatable { case off, waiting, on, noSpeaker, denied, failed }

    @Published private(set) var state: State = .off
    @Published private(set) var level: Float = 0
    @Published private(set) var speaker: String?
    @Published private(set) var step: Int

    private let session = AVAudioSession.sharedInstance()
    private var engine: AVAudioEngine?
    private var eq: AVAudioUnitEQ?
    private var wanted = false
    private var restart: Task<Void, Never>?

    init() {
        let saved = UserDefaults.standard.integer(forKey: "volume")
        step = (1...10).contains(saved) ? saved : 5
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(routeChanged), name: AVAudioSession.routeChangeNotification, object: nil)
        center.addObserver(self, selector: #selector(interrupted), name: AVAudioSession.interruptionNotification, object: nil)
        center.addObserver(self, selector: #selector(engineChanged), name: .AVAudioEngineConfigurationChange, object: nil)
        center.addObserver(self, selector: #selector(servicesReset), name: AVAudioSession.mediaServicesWereResetNotification, object: nil)
        #if DEBUG
        // For screenshots, where there is no speaker: -demo on
        if UserDefaults.standard.string(forKey: "demo") == "on" { state = .on; speaker = "JBL Flip 6"; level = 0.55 }
        #endif
    }

    func toggle() {
        if wanted { return stop() }
        wanted = true
        state = .waiting
        session.requestRecordPermission { granted in
            Task { @MainActor in
                guard self.wanted else { return }
                if granted { self.open() } else { self.stop(.denied) }
            }
        }
    }

    func setStep(_ value: Int) {
        step = min(10, max(1, value))
        UserDefaults.standard.set(step, forKey: "volume")
        eq?.globalGain = decibels
    }
    /// From the microphone as it is at step 1 up to 24 dB more, the most the equalizer gives.
    private var decibels: Float { Float(step - 1) * 24 / 9 }

    private func open() {
        close()
        do {
            // The whole point of the app is this line. Music Bluetooth (A2DP) is allowed and call Bluetooth
            // (HFP) is not. Once both are allowed, as in Safari, choosing the iPhone's microphone sends the
            // sound to the iPhone's own speaker.
            try session.setCategory(.playAndRecord, mode: .default, options: [.allowBluetoothA2DP])
            try? session.setPreferredSampleRate(48000)
            try? session.setPreferredIOBufferDuration(0.005)
            try session.setActive(true)
            if let own = session.availableInputs?.first(where: { $0.portType == .builtInMic }) {
                try? session.setPreferredInput(own)
            }
            guard findSpeaker() else { state = .noSpeaker; return }
            try run()
            state = .on
            UIApplication.shared.isIdleTimerDisabled = true
        } catch {
            stop(.failed)
        }
    }

    /// Without a speaker the sound would come out right next to the microphone and howl.
    private func findSpeaker() -> Bool {
        let own: Set<AVAudioSession.Port> = [.builtInSpeaker, .builtInReceiver]
        speaker = session.currentRoute.outputs.first { !own.contains($0.portType) }?.portName
        return speaker != nil
    }

    private func run() throws {
        let engine = AVAudioEngine()
        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else { throw NSError(domain: "Mic", code: 1) }

        let eq = AVAudioUnitEQ(numberOfBands: HowlGuard.notchCount + 1)
        for band in eq.bands { band.filterType = .parametric; band.bandwidth = 0.3; band.gain = 0; band.bypass = true }
        let rumble = eq.bands[HowlGuard.notchCount]
        rumble.filterType = .highPass; rumble.frequency = 110; rumble.bypass = false
        eq.globalGain = decibels

        let limiter = AVAudioUnitEffect(audioComponentDescription: AudioComponentDescription(
            componentType: kAudioUnitType_Effect, componentSubType: kAudioUnitSubType_PeakLimiter,
            componentManufacturer: kAudioUnitManufacturer_Apple, componentFlags: 0, componentFlagsMask: 0))
        engine.attach(eq)
        engine.attach(limiter)
        engine.connect(input, to: eq, format: format)
        engine.connect(eq, to: limiter, format: format)
        engine.connect(limiter, to: engine.mainMixerNode, format: format)

        let howl = HowlGuard(sampleRate: format.sampleRate)
        limiter.installTap(onBus: 0, bufferSize: 2048, format: nil) { [weak self, weak engine] buffer, _ in
            guard let data = buffer.floatChannelData else { return }
            howl.feed(UnsafeBufferPointer(start: data[0], count: Int(buffer.frameLength)))
            let (notches, gain, level) = (howl.notches, howl.gain, howl.level)
            DispatchQueue.main.async {
                MainActor.assumeIsolated {
                    guard let self, let engine, self.engine === engine else { return }
                    self.apply(notches, gain: gain, level: level)
                }
            }
        }
        self.engine = engine
        self.eq = eq
        engine.prepare()
        try engine.start()
    }

    private func apply(_ notches: [HowlGuard.Notch], gain: Float, level: Float) {
        self.level = level > self.level ? level : self.level * 0.7 + level * 0.3
        engine?.mainMixerNode.outputVolume = gain
        guard let eq else { return }
        for (band, notch) in zip(eq.bands, notches) where band.gain != notch.depth || band.bypass != (notch.depth == 0) {
            band.frequency = notch.hz
            band.gain = notch.depth
            band.bypass = notch.depth == 0
        }
    }

    private func close() {
        if let engine {
            self.engine = nil
            engine.stop()
        }
        eq = nil
        level = 0
    }

    private func stop(_ next: State = .off) {
        wanted = false
        restart?.cancel()
        close()
        try? session.setActive(false, options: .notifyOthersOnDeactivation)
        UIApplication.shared.isIdleTimerDisabled = false
        speaker = nil
        state = next
    }

    /// Several notices arrive for one change, so wait for them to settle.
    private func reopen() {
        restart?.cancel()
        restart = Task {
            try? await Task.sleep(nanoseconds: 400_000_000)
            if !Task.isCancelled, wanted { open() }
        }
    }

    // The system posts these from its own threads.
    @objc nonisolated private func routeChanged(_ note: Notification) {
        let reason = (note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt).flatMap(AVAudioSession.RouteChangeReason.init)
        Task { @MainActor in
            guard wanted, state == .on || state == .noSpeaker else { return }
            switch reason {
            case .oldDeviceUnavailable:
                close()   // silence at once, before the sound moves to the iPhone's speaker
                reopen()
            case .newDeviceAvailable, .override, .wakeFromSleep:
                reopen()
            default:
                let before = speaker
                if !findSpeaker() || speaker != before { reopen() }
            }
        }
    }
    @objc nonisolated private func engineChanged(_ note: Notification) {
        let changed = (note.object as AnyObject?).map(ObjectIdentifier.init)
        Task { @MainActor in
            guard let engine, changed == ObjectIdentifier(engine), !engine.isRunning else { return }
            reopen()
        }
    }
    @objc nonisolated private func interrupted(_ note: Notification) {
        let type = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt).flatMap(AVAudioSession.InterruptionType.init)
        Task { @MainActor in
            guard wanted else { return }
            if type == .began { close(); state = .waiting } else { reopen() }
        }
    }
    @objc nonisolated private func servicesReset(_ note: Notification) {
        Task { @MainActor in if wanted { reopen() } }
    }
}
