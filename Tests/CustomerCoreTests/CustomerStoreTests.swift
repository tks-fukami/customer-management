import Foundation
import GRDB
import Testing
@testable import CustomerCore

private func input(_ name: String, phone: String = "", birth: String? = nil) -> CustomerInput {
    var i = CustomerInput()
    i.name = name
    i.phone = phone
    if let birth {
        i.hasBirthDate = true
        i.birthDate = BirthDate.date(from: birth)!
    }
    return i
}

@Test func addUpdateAndDeleteCustomer() throws {
    let store = try CustomerStore(path: nil)
    let c = try store.addCustomer(input(" 山田 花子 ", phone: "090ー1234ー5678", birth: "1985-04-12"))
    var s = try #require(try store.summaries().first)
    #expect(s.name == "山田 花子")
    #expect(s.phone == "090-1234-5678")
    #expect(s.customer.birthDate == "1985-04-12")

    try store.updateCustomer(id: c.id!, input("山田 華子"))
    s = try #require(try store.summaries().first)
    #expect(s.name == "山田 華子")
    #expect(s.customer.phone == nil)
    #expect(s.age == nil)

    try store.addVisit(customerId: c.id!, at: Date(), memo: "")
    try store.deleteCustomer(id: c.id!)
    #expect(try store.summaries().isEmpty)
    #expect(try store.visits(customerId: c.id!).isEmpty)
}

@Test func visitsAreSummarized() throws {
    let store = try CustomerStore(path: nil)
    let id = try store.addCustomer(input("佐藤")).id!
    let old = Date(timeIntervalSince1970: 1_700_000_000), new = old.addingTimeInterval(86400)
    let latest = try store.addVisit(customerId: id, at: new, memo: "カット")
    try store.addVisit(customerId: id, at: old, memo: "")
    #expect(try store.visits(customerId: id).map(\.visitedAt) == [new, old])
    #expect(try store.summaries()[0].visitCount == 2)
    #expect(try store.summaries()[0].lastVisitedAt == new)
    try store.deleteVisit(id: latest.id!)
    #expect(try store.summaries()[0].lastVisitedAt == old)
}

@Test func validation() throws {
    let store = try CustomerStore(path: nil)
    #expect(throws: ValidationError.emptyName) { try store.addCustomer(input(" 　")) }
    #expect(throws: ValidationError.invalidPhone) { try store.addCustomer(input("A", phone: "123")) }
    #expect(throws: ValidationError.invalidPhone) { try store.addCustomer(input("A", phone: "090-1234-abcd5678")) }
    #expect(throws: ValidationError.futureBirthDate) { try store.addCustomer(input("A", birth: "2999-01-01")) }
}

@Test func ageChangesOnBirthday() {
    #expect(BirthDate.age(of: "1990-06-15", on: BirthDate.date(from: "2026-06-14")!) == 35)
    #expect(BirthDate.age(of: "1990-06-15", on: BirthDate.date(from: "2026-06-15")!) == 36)
}

