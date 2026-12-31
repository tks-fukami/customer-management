import Foundation

public enum BirthDate {
    public static var calendar: Calendar { Calendar(identifier: .gregorian) }

    public static func string(from date: Date) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }

    public static func date(from string: String) -> Date? {
        let p = string.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return nil }
        return calendar.date(from: DateComponents(year: p[0], month: p[1], day: p[2]))
    }

    public static func age(of birthDate: String, on today: Date = Date()) -> Int? {
        guard let birth = date(from: birthDate), birth <= today else { return nil }
        return calendar.dateComponents([.year], from: birth, to: today).year
    }
}

public enum TextNormalizer {
    static func halfwidth(_ s: String) -> String {
        s.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? s
    }

    /// 全角半角・大文字小文字・ひらがなカタカナ・空白の違いをなくす
    static func searchKey(_ s: String) -> String {
        let folded = s.precomposedStringWithCompatibilityMapping.lowercased()
        let hiragana = shiftKana(folded, from: 0x30A1...0x30F6, by: -0x60)
        return hiragana.filter { !$0.isWhitespace }
    }

    /// ひらがな・半角カナも全角カタカナにそろえる
    static func kana(_ s: String) -> String {
        shiftKana(s.precomposedStringWithCompatibilityMapping, from: 0x3041...0x3096, by: 0x60)
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// ひらがなとカタカナはUnicode上で0x60ずれて並んでいる。長音「ー」は変えない
    private static func shiftKana(_ s: String, from range: ClosedRange<UInt32>, by offset: Int) -> String {
        var result = String.UnicodeScalarView()
        for scalar in s.unicodeScalars {
            let shifted = range.contains(scalar.value) ? Unicode.Scalar(UInt32(Int(scalar.value) + offset)) : nil
            result.append(shifted ?? scalar)
        }
        return String(result)
    }

    static func digits(_ s: String) -> String {
        s.filter { $0.isASCII && $0.isNumber }
    }

    static func looksLikePhone(_ s: String) -> Bool {
        s.allSatisfy { "0123456789+-() ".contains($0) }
    }

    /// 日本語入力で混ざりやすい全角数字や長音・ダッシュを半角にそろえる
    static func phone(_ s: String) -> String {
        let dashes: Set<Character> = [
            "\u{30FC}", "\u{FF70}", // 長音(全角・半角カナ)
            "\u{2010}", "\u{2011}", "\u{2012}", "\u{2013}", "\u{2014}", "\u{2015}",
            "\u{2212}", "\u{FF0D}",
        ]
        return String(halfwidth(s).map { dashes.contains($0) ? "-" : $0 })
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }
}

public enum ValidationError: LocalizedError, Equatable {
    case emptyName, invalidKana, invalidPhone, futureBirthDate

    public var errorDescription: String? {
        switch self {
        case .emptyName: "顧客名称を入力してください。"
        case .invalidKana: "フリガナはカタカナかひらがなで入力してください(漢字は使えません)。"
        case .invalidPhone: "電話番号は10〜15桁の数字で入力してください(ハイフン可)。"
        case .futureBirthDate: "生年月日に未来の日付は指定できません。"
        }
    }
}

/// 登録・編集フォームの入力内容
public struct CustomerInput: Equatable, Sendable {
    public var name = ""
    public var nameKana = ""
    public var hasBirthDate = false
    public var birthDate = BirthDate.date(from: "1990-01-01")!
    public var phone = ""

    public init() {}

    public init(_ customer: Customer) {
        name = customer.name
        nameKana = customer.nameKana ?? ""
        phone = customer.phone ?? ""
        if let date = customer.birthDate.flatMap(BirthDate.date(from:)) {
            hasBirthDate = true
            birthDate = date
        }
    }

    struct Validated {
        var name: String
        var nameKana: String?
        var birthDate: String?
        var phone: String?
    }

    func validated() throws -> Validated {
        let name = self.name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { throw ValidationError.emptyName }

        let kana = TextNormalizer.kana(nameKana)
        guard !kana.unicodeScalars.contains(where: \.properties.isIdeographic) else {
            throw ValidationError.invalidKana
        }

        let phone = TextNormalizer.phone(self.phone)
        if !phone.isEmpty {
            guard TextNormalizer.looksLikePhone(phone),
                  (10...15).contains(TextNormalizer.digits(phone).count)
            else { throw ValidationError.invalidPhone }
        }

        if hasBirthDate && birthDate > Date() { throw ValidationError.futureBirthDate }
        return Validated(
            name: name,
            nameKana: kana.isEmpty ? nil : kana,
            birthDate: hasBirthDate ? BirthDate.string(from: birthDate) : nil,
            phone: phone.isEmpty ? nil : phone
        )
    }
}
