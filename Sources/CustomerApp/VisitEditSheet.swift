import CustomerCore
import SwiftUI

/// 記録済みの来店日時とメモを直す画面
struct VisitEditSheet: View {
    let store: CustomerStore
    let visitID: Int64
    @State private var date: Date
    @State private var memo: String
    @State private var error: String?
    @Environment(\.dismiss) private var dismiss

    init(store: CustomerStore, visitID: Int64, visit: Visit) {
        self.store = store
        self.visitID = visitID
        _date = State(initialValue: visit.visitedAt)
        _memo = State(initialValue: visit.memo)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Text("来店記録の編集").appFont(.title2)
            VStack(alignment: .leading, spacing: 6) {
                Text("来店日時").appFont(.callout, weight: .semibold)
                DateField(label: "来店日時", date: $date, includesTime: true)
            }
            VStack(alignment: .leading, spacing: 6) {
                Text("メモ").appFont(.callout, weight: .semibold)
                MemoEditor(placeholder: "メモ(任意)", text: $memo, height: 180)
            }
            HStack {
                Spacer()
                Button("キャンセル") { dismiss() }
                    .buttonStyle(SecondaryButtonStyle())
                    .keyboardShortcut(.cancelAction)
                // Returnはメモの改行に使うので、保存は⌘Return
                Button("保存する") {
                    do {
                        try store.updateVisit(id: visitID, at: date, memo: memo)
                        dismiss()
                    } catch { self.error = error.localizedDescription }
                }
                .buttonStyle(PrimaryButtonStyle())
                .keyboardShortcut(.return, modifiers: .command)
                .help("⌘Returnでも保存できます")
            }
        }
        .padding(24)
        .frame(width: 500)
        .appFont(.body)
        .tint(Theme.accent)
        .errorAlert($error)
    }
}