@Test func search() throws {
    let store = try CustomerStore(path: nil)
    try store.addCustomer(input("スズキ 一郎", phone: "03-1234-5678"))
    let s = try store.summaries()[0]
    for q in ["", "すずき", "スズキ一郎", "031234", "1234-56", "03１２"] { #expect(s.matches(q), "\(q)") }
    for q in ["田中", "999", "-", "A03"] { #expect(!s.matches(q), "\(q)") }
}

@Test func kanaIsNormalizedSearchableAndSortable() throws {
    let store = try CustomerStore(path: nil)
    func add(_ name: String, _ kana: String) throws -> Int64 {
        var i = input(name)
        i.nameKana = kana
        return try store.addCustomer(i).id!
    }
    let id = try add("佐藤 美咲", " さとう ミサキ ")
    _ = try add("相田 サリー", "アイダ サリー")
    let all = try store.summaries()
    let sato = try #require(all.first { $0.id == id })
    #expect(sato.nameKana == "サトウ ミサキ")
    for q in ["さとう", "サトウミサキ", "サトウ", "佐藤"] { #expect(sato.matches(q), "\(q)") }
    #expect(all.contains { $0.matches("さりー") })
    #expect(all.sorted { $0.nameSortKey < $1.nameSortKey }.map(\.name) == ["相田 サリー", "佐藤 美咲"])

    #expect(throws: ValidationError.invalidKana) { try add("佐藤", "佐藤") }
    try store.updateCustomer(id: id, input("佐藤 美咲"))
    #expect(try store.summaries().first { $0.id == id }?.customer.nameKana == nil)
}

@Test func existingDataSurvivesKanaMigration() throws {
    let path = FileManager.default.temporaryDirectory.appending(path: "\(UUID()).sqlite").path()
    defer { try? FileManager.default.removeItem(atPath: path) }
    do {
        let db = try DatabaseQueue(path: path)
        try CustomerStore.migrator.migrate(db, upTo: "v1")
        try db.write {
            try $0.execute(sql: "INSERT INTO customers(name, createdAt, updatedAt) VALUES ('既存', '2026-01-01 00:00:00.000', '2026-01-01 00:00:00.000')")
            try $0.execute(sql: "INSERT INTO visits(customerId, visitedAt) VALUES (1, '2026-01-02 00:00:00.000')")
        }
        try db.close()
    }
    let s = try #require(try CustomerStore(path: path).summaries().first)
    #expect(s.name == "既存" && s.visitCount == 1 && s.customer.nameKana == nil)
}

@Test func kanaRowUsesFirstCharacter() {
    let cases: [(String, KanaRow)] = [
        ("アイダ", .a), ("ヴィトン", .a), ("ガトウ", .ka), ("さとう", .sa), ("ヂカワ", .ta), ("ナカ", .na),
        ("バンドウ", .ha), ("パク", .ha), ("ハヤシ", .ha), ("ミ", .ma), ("ユイ", .ya), ("ロ", .ra), ("ワタナベ", .wa),
        ("サトウ", .sa), ("佐藤", .other), ("ABC", .other), ("", .other),
    ]
    for (text, row) in cases { #expect(KanaRow(text) == row, "\(text)") }
}

@Test func memoKeepsLineBreaks() throws {
    let store = try CustomerStore(path: nil)
    let id = try store.addCustomer(input("佐藤")).id!
    try store.addVisit(customerId: id, at: Date(), memo: "\n1行目\n\n3行目\n")
    #expect(try store.visits(customerId: id).map(\.memo) == ["1行目\n\n3行目"])
}

@Test func updateVisitChangesOnlyThatVisit() throws {
    let store = try CustomerStore(path: nil)
    let id = try store.addCustomer(input("佐藤")).id!
    let old = Date(timeIntervalSince1970: 1_700_000_000), new = old.addingTimeInterval(86400)
    let target = try store.addVisit(customerId: id, at: old, memo: "変更前")
    try store.addVisit(customerId: id, at: old, memo: "そのまま")
    try store.updateVisit(id: target.id!, at: new, memo: " 変更後\n2行目\n")
    let visits = try store.visits(customerId: id)
    #expect(visits.map(\.memo) == ["変更後\n2行目", "そのまま"])
    #expect(visits.map(\.visitedAt) == [new, old])
    #expect(try store.summaries()[0].lastVisitedAt == new)
}

@Test func changingVisitDayKeepsTime() throws {
    let cal = BirthDate.calendar
    let date = try #require(cal.date(from: DateComponents(year: 2026, month: 12, day: 31, hour: 13, minute: 45)))
    let day = try #require(cal.date(from: DateComponents(year: 2026, month: 2, day: 3)))
    let expected = cal.date(from: DateComponents(year: 2026, month: 2, day: 3, hour: 13, minute: 45))
    #expect(VisitDate.changingDay(of: date, to: day) == expected)
}
