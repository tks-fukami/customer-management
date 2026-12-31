# 顧客管理

顧客の基本情報と来店履歴を管理するプロジェクトです。

## 管理する情報

- 顧客名称(フリガナ)
- 年齢
- 電話番号
- 来店履歴

年齢は、登録した生年月日から自動で計算します。

## 構成

- Mac用アプリ(macOS 14以降)。Swift / SwiftUI
- データベースはSQLite([GRDB.swift](https://github.com/groue/GRDB.swift) を使用)
- データはすべてMacの中に保存し、外部には送信しません

## ビルドと起動

```sh
./scripts/build-app.sh
open build/顧客管理.app
```

初回のビルド時だけ、GRDBを取得するためにネット接続が必要です。

テスト:

```sh
./scripts/test.sh
```

## データの保存場所

`~/Library/Application Support/CustomerManagement/customers.sqlite`

環境変数 `CUSTOMER_DB_PATH` で別のファイルを指定できます(動作確認用)。
