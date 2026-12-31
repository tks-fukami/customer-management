import { useEffect, useRef, useState } from "react";
import { calendarDays, formatDay, WEEKDAYS, withDay } from "../lib/date";
import { Icon } from "./Icon";

interface Props {
  value: Date;
  onChange: (date: Date) => void;
}

const two = (n: number) => String(n).padStart(2, "0");

/** 来店日時の入力欄。日付はカレンダーから選び、時間は別の欄で選ぶ */
export function VisitDateTime({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // 外側を押すかEscキーで閉じる
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault(); // 編集ダイアログまで一緒に閉じない
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const setTime = (hours: number, minutes: number) => {
    const next = new Date(value);
    next.setHours(hours, minutes);
    onChange(next);
  };

  return (
    <div className="date-time">
      <div className="labeled" ref={ref}>
        <small>日付</small>
        <button type="button" className="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="calendar" />
          {formatDay(value)}({WEEKDAYS[value.getDay()]})
        </button>
        {open && (
          <Calendar
            value={value}
            onPick={(d) => {
              onChange(withDay(value, d.getFullYear(), d.getMonth(), d.getDate()));
              setOpen(false);
            }}
          />
        )}
      </div>
      <div className="labeled" role="group" aria-label="来店時間">
        <small>時間</small>
        <div className="inline">
          <select aria-label="時" value={value.getHours()} onChange={(e) => setTime(Number(e.target.value), value.getMinutes())}>
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{two(h)}</option>)}
          </select>
          :
          <select aria-label="分" value={value.getMinutes()} onChange={(e) => setTime(value.getHours(), Number(e.target.value))}>
            {Array.from({ length: 60 }, (_, m) => <option key={m} value={m}>{two(m)}</option>)}
          </select>
        </div>
      </div>
    </div>
  );
}

function Calendar({ value, onPick }: { value: Date; onPick: (date: Date) => void }) {
  const [month, setMonth] = useState(new Date(value.getFullYear(), value.getMonth(), 1));
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const today = new Date().toDateString();
  return (
    <div className="calendar" role="dialog" aria-label="来店日を選ぶ">
      <header>
        <button type="button" aria-label="前の月" onClick={() => move(-1)}><Icon name="prev" /></button>
        <strong>{month.getFullYear()}年{month.getMonth() + 1}月</strong>
        <button type="button" aria-label="次の月" onClick={() => move(1)}><Icon name="next" /></button>
      </header>
      <div className="days">
        {WEEKDAYS.map((w) => <small key={w}>{w}</small>)}
        {calendarDays(month.getFullYear(), month.getMonth()).map((d) => (
          <button
            type="button"
            key={d.getTime()}
            className={d.getMonth() === month.getMonth() ? undefined : "outside"}
            aria-label={`${d.getMonth() + 1}月${d.getDate()}日`}
            aria-pressed={d.toDateString() === value.toDateString()}
            aria-current={d.toDateString() === today ? "date" : undefined}
            onClick={() => onPick(d)}
          >
            {d.getDate()}
          </button>
        ))}
      </div>
    </div>
  );
}
