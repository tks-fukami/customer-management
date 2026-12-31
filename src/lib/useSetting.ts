import { useState } from "react";

/** 次回起動時にも残す表示設定。顧客データはここには入れない */
export function useSetting<T>(key: string, initial: T, isValid: (value: unknown) => value is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      return isValid(saved) ? saved : initial;
    } catch {
      return initial;
    }
  });
  const save = (next: T) => {
    setValue(next);
    localStorage.setItem(key, JSON.stringify(next));
  };
  return [value, save] as const;
}
