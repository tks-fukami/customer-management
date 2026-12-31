import Foundation

public enum VisitDate {
    /// 時刻はそのままで、日付だけを変える
    public static func changingDay(of date: Date, to day: Date) -> Date {
        let calendar = BirthDate.calendar
        var parts = calendar.dateComponents([.year, .month, .day], from: day)
        let time = calendar.dateComponents([.hour, .minute, .second], from: date)
        parts.hour = time.hour
        parts.minute = time.minute
        parts.second = time.second
        return calendar.date(from: parts) ?? day
    }
}
