import CustomerCore
import SwiftUI

enum Screen: CaseIterable {
    case list, register

    var title: String {
        switch self {
        case .list: "顧客一覧"
        case .register: "顧客登録"
        }
    }

    var icon: String {
        switch self {
        case .list: "person.2.fill"
        case .register: "person.badge.plus"
        }
    }
}

struct RootView: View {
    let store: CustomerStore
    @State private var screen = Screen.list
    @State private var selection: Int64?
    // 画面を切り替えても入力途中の内容が消えないよう、ここで持つ
    @State private var draft = CustomerInput()

    var body: some View {
        HStack(spacing: 0) {
            sidebar
            Group {
                switch screen {
                case .list:
                    CustomerListView(store: store, selection: $selection) { screen = .register }
                case .register:
                    RegisterView(store: store, draft: $draft) { id in
                        selection = id
                        screen = .list
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Theme.background)
        }
        .ignoresSafeArea(edges: .top)
    }

    private var sidebar: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("顧客管理")
                .font(.appTitle2)
                .padding(.horizontal, 12)
                .padding(.bottom, 16)
            ForEach(Screen.allCases, id: \.self) { item in
                Button { screen = item } label: {
                    Label {
                        Text(item.title)
                    } icon: {
                        Image(systemName: item.icon).frame(width: 22)
                    }
                    .font(.appBody.weight(screen == item ? .semibold : .regular))
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 10)
                    .background(.white.opacity(screen == item ? 0.2 : 0), in: RoundedRectangle(cornerRadius: 8))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(screen == item ? .isSelected : [])
            }
            Spacer()
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 12)
        .padding(.top, 52) // ウインドウの閉じるボタンなどを避ける
        .frame(width: 200)
        .frame(maxHeight: .infinity)
        .background(Theme.sidebar)
    }
}
