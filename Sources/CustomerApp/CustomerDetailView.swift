import CustomerCore
import SwiftUI

/// 一覧で選んだ顧客の情報と来店履歴
struct CustomerDetailView: View {
    let store: CustomerStore
    let summary: CustomerSummary
    let onClose: () -> Void

    @State private var visits: [Visit] = []
    @State private var visitDate = Date()
    @State private var memo = ""
    @State private var editing = false
    @State private var confirmingDelete = false
    @State private var visitToEdit: Visit?
    @State private var visitToDelete: Visit?
    @State private var error: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            profile
            Divider()
            visitForm
            history
        }
        .padding(20)
        .frame(maxHeight: .infinity, alignment: .top)
        .task {
            do {
                for try await value in store.observeVisits(customerId: summary.id) { visits = value }
            } catch is CancellationError {
            } catch { self.error = error.localizedDescription }
        }
        .sheet(isPresented: $editing) {
            EditSheet(store: store, id: summary.id, input: CustomerInput(summary.customer))
        }
        .sheet(item: $visitToEdit) { visit in
            VisitEditSheet(store: store, visitID: visit.id!, visit: visit)
        }
        .confirmationDialog("「\(summary.name)」を削除しますか?", isPresented: $confirmingDelete) {
            Button("削除する", role: .destructive) { attempt { try store.deleteCustomer(id: summary.id) } }
            Button("キャンセル", role: .cancel) {}
        } message: {
            Text("来店履歴もすべて削除されます。この操作は取り消せません。")
        }
        .confirmationDialog("この来店記録を削除しますか?",
                            isPresented: Binding(get: { visitToDelete != nil },
                                                 set: { if !$0 { visitToDelete = nil } }),
                            presenting: visitToDelete) { visit in
            Button("削除する", role: .destructive) { attempt { try store.deleteVisit(id: visit.id!) } }
            Button("キャンセル", role: .cancel) {}
        }
        .errorAlert($error)
    }

    private var profile: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 2) {
                    if !summary.nameKana.isEmpty {
                        Text(summary.nameKana).appFont(.caption).foregroundStyle(.secondary)
                    }
                    Text(summary.name).appFont(.title2)
                }
                .textSelection(.enabled)
                Spacer()
                Button(action: onClose) { Image(systemName: "xmark") }
                    .buttonStyle(.plain)
                    .foregroundStyle(.secondary)
                    .accessibilityLabel("詳細を閉じる")
            }
            Label(birthText, systemImage: "birthday.cake")
            Label(summary.phone.isEmpty ? "電話番号は未登録" : summary.phone, systemImage: "phone")
                .textSelection(.enabled)
            HStack {
                Button("編集") { editing = true }
                Button("削除", role: .destructive) { confirmingDelete = true }
            }
            .buttonStyle(SecondaryButtonStyle())
        }
    }

    private var birthText: String {
        guard let birth = summary.customer.birthDate else { return "生年月日は未登録" }
        return birth.replacingOccurrences(of: "-", with: "/") + (summary.age.map { "(\($0)歳)" } ?? "")
    }

    private var visitForm: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("来店を記録").appFont(.headline).foregroundStyle(Theme.accentText)
            DateField(label: "来店日時", date: $visitDate, includesTime: true)
            MemoEditor(placeholder: "メモ(任意)", text: $memo)
            Button("記録する") {
                attempt {
                    try store.addVisit(customerId: summary.id, at: visitDate, memo: memo)
                    memo = ""
                    visitDate = Date()
                }
            }
            .buttonStyle(PrimaryButtonStyle())
        }
    }

    private var history: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("来店履歴(\(visits.count)回)").appFont(.headline).foregroundStyle(Theme.accentText)
            if visits.isEmpty {
                Text("来店履歴はまだありません").foregroundStyle(.secondary)
            }
            ScrollView {
                LazyVStack(spacing: 8) {
                    ForEach(visits) { visit in
                        HStack(alignment: .top) {
                            VStack(alignment: .leading, spacing: 3) {
                                Text(visit.visitedAt, format: .dateTime.year().month(.twoDigits).day(.twoDigits).hour().minute())
                                    .fontWeight(.medium)
                                if !visit.memo.isEmpty {
                                    Text(visit.memo)
                                        .foregroundStyle(.secondary)
                                        .fixedSize(horizontal: false, vertical: true)
                                }
                            }
                            Spacer()
                            Button { visitToDelete = visit } label: { Image(systemName: "trash") }
                                .buttonStyle(.plain)
                                .foregroundStyle(.secondary)
                                .accessibilityLabel("来店記録を削除")
                        }
                        .padding(10)
                        .background(Theme.background, in: RoundedRectangle(cornerRadius: 8))
                        .contentShape(Rectangle())
                        .onTapGesture(count: 2) { visitToEdit = visit }
                        .contextMenu {
                            Button("編集") { visitToEdit = visit }
                            Button("削除", role: .destructive) { visitToDelete = visit }
                        }
                        .accessibilityAction(named: "編集") { visitToEdit = visit }
                        .help("ダブルクリックで編集")
                    }
                }
            }
        }
    }

    private func attempt(_ action: () throws -> Void) {
        do { try action() } catch { self.error = error.localizedDescription }
    }
}
