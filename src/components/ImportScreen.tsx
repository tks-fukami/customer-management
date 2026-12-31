import { type ChangeEvent, useMemo, useState } from "react";
import { api, errorMessage } from "../lib/api";
import { decodeText, parseCsv } from "../lib/csv";
import type { Customer } from "../lib/customer";
import { assign, columnNames, type Field, FIELDS, guessMapping, type ImportPlan, type Mapping, planImport } from "../lib/import";
import { ErrorDialog } from "./Dialog";
import { Icon } from "./Icon";

interface Source {
  fileName: string;
  table: string[][];
}

interface Props {
  customers: Customer[];
  reload: () => Promise<void>;
  onFinish: () => void;
}

/** 他のツールから書き出したCSVを、列の紐づけを選んで取り込む */
export function ImportScreen({ customers, reload, onFinish }: Props) {
  const [source, setSource] = useState<Source | null>(null);
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<Mapping>([]);
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const [busy, setBusy] = useState(false);
  const [imported, setImported] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const plan = useMemo(
    () => source && planImport(source.table, mapping, customers, { hasHeader, includeDuplicates }),
    [source, mapping, customers, hasHeader, includeDuplicates],
  );

  async function open(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const table = parseCsv(decodeText(new Uint8Array(await file.arrayBuffer())));
      if (table.length === 0) throw new Error("ファイルにデータがありません。");
      setSource({ fileName: file.name, table });
      setHasHeader(true);
      setMapping(guessMapping(table[0]));
      setImported(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      input.value = ""; // 直したファイルを同じ名前で選び直せるようにする
    }
  }

  async function run(target: ImportPlan) {
    setBusy(true);
    try {
      const count = await api.importCustomers(target.rows);
      setSource(null);
      setImported(count);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const picker = (
    <label className={source ? "button file" : "button primary file"}>
      <Icon name="upload" />
      {source ? "別のファイルを選ぶ" : "CSVファイルを選ぶ"}
      <input type="file" accept=".csv,.tsv,.txt" onChange={open} />
    </label>
  );

  return (
    <main className="page import">
      <h2>CSV取り込み</h2>
      {imported !== null && !source && (
        <div className="card notice" role="status">
          <strong>{imported}件の顧客を取り込みました</strong>
          <button className="button primary" onClick={onFinish}>顧客一覧を見る</button>
        </div>
      )}
      {!source || !plan ? (
        <div className="card start">
          <p>他のツールから書き出したCSVを読み込み、どの列をどの項目に入れるかを選んで取り込みます。</p>
          {picker}
        </div>
      ) : (
        <>
          <div className="import-file">
            <strong>{source.fileName}</strong>
            <span className="muted">{source.table.length - (hasHeader ? 1 : 0)}行</span>
            {picker}
          </div>
          <div className="import-scroll">
            <MappingTable source={source} hasHeader={hasHeader} mapping={mapping} onChange={setMapping} />
            <div className="checks">
              <label>
                <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} />
                1行目は見出し
              </label>
              <label>
                <input type="checkbox" checked={includeDuplicates} onChange={(e) => setIncludeDuplicates(e.target.checked)} />
                登録済みと思われる顧客も、別の顧客として追加する
              </label>
            </div>
            <Preview plan={plan} />
          </div>
          <div className="actions import-actions">
            {!mapping.includes("name") && <span className="danger-text">「顧客名称」に入れる列を選んでください</span>}
            <button className="button" disabled={busy} onClick={() => setSource(null)}>やめる</button>
            <button className="button primary" disabled={busy || plan.rows.length === 0} onClick={() => run(plan)}>
              {busy ? "取り込み中…" : `${plan.rows.length}件を取り込む`}
            </button>
          </div>
        </>
      )}
      <ErrorDialog message={error} onClose={() => setError(null)} />
    </main>
  );
}

interface MappingProps {
  source: Source;
  hasHeader: boolean;
  mapping: Mapping;
  onChange: (mapping: Mapping) => void;
}

function MappingTable({ source: { table }, hasHeader, mapping, onChange }: MappingProps) {
  const rows = hasHeader ? table.slice(1) : table;
  return (
    <section className="card">
      <table className="plain">
        <thead>
          <tr><th>CSVの列</th><th>内容の例</th><th>取り込み先</th></tr>
        </thead>
        <tbody>
          {columnNames(table, hasHeader).map((name, i) => (
            <tr key={i}>
              <td><strong>{name}</strong></td>
              <td className="sample">{rows.map((r) => r[i]).filter(Boolean).slice(0, 3).join(" / ") || "(空)"}</td>
              <td>
                <select
                  aria-label={`${name}の取り込み先`}
                  value={mapping[i] ?? ""}
                  onChange={(e) => onChange(assign(mapping, i, (e.target.value || null) as Field | null))}
                >
                  <option value="">取り込まない</option>
                  {Object.entries(FIELDS).map(([field, label]) => <option key={field} value={field}>{label}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">
        顧客名称・フリガナ・来店履歴のメモには、複数の列を選べます(「姓」と「名」など)。
        来店履歴は1人1件にまとめ、日時は取り込んだ時刻になります。
      </p>
    </section>
  );
}

const SHOWN = 100;

function Preview({ plan }: { plan: ImportPlan }) {
  const notes = [
    ...plan.unnamed.map((n) => `${n}行目: 顧客名称が空のため取り込みません`),
    ...plan.warnings.map((w) => `${w}(空欄で取り込みます)`),
  ];
  return (
    <>
      <section>
        <h4>取り込む内容の確認</h4>
        <p>
          顧客 {plan.rows.length}件、来店履歴 {plan.rows.filter((r) => r.memo).length}件
          {plan.duplicates.length > 0 && `(ほかに、登録済みと思われる${plan.duplicates.length}件は取り込みません)`}
        </p>
      </section>
      {plan.rows.length > 0 && (
        <section className="card preview">
          <table className="plain">
            <thead>
              <tr>{Object.values(FIELDS).map((label) => <th key={label}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {plan.rows.slice(0, 5).map(({ customer: c, memo }, i) => (
                <tr key={i}>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.nameKana ?? "—"}</td>
                  <td>{c.birthDate?.replaceAll("-", "/") ?? "—"}</td>
                  <td>{c.mobilePhone ?? "—"}</td>
                  <td>{c.phone ?? "—"}</td>
                  <td className="memo">{memo || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {plan.rows.length > 5 && <p className="hint">最初の5件を表示しています</p>}
        </section>
      )}
      {notes.length > 0 && (
        <section>
          <h4>確認が必要な行({notes.length}件)</h4>
          <ul className="notes">
            {notes.slice(0, SHOWN).map((note) => <li key={note}>{note}</li>)}
            {notes.length > SHOWN && <li>ほか{notes.length - SHOWN}件</li>}
          </ul>
        </section>
      )}
    </>
  );
}
