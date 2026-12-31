//! 顧客と来店履歴の保存。DBの形式はSwift版と同じ
use rusqlite::{params, Connection, Error, OpenFlags, Result, Row};
use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomerInput {
    pub name: String,
    pub name_kana: Option<String>,
    /// タイムゾーンで日付がずれないよう "yyyy-MM-dd" の文字列で扱う
    pub birth_date: Option<String>,
    pub phone: Option<String>,
    pub mobile_phone: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ImportRow {
    pub customer: CustomerInput,
    pub memo: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Customer {
    pub id: i64,
    pub name: String,
    pub name_kana: Option<String>,
    pub birth_date: Option<String>,
    pub phone: Option<String>,
    pub mobile_phone: Option<String>,
    pub visit_count: i64,
    /// UTCの "yyyy-MM-dd HH:mm:ss.SSS"
    pub last_visited_at: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Visit {
    pub id: i64,
    pub visited_at: String,
    pub memo: String,
}

pub fn open(path: &Path) -> Result<Connection> {
    prepare(Connection::open(path)?)
}

fn prepare(mut conn: Connection) -> Result<Connection> {
    conn.pragma_update(None, "foreign_keys", true)?;
    migrate(&mut conn)?;
    Ok(conn)
}

fn migrate(conn: &mut Connection) -> Result<()> {
    let version: i64 = conn.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    if version < 1 {
        let tx = conn.transaction()?;
        // Swift版から取り込んだDBには、すでに表がある
        tx.execute_batch(
            "CREATE TABLE IF NOT EXISTS customers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                birthDate TEXT,
                phone TEXT,
                createdAt DATETIME NOT NULL,
                updatedAt DATETIME NOT NULL
            );
            CREATE TABLE IF NOT EXISTS visits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customerId INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
                visitedAt DATETIME NOT NULL,
                memo TEXT NOT NULL DEFAULT ''
            );
            CREATE INDEX IF NOT EXISTS visits_on_customerId ON visits(customerId);",
        )?;
        let has_kana: bool = tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM pragma_table_info('customers') WHERE name = 'nameKana')",
            [],
            |r| r.get(0),
        )?;
        if !has_kana {
            tx.execute_batch("ALTER TABLE customers ADD COLUMN nameKana TEXT")?;
        }
        tx.pragma_update(None, "user_version", 1)?;
        tx.commit()?;
    }
    if version < 2 {
        let tx = conn.transaction()?;
        tx.execute_batch("ALTER TABLE customers ADD COLUMN mobilePhone TEXT")?;
        tx.pragma_update(None, "user_version", 2)?;
        tx.commit()?;
    }
    Ok(())
}

/// Swift版のデータを複製する。元のファイルは読み取り専用で開き、変更しない
pub fn copy_database(from: &Path, to: &Path) -> std::result::Result<(), String> {
    // 途中で失敗しても、中途半端なファイルを本番の名前で残さない
    let temp = to.with_extension("importing");
    if temp.exists() {
        std::fs::remove_file(&temp).map_err(|e| e.to_string())?;
    }
    let source = Connection::open_with_flags(from, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|e| e.to_string())?;
    source
        .execute("VACUUM INTO ?1", [temp.to_string_lossy()])
        .map_err(|e| e.to_string())?;
    std::fs::rename(&temp, to).map_err(|e| e.to_string())
}

pub fn customers(conn: &Connection) -> Result<Vec<Customer>> {
    conn.prepare(
        "SELECT c.id, c.name, c.nameKana, c.birthDate, c.phone, c.mobilePhone,
                COUNT(v.id) AS visitCount, MAX(v.visitedAt) AS lastVisitedAt
         FROM customers c LEFT JOIN visits v ON v.customerId = c.id
         GROUP BY c.id ORDER BY c.id DESC",
    )?
    .query_map([], |r: &Row| {
        Ok(Customer {
            id: r.get(0)?,
            name: r.get(1)?,
            name_kana: r.get(2)?,
            birth_date: r.get(3)?,
            phone: r.get(4)?,
            mobile_phone: r.get(5)?,
            visit_count: r.get(6)?,
            last_visited_at: r.get(7)?,
        })
    })?
    .collect()
}

pub fn add_customer(conn: &Connection, c: &CustomerInput) -> Result<i64> {
    conn.execute(
        "INSERT INTO customers (name, nameKana, birthDate, phone, mobilePhone, createdAt, updatedAt)
         VALUES (?1, ?2, ?3, ?4, ?5, strftime('%Y-%m-%d %H:%M:%f', 'now'), strftime('%Y-%m-%d %H:%M:%f', 'now'))",
        params![c.name, c.name_kana, c.birth_date, c.phone, c.mobile_phone],
    )?;
    Ok(conn.last_insert_rowid())
}

