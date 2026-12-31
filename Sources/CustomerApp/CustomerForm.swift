import CustomerCore
import SwiftUI

/// 登録画面と編集画面で共通の入力欄
struct CustomerFields: View {
    @Binding var input: CustomerInput
    @FocusState private var nameFocused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            field("顧客名称(必須)") {
                TextField("例:山田 花子", text: $input.name).focused($nameFocused)
            }
            field("フリガナ") {
                TextField("例:ヤマダ ハナコ", text: $input.nameKana)
            }
            field("生年月日") {
                HStack {
                    Toggle("登録する", isOn: $input.hasBirthDate)
                    if input.hasBirthDate {
                        DateField(label: "生年月日", date: $input.birthDate, maxDate: Date())
                        if let age = BirthDate.age(of: BirthDate.string(from: input.birthDate)) {
                            Text("\(age)歳").foregroundStyle(Theme.accentText).fontWeight(.semibold)
                        }
                    }
                }
                .frame(height: 32)
            }
            field("電話番号") {
                TextField("例:090-1234-5678", text: $input.phone)
            }
        }
        .textFieldStyle(.roundedBorder)
        .controlSize(.large)
        .onAppear { nameFocused = true }
    }

    private func field(_ title: String, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title).appFont(.callout, weight: .semibold)
            content().accessibilityLabel(title)
        }
    }
}

struct RegisterView: View {
    let store: CustomerStore
    @Binding var draft: CustomerInput
    let onSaved: (Int64?) -> Void
    @State private var error: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("顧客登録").appFont(.title)
            VStack(alignment: .leading, spacing: 28) {
                CustomerFields(input: $draft)
                HStack {
                    Spacer()
                    Button("クリア") { draft = CustomerInput() }
                        .buttonStyle(SecondaryButtonStyle())
                        .disabled(draft == CustomerInput())
                    Button("登録する", action: save)
                        .buttonStyle(PrimaryButtonStyle())
                        .keyboardShortcut(.defaultAction)
                }
            }
            .padding(24)
            .frame(maxWidth: 560)
            .card()
            Spacer()
        }
        .padding(24)
        .frame(maxWidth: .infinity, alignment: .leading)
        .errorAlert($error)
    }

    private func save() {
        do {
            let customer = try store.addCustomer(draft)
            draft = CustomerInput()
            onSaved(customer.id)
        } catch { self.error = error.localizedDescription }
    }
}

struct EditSheet: View {
    let store: CustomerStore
    let id: Int64
    @State var input: CustomerInput
    @State private var error: String?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            Text("顧客情報の編集").appFont(.title2)
            CustomerFields(input: $input)
            HStack {
                Spacer()
                Button("キャンセル") { dismiss() }.buttonStyle(SecondaryButtonStyle()).keyboardShortcut(.cancelAction)
                Button("保存する") {
                    do {
                        try store.updateCustomer(id: id, input)
                        dismiss()
                    } catch { self.error = error.localizedDescription }
                }
                .buttonStyle(PrimaryButtonStyle())
                .keyboardShortcut(.defaultAction)
            }
        }
        .padding(24)
        .frame(width: 500)
        .appFont(.body)
        .tint(Theme.accent)
        .errorAlert($error)
    }
}
