import { useCallback, useEffect, useState } from "react";
import { CustomerFields } from "./components/CustomerFields";
import { CustomerList } from "./components/CustomerList";
import { ErrorDialog } from "./components/Dialog";
import { Icon } from "./components/Icon";
import { ImportScreen } from "./components/ImportScreen";
import { LicenseScreen } from "./components/LicenseScreen";
import { api, errorMessage } from "./lib/api";
import { type Customer, emptyDraft, validate } from "./lib/customer";
import { useSetting } from "./lib/useSetting";

const TEXT_SIZES = { small: "小", medium: "中", large: "大" } as const;
type TextSize = keyof typeof TEXT_SIZES;
const isTextSize = (v: unknown): v is TextSize => typeof v === "string" && v in TEXT_SIZES;

export function App() {
  const [screen, setScreen] = useState<"list" | "register" | "import" | "licenses">("list");
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // 画面を切り替えても入力途中の内容が消えないよう、ここで持つ
  const [draft, setDraft] = useState(emptyDraft);
  const [error, setError] = useState<string | null>(null);
  const [textSize, setTextSize] = useSetting<TextSize>("textSize", "medium", isTextSize);

  useEffect(() => {
    document.documentElement.dataset.textSize = textSize;
  }, [textSize]);

  const reload = useCallback(async () => {
    try {
      setCustomers(await api.customers());
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => void reload(), [reload]);

  async function register() {
    try {
      const id = await api.addCustomer(validate(draft));
      setDraft(emptyDraft);
      await reload();
      setSelectedId(id);
      setScreen("list");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="app">
      <nav className="sidebar">
        <h1>顧客管理</h1>
        <button aria-current={screen === "list" ? "page" : undefined} onClick={() => setScreen("list")}>
          <Icon name="people" />顧客一覧
        </button>
        <button aria-current={screen === "register" ? "page" : undefined} onClick={() => setScreen("register")}>
          <Icon name="personAdd" />顧客登録
        </button>
        <button aria-current={screen === "import" ? "page" : undefined} onClick={() => setScreen("import")}>
          <Icon name="upload" />CSV取り込み
        </button>
        <div className="text-size" role="group" aria-labelledby="text-size-label">
          <span id="text-size-label">文字サイズ</span>
          <div className="segments">
            {(Object.keys(TEXT_SIZES) as TextSize[]).map((size) => (
              <button key={size} aria-pressed={textSize === size} onClick={() => setTextSize(size)}>
                {TEXT_SIZES[size]}
              </button>
            ))}
          </div>
        </div>
        <button aria-current={screen === "licenses" ? "page" : undefined} onClick={() => setScreen("licenses")}>
          <Icon name="document" />ライセンス
        </button>
      </nav>

      {screen === "list" ? (
        <CustomerList
          customers={customers}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onRegister={() => setScreen("register")}
          reload={reload}
        />
      ) : screen === "import" ? (
        <ImportScreen customers={customers ?? []} reload={reload} onFinish={() => setScreen("list")} />
      ) : screen === "licenses" ? (
        <LicenseScreen />
      ) : (
        <main className="page">
          <h2>顧客登録</h2>
          <form
            className="card register"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void register();
            }}
          >
            <CustomerFields draft={draft} onChange={setDraft} />
            <div className="actions">
              <button
                type="button"
                className="button"
                disabled={Object.values(draft).every((v) => v === "")}
                onClick={() => setDraft(emptyDraft)}
              >
                クリア
              </button>
              <button className="button primary">登録する</button>
            </div>
          </form>
        </main>
      )}
      <ErrorDialog message={error} onClose={() => setError(null)} />
    </div>
  );
}
