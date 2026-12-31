import SwiftUI

/// 複数行のメモ入力欄。Returnキーで改行できる
struct MemoEditor: View {
    let placeholder: String
    @Binding var text: String
    /// 文字サイズが「中」のときの高さ。超えた分はスクロールする
    var height: CGFloat = 88 // 約4行分
    @Environment(\.textSize) private var textSize
    @FocusState private var isFocused: Bool

    var body: some View {
        TextEditor(text: $text)
            .appFont(.body)
            .focused($isFocused)
            .scrollContentBackground(.hidden)
            .padding(.vertical, 6)
            .padding(.horizontal, 3)
            .overlay(alignment: .topLeading) {
                if text.isEmpty {
                    Text(placeholder)
                        .foregroundStyle(.secondary)
                        .padding(.vertical, 6)
                        .padding(.horizontal, 8) // TextEditor内側の余白5ptに合わせる
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                }
            }
            .frame(height: height * textSize.scale)
            .background(Theme.background, in: RoundedRectangle(cornerRadius: 8))
            .overlay {
                RoundedRectangle(cornerRadius: 8)
                    .stroke(isFocused ? Theme.accent : Theme.border, lineWidth: isFocused ? 2 : 1)
            }
            .accessibilityLabel(placeholder)
    }
}
