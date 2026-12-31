import Foundation

/// 五十音の行。一覧の絞り込みに使う
public enum KanaRow: String, CaseIterable, Sendable {
    case a = "ア", ka = "カ", sa = "サ", ta = "タ", na = "ナ"
    case ha = "ハ", ma = "マ", ya = "ヤ", ra = "ラ", wa = "ワ"
    /// 漢字や英数字で始まり、読みの行が分からないもの
    case other = "他"

    private var members: String {
        switch self {
        case .a: "アイウエオァィゥェォ"
        case .ka: "カキクケコヵヶ"
        case .sa: "サシスセソ"
        case .ta: "タチツテトッ"
        case .na: "ナニヌネノ"
        case .ha: "ハヒフヘホ"
        case .ma: "マミムメモ"
        case .ya: "ヤユヨャュョ"
        case .ra: "ラリルレロ"
        case .wa: "ワヰヱヲンヮ"
        case .other: ""
        }
    }

    public init(_ text: String) {
        // 「ガ」を「カ」と濁点に分け、先頭の文字だけで判定する
        let first = TextNormalizer.kana(text).decomposedStringWithCanonicalMapping.unicodeScalars.first
        self = Self.allCases.first { row in
            first.map { row.members.unicodeScalars.contains($0) } ?? false
        } ?? .other
    }
}