/// CSVの取り込み。途中で失敗したら1件も登録しない。履歴の日時はすべて取り込んだ時刻にする
pub fn import_customers(conn: &mut Connection, rows: &[ImportRow]) -> Result<usize> {
    let tx = conn.transaction()?;
    let now: String = tx.query_row("SELECT strftime('%Y-%m-%d %H:%M:%f', 'now')", [], |r| r.get(0))?;
    for row in rows {
        let id = add_customer(&tx, &row.customer)?;
        if !row.memo.trim().is_empty() {
            add_visit(&tx, id, &now, &row.memo)?;
        }
    }
    tx.commit()?;
    Ok(rows.len())
}

pub fn update_customer(conn: &Connection, id: i64, c: &CustomerInput) -> Result<()> {
    must_exist(conn.execute(
        "UPDATE customers SET name = ?2, nameKana = ?3, birthDate = ?4, phone = ?5, mobilePhone = ?6,
                updatedAt = strftime('%Y-%m-%d %H:%M:%f', 'now')
         WHERE id = ?1",
        params![id, c.name, c.name_kana, c.birth_date, c.phone, c.mobile_phone],
    )?)
}

/// 来店履歴も一緒に削除される
pub fn delete_customer(conn: &Connection, id: i64) -> Result<()> {
    must_exist(conn.execute("DELETE FROM customers WHERE id = ?1", [id])?)
}

pub fn visits(conn: &Connection, customer_id: i64) -> Result<Vec<Visit>> {
    conn.prepare(
        "SELECT id, visitedAt, memo FROM visits WHERE customerId = ?1 ORDER BY visitedAt DESC, id DESC",
    )?
    .query_map([customer_id], |r| {
        Ok(Visit { id: r.get(0)?, visited_at: r.get(1)?, memo: r.get(2)? })
    })?
    .collect()
}

