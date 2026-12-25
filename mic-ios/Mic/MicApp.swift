import AVKit
import SwiftUI

@main
struct MicApp: App {
    var body: some Scene {
        WindowGroup { MicView().environment(\.layoutDirection, .rightToLeft).environment(\.locale, Locale(identifier: "he")) }
    }
}

private extension Color {
    init(hex: UInt32) {
        self.init(red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255)
    }
}

struct MicView: View {
    @StateObject private var mic = Microphone()
    @Environment(\.accessibilityReduceMotion) private var still

    private var on: Bool { mic.state == .on }
    private var back: Color { on ? Color(hex: 0xff5a1f) : Color(hex: 0x25272b) }
    private var ink: Color { on ? Color(hex: 0x1a0d07) : .white }

    private var title: String {
        switch mic.state {
        case .off: return "כבוי"
        case .waiting: return "רגע…"
        case .on: return "פועל"
        case .noSpeaker: return "אין רמקול"
        case .denied: return "אין גישה"
        case .failed: return "לא נפתח"
        }
    }
    private var hint: String {
        switch mic.state {
        case .off: return "מחברים את הרמקול לאייפון בבלוטות׳ ונוגעים במיקרופון"
        case .waiting: return "אם האייפון שואל, מאשרים גישה למיקרופון"
        case .on: return "הקול יוצא מ־\(mic.speaker ?? "")"
        case .noSpeaker: return "מחברים רמקול בבלוטות׳ או בכבל, והמיקרופון יתחיל לבד"
        case .denied: return "מאשרים גישה למיקרופון בהגדרות האייפון"
        case .failed: return "אפליקציה אחרת משתמשת במיקרופון. סוגרים אותה ונוגעים שוב"
        }
    }

    var body: some View {
        GeometryReader { geo in
            let ball = min(geo.size.width * 0.76, geo.size.height * 0.42, 420)
            VStack(spacing: 0) {
                VStack(spacing: 6) {
                    Text(title).font(.system(size: 50, weight: .heavy))
                    Text(hint).font(.system(size: 18, weight: .medium)).multilineTextAlignment(.center).opacity(on ? 1 : 0.8)
                    if mic.state == .denied {
                        Button("פתיחת ההגדרות") { UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!) }
                            .font(.system(size: 18, weight: .bold)).underline().frame(minHeight: 44)
                    }
                }
                .padding(.horizontal, 28)
                .frame(minHeight: 132, alignment: .top)
                .accessibilityElement(children: .contain)

                Button(action: mic.toggle) { Grille(on: on, level: mic.level).frame(width: ball, height: ball) }
                    .buttonStyle(Press(scale: 0.97))
                    .accessibilityLabel(mic.state == .off ? "הפעלת המיקרופון" : "כיבוי המיקרופון")

                RoundedRectangle(cornerRadius: 8)
                    .fill(on ? Color(hex: 0x1a0d07) : Color(hex: 0x8d9299))
                    .frame(width: ball * 0.7, height: 22).padding(.top, -14)

                handle.frame(width: ball * 0.58)
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 16)
        }
        .foregroundColor(ink)
        .background(back.ignoresSafeArea())
        .animation(still ? nil : .easeOut(duration: 0.18), value: on)
        .preferredColorScheme(.dark)
    }

    private var handle: some View {
        VStack(spacing: 10) {
            key("plus", "להגביר", 1).disabled(mic.step == 10).opacity(mic.step == 10 ? 0.4 : 1)
            Text("\(mic.step)").font(.system(size: 36, weight: .heavy).monospacedDigit()).foregroundColor(.white)
                .accessibilityLabel("עוצמה \(mic.step)")
            key("minus", "להנמיך", -1).disabled(mic.step == 1).opacity(mic.step == 1 ? 0.4 : 1)
            Spacer(minLength: 0)
            if mic.state == .on || mic.state == .noSpeaker {
                // Apple's own speaker list.
                SpeakerPicker().frame(width: 52, height: 52).accessibilityLabel("בחירת רמקול")
            }
        }
        .padding(.vertical, 22)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Taper().fill(on ? Color(hex: 0x26140c) : Color(hex: 0x3b3e44)).ignoresSafeArea(edges: .bottom))
    }

    private func key(_ icon: String, _ label: String, _ change: Int) -> some View {
        Button { mic.setStep(mic.step + change) } label: {
            Image(systemName: icon).font(.system(size: 24, weight: .bold)).frame(width: 64, height: 64)
                .foregroundColor(on ? Color(hex: 0x1a0d07) : .white)
                .background(Circle().fill(on ? Color(hex: 0xff5a1f) : Color(hex: 0x53575f)))
        }
        .buttonStyle(Press(scale: 0.92))
        .accessibilityLabel(label)
    }
}

/// The microphone head: a ball of holes that fill with light from the bottom as the voice gets louder.
private struct Grille: View {
    let on: Bool
    let level: Float

    var body: some View {
        Canvas { ctx, size in
            let r = size.width / 2, gap = size.width / 17, row = gap * 0.866
            let top = size.height * (1 - CGFloat(level))
            ctx.fill(Path(ellipseIn: CGRect(origin: .zero, size: size)), with: .color(on ? Color(hex: 0x1a0d07) : Color(hex: 0xa9adb5)))
            var dark = Path(), lit = Path()
            for j in -11...11 {
                for i in -11...11 {
                    let x = (CGFloat(i) + (j.isMultiple(of: 2) ? 0 : 0.5)) * gap, y = CGFloat(j) * row
                    let d = hypot(x, y) / r
                    if d > 0.93 { continue }
                    // Holes shrink toward the rim, which makes the disc read as a ball.
                    let hole = gap * 0.36 * sqrt(1 - d * d * 0.72)
                    let dot = CGRect(x: r + x - hole, y: r + y - hole, width: hole * 2, height: hole * 2)
                    if on && y + r > top { lit.addEllipse(in: dot) } else { dark.addEllipse(in: dot) }
                }
            }
            ctx.fill(dark, with: .color(on ? Color(hex: 0x5a3220) : Color(hex: 0x25272b)))
            ctx.fill(lit, with: .color(.white))
        }
        .contentShape(Circle())
    }
}

private struct Taper: Shape {
    func path(in r: CGRect) -> Path {
        Path { p in
            p.move(to: r.origin)
            p.addLine(to: CGPoint(x: r.maxX, y: r.minY))
            p.addLine(to: CGPoint(x: r.maxX - r.width * 0.1, y: r.maxY))
            p.addLine(to: CGPoint(x: r.minX + r.width * 0.1, y: r.maxY))
            p.closeSubpath()
        }
    }
}

private struct Press: ButtonStyle {
    let scale: CGFloat
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed ? scale : 1).animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}

private struct SpeakerPicker: UIViewRepresentable {
    func makeUIView(context: Context) -> AVRoutePickerView {
        let view = AVRoutePickerView()
        view.tintColor = .white
        view.activeTintColor = .white
        return view
    }
    func updateUIView(_ view: AVRoutePickerView, context: Context) {}
}
