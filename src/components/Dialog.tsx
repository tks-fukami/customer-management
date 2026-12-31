import { type ReactNode, useEffect, useRef } from "react";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** 表示している間だけ描画する。Escキーでも閉じる */
export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

export function ErrorDialog({ message, onClose }: { message: string | null; onClose: () => void }) {
  if (message === null) return null;
  return (
    <Dialog title="処理できませんでした" onClose={onClose}>
      <p>{message}</p>
      <div className="actions">
        <button className="button primary" autoFocus onClick={onClose}>OK</button>
      </div>
    </Dialog>
  );
}

interface ConfirmProps {
  title: string;
  message?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function DeleteDialog({ title, message, onConfirm, onClose }: ConfirmProps) {
  return (
    <Dialog title={title} onClose={onClose}>
      {message && <p>{message}</p>}
      <div className="actions">
        <button className="button" autoFocus onClick={onClose}>キャンセル</button>
        <button className="button danger-fill" onClick={onConfirm}>削除する</button>
      </div>
    </Dialog>
  );
}
