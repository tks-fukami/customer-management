import AppKit
import CustomerCore
import SwiftUI

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

@main
struct CustomerApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @AppStorage(TextSize.storageKey) private var textSize = TextSize.medium
    private let store = Result { try CustomerStore.openDefault() }

    var body: some Scene {
        Window("顧客管理", id: "main") {
            Group {
                switch store {
                case .success(let store):
                    RootView(store: store)
                case .failure(let error):
                    ContentUnavailableView("データベースを開けませんでした",
                                           systemImage: "exclamationmark.triangle",
                                           description: Text(error.localizedDescription))
                }
            }
            .frame(minWidth: textSize == .large ? 1330 : 1240, minHeight: 580)
            .appFont(.body)
            .environment(\.textSize, textSize)
            .tint(Theme.accent)
            .environment(\.locale, Locale(identifier: "ja_JP"))
            .environment(\.calendar, BirthDate.calendar)
        }
        .windowStyle(.hiddenTitleBar)
        .defaultSize(width: 1300, height: 700)
    }
}
