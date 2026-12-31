import { describe, expect, test } from "vitest";
import { type Customer, emptyDraft, matches, selectCustomers, toDraft, validate } from "./customer";
import { ageOf, calendarDays, fromDb, withDay } from "./date";
import { kanaRow } from "./kana";

const customer = (over: Partial<Customer>): Customer => ({
  id: 1, name: "佐藤 美咲", nameKana: null, birthDate: null, phone: null, mobilePhone: null, visitCount: 0, lastVisitedAt: null, ...over,
});

describe("入力チェック", () => {
  test("保存する形にそろえる", () => {
    const input = validate({
      name: " 佐藤 美咲 ", nameKana: " さとう ミサキ ", year: "1992", month: "3", day: "14", phone: "03ー1234ー5678",
      mobilePhone: "０９０−1234−5678",
    });
    expect(input).toEqual({
      name: "佐藤 美咲", nameKana: "サトウ ミサキ", birthDate: "1992-03-14", phone: "03-1234-5678",
      mobilePhone: "090-1234-5678",
    });
    expect(validate(toDraft(customer({ ...input })))).toEqual(input);
    expect(validate({ ...emptyDraft, name: "A" })).toEqual({ name: "A", nameKana: null, birthDate: null, phone: null, mobilePhone: null });
  });

  test.each([
    [{ name: " " }, "顧客名称"],
    [{ nameKana: "佐藤" }, "フリガナ"],
    [{ phone: "123" }, /^電話番号/],
    [{ mobilePhone: "123" }, "携帯電話番号"],
    [{ phone: "090-1234-abcd5678" }, "電話番号"],
    [{ year: "1990" }, "すべて選んで"],
    [{ year: "2023", month: "2", day: "29" }, "正しくありません"],
    [{ year: "2999", month: "1", day: "1" }, "未来"],
  ])("%o はエラーになる", (over, message) => {
    expect(() => validate({ ...emptyDraft, name: "A", ...over })).toThrow(message);
  });
});

test("検索は表記の違いを無視する", () => {
  const c = customer({ nameKana: "サトウ ミサキ", phone: "03-1234-5678", mobilePhone: "090-8765-4321" });
  for (const q of ["", "佐藤", "佐藤美咲", "さとう", "サトウミサキ", "サトウ", "031234", "1234-56", "03１２", "03ー12", "0908765", "4321"]) {
    expect(matches(c, q), q).toBe(true);
  }
  for (const q of ["田中", "999", "-", "A03"]) expect(matches(c, q), q).toBe(false);
  expect(matches(customer({ nameKana: "アイダ サリー" }), "さりー")).toBe(true);
});

test("五十音の行は先頭の文字で決まる", () => {
  const cases = {
    アイダ: "ア", ヴィトン: "ア", ガトウ: "カ", さとう: "サ", ヂカワ: "タ", ナカ: "ナ", バンドウ: "ハ", パク: "ハ",
    ミ: "マ", ユイ: "ヤ", ロ: "ラ", ワタナベ: "ワ", サトウ: "サ", 佐藤: "他", ABC: "他", "": "他",
  };
  for (const [text, row] of Object.entries(cases)) expect(kanaRow(text), text).toBe(row);
});

test("フリガナの五十音順で並べ、行で絞り込む", () => {
  const all = [
    customer({ id: 1, name: "渡辺", nameKana: "ワタナベ" }),
    customer({ id: 2, name: "伊藤", nameKana: null }),
    customer({ id: 3, name: "加藤", nameKana: "カトウ", visitCount: 2 }),
    customer({ id: 4, name: "後藤", nameKana: "ゴトウ", visitCount: 5 }),
  ];
  const ids = (list: Customer[]) => list.map((c) => c.id);
  const byName = { key: "name", descending: false } as const;
  expect(ids(selectCustomers(all, "", null, byName))).toEqual([3, 4, 1, 2]);
  expect(ids(selectCustomers(all, "", "カ", byName))).toEqual([3, 4]);
  expect(ids(selectCustomers(all, "", "他", byName))).toEqual([2]);
  expect(ids(selectCustomers(all, "", null, { key: "visitCount", descending: true })).slice(0, 2)).toEqual([4, 3]);
});

test("日付の計算", () => {
  expect(ageOf("1990-06-15", new Date(2026, 5, 14))).toBe(35);
  expect(ageOf("1990-06-15", new Date(2026, 5, 15))).toBe(36);
  expect(fromDb("2026-12-31 12:03:45.167").toISOString()).toBe("2026-12-31T12:03:45.167Z");
  expect(withDay(new Date(2026, 11, 31, 13, 45), 2026, 1, 3)).toEqual(new Date(2026, 1, 3, 13, 45));
  const days = calendarDays(2026, 11);
  expect([days[0], days[2], days[41]]).toEqual([new Date(2026, 10, 29), new Date(2026, 11, 1), new Date(2027, 0, 9)]);
});
