import { ageOf, toBirthDate } from "./date";
import { type KanaRow, kanaRow, searchKey, toKatakana } from "./kana";

export interface Customer {
  id: number;
  name: string;
  nameKana: string | null;
  birthDate: string | null;
  phone: string | null;
  visitCount: number;
  lastVisitedAt: string | null;
}

export interface Visit {
  id: number;
  visitedAt: string;
  memo: string;
}

export interface CustomerInput {
  name: string;
  nameKana: string | null;
  birthDate: string | null;
  phone: string | null;
}

/** 登録・編集フォームの入力内容。生年月日は年・月・日を別々に持つ */
export interface CustomerDraft {
  name: string;
  nameKana: string;
  year: string;
  month: string;
  day: string;
  phone: string;
}

export const emptyDraft: CustomerDraft = { name: "", nameKana: "", year: "", month: "", day: "", phone: "" };

export function toDraft(c: Customer): CustomerDraft {
  const [year = "", month = "", day = ""] = c.birthDate?.split("-").map((v) => String(Number(v))) ?? [];
  return { name: c.name, nameKana: c.nameKana ?? "", year, month, day, phone: c.phone ?? "" };
}

/** 日本語入力で混ざりやすい全角数字や長音・ダッシュを半角にそろえる */
export const normalizePhone = (s: string) =>
  s.normalize("NFKC").replace(/[ー‐‑‒–—―−]/g, "-").trim();

const digits = (s: string) => s.replace(/\D/g, "");

/** 保存する形にそろえる。入力に問題があればメッセージ付きのErrorを投げる */
export function validate(draft: CustomerDraft, today = new Date()): CustomerInput {
  const name = draft.name.trim();
  if (!name) throw new Error("顧客名称を入力してください。");

  const nameKana = toKatakana(draft.nameKana);
  if (/\p{Ideographic}/u.test(nameKana)) {
    throw new Error("フリガナはカタカナかひらがなで入力してください(漢字は使えません)。");
  }

  const parts = [draft.year, draft.month, draft.day];
  let birthDate: string | null = null;
  if (parts.some(Boolean)) {
    if (!parts.every(Boolean)) throw new Error("生年月日は年・月・日をすべて選んでください。");
    const [y, m, d] = parts.map(Number);
    if (new Date(y, m - 1, d).getMonth() !== m - 1) throw new Error("生年月日が正しくありません。");
    if (new Date(y, m - 1, d) > today) throw new Error("生年月日に未来の日付は指定できません。");
    birthDate = toBirthDate(y, m, d);
  }

  const phone = normalizePhone(draft.phone);
  if (phone && (!/^[\d+\-() ]+$/.test(phone) || digits(phone).length < 10 || digits(phone).length > 15)) {
    throw new Error("電話番号は10〜15桁の数字で入力してください(ハイフン可)。");
  }
  return { name, nameKana: nameKana || null, birthDate, phone: phone || null };
}

export const age = (c: Customer) => (c.birthDate ? ageOf(c.birthDate) : null);

export function matches(c: Customer, query: string): boolean {
  const q = searchKey(query);
  if (!q) return true;
  if (searchKey(c.name).includes(q) || searchKey(c.nameKana ?? "").includes(q)) return true;
  // 数字とハイフン類だけの入力なら、区切りを無視して電話番号と照合する
  const phone = normalizePhone(q);
  return /^[\d+\-()]+$/.test(phone) && digits(phone) !== "" && digits(c.phone ?? "").includes(digits(phone));
}

/** フリガナがあれば五十音順、なければ名称で並べる */
const sortName = (c: Customer) => c.nameKana ?? c.name;
export const rowOf = (c: Customer): KanaRow => kanaRow(sortName(c));

const collator = new Intl.Collator("ja");
const comparators = {
  name: (a: Customer, b: Customer) => collator.compare(sortName(a), sortName(b)),
  age: (a: Customer, b: Customer) => (age(a) ?? -1) - (age(b) ?? -1),
  phone: (a: Customer, b: Customer) => collator.compare(a.phone ?? "", b.phone ?? ""),
  lastVisit: (a: Customer, b: Customer) => collator.compare(a.lastVisitedAt ?? "", b.lastVisitedAt ?? ""),
  visitCount: (a: Customer, b: Customer) => a.visitCount - b.visitCount,
};

export type SortKey = keyof typeof comparators;
export interface Sort {
  key: SortKey;
  descending: boolean;
}

export function selectCustomers(all: Customer[], query: string, row: KanaRow | null, sort: Sort): Customer[] {
  const compare = comparators[sort.key];
  return all
    .filter((c) => (row === null || rowOf(c) === row) && matches(c, query))
    .sort((a, b) => (sort.descending ? -compare(a, b) : compare(a, b)));
}
