import type { CustomerDraft } from "../lib/customer";
import { ageOf, daysInMonth, toBirthDate } from "../lib/date";

interface Props {
  draft: CustomerDraft;
  onChange: (draft: CustomerDraft) => void;
}

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

/** 登録画面と編集画面で共通の入力欄 */
export function CustomerFields({ draft, onChange }: Props) {
  const set = (over: Partial<CustomerDraft>) => onChange({ ...draft, ...over });
  const thisYear = new Date().getFullYear();
  const { year, month, day } = draft;
  // 年が未選択のあいだは、うるう年として29日まで選べるようにする
  const lastDay = month ? daysInMonth(Number(year) || 2000, Number(month)) : 31;
  const age = year && month && day ? ageOf(toBirthDate(Number(year), Number(month), Number(day))) : null;

  const setDate = (over: Partial<CustomerDraft>) => {
    const next = { ...draft, ...over };
    const max = next.month ? daysInMonth(Number(next.year) || 2000, Number(next.month)) : 31;
    onChange(Number(next.day) > max ? { ...next, day: "" } : next);
  };

  return (
    <>
      <label className="field">
        <span>顧客名称(必須)</span>
        <input autoFocus value={draft.name} placeholder="例:山田 花子" onChange={(e) => set({ name: e.target.value })} />
      </label>
      <label className="field">
        <span>フリガナ</span>
        <input value={draft.nameKana} placeholder="例:ヤマダ ハナコ" onChange={(e) => set({ nameKana: e.target.value })} />
      </label>
      <div className="field" role="group" aria-label="生年月日">
        <span>生年月日</span>
        <div className="inline">
          <select aria-label="年" value={year} onChange={(e) => setDate({ year: e.target.value })}>
            <option value="">----</option>
            {range(1900, thisYear).reverse().map((y) => <option key={y}>{y}</option>)}
          </select>
          年
          <select aria-label="月" value={month} onChange={(e) => setDate({ month: e.target.value })}>
            <option value="">--</option>
            {range(1, 12).map((m) => <option key={m}>{m}</option>)}
          </select>
          月
          <select aria-label="日" value={day} onChange={(e) => setDate({ day: e.target.value })}>
            <option value="">--</option>
            {range(1, lastDay).map((d) => <option key={d}>{d}</option>)}
          </select>
          日
          {age !== null && <strong className="accent">{age}歳</strong>}
        </div>
      </div>
      <label className="field">
        <span>携帯電話番号</span>
        <input type="tel" value={draft.mobilePhone} placeholder="例:090-1234-5678" onChange={(e) => set({ mobilePhone: e.target.value })} />
      </label>
      <label className="field">
        <span>電話番号</span>
        <input type="tel" value={draft.phone} placeholder="例:03-1234-5678" onChange={(e) => set({ phone: e.target.value })} />
      </label>
    </>
  );
}
