import AppKit
import SwiftUI

/// macOS標準の文字サイズより2pt大きくしたもの
extension Font {
    static let appTitle = Font.system(size: 24, weight: .bold)
    static let appTitle2 = Font.system(size: 19, weight: .bold)
    static let appHeadline = Font.system(size: 15, weight: .bold)
    static let appBody = Font.system(size: 15)
    static let appCallout = Font.system(size: 14)
    static let appCaption = Font.system(size: 12)
}

/// ティールブルーを基調にした配色
enum Theme {
    /// ボタンや強調表示。白文字を載せるので、ダークモードでも明るくしすぎない
    static let accent = dynamic(light: 0x1F7386, dark: 0x2F8298)
    /// 文字やアイコンに使う強調色
    static let accentText = dynamic(light: 0x1B6678, dark: 0x7CC4D4)
    static let sidebar = dynamic(light: 0x17596A, dark: 0x103F4C)
    static let background = dynamic(light: 0xF2F7F8, dark: 0x162024)
    static let card = dynamic(light: 0xFFFFFF, dark: 0x1E2B30)
    static let border = dynamic(light: 0xD3E2E6, dark: 0x33464D)

    private static func dynamic(light: Int, dark: Int) -> Color {
        Color(nsColor: NSColor(name: nil) { appearance in
            let hex = appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? dark : light
            return NSColor(srgbRed: CGFloat(hex >> 16 & 0xFF) / 255,
                           green: CGFloat(hex >> 8 & 0xFF) / 255,
                           blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
        })
    }
}

struct PrimaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .fontWeight(.semibold)
            .foregroundStyle(.white)
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .background(Theme.accent, in: RoundedRectangle(cornerRadius: 8))
            .opacity(!isEnabled ? 0.45 : configuration.isPressed ? 0.8 : 1)
    }
}

struct SecondaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .foregroundStyle(configuration.role == .destructive ? Color.red : Theme.accentText)
            .padding(.horizontal, 14)
            .padding(.vertical, 7)
            .background(Theme.background, in: RoundedRectangle(cornerRadius: 8))
            .overlay(RoundedRectangle(cornerRadius: 8).stroke(Theme.border))
            .contentShape(Rectangle())
            .opacity(!isEnabled ? 0.45 : configuration.isPressed ? 0.7 : 1)
    }
}

extension View {
    func card() -> some View {
        background(Theme.card, in: RoundedRectangle(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.border))
    }

    func errorAlert(_ message: Binding<String?>) -> some View {
        alert("処理できませんでした",
              isPresented: Binding(get: { message.wrappedValue != nil },
                                   set: { if !$0 { message.wrappedValue = nil } })) {
            Button("OK") {}
        } message: {
            Text(message.wrappedValue ?? "")
        }
    }
}
