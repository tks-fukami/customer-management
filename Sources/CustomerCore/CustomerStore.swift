import Foundation
import GRDB

public final class CustomerStore: Sendable {
    private let db: DatabaseQueue

    /// path が nil の場合はメモリ上に作る(テスト用)
    public init(path: String?) throws {
        db = try path.map { try DatabaseQueue(path: $0) } ?? DatabaseQueue()
        try Self.migrator.migrate(db)
    }

    /// 環境変数 CUSTOMER_DB_PATH があればそれを、なければ Application Support を使う
    public static func openDefault() throws -> CustomerStore {
        if let path = ProcessInfo.processInfo.environment["CUSTOMER_DB_PATH"] {
            return try CustomerStore(path: path)
        }
        let dir = URL.applicationSupportDirectory.appending(path: "CustomerManagement")
        try FileManager.default.createDirectory(
            at: dir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        return try CustomerStore(path: dir.appending(path: "customers.sqlite").path(percentEncoded: false))
    }

    static var migrator: DatabaseMigrator {
        var m = DatabaseMigrator()
        m.registerMigration("v1") { db in
            try db.create(table: "customers") { t in
                t.autoIncrementedPrimaryKey("id")
                t.column("name", .text).notNull()
                t.column("birthDate", .text)
                t.column("phone", .text)
                t.column("createdAt", .datetime).notNull()
                t.column("updatedAt", .datetime).notNull()
            }
            try db.create(table: "visits") { t in
                t.autoIncrementedPrimaryKey("id")
                t.column("customerId", .integer).notNull().indexed()
                    .references("customers", onDelete: .cascade)
                t.column("visitedAt", .datetime).notNull()
                t.column("memo", .text).notNull().defaults(to: "")
            }
        }
        m.registerMigration("v2-nameKana") { db in
            try db.alter(table: "customers") { t in
                t.add(column: "nameKana", .text)
            }
        }
        return m
    }

    // MARK: 顧客

    @discardableResult
    public func addCustomer(_ input: CustomerInput) throws -> Customer {
        let v = try input.validated()
        let now = Date()
        return try db.write { db in
            var c = Customer(id: nil, name: v.name, nameKana: v.nameKana, birthDate: v.birthDate, phone: v.phone,
                             createdAt: now, updatedAt: now)
            try c.insert(db)
            return c
        }
    }

    public func updateCustomer(id: Int64, _ input: CustomerInput) throws {
        let v = try input.validated()
        try db.write { db in
            var c = try Customer.find(db, key: id)
            c.name = v.name
            c.nameKana = v.nameKana
            c.birthDate = v.birthDate
            c.phone = v.phone
            c.updatedAt = Date()
            try c.update(db)
        }
    }

    /// 来店履歴も一緒に削除される
    public func deleteCustomer(id: Int64) throws {
        _ = try db.write { try Customer.deleteOne($0, key: id) }
    }

    private static func fetchSummaries(_ db: Database) throws -> [CustomerSummary] {
        try CustomerSummary.fetchAll(db, sql: """
            SELECT customers.*, COUNT(visits.id) AS visitCount, MAX(visits.visitedAt) AS lastVisitedAt
            FROM customers LEFT JOIN visits ON visits.customerId = customers.id
            GROUP BY customers.id
            ORDER BY customers.id DESC
            """)
    }

    public func summaries() throws -> [CustomerSummary] {
        try db.read(Self.fetchSummaries)
    }

    /// 変更があるたびに最新の一覧を流す
    public func observeSummaries() -> AsyncValueObservation<[CustomerSummary]> {
        ValueObservation.tracking { try Self.fetchSummaries($0) }.values(in: db)
    }

    // MARK: 来店履歴

    @discardableResult
    public func addVisit(customerId: Int64, at date: Date, memo: String) throws -> Visit {
        try db.write { db in
            var v = Visit(id: nil, customerId: customerId, visitedAt: date,
                          memo: memo.trimmingCharacters(in: .whitespacesAndNewlines))
            try v.insert(db)
            return v
        }
    }

    public func updateVisit(id: Int64, at date: Date, memo: String) throws {
        try db.write { db in
            var v = try Visit.find(db, key: id)
            v.visitedAt = date
            v.memo = memo.trimmingCharacters(in: .whitespacesAndNewlines)
            try v.update(db)
        }
    }

    public func deleteVisit(id: Int64) throws {
        _ = try db.write { try Visit.deleteOne($0, key: id) }
    }

    private static func fetchVisits(_ db: Database, customerId: Int64) throws -> [Visit] {
        try Visit.filter(Column("customerId") == customerId)
            .order(Column("visitedAt").desc, Column("id").desc).fetchAll(db)
    }

    public func visits(customerId: Int64) throws -> [Visit] {
        try db.read { try Self.fetchVisits($0, customerId: customerId) }
    }

    public func observeVisits(customerId: Int64) -> AsyncValueObservation<[Visit]> {
        ValueObservation.tracking { try Self.fetchVisits($0, customerId: customerId) }.values(in: db)
    }
}
