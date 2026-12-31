import Foundation
import GRDB

public struct Customer: Codable, Identifiable, Equatable, Sendable, FetchableRecord, MutablePersistableRecord {
    public static let databaseTableName = "customers"

    public var id: Int64?
    public var name: String
    /// 全角カタカナにそろえて保存する
    public var nameKana: String?
    /// タイムゾーンで日付がずれないよう "yyyy-MM-dd" の文字列で保存する
    public var birthDate: String?
    public var phone: String?
    public var createdAt: Date
    public var updatedAt: Date

    public mutating func didInsert(_ inserted: InsertionSuccess) {
        id = inserted.rowID
    }
}

public struct Visit: Codable, Identifiable, Equatable, Sendable, FetchableRecord, MutablePersistableRecord {
    public static let databaseTableName = "visits"

    public var id: Int64?
    public var customerId: Int64
    public var visitedAt: Date
    public var memo: String

    public mutating func didInsert(_ inserted: InsertionSuccess) {
        id = inserted.rowID
    }
}

/// 一覧の1行分。来店回数と最終来店日を含む
public struct CustomerSummary: Identifiable, Equatable, Sendable, FetchableRecord {
    public let id: Int64
    public let customer: Customer
    public let visitCount: Int
    public let lastVisitedAt: Date?

    public init(row: Row) throws {
        id = row["id"]
        customer = try Customer(row: row)
        visitCount = row["visitCount"]
        lastVisitedAt = row["lastVisitedAt"]
    }

    public var name: String { customer.name }
    public var nameKana: String { customer.nameKana ?? "" }
    public var phone: String { customer.phone ?? "" }
    public var age: Int? { customer.birthDate.flatMap { BirthDate.age(of: $0) } }

    // 並べ替え用(未登録は最小として扱う)
    /// フリガナがあれば五十音順、なければ名称で並べる
    public var nameSortKey: String { customer.nameKana ?? name }
    public var kanaRow: KanaRow { KanaRow(nameSortKey) }
    public var ageSortKey: Int { age ?? -1 }
    public var lastVisitSortKey: Date { lastVisitedAt ?? .distantPast }

    public func matches(_ query: String) -> Bool {
        let q = TextNormalizer.searchKey(query)
        if q.isEmpty { return true }
        if TextNormalizer.searchKey(name).contains(q) { return true }
        if TextNormalizer.searchKey(nameKana).contains(q) { return true }
        // 数字とハイフン類だけの入力なら、区切りを無視して電話番号と照合する
        guard TextNormalizer.looksLikePhone(q) else { return false }
        let digits = TextNormalizer.digits(q)
        return !digits.isEmpty && TextNormalizer.digits(phone).contains(digits)
    }
}
