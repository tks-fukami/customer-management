import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { age, type Customer, phones, selectCustomers, type Sort, type SortKey } from "../lib/customer";
import { formatDay, fromDb } from "../lib/date";
import { KANA_ROWS, type KanaRow } from "../lib/kana";
import { useSetting } from "../lib/useSetting";
import { CustomerDetail } from "./CustomerDetail";
import { Icon } from "./Icon";

const COLUMNS: [SortKey, string][] = [
  ["name", "顧客名称"],
  ["age", "年齢"],
  ["phone", "電話番号"],
  ["lastVisit", "最終来店日"],
  ["visitCount", "来店回数"],
];

interface Props {
  customers: Customer[] | null;
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  onRegister: () => void;
  reload: () => Promise<void>;
}

export function CustomerList({ customers, selectedId, onSelect, onRegister, reload }: Props) {
  const [query, setQuery] = useState("");
  const [row, setRow] = useState<KanaRow | null>(null); // nullは「全」
  const [sort, setSort] = useState<Sort>({ key: "name", descending: false });
  const visible = useMemo(() => selectCustomers(customers ?? [], query, row, sort), [customers, query, row, sort]);
  const selected = visible.find((c) => c.id === selectedId);

  function onRowKey(e: KeyboardEvent<HTMLTableRowElement>, id: number) {
    const sibling = { ArrowDown: e.currentTarget.nextElementSibling, ArrowUp: e.currentTarget.previousElementSibling }[e.key];
    if (e.key === "Enter" || e.key === " ") onSelect(id);
    else if (sibling instanceof HTMLElement) {
      sibling.focus();
      onSelect(Number(sibling.dataset.id));
    } else return;
    e.preventDefault();
  }

  return (
    <div className="split">
      <main className="page">
        <header className="list-header">
          <h2>顧客一覧</h2>
          <span className="muted">{visible.length}件</span>
          <label className="search">
            <Icon name="search" />
            <input
              aria-label="顧客を検索"
              placeholder="名称・フリガナ・電話番号で検索"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button className="icon-button" aria-label="検索をクリア" onClick={() => setQuery("")}><Icon name="close" /></button>
            )}
          </label>
        </header>
        <div className="list-body">
          <div className="kana-tabs" role="group" aria-label="フリガナの行で絞り込む">
            {[null, ...KANA_ROWS].map((r) => (
              <button
                key={r ?? "全"}
                aria-pressed={row === r}
                aria-label={r === null ? "すべて" : r === "他" ? "その他" : `${r}行`}
                onClick={() => setRow(r)}
              >
                {r ?? "全"}
              </button>
            ))}
          </div>
          <div className="card table-card">
            {customers === null ? null : customers.length === 0 ? (
              <div className="empty">
                <p>顧客がまだ登録されていません</p>
                <button className="button primary" onClick={onRegister}>顧客を登録する</button>
              </div>
            ) : visible.length === 0 ? (
              <div className="empty">
                <p>該当する顧客が見つかりません</p>
                {row !== null && <button className="button" onClick={() => setRow(null)}>「全」に切り替える</button>}
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    {COLUMNS.map(([key, label]) => {
                      const active = sort.key === key;
                      return (
                        <th key={key} aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}>
                          <button onClick={() => setSort({ key, descending: active && !sort.descending })}>
                            {label}
                            <span aria-hidden="true">{active ? (sort.descending ? "▼" : "▲") : ""}</span>
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((c) => (
                    <tr
                      key={c.id}
                      data-id={c.id}
                      tabIndex={0}
                      aria-selected={c.id === selectedId}
                      onClick={() => onSelect(c.id)}
                      onKeyDown={(e) => onRowKey(e, c.id)}
                    >
                      <td>
                        {c.nameKana && <small>{c.nameKana}</small>}
                        <strong>{c.name}</strong>
                      </td>
                      <td>{age(c) === null ? "—" : `${age(c)}歳`}</td>
                      <td>{phones(c).length ? phones(c).map((p, i) => <div key={i}>{p}</div>) : "—"}</td>
                      <td>{c.lastVisitedAt ? formatDay(fromDb(c.lastVisitedAt)) : "—"}</td>
                      <td>{c.visitCount}回</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>
      {selected && (
        <ResizablePanel>
          <CustomerDetail key={selected.id} customer={selected} onClose={() => onSelect(null)} reload={reload} />
        </ResizablePanel>
      )}
    </div>
  );
}

const STANDARD_WIDTH = 350;
const isWidth = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** 左端をドラッグして幅を変えられる欄。一覧側には最低480px残す */
function ResizablePanel({ children }: { children: React.ReactNode }) {
  const [saved, setSaved] = useSetting("detailWidth", STANDARD_WIDTH, isWidth);
  const [dragging, setDragging] = useState<number | null>(null);
  const [available, setAvailable] = useState(Infinity);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const observer = new ResizeObserver(() => setAvailable(parent.clientWidth));
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  const clamp = (w: number) => Math.round(Math.max(310, Math.min(w, 800, available - 480)));
  const width = clamp(dragging ?? saved);
  const widthAt = (e: PointerEvent) => clamp(ref.current!.getBoundingClientRect().right - e.clientX);

  return (
    <aside className="detail" ref={ref} style={{ width }}>
      <div
        className="resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label="詳細欄の幅"
        aria-valuenow={width}
        tabIndex={0}
        title="ドラッグで幅を変更、ダブルクリックで元の幅に戻す"
        data-dragging={dragging !== null || undefined}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(width);
        }}
        onPointerMove={(e) => dragging !== null && setDragging(widthAt(e))}
        onPointerUp={() => {
          if (dragging !== null) setSaved(width);
          setDragging(null);
        }}
        onPointerCancel={() => setDragging(null)}
        onDoubleClick={() => setSaved(STANDARD_WIDTH)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setSaved(clamp(width + 20));
          if (e.key === "ArrowRight") setSaved(clamp(width - 20));
        }}
      />
      <div className="detail-scroll">{children}</div>
    </aside>
  );
}
