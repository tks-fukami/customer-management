import { expect, test } from "vitest";
import { decodeText, parseCsv } from "./csv";
import type { Customer } from "./customer";
import { assign, guessMapping, type Mapping, parseBirthDate, planImport, restoreLeadingZero } from "./import";

const options = { hasHeader: true, includeDuplicates: false };

test("文字コードを判定する", () => {
  const sjis = new Uint8Array([0x8e, 0x81, 0x96, 0xbc]); // 氏名
  expect(decodeText(sjis)).toBe("氏名");
  expect(decodeText(new TextEncoder().encode("\uFEFF氏名"))).toBe("氏名");
  expect(decodeText(new Uint8Array([0xff, 0xfe, 0x0f, 0x6c]))).toBe("氏");
});

test("CSVを読む", () => {
  expect(parseCsv('a,b\r\n"1,2","改行\r\nと""引用符"""\r\n\r\n3\r\n')).toEqual([
    ["a", "b"], ["1,2", '改行\nと"引用符"'], ["3", ""],
  ]);
  expect(parseCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  expect(parseCsv("")).toEqual([]);
  expect(() => parseCsv('a\n"閉じない')).toThrow("引用符");
});

test("見出しから取り込み先を推測する", () => {
  expect(guessMapping(["会員番号", "姓", "名", "セイ", "メイ", "生年月日", "携帯番号", "TEL", "電話番号2", "担当者名", "備考", "施術内容"])).toEqual([
    null, "name", "name", "nameKana", "nameKana", "birthDate", "mobilePhone", "phone", null, null, "memo", "memo",
  ]);
  expect(guessMapping(["お客様名", "氏名(カナ)", "住所"])).toEqual(["name", "nameKana", null]);
});

test("1列だけの項目は選び直すと移る", () => {
  const mapping: Mapping = ["phone", "memo", null];
  expect(assign(mapping, 2, "phone")).toEqual([null, "memo", "phone"]);
  expect(assign(mapping, 2, "memo")).toEqual(["phone", "memo", "memo"]);
});

test("生年月日のいろいろな書き方", () => {
  for (const text of ["1985/4/12", "1985-04-12", "1985年4月12日", "19850412", "1985/04/12 0:00:00", "1985-04-12T00:00:00", "昭和60年4月12日", "S60.4.12", "１９８５/４/１２"]) {
    expect(parseBirthDate(text), text).toBe("1985-04-12");
  }
  expect(parseBirthDate("平成元年1月8日")).toBe("1989-01-08");
  expect(parseBirthDate("R1/5/1")).toBe("2019-05-01");
  for (const text of ["不明", "85/4/12", "1985/2/30", "1985/4", "2999/1/1"]) expect(() => parseBirthDate(text), text).toThrow();
});

test("消えた先頭の0を補う", () => {
  expect(["9012345678", "312345678", "090-1234-5678", "0312345678", "+819012345678"].map(restoreLeadingZero)).toEqual([
    "09012345678", "0312345678", "090-1234-5678", "0312345678", "+819012345678",
  ]);
});

test("取り込む内容を組み立てる", () => {
  const table = [
    ["姓", "名", "カナ", "誕生日", "携帯", "備考", "施術"],
    ["佐藤", "美咲", "さとう みさき", "S60.4.12", "9012345678", "敏感肌", "カット"],
    ["鈴木", "", "鈴木", "不明", "123", "", ""],
    ["", "", "", "", "", "名前なし", ""],
  ];
  const plan = planImport(table, guessMapping(table[0]), [], options);
  expect(plan.rows).toEqual([
    {
      customer: { name: "佐藤 美咲", nameKana: "サトウ ミサキ", birthDate: "1985-04-12", mobilePhone: "09012345678", phone: null },
      memo: "備考:敏感肌\n施術:カット",
    },
    { customer: { name: "鈴木", nameKana: null, birthDate: null, mobilePhone: null, phone: null }, memo: "" },
  ]);
  expect(plan.unnamed).toEqual([4]);
  expect(plan.warnings).toEqual([
    "3行目: フリガナ「鈴木」を読み取れません", "3行目: 生年月日「不明」を読み取れません", "3行目: 携帯電話番号「123」を読み取れません",
  ]);
});

test("同じ顧客の行は履歴をまとめ、名称だけの行はまとめない", () => {
  const table = [["佐藤", "0312345678", "1回目"], ["佐藤", "0312345678", "2回目"], ["田中", "", "A"], ["田中", "", "B"]];
  const plan = planImport(table, ["name", "phone", "memo"], [], { ...options, hasHeader: false });
  expect(plan.rows.map((r) => [r.customer.name, r.memo])).toEqual([["佐藤", "1回目\n\n2回目"], ["田中", "A"], ["田中", "B"]]);
});

test("登録済みの顧客を除く", () => {
  const base = { id: 1, nameKana: null, birthDate: null, phone: null, mobilePhone: null, visitCount: 0, lastVisitedAt: null };
  const existing: Customer[] = [
    { ...base, name: "佐藤 美咲", mobilePhone: "090-1234-5678" },
    { ...base, name: "田中" },
    { ...base, name: "鈴木", birthDate: "1990-01-01" },
  ];
  const table = [["佐藤美咲", "09012345678", ""], ["佐藤美咲", "09099999999", ""], ["田中", "", ""], ["鈴木", "", "1990/1/1"], ["鈴木", "", ""]];
  const mapping: Mapping = ["name", "phone", "birthDate"];
  const plan = planImport(table, mapping, existing, { hasHeader: false, includeDuplicates: false });
  expect(plan.duplicates.map((r) => r.customer.name)).toEqual(["佐藤美咲", "田中", "鈴木"]);
  expect(plan.rows).toHaveLength(2);
  expect(planImport(table, mapping, existing, { hasHeader: false, includeDuplicates: true }).rows).toHaveLength(5);
});
