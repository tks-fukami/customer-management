# 顧客管理

顧客の基本情報と来店履歴を管理するアプリです。WindowsとMacで動きます。

## 管理する情報

- 顧客名称(フリガナ)
- 年齢(登録した生年月日から自動で計算)
- 携帯電話番号、電話番号
- 来店履歴(日時とメモ)

## 構成

- [Tauri](https://tauri.app/) 2
- 画面: React + TypeScript(`src/`)
- 保存: Rust + SQLite(`src-tauri/`)
- データはすべてPCの中に保存し、外部には送信しません。PC間の同期もしません

`Sources/`、`Tests/`、`scripts/`、`Package.swift` は、Mac専用だったSwift版です。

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

テスト:

```sh
npm test                                         # 画面側の判定ロジック
cargo test --manifest-path src-tauri/Cargo.toml  # 保存処理
```

## データの保存場所

- Mac: `~/Library/Application Support/local.customer-manager/customers.sqlite`
- Windows: `%APPDATA%\local.customer-manager\customers.sqlite`

Macでは初回起動時に、Swift版のデータ(`~/Library/Application Support/CustomerManagement/`)があれば複製して引き継ぎます。元のファイルは変更しません。

環境変数 `CUSTOMER_DB_PATH` で別のファイルを指定できます(動作確認用)。
