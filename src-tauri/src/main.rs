#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod db;

use db::{Customer, CustomerInput, ImportRow, Visit};
use rusqlite::Connection;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{App, Manager, State};

/// DBを開けなかったときは、その理由を画面に出せるように持っておく
struct Database(Mutex<Result<Connection, String>>);

impl Database {
    fn run<T>(&self, f: impl FnOnce(&mut Connection) -> rusqlite::Result<T>) -> Result<T, String> {
        let mut guard = self.0.lock().map_err(|e| e.to_string())?;
        let conn = guard.as_mut().map_err(|e| format!("データベースを開けませんでした: {e}"))?;
        f(conn).map_err(|e| match e {
            rusqlite::Error::QueryReturnedNoRows => "対象のデータが見つかりません。".into(),
            e => format!("データベースの処理に失敗しました: {e}"),
        })
    }
}

/// 環境変数 CUSTOMER_DB_PATH があればそれを使う(動作確認用)
fn open_database(app: &App) -> Result<Connection, String> {
    if let Some(path) = std::env::var_os("CUSTOMER_DB_PATH") {
        return db::open(&PathBuf::from(path)).map_err(|e| e.to_string());
    }
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700)).map_err(|e| e.to_string())?;
    }
    let path = dir.join("customers.sqlite");
    #[cfg(target_os = "macos")]
    if !path.exists() {
        let swift = app.path().data_dir().map_err(|e| e.to_string())?.join("CustomerManagement/customers.sqlite");
        if swift.exists() {
            db::copy_database(&swift, &path)?;
        }
    }
    db::open(&path).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_customers(db: State<Database>) -> Result<Vec<Customer>, String> {
    db.run(|c| db::customers(c))
}

#[tauri::command]
fn add_customer(db: State<Database>, input: CustomerInput) -> Result<i64, String> {
    db.run(|c| db::add_customer(c, &input))
}

#[tauri::command]
fn import_customers(db: State<Database>, rows: Vec<ImportRow>) -> Result<usize, String> {
    db.run(|c| db::import_customers(c, &rows))
}

#[tauri::command]
fn update_customer(db: State<Database>, id: i64, input: CustomerInput) -> Result<(), String> {
    db.run(|c| db::update_customer(c, id, &input))
}

#[tauri::command]
fn delete_customer(db: State<Database>, id: i64) -> Result<(), String> {
    db.run(|c| db::delete_customer(c, id))
}

#[tauri::command]
fn list_visits(db: State<Database>, customer_id: i64) -> Result<Vec<Visit>, String> {
    db.run(|c| db::visits(c, customer_id))
}

#[tauri::command]
fn add_visit(db: State<Database>, customer_id: i64, visited_at: String, memo: String) -> Result<i64, String> {
    db.run(|c| db::add_visit(c, customer_id, &visited_at, &memo))
}

#[tauri::command]
fn update_visit(db: State<Database>, id: i64, visited_at: String, memo: String) -> Result<(), String> {
    db.run(|c| db::update_visit(c, id, &visited_at, &memo))
}

#[tauri::command]
fn delete_visit(db: State<Database>, id: i64) -> Result<(), String> {
    db.run(|c| db::delete_visit(c, id))
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let conn = open_database(app);
            app.manage(Database(Mutex::new(conn)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_customers,
            add_customer,
            import_customers,
            update_customer,
            delete_customer,
            list_visits,
            add_visit,
            update_visit,
            delete_visit
        ])
        .run(tauri::generate_context!())
        .expect("アプリを起動できませんでした");
}
