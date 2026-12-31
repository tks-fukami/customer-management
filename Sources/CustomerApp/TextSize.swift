import SwiftUI

/// サイドメニューで選ぶ文字サイズ
enum TextSize: String, CaseIterable {
    case small, medium, large

    static let storageKey = "textSize"

    var label: String {
        switch self {
        case .small: "小"
        case .medium: "中"
        case .large: "大"
        }
    }

    /// 「中」との差(pt)
    var offset: CGFloat {
        switch self {
        case .small: -2
        case .medium: 0
        case .large: 2
        }
    }

    /// 本文の大きさに合わせて列幅などを伸び縮みさせる倍率
    var scale: CGFloat { AppFont.body.points(self) / AppFont.body.points(.medium) }
}

/// アプリで使う文字の種類。大きさは「中」のときの値
enum AppFont {
    case title, title2, headline, body, callout, caption

    func points(_ size: TextSize) -> CGFloat {
        let base: CGFloat = switch self {
        case .title: 24
        case .title2: 19
        case .headline, .body: 15
        case .callout: 14
        case .caption: 12
        }
        return base + size.offset
    }

    var weight: Font.Weight {
        switch self {
        case .title, .title2, .headline: .bold
        case .body, .callout, .caption: .regular
        }
    }
}

private struct TextSizeKey: EnvironmentKey {
    static let defaultValue = TextSize.medium
}

extension EnvironmentValues {
    var textSize: TextSize {
        get { self[TextSizeKey.self] }
        set { self[TextSizeKey.self] = newValue }
    }
}

private struct AppFontModifier: ViewModifier {
    @Environment(\.textSize) private var textSize
    let font: AppFont
    let weight: Font.Weight?

    func body(content: Content) -> some View {
        content.font(.system(size: font.points(textSize), weight: weight ?? font.weight))
    }
}

extension View {
    func appFont(_ font: AppFont, weight: Font.Weight? = nil) -> some View {
        modifier(AppFontModifier(font: font, weight: weight))
    }
}