// 日時はSQLiteに変換させる。読めない値はNULLになり、NOT NULL制約で保存を拒否する
pub fn add_visit(conn: &Connection, customer_id: i64, visited_at: &str, memo: &str) -> Result<i64> {
    conn.execute(
        "INSERT INTO visits (customerId, visitedAt, memo) VALUES (?1, strftime('%Y-%m-%d %H:%M:%f', ?2), ?3)",
        params![customer_id, visited_at, memo.trim()],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn update_visit(conn: &Connection, id: i64, visited_at: &str, memo: &str) -> Result<()> {
    must_exist(conn.execute(
        "UPDATE visits SET visitedAt = strftime('%Y-%m-%d %H:%M:%f', ?2), memo = ?3 WHERE id = ?1",
        params![id, visited_at, memo.trim()],
    )?)
}

pub fn delete_visit(conn: &Connection, id: i64) -> Result<()> {
    must_exist(conn.execute("DELETE FROM visits WHERE id = ?1", [id])?)
}

fn must_exist(changed: usize) -> Result<()> {
    if changed == 0 { Err(Error::QueryReturnedNoRows) } else { Ok(()) }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn memory() -> Connection {
        prepare(Connection::open_in_memory().unwrap()).unwrap()
    }

    fn input(name: &str) -> CustomerInput {
        CustomerInput { name: name.into(), name_kana: None, birth_date: None, phone: None, mobile_phone: None }
    }

    #[test]
    fn customer_lifecycle() {
        let db = memory();
        let id = add_customer(
            &db,
            &CustomerInput {
                name: "佐藤 美咲".into(),
                name_kana: Some("サトウ ミサキ".into()),
                birth_date: Some("1992-03-14".into()),
                phone: Some("03-0000-0101".into()),
                mobile_phone: Some("090-0000-0101".into()),
            },
        )
        .unwrap();
        let c = &customers(&db).unwrap()[0];
        assert_eq!((c.name.as_str(), c.name_kana.as_deref()), ("佐藤 美咲", Some("サトウ ミサキ")));
        assert_eq!((c.birth_date.as_deref(), c.visit_count), (Some("1992-03-14"), 0));
        assert_eq!((c.phone.as_deref(), c.mobile_phone.as_deref()), (Some("03-0000-0101"), Some("090-0000-0101")));

        update_customer(&db, id, &input("佐藤 美紀")).unwrap();
        let c = &customers(&db).unwrap()[0];
        assert_eq!((c.name.as_str(), c.name_kana.as_deref()), ("佐藤 美紀", None));
        assert_eq!((c.phone.as_deref(), c.mobile_phone.as_deref()), (None, None));

        add_visit(&db, id, "2026-12-01T01:00:00.000Z", "").unwrap();
        delete_customer(&db, id).unwrap();
        assert!(customers(&db).unwrap().is_empty());
        assert!(visits(&db, id).unwrap().is_empty());
        assert!(update_customer(&db, id, &input("いない人")).is_err());
    }

    #[test]
    fn visits_are_summarized_and_editable() {
        let db = memory();
        let id = add_customer(&db, &input("佐藤")).unwrap();
        let first = add_visit(&db, id, "2026-11-01T01:00:00.000Z", "\n1行目\n\n3行目\n").unwrap();
        add_visit(&db, id, "2026-12-01T01:00:00.000Z", "そのまま").unwrap();
        let list = visits(&db, id).unwrap();
        assert_eq!(list[0].visited_at, "2026-12-01 01:00:00.000");
        assert_eq!(list[1].memo, "1行目\n\n3行目");

        update_visit(&db, first, "2026-12-24T03:30:00.000Z", "変更後").unwrap();
        assert_eq!(visits(&db, id).unwrap()[0].memo, "変更後");
        let c = &customers(&db).unwrap()[0];
        assert_eq!((c.visit_count, c.last_visited_at.as_deref()), (2, Some("2026-12-24 03:30:00.000")));

        delete_visit(&db, first).unwrap();
        assert_eq!(customers(&db).unwrap()[0].last_visited_at.as_deref(), Some("2026-12-01 01:00:00.000"));
        assert!(add_visit(&db, id, "日付ではない", "").is_err());
        assert!(add_visit(&db, 999, "2026-12-01T01:00:00.000Z", "").is_err());
    }

    #[test]
    fn import_is_all_or_nothing() {
        let mut db = memory();
        let row = |name: &str, memo: &str| ImportRow { customer: input(name), memo: memo.into() };
        assert_eq!(import_customers(&mut db, &[row("佐藤", "1行目\n2行目"), row("鈴木", "カット"), row("田中", " ")]).unwrap(), 3);
        let list = customers(&db).unwrap();
        assert_eq!(list.iter().map(|c| c.visit_count).collect::<Vec<_>>(), [0, 1, 1]);
        assert_eq!(list[1].last_visited_at, list[2].last_visited_at);
        assert_eq!(visits(&db, list[2].id).unwrap()[0].memo, "1行目\n2行目");

        db.execute_batch(
            "CREATE TRIGGER fail BEFORE INSERT ON customers WHEN NEW.name = '失敗' BEGIN SELECT RAISE(ABORT, 'x'); END",
        )
        .unwrap();
        assert!(import_customers(&mut db, &[row("途中", ""), row("失敗", "")]).is_err());
        assert_eq!(customers(&db).unwrap().len(), 3);
    }

    #[test]
    fn version_1_database_keeps_phone_and_gains_mobile() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE customers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, birthDate TEXT,
                phone TEXT, createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL, nameKana TEXT);
             CREATE TABLE visits (id INTEGER PRIMARY KEY AUTOINCREMENT, customerId INTEGER NOT NULL
                REFERENCES customers(id) ON DELETE CASCADE, visitedAt DATETIME NOT NULL, memo TEXT NOT NULL DEFAULT '');
             INSERT INTO customers VALUES (1, '既存', NULL, '03-0000-0101', '2026-01-01', '2026-01-01', 'キゾン');
             PRAGMA user_version = 1;",
        )
        .unwrap();
        let db = prepare(conn).unwrap();
        let c = &customers(&db).unwrap()[0];
        assert_eq!((c.name_kana.as_deref(), c.phone.as_deref(), c.mobile_phone.as_deref()), (Some("キゾン"), Some("03-0000-0101"), None));
    }

    #[test]
    fn swift_database_is_copied_without_changes() {
        let dir = std::env::temp_dir().join(format!("customer-manager-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let (from, to) = (dir.join("swift.sqlite"), dir.join("new.sqlite"));
        // フリガナ追加前のSwift版の形式
        Connection::open(&from)
            .unwrap()
            .execute_batch(
                "CREATE TABLE grdb_migrations (identifier TEXT NOT NULL PRIMARY KEY);
                 CREATE TABLE customers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, birthDate TEXT,
                    phone TEXT, createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL);
                 CREATE TABLE visits (id INTEGER PRIMARY KEY AUTOINCREMENT, customerId INTEGER NOT NULL
                    REFERENCES customers(id) ON DELETE CASCADE, visitedAt DATETIME NOT NULL, memo TEXT NOT NULL DEFAULT '');
                 INSERT INTO customers VALUES (7, '既存', NULL, NULL, '2026-01-01', '2026-01-01');
                 INSERT INTO visits VALUES (3, 7, '2026-01-02 00:00:00.000', 'メモ');",
            )
            .unwrap();
        let before = std::fs::read(&from).unwrap();
        copy_database(&from, &to).unwrap();
        let db = open(&to).unwrap();
        let c = &customers(&db).unwrap()[0];
        assert_eq!((c.id, c.name.as_str(), c.name_kana.as_deref(), c.visit_count), (7, "既存", None, 1));
        assert_eq!(std::fs::read(&from).unwrap(), before);
        drop(db);
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
