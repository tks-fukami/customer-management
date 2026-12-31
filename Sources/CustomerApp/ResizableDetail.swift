import AppKit
import SwiftUI

/// 右側の詳細欄。左端をドラッグして幅を変えられる
struct ResizableDetail<Content: View>: View {
    /// 一覧と詳細欄を合わせた幅
    let availableWidth: CGFloat
    @ViewBuilder let content: Content

    @AppStorage("detailWidth") private var savedWidth = DetailWidth.standard
    @State private var dragWidth: Double?
    @State private var isHovering = false

    private var width: Double {
        DetailWidth.clamp(dragWidth ?? savedWidth, available: availableWidth)
    }

    var body: some View {
        content
            .frame(width: width)
            .background(Theme.card)
            .overlay(alignment: .leading) { handle }
    }

    private var handle: some View {
        let isActive = isHovering || dragWidth != nil
        return Rectangle()
            .fill(isActive ? Theme.accent : Theme.border)
            .frame(width: isActive ? 3 : 1)
            .frame(width: 12) // つかみやすいよう、線より広い範囲で反応させる
            .frame(maxHeight: .infinity)
            .contentShape(Rectangle())
            .offset(x: -6)
            .onContinuousHover { phase in
                switch phase {
                case .active:
                    isHovering = true
                    NSCursor.resizeLeftRight.set()
                case .ended:
                    isHovering = false
                    if dragWidth == nil { NSCursor.arrow.set() }
                }
            }
            .gesture(
                DragGesture(minimumDistance: 1, coordinateSpace: .global)
                    .onChanged { value in
                        NSCursor.resizeLeftRight.set()
                        let start = DetailWidth.clamp(savedWidth, available: availableWidth)
                        dragWidth = DetailWidth.clamp(start - value.translation.width, available: availableWidth)
                    }
                    .onEnded { _ in
                        savedWidth = width
                        dragWidth = nil
                        NSCursor.arrow.set()
                    }
            )
            .simultaneousGesture(TapGesture(count: 2).onEnded { savedWidth = DetailWidth.standard })
            .help("ドラッグで幅を変更、ダブルクリックで元の幅に戻す")
            .accessibilityElement()
            .accessibilityLabel("詳細欄の幅")
            .accessibilityValue("\(Int(width))")
            .accessibilityAdjustableAction { direction in
                let step: Double = direction == .increment ? 40 : -40
                savedWidth = DetailWidth.clamp(width + step, available: availableWidth)
            }
    }
}

enum DetailWidth {
    static let standard: Double = 310
    private static let minimum: Double = 300
    private static let maximum: Double = 800
    /// 一覧側に最低限残す幅。列が収まらない分は横スクロールで見られる
    private static let listMinimum: Double = 460

    static func clamp(_ width: Double, available: Double) -> Double {
        max(minimum, min(width, maximum, available - listMinimum))
    }
}
