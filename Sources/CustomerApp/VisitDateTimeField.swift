import CustomerCore
import SwiftUI

/// 来店日時の入力欄。日付はカレンダーから選び、時間は別の欄で入力する
struct VisitDateTimeField: View {
    @Binding var date: Date
    @State private var isCalendarShown = false

    var body: some View {
        // 詳細欄が狭く横に並ばないときは縦に並べる
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .top, spacing: 14) { fields }
            VStack(alignment: .leading, spacing: 8) { fields }
        }
    }

    @ViewBuilder private var fields: some View {
        labeled("日付") {
            Button { isCalendarShown = true } label: {
                Label {
                    Text(date, format: .dateTime.year().month(.twoDigits).day(.twoDigits).weekday(.abbreviated))
                        .fixedSize()
                } icon: {
                    Image(systemName: "calendar")
                }
            }
            .buttonStyle(SecondaryButtonStyle())
            .accessibilityLabel("来店日")
            .accessibilityValue(Text(date, format: .dateTime.year().month().day().weekday()))
            .popover(isPresented: $isCalendarShown, arrowEdge: .bottom) { calendar }
        }
        labeled("時間") {
            DateField(label: "来店時間", date: $date, elements: .hourMinute)
                .frame(minHeight: 32)
        }
    }

    private var calendar: some View {
        DatePicker("来店日", selection: Binding(
            get: { date },
            set: { day in
                date = VisitDate.changingDay(of: date, to: day)
                isCalendarShown = false
            }
        ), displayedComponents: .date)
        .datePickerStyle(.graphical)
        .labelsHidden()
        .padding(14)
        .tint(Theme.accent)
        .environment(\.locale, Locale(identifier: "ja_JP"))
        .environment(\.calendar, BirthDate.calendar)
    }

    private func labeled(_ title: String, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).appFont(.caption).foregroundStyle(.secondary)
            content()
        }
    }
}
