const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** DBのUTC日時("yyyy-MM-dd HH:mm:ss.SSS")をDateにする */
export const fromDb = (s: string) => new Date(`${s.replace(" ", "T")}Z`);

export const formatDay = (d: Date) => `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
export const formatTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"] as const;

export const daysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate();
export const toBirthDate = (y: number, m: number, d: number) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;

export function ageOf(birthDate: string, today = new Date()): number | null {
  const [y, m, d] = birthDate.split("-").map(Number);
  if (!y || !m || !d) return null;
  const hadBirthday = today.getMonth() + 1 > m || (today.getMonth() + 1 === m && today.getDate() >= d);
  const age = today.getFullYear() - y - (hadBirthday ? 0 : 1);
  return age < 0 ? null : age;
}

/** 時刻はそのままで、日付だけを変える */
export function withDay(date: Date, year: number, monthIndex: number, day: number): Date {
  const result = new Date(date);
  result.setFullYear(year, monthIndex, day);
  return result;
}

/** カレンダーに並べる6週間分の日付(日曜始まり) */
export function calendarDays(year: number, monthIndex: number): Date[] {
  const offset = new Date(year, monthIndex, 1).getDay();
  return Array.from({ length: 42 }, (_, i) => new Date(year, monthIndex, 1 - offset + i));
}
