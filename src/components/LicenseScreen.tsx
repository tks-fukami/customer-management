import licenses from "../../THIRD-PARTY-LICENSES.txt?raw";

/** 使用しているソフトウェアの著作権表示とライセンス。アプリだけが渡っても読めるよう、本文ごと組み込む */
export function LicenseScreen() {
  return (
    <main className="page">
      <h2>ライセンス</h2>
      <p>このアプリは、次のソフトウェアを使用しています。</p>
      <pre className="card licenses" tabIndex={0} aria-label="ライセンスの本文">{licenses}</pre>
    </main>
  );
}
