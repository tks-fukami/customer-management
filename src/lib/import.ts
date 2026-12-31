import { type Customer, type CustomerInput, digits, validateBirthDate, validateKana, validatePhone } from "./customer";
import { searchKey } from "./kana";

export const FIELDS = {
  name: "顧客名称",
  nameKana: "フリガナ",
  birthDate: "生年月日",
  mobilePhone: "携帯電話番号",
  phone: "電話番号",
  memo: "来店履歴のメモ",
} as const;
export type Field = keyof typeof FIELDS;
/** CSVの列ごとの取り込み先。nullは取り込まない */
export type Mapping = (Field | null)[];

/** 姓と名、複数のメモ列などをまとめられる項目。ほかの項目は1列だけ選べる */
const COMBINABLE: Field[] = ["name", "nameKana", "memo"];

// 上から順に調べる。「氏名カナ」を氏名と取り違えないよう、フリガナを先に見る
const HINTS: [Field, RegExp][] = [
  ["nameKana", /カナ|かな|フリガナ|ふりがな|読み|ヨミ|kana|^セイ$|^メイ$/],
  ["birthDate", /生年月日|誕生日|birth/],
  ["mobilePhone", /携帯|スマホ|mobile|cell/],
  ["phone", /電話|tel|phone/],
  ["memo", /メモ|備考|履歴|施術|カルテ|来店|メニュー|コメント|memo|note/],
  ["name", /^(顧客|お客様|お客さま|会員)?(氏名|名前|名称|名|姓)$|^(お客様|顧客)$|^(full|first|last|customer)?[ _]?name$/],
];

/** 見出しから取り込み先を推測する */
export function guessMapping(headers: string[]): Mapping {
  const used = new Set<Field>();
  return headers.map((header) => {
    const text = header.normalize("NFKC").trim().toLowerCase();
    const field = HINTS.find(([, pattern]) => pattern.test(text))?.[0];
    if (!field || (used.has(field) && !COMBINABLE.includes(field))) return null;
    used.add(field);
    return field;
  });
}

/** 1列だけの項目を別の列に選び直したら、前の列は「取り込まない」に戻す */
export function assign(mapping: Mapping, column: number, field: Field | null): Mapping {
  return mapping.map((current, i) => {
    if (i === column) return field;
    return field && current === field && !COMBINABLE.includes(field) ? null : current;
  });
}

const ERAS: Record<string, number> = {
  明治: 1867, m: 1867, 大正: 1911, t: 1911, 昭和: 1925, s: 1925, 平成: 1988, h: 1988, 令和: 2018, r: 2018,
};

/** 西暦と和暦のよくある書き方を読む。後ろに時刻が付いていてもよい */
export function parseBirthDate(value: string, today = new Date()): string {
  const text = value.normalize("NFKC").trim().toLowerCase();
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(text);
  const match =
    compact ?? /^(明治|大正|昭和|平成|令和|[mtshr])?\s*(\d{1,4}|元)\s*[年/.-]\s*(\d{1,2})\s*[月/.-]\s*(\d{1,2})\s*日?(?:[\st].*)?$/.exec(text);
  if (!match) throw new Error("日付として読めません。");
  const [era, year = "", month, day] = compact ? [undefined, ...compact.slice(1)] : match.slice(1);
  // 「85/4/12」のような2桁の西暦は、何年か決められないので受け付けない
  if (!era && year.length !== 4) throw new Error("年を特定できません。");
  const y = (year === "元" ? 1 : Number(year)) + (era ? ERAS[era] : 0);
  return validateBirthDate(y, Number(month), Number(day), today);
}

/** Excelで開いて保存すると消える、電話番号の先頭の0を補う */
export const restoreLeadingZero = (value: string) => (/^[1-9]\d{8,9}$/.test(value) ? `0${value}` : value);

export interface ImportRow {
  customer: CustomerInput;
  memo: string;
}

export interface ImportPlan {
  rows: ImportRow[];
  /** 登録済みと思われるため除いた顧客 */
  duplicates: ImportRow[];
  /** 名称が空のため取り込めない行の番号 */
  unnamed: number[];
  /** 読めないため空欄にする値 */
  warnings: string[];
}

/** 同じ人かどうかの手がかり。名称だけの人は、名称だけの人とだけ一致させる */
function identities(c: CustomerInput): string[] {
  const name = searchKey(c.name);
  const keys = [c.phone, c.mobilePhone].filter((p) => p !== null).map((p) => `${name}|${digits(p)}`);
  if (c.birthDate) keys.push(`${name}|${c.birthDate}`);
  return keys.length ? keys : [`${name}|`];
}

interface Options {
  hasHeader: boolean;
  /** 登録済みと思われる顧客も新しく追加する */
  includeDuplicates: boolean;
}

export function planImport(table: string[][], mapping: Mapping, existing: Customer[], options: Options): ImportPlan {
  const headers = columnNames(table, options.hasHeader);
  const known = new Set(existing.flatMap(identities));
  const plan: ImportPlan = { rows: [], duplicates: [], unnamed: [], warnings: [] };
  const merged = new Map<string, ImportRow>();
  const memoColumns = mapping.filter((f) => f === "memo").length;

  table.slice(options.hasHeader ? 1 : 0).forEach((cells, index) => {
    const number = index + (options.hasHeader ? 2 : 1);
    const values = (field: Field) => cells.filter((v, i) => mapping[i] === field && v);
    const read = (field: Field, parse: (value: string) => string | null) => {
      const value = values(field).join(" ");
      if (!value) return null;
      try {
        return parse(value);
      } catch {
        plan.warnings.push(`${number}行目: ${FIELDS[field]}「${value}」を読み取れません`);
        return null;
      }
    };

    const name = values("name").join(" ");
    if (!name) {
      plan.unnamed.push(number);
      return;
    }
    const customer: CustomerInput = {
      name,
      nameKana: read("nameKana", validateKana),
      birthDate: read("birthDate", parseBirthDate),
      mobilePhone: read("mobilePhone", (v) => validatePhone(FIELDS.mobilePhone, restoreLeadingZero(v))),
      phone: read("phone", (v) => validatePhone(FIELDS.phone, restoreLeadingZero(v))),
    };
    const memo = cells
      .flatMap((v, i) => (mapping[i] === "memo" && v ? [memoColumns > 1 ? `${headers[i]}:${v}` : v] : []))
      .join("\n");

    // 来店ごとに1行のCSVでは同じ顧客が並ぶので、顧客は1件にして履歴をまとめる。
    // 名称しか分からない行は、同姓同名の別人かもしれないのでまとめない
    const identified = customer.birthDate || customer.phone || customer.mobilePhone;
    const key = JSON.stringify(customer);
    const same = identified ? merged.get(key) : undefined;
    if (same) {
      same.memo = [same.memo, memo].filter(Boolean).join("\n\n");
      return;
    }
    const row = { customer, memo };
    merged.set(key, row);
    const isKnown = identities(customer).some((k) => known.has(k));
    (isKnown && !options.includeDuplicates ? plan.duplicates : plan.rows).push(row);
  });
  return plan;
}

export const columnNames = (table: string[][], hasHeader: boolean) =>
  (table[0] ?? []).map((v, i) => (hasHeader && v) || `${i + 1}列目`);
