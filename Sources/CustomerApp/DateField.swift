import AppKit
import CustomerCore
import SwiftUI

/// 文字サイズを変えられる日付入力欄(SwiftUIのDatePickerは .font が効かないため)
struct DateField: NSViewRepresentable {
    let label: String
    @Binding var date: Date
    var includesTime = false
    var maxDate: Date?

    func makeCoordinator() -> Coordinator { Coordinator(date: $date) }

    func makeNSView(context: Context) -> NSDatePicker {
        let picker = NSDatePicker()
        picker.datePickerStyle = .textFieldAndStepper
        picker.datePickerElements = includesTime ? [.yearMonthDay, .hourMinute] : .yearMonthDay
        picker.calendar = BirthDate.calendar
        picker.locale = Locale(identifier: "ja_JP")
        picker.target = context.coordinator
        picker.action = #selector(Coordinator.changed(_:))
        picker.setAccessibilityLabel(label)
        return picker
    }

    func updateNSView(_ picker: NSDatePicker, context: Context) {
        context.coordinator.date = $date
        picker.maxDate = maxDate
        picker.font = .systemFont(ofSize: AppFont.body.points(context.environment.textSize))
        if picker.dateValue != date { picker.dateValue = date }
    }

    func sizeThatFits(_ proposal: ProposedViewSize, nsView: NSDatePicker, context: Context) -> CGSize? {
        nsView.fittingSize
    }

    @MainActor final class Coordinator: NSObject {
        var date: Binding<Date>
        init(date: Binding<Date>) { self.date = date }
        @objc func changed(_ sender: NSDatePicker) { date.wrappedValue = sender.dateValue }
    }
}
