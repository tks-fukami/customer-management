import Foundation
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
