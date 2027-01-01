# 顧客管理

顧客の基本情報と来店履歴を管理するアプリです。WindowsとMacで動きます。

## 管理する情報

- 顧客名称(フリガナ)
- 年齢(登録した生年月日から自動で計算)
- 携帯電話番号、電話番号
- 来店履歴(日時とメモ)

## CSVの取り込み

他のツールから書き出したCSVを、列ごとに取り込み先の項目を選んで取り込めます。

- 文字コードはUTF-8、Shift_JIS、UTF-16に対応
- 来店履歴は1人1件にまとめ、日時は取り込んだ時刻になります
- 名称と、電話番号か生年月日が同じ顧客は、登録済みとみなして除きます(追加することもできます)

## 構成

- [Tauri](https://tauri.app/) 2
- 画面: React + TypeScript(`src/`)
- 保存: Rust + SQLite(`src-tauri/`)
- データはすべてPCの中に保存し、外部には送信しません。PC間の同期もしません

## 開発に必要なもの

- Node.js(バージョンは `.tool-versions`)
- Rust(Macは `brew install rust`)
- Mac: Xcode Command Line Tools
- Windows: Microsoft C++ Build Tools と WebView2(Windows 11には標準で入っています)

## 使い方

```sh
npm install
npm run tauri dev     # 開発用に起動
npm run tauri build   # 配布用にビルド
```

ビルドしたものは `src-tauri/target/release/bundle/` にできます。Windows版はWindows上でビルドします。

`main` に送ると、GitHub ActionsがWindows用インストーラーとMac用アプリ(Appleシリコン用)を作ります。Actionsの実行結果の「Artifacts」からダウンロードできます(GitHubへのログインが必要)。

テスト:

```sh
npm test                                         # 画面側の判定ロジック
cargo test --manifest-path src-tauri/Cargo.toml  # 保存処理
```

## データの保存場所

- Mac: `~/Library/Application Support/local.customer-manager/customers.sqlite`
- Windows: `%APPDATA%\local.customer-manager\customers.sqlite`

Macでは初回起動時に、以前のSwift版のデータ(`~/Library/Application Support/CustomerManagement/`)があれば複製して引き継ぎます。元のファイルは変更しません。

環境変数 `CUSTOMER_DB_PATH` で別のファイルを指定できます(動作確認用)。

## ライセンス

このリポジトリはソースコードを公開していますが、オープンソースではありません。無断での利用・改変・再配布はご遠慮ください。

使用しているソフトウェアのライセンスは `THIRD-PARTY-LICENSES.txt` にまとめ、アプリの「ライセンス」画面にも表示します。ライブラリを追加・更新したときは、このファイルも更新してください。
