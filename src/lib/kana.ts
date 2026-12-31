const shift = (s: string, from: RegExp, offset: number) =>
  s.replace(from, (c) => String.fromCharCode(c.charCodeAt(0) + offset));

/** ひらがな・半角カナを全角カタカナにそろえる */
export const toKatakana = (s: string) => shift(s.normalize("NFKC"), /[ぁ-ゖ]/g, 0x60).trim();

/** 全角半角・大文字小文字・ひらがなカタカナ・空白の違いをなくす */
export const searchKey = (s: string) =>
  shift(s.normalize("NFKC").toLowerCase(), /[ァ-ヶ]/g, -0x60).replace(/\s/g, "");

/** 五十音の行と、濁点を外したときに属する文字 */
const ROWS = {
  ア: "アイウエオァィゥェォ",
  カ: "カキクケコヵヶ",
  サ: "サシスセソ",
  タ: "タチツテトッ",
  ナ: "ナニヌネノ",
  ハ: "ハヒフヘホ",
  マ: "マミムメモ",
  ヤ: "ヤユヨャュョ",
  ラ: "ラリルレロ",
  ワ: "ワヰヱヲンヮ",
} as const;

export type KanaRow = keyof typeof ROWS | "他";
export const KANA_ROWS = [...(Object.keys(ROWS) as (keyof typeof ROWS)[]), "他"] as const;

/** 漢字や英数字で始まり、読みの行が分からないものは「他」 */
export function kanaRow(text: string): KanaRow {
  const first = toKatakana(text).normalize("NFD")[0];
  if (!first) return "他";
  return KANA_ROWS.find((r) => r !== "他" && ROWS[r].includes(first)) ?? "他";
}
