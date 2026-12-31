import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../lib/api";
import { age, type Customer, toDraft, validate, type Visit } from "../lib/customer";
import { formatDay, formatTime, fromDb } from "../lib/date";
import { CustomerFields } from "./CustomerFields";
import { DeleteDialog, Dialog, ErrorDialog } from "./Dialog";
import { Icon } from "./Icon";
import { VisitDateTime } from "./VisitDateTime";

interface Props {
  customer: Customer;
  onClose: () => void;
  reload: () => Promise<void>;
}

type Modal = { kind: "edit" } | { kind: "delete" } | { kind: "editVisit" | "deleteVisit"; visit: Visit };

/** 一覧で選んだ顧客の情報と来店履歴 */
export function CustomerDetail({ customer, onClose, reload }: Props) {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [date, setDate] = useState(() => new Date());
  const [memo, setMemo] = useState("");
  const [modal, setModal] = useState<Modal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const close = () => setModal(null);

  const loadVisits = useCallback(async () => setVisits(await api.visits(customer.id)), [customer.id]);
  useEffect(() => {
    loadVisits().catch((e) => setError(errorMessage(e)));
  }, [loadVisits]);

  /** 保存してから画面を最新にする。失敗したら理由を表示し、入力内容は残す */
  async function run(action: () => Promise<unknown>, done: () => void) {
    try {
      await action();
      done();
      await Promise.all([loadVisits(), reload()]);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  const years = age(customer);
  return (
    <>
      <section className="profile">
        <button className="icon-button close" aria-label="詳細を閉じる" onClick={onClose}><Icon name="close" /></button>
        {customer.nameKana && <small>{customer.nameKana}</small>}
        <h3>{customer.name}</h3>
        <p>
          <Icon name="birthday" />
          {customer.birthDate ? `${customer.birthDate.replaceAll("-", "/")}${years === null ? "" : `(${years}歳)`}` : "生年月日は未登録"}
        </p>
        {customer.mobilePhone && <p title="携帯電話番号"><Icon name="mobile" />{customer.mobilePhone}</p>}
        {customer.phone && <p title="電話番号"><Icon name="phone" />{customer.phone}</p>}
        {!customer.mobilePhone && !customer.phone && <p><Icon name="phone" />電話番号は未登録</p>}
        <div className="inline">
          <button className="button" onClick={() => setModal({ kind: "edit" })}>編集</button>
          <button className="button danger" onClick={() => setModal({ kind: "delete" })}>削除</button>
        </div>
      </section>

      <section className="visit-form">
        <h4>来店を記録</h4>
        <VisitDateTime value={date} onChange={setDate} />
        <textarea aria-label="メモ" rows={4} placeholder="メモ(任意)" value={memo} onChange={(e) => setMemo(e.target.value)} />
        <button
          className="button primary"
          onClick={() =>
            run(() => api.addVisit(customer.id, date, memo), () => {
              setMemo("");
              setDate(new Date());
            })
          }
        >
          記録する
        </button>
      </section>

      <section className="history">
        <h4>来店履歴({visits.length}回)</h4>
        {visits.length === 0 && <p className="muted">来店履歴はまだありません</p>}
        <ul>
          {visits.map((v) => {
            const at = fromDb(v.visitedAt);
            return (
              <li key={v.id} title="ダブルクリックで編集" onDoubleClick={() => setModal({ kind: "editVisit", visit: v })}>
                <div className="visit-head">
                  <strong>{formatDay(at)} {formatTime(at)}</strong>
                  <button className="icon-button" aria-label="来店記録を編集" onClick={() => setModal({ kind: "editVisit", visit: v })}>
                    <Icon name="edit" />
                  </button>
                  <button className="icon-button" aria-label="来店記録を削除" onClick={() => setModal({ kind: "deleteVisit", visit: v })}>
                    <Icon name="trash" />
                  </button>
                </div>
                {v.memo && <p>{v.memo}</p>}
              </li>
            );
          })}
        </ul>
      </section>

      {modal?.kind === "edit" && (
        <EditCustomer customer={customer} onClose={close} onSave={(save) => run(save, close)} />
      )}
      {modal?.kind === "delete" && (
        <DeleteDialog
          title={`「${customer.name}」を削除しますか?`}
          message="来店履歴もすべて削除されます。この操作は取り消せません。"
          onClose={close}
          onConfirm={() => run(() => api.deleteCustomer(customer.id), onClose)}
        />
      )}
      {modal?.kind === "editVisit" && (
        <EditVisit visit={modal.visit} onClose={close} onSave={(save) => run(save, close)} />
      )}
      {modal?.kind === "deleteVisit" && (
        <DeleteDialog
          title="この来店記録を削除しますか?"
          onClose={close}
          onConfirm={() => run(() => api.deleteVisit(modal.visit.id), close)}
        />
      )}
      <ErrorDialog message={error} onClose={() => setError(null)} />
    </>
  );
}

interface EditProps {
  onClose: () => void;
  onSave: (save: () => Promise<void>) => void;
}

function EditCustomer({ customer, onClose, onSave }: EditProps & { customer: Customer }) {
  const [draft, setDraft] = useState(() => toDraft(customer));
  return (
    <Dialog title="顧客情報の編集" onClose={onClose}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSave(async () => api.updateCustomer(customer.id, validate(draft)));
        }}
      >
        <CustomerFields draft={draft} onChange={setDraft} />
        <div className="actions">
          <button type="button" className="button" onClick={onClose}>キャンセル</button>
          <button className="button primary">保存する</button>
        </div>
      </form>
    </Dialog>
  );
}

function EditVisit({ visit, onClose, onSave }: EditProps & { visit: Visit }) {
  const [date, setDate] = useState(() => fromDb(visit.visitedAt));
  const [memo, setMemo] = useState(visit.memo);
  const save = () => onSave(() => api.updateVisit(visit.id, date, memo));
  return (
    <Dialog title="来店記録の編集" onClose={onClose}>
      <VisitDateTime value={date} onChange={setDate} />
      <label className="field">
        <span>メモ</span>
        {/* Enterは改行に使うので、保存はCtrl(⌘)+Enter */}
        <textarea
          rows={8}
          placeholder="メモ(任意)"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && save()}
        />
      </label>
      <div className="actions">
        <button className="button" onClick={onClose}>キャンセル</button>
        <button className="button primary" title="Ctrl+Enter(Macは⌘+Enter)でも保存できます" onClick={save}>保存する</button>
      </div>
    </Dialog>
  );
}
