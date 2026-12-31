import CustomerCore
import SwiftUI

struct CustomerListView: View {
    let store: CustomerStore
    @Binding var selection: Int64?
    let onRegister: () -> Void

    @Environment(\.textSize) private var textSize
    @State private var customers: [CustomerSummary]?
    @State private var query = ""
    /// nil は「全」
    @State private var kanaRow: KanaRow?
    // 最初はフリガナの昇順(五十音順)で表示する
    @State private var sortOrder: [KeyPathComparator<CustomerSummary>] = [KeyPathComparator(\.nameSortKey)]
    @State private var error: String?

    private var visible: [CustomerSummary] {
        (customers ?? [])
            .filter { (kanaRow == nil || $0.kanaRow == kanaRow) && $0.matches(query) }
            .sorted(using: sortOrder)
    }

    var body: some View {
        GeometryReader { geometry in
            HStack(spacing: 0) {
                VStack(alignment: .leading, spacing: 16) {
                    header
                    HStack(alignment: .top, spacing: 12) {
                        kanaTabs
                        content.frame(maxWidth: .infinity, maxHeight: .infinity).card()
                    }
                }
                .padding(24)

                if let selected = visible.first(where: { $0.id == selection }) {
                    ResizableDetail(availableWidth: geometry.size.width) {
                        CustomerDetailView(store: store, summary: selected) { selection = nil }
                            .id(selected.id)
                    }
                }
            }
        }
        .task {
            do {
                for try await value in store.observeSummaries() { customers = value }
            } catch is CancellationError {
            } catch { self.error = error.localizedDescription }
        }
        .errorAlert($error)
    }

    private var header: some View {
        HStack(spacing: 12) {
            Text("顧客一覧").appFont(.title)
            Text("\(visible.count)件").foregroundStyle(.secondary)
            Spacer()
            HStack(spacing: 6) {
                Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                TextField("名称・フリガナ・電話番号で検索", text: $query).textFieldStyle(.plain)
                if !query.isEmpty {
                    Button { query = "" } label: { Image(systemName: "xmark.circle.fill") }
                        .buttonStyle(.plain)
                        .foregroundStyle(.secondary)
                        .accessibilityLabel("検索をクリア")
                }
            }
            .padding(8)
            .frame(maxWidth: 290 * textSize.scale)
            .background(Theme.card, in: RoundedRectangle(cornerRadius: 8))
            .overlay(RoundedRectangle(cornerRadius: 8).stroke(Theme.border))
        }
    }

    private var kanaTabs: some View {
        VStack(spacing: 4) {
            kanaTab(nil)
            ForEach(KanaRow.allCases, id: \.self) { kanaTab($0) }
        }
    }

    private func kanaTab(_ row: KanaRow?) -> some View {
        let isSelected = kanaRow == row
        return Button { kanaRow = row } label: {
            Text(row?.rawValue ?? "全")
                .fontWeight(isSelected ? .bold : .regular)
                .foregroundStyle(isSelected ? Color.white : Theme.accentText)
                .frame(width: 40, height: 32)
                .background(isSelected ? Theme.accent : Theme.card, in: RoundedRectangle(cornerRadius: 8))
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(Theme.border))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(row.map { $0 == .other ? "その他" : "\($0.rawValue)行" } ?? "すべて")
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    @ViewBuilder private var content: some View {
        if customers == nil {
            ProgressView()
        } else if customers?.isEmpty == true {
            ContentUnavailableView {
                Label("顧客がまだ登録されていません", systemImage: "person.2")
            } actions: {
                Button("顧客を登録する", action: onRegister).buttonStyle(PrimaryButtonStyle())
            }
        } else if visible.isEmpty {
            ContentUnavailableView {
                Label("該当する顧客が見つかりません", systemImage: "magnifyingglass")
            } actions: {
                if kanaRow != nil {
                    Button("「全」に切り替える") { kanaRow = nil }.buttonStyle(SecondaryButtonStyle())
                }
            }
        } else {
            Table(visible, selection: $selection, sortOrder: $sortOrder) {
                TableColumn("顧客名称", value: \.nameSortKey) { row in
                    VStack(alignment: .leading, spacing: 1) {
                        if !row.nameKana.isEmpty {
                            Text(row.nameKana).appFont(.caption).foregroundStyle(.secondary)
                        }
                        Text(row.name).fontWeight(.medium)
                    }
                }
                    .width(min: 115 * textSize.scale, ideal: 145 * textSize.scale)
                TableColumn("年齢", value: \.ageSortKey) { Text($0.age.map { "\($0)歳" } ?? "—") }
                    .width(min: 48 * textSize.scale, ideal: 50 * textSize.scale)
                TableColumn("電話番号", value: \.phone) { Text($0.phone.isEmpty ? "—" : $0.phone).monospacedDigit() }
                    .width(min: 122 * textSize.scale, ideal: 130 * textSize.scale)
                TableColumn("最終来店日", value: \.lastVisitSortKey) { row in
                    if let date = row.lastVisitedAt {
                        Text(date, format: .dateTime.year().month(.twoDigits).day(.twoDigits))
                    } else {
                        Text("—")
                    }
                }
                .width(min: 94 * textSize.scale, ideal: 98 * textSize.scale)
                TableColumn("来店回数", value: \.visitCount) { Text("\($0.visitCount)回") }
                    .width(min: 62 * textSize.scale, ideal: 65 * textSize.scale)
            }
            .id(textSize) // 列幅と行の高さを作り直す
            .alternatingRowBackgrounds(.disabled)
            .scrollContentBackground(.hidden)
            .clipShape(RoundedRectangle(cornerRadius: 12))
        }
    }
}
