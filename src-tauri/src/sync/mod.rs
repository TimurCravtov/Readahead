//! Syncing reading data between devices.
//!
//! A sync is "read the shared document, merge it with this device's data, write
//! both sides back". The document and the merge rules live in `state`; this file
//! holds the provider interface, the engine that moves data between the database
//! and the document, and the commands the UI calls.
//!
//! A provider only has to store one small JSON file, so adding another service
//! (WebDAV, Dropbox, ...) means implementing `Provider` and teaching `provider()`
//! about it. Two exist: a plain folder (point it at Dropbox, Syncthing, a NAS...)
//! and Google Drive's hidden per-app storage.

mod folder;
mod gdrive;
pub mod state;

use crate::library::{err, now, Library};
use async_trait::async_trait;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use state::{merge, BookState, BookmarkState, HighlightState, ProgressState, SyncState, Tombstone};
use std::{
    collections::BTreeMap,
    sync::atomic::{AtomicBool, Ordering},
};
use tauri::State;

/// The file every provider stores.
pub const FILE_NAME: &str = "readahead-sync.json";
const KEYRING_SERVICE: &str = "dev.readahead.app";

/// Somewhere one small document can be kept. Both calls are whole-file: there is
/// no locking, so two devices syncing at the very same moment can overwrite each
/// other's upload, but because merging is idempotent the next sync repairs it.
#[async_trait]
pub trait Provider: Send + Sync {
    /// The stored document, or `None` if nothing has been uploaded yet.
    async fn read(&self) -> Result<Option<Vec<u8>>, String>;
    async fn write(&self, data: Vec<u8>) -> Result<(), String>;
}

// ----- settings ---------------------------------------------------------------

fn meta_get(db: &Connection, key: &str) -> Option<String> {
    db.query_row("SELECT value FROM meta WHERE key = ?1", [key], |r| r.get(0))
        .optional()
        .ok()
        .flatten()
}

fn meta_set(db: &Connection, key: &str, value: Option<&str>) -> Result<(), String> {
    match value {
        Some(v) => db.execute(
            "INSERT INTO meta (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, v],
        ),
        None => db.execute("DELETE FROM meta WHERE key = ?1", [key]),
    }
    .map(|_| ())
    .map_err(err)
}

/// Secrets (the Google refresh token and client secret) go to the OS credential store, not the database.
fn secret(name: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, name).map_err(err)
}

fn secret_get(name: &str) -> Option<String> {
    secret(name).ok()?.get_password().ok()
}

fn secret_set(name: &str, value: &str) -> Result<(), String> {
    secret(name)?.set_password(value).map_err(|e| format!("Could not save to the system credential store: {e}"))
}

fn secret_clear(name: &str) {
    if let Ok(entry) = secret(name) {
        let _ = entry.delete_credential();
    }
}

/// The Google OAuth client built into this release, if there is one. It is read from
/// the environment when the app is compiled (`READAHEAD_GOOGLE_CLIENT_ID` and
/// `READAHEAD_GOOGLE_CLIENT_SECRET`), so it never has to be committed. For a desktop
/// app Google does not treat the secret as confidential.
fn builtin_client() -> Option<(String, String)> {
    let id = option_env!("READAHEAD_GOOGLE_CLIENT_ID")?;
    let secret = option_env!("READAHEAD_GOOGLE_CLIENT_SECRET")?;
    (!id.is_empty() && !secret.is_empty()).then(|| (id.to_string(), secret.to_string()))
}

const REFRESH_TOKEN: &str = "gdrive-refresh-token";
const CLIENT_SECRET: &str = "gdrive-client-secret";

fn provider(lib: &Library) -> Result<Box<dyn Provider>, String> {
    let (kind, folder, client_id) = {
        let db = lib.db.lock().map_err(err)?;
        (meta_get(&db, "sync.provider"), meta_get(&db, "sync.folder"), meta_get(&db, "sync.gdrive.client_id"))
    };
    match kind.as_deref() {
        Some("folder") => Ok(Box::new(folder::Folder::new(folder.ok_or("No sync folder is set")?.into()))),
        Some("gdrive") => {
            // A client of the user's own (set under Advanced) takes precedence over the built-in one.
            let (id, secret) = match client_id {
                Some(id) => (id, secret_get(CLIENT_SECRET).ok_or("Google Drive is not connected")?),
                None => builtin_client().ok_or("Google Drive is not set up")?,
            };
            let token = secret_get(REFRESH_TOKEN).ok_or("Google Drive is not connected")?;
            Ok(Box::new(gdrive::Drive::new(id, secret, token)))
        }
        _ => Err("Sync is not set up".into()),
    }
}

// ----- database <-> document --------------------------------------------------

/// Everything this device has to say about its books. Books with nothing to report are left out.
fn read_local(db: &Connection) -> Result<SyncState, String> {
    let mut books = BTreeMap::new();
    let mut stmt = db
        .prepare("SELECT id, title, author, format, location, progress, page, total_pages, last_read_at FROM books")
        .map_err(err)?;
    let rows = stmt
        .query_map([], |r| {
            let location: Option<String> = r.get(4)?;
            let last: Option<i64> = r.get(8)?;
            Ok((
                r.get::<_, String>(0)?,
                BookState {
                    title: r.get(1)?,
                    author: r.get(2)?,
                    format: r.get(3)?,
                    progress: location.zip(last).map(|(location, last_read_at)| ProgressState {
                        location,
                        progress: r.get(5).unwrap_or(0.0),
                        page: r.get(6).ok().flatten(),
                        total_pages: r.get(7).ok().flatten(),
                        last_read_at,
                    }),
                    ..Default::default()
                },
            ))
        })
        .map_err(err)?;
    for row in rows {
        let (id, mut book) = row.map_err(err)?;

        let mut q = db
            .prepare(
                "SELECT cfi, section, color, style, text, progress, created_at, updated_at
                 FROM highlights WHERE book_id = ?1 ORDER BY created_at",
            )
            .map_err(err)?;
        book.highlights = q
            .query_map([&id], |r| {
                Ok(HighlightState {
                    cfi: r.get(0)?,
                    section: r.get(1)?,
                    color: r.get(2)?,
                    style: r.get(3)?,
                    text: r.get(4)?,
                    progress: r.get(5)?,
                    created_at: r.get(6)?,
                    updated_at: r.get(7)?,
                })
            })
            .map_err(err)?
            .collect::<Result<_, _>>()
            .map_err(err)?;

        let mut q = db
            .prepare(
                "SELECT cfi, name, section, label, excerpt, progress, created_at, updated_at
                 FROM bookmarks WHERE book_id = ?1 ORDER BY created_at",
            )
            .map_err(err)?;
        book.bookmarks = q
            .query_map([&id], |r| {
                Ok(BookmarkState {
                    cfi: r.get(0)?,
                    name: r.get(1)?,
                    section: r.get(2)?,
                    label: r.get(3)?,
                    excerpt: r.get(4)?,
                    progress: r.get(5)?,
                    created_at: r.get(6)?,
                    updated_at: r.get(7)?,
                })
            })
            .map_err(err)?
            .collect::<Result<_, _>>()
            .map_err(err)?;

        let mut q = db
            .prepare("SELECT kind, cfi, deleted_at FROM tombstones WHERE book_id = ?1")
            .map_err(err)?;
        book.tombstones = q
            .query_map([&id], |r| Ok(Tombstone { kind: r.get(0)?, cfi: r.get(1)?, deleted_at: r.get(2)? }))
            .map_err(err)?
            .collect::<Result<_, _>>()
            .map_err(err)?;

        if book.progress.is_some() || !book.highlights.is_empty() || !book.bookmarks.is_empty() || !book.tombstones.is_empty()
        {
            books.insert(id, book);
        }
    }
    Ok(SyncState { version: 1, books })
}

/// Write the merged state into the database. Books this device doesn't have are skipped
/// (they stay in the document, and arrive when the book is imported here).
/// Returns how many books changed.
fn apply(db: &mut Connection, local: &SyncState, merged: &SyncState) -> Result<usize, String> {
    let tx = db.transaction().map_err(err)?;
    let mut changed = 0;
    for (id, book) in &merged.books {
        if local.books.get(id) == Some(book) {
            continue;
        }
        let known: bool = tx
            .query_row("SELECT 1 FROM books WHERE id = ?1", [id], |_| Ok(true))
            .optional()
            .map_err(err)?
            .is_some();
        if !known {
            continue;
        }
        changed += 1;

        if let Some(p) = &book.progress {
            tx.execute(
                "UPDATE books SET location = ?2, progress = ?3, page = ?4, total_pages = ?5, last_read_at = ?6
                 WHERE id = ?1",
                params![id, p.location, p.progress, p.page, p.total_pages, p.last_read_at],
            )
            .map_err(err)?;
        }

        tx.execute("DELETE FROM highlights WHERE book_id = ?1", [id]).map_err(err)?;
        for h in &book.highlights {
            tx.execute(
                "INSERT INTO highlights (book_id, cfi, section, color, style, text, progress, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![id, h.cfi, h.section, h.color, h.style, h.text, h.progress, h.created_at, h.updated_at],
            )
            .map_err(err)?;
        }
        tx.execute("DELETE FROM bookmarks WHERE book_id = ?1", [id]).map_err(err)?;
        for m in &book.bookmarks {
            tx.execute(
                "INSERT INTO bookmarks (book_id, cfi, name, section, label, excerpt, progress, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![id, m.cfi, m.name, m.section, m.label, m.excerpt, m.progress, m.created_at, m.updated_at],
            )
            .map_err(err)?;
        }
        tx.execute("DELETE FROM tombstones WHERE book_id = ?1", [id]).map_err(err)?;
        for t in &book.tombstones {
            tx.execute(
                "INSERT INTO tombstones (book_id, kind, cfi, deleted_at) VALUES (?1, ?2, ?3, ?4)",
                params![id, t.kind, t.cfi, t.deleted_at],
            )
            .map_err(err)?;
        }
    }
    tx.commit().map_err(err)?;
    Ok(changed)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncReport {
    /// Books whose reading position or notes changed on this device.
    books_updated: usize,
    uploaded: bool,
    at: i64,
}

/// One full sync through `provider`.
async fn run(lib: &Library, provider: &dyn Provider) -> Result<SyncReport, String> {
    let local = {
        let db = lib.db.lock().map_err(err)?;
        read_local(&db)?
    };
    let remote = match provider.read().await? {
        Some(bytes) => serde_json::from_slice::<SyncState>(&bytes)
            // Never overwrite a file we can't read: it may come from a newer version of the app.
            .map_err(|e| format!("The synced file could not be read ({e}). Nothing was changed."))?,
        None => SyncState::default(),
    };
    let at = now();
    let merged = merge(&local, &remote, at);
    let books_updated = {
        let mut db = lib.db.lock().map_err(err)?;
        let n = apply(&mut db, &local, &merged)?;
        meta_set(&db, "sync.last", Some(&at.to_string()))?;
        n
    };
    let uploaded = merged != remote;
    if uploaded {
        provider.write(serde_json::to_vec(&merged).map_err(err)?).await?;
    }
    Ok(SyncReport { books_updated, uploaded, at })
}

// ----- commands ---------------------------------------------------------------

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncStatus {
    /// "folder", "gdrive" or none.
    provider: Option<String>,
    folder: Option<String>,
    /// The user's own Google client, if they use one.
    gdrive_client_id: Option<String>,
    /// Whether this build has a Google client of its own, so signing in needs no setup.
    gdrive_builtin: bool,
    last_sync: Option<i64>,
}

#[tauri::command]
pub async fn sync_status(lib: State<'_, Library>) -> Result<SyncStatus, String> {
    let db = lib.db.lock().map_err(err)?;
    Ok(SyncStatus {
        provider: meta_get(&db, "sync.provider"),
        folder: meta_get(&db, "sync.folder"),
        gdrive_client_id: meta_get(&db, "sync.gdrive.client_id"),
        gdrive_builtin: builtin_client().is_some(),
        last_sync: meta_get(&db, "sync.last").and_then(|s| s.parse().ok()),
    })
}

/// Sync through a folder (for example one that Dropbox, OneDrive or Syncthing keeps in step).
#[tauri::command]
pub async fn sync_use_folder(lib: State<'_, Library>, path: String) -> Result<(), String> {
    if !std::path::Path::new(&path).is_dir() {
        return Err("That folder does not exist".into());
    }
    let db = lib.db.lock().map_err(err)?;
    meta_set(&db, "sync.provider", Some("folder"))?;
    meta_set(&db, "sync.folder", Some(&path))?;
    meta_set(&db, "sync.last", None)
}

/// Sign in to Google in the browser and keep Drive as the sync target. With no client
/// given, the one built into the app is used.
#[tauri::command]
pub async fn sync_connect_gdrive(
    lib: State<'_, Library>,
    client_id: Option<String>,
    client_secret: Option<String>,
) -> Result<(), String> {
    let clean = |s: Option<String>| s.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
    let own = match (clean(client_id), clean(client_secret)) {
        (Some(id), Some(secret)) => Some((id, secret)),
        (None, None) => None,
        _ => return Err("Enter both the client ID and the client secret".into()),
    };
    let (id, secret) = match &own {
        Some(c) => c.clone(),
        None => builtin_client()
            .ok_or("This build has no Google client built in. Use your own client under Advanced.")?,
    };
    let refresh = gdrive::authorize(&id, &secret).await?;
    secret_set(REFRESH_TOKEN, &refresh)?;
    if own.is_some() {
        secret_set(CLIENT_SECRET, &secret)?;
    } else {
        secret_clear(CLIENT_SECRET);
    }
    let db = lib.db.lock().map_err(err)?;
    meta_set(&db, "sync.provider", Some("gdrive"))?;
    meta_set(&db, "sync.gdrive.client_id", own.as_ref().map(|(id, _)| id.as_str()))?;
    meta_set(&db, "sync.last", None)
}

/// Stop waiting for the browser during a Google sign-in.
#[tauri::command]
pub fn sync_cancel_sign_in() {
    gdrive::cancel_sign_in();
}

/// Stop syncing. The data already on this device and in the cloud is left alone.
#[tauri::command]
pub async fn sync_disconnect(lib: State<'_, Library>) -> Result<(), String> {
    secret_clear(REFRESH_TOKEN);
    secret_clear(CLIENT_SECRET);
    let db = lib.db.lock().map_err(err)?;
    for key in ["sync.provider", "sync.folder", "sync.gdrive.client_id", "sync.last"] {
        meta_set(&db, key, None)?;
    }
    Ok(())
}

static RUNNING: AtomicBool = AtomicBool::new(false);

struct Running;
impl Drop for Running {
    fn drop(&mut self) {
        RUNNING.store(false, Ordering::SeqCst);
    }
}

#[tauri::command]
pub async fn sync_now(lib: State<'_, Library>) -> Result<SyncReport, String> {
    if RUNNING.swap(true, Ordering::SeqCst) {
        return Err("A sync is already running".into());
    }
    let _running = Running;
    let provider = provider(&lib)?;
    run(&lib, provider.as_ref()).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Mutex;

    /// A provider that keeps the document in memory.
    #[derive(Default)]
    struct Memory(Mutex<Option<Vec<u8>>>);

    #[async_trait]
    impl Provider for Memory {
        async fn read(&self) -> Result<Option<Vec<u8>>, String> {
            Ok(self.0.lock().unwrap().clone())
        }
        async fn write(&self, data: Vec<u8>) -> Result<(), String> {
            *self.0.lock().unwrap() = Some(data);
            Ok(())
        }
    }

    fn device(name: &str) -> Library {
        let root = std::env::temp_dir().join(format!("readahead-sync-test-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        Library::open(root).unwrap()
    }

    fn add_book(lib: &Library, id: &str) {
        lib.db
            .lock()
            .unwrap()
            .execute(
                "INSERT INTO books (id, title, format, added_at) VALUES (?1, 'T', 'epub', 1)",
                [id],
            )
            .unwrap();
    }

    fn highlights(lib: &Library, id: &str) -> Vec<String> {
        let db = lib.db.lock().unwrap();
        let mut q = db.prepare("SELECT cfi FROM highlights WHERE book_id = ?1 ORDER BY cfi").unwrap();
        q.query_map([id], |r| r.get(0)).unwrap().map(|r| r.unwrap()).collect()
    }

    fn block_on<F: std::future::Future>(f: F) -> F::Output {
        tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap().block_on(f)
    }

    #[test]
    fn two_devices_converge_and_deletions_travel() {
        let (a, b, cloud) = (device("a"), device("b"), Memory::default());
        add_book(&a, "book");
        add_book(&b, "book");
        let save = |lib: &Library, cfi: &str| {
            lib.db
                .lock()
                .unwrap()
                .execute(
                    "INSERT INTO highlights (book_id, cfi, section, color, style, text, created_at, updated_at)
                     VALUES ('book', ?1, 0, 'yellow', 'highlight', 't', ?2, ?2)",
                    params![cfi, now()],
                )
                .unwrap();
        };

        save(&a, "one");
        save(&b, "two");
        block_on(async {
            run(&a, &cloud).await.unwrap();
            run(&b, &cloud).await.unwrap();
            run(&a, &cloud).await.unwrap();
        });
        assert_eq!(highlights(&a, "book"), ["one", "two"]);
        assert_eq!(highlights(&b, "book"), ["one", "two"]);

        // Delete on A (as the app does: remove the row, leave a tombstone), sync both.
        {
            let db = a.db.lock().unwrap();
            db.execute("DELETE FROM highlights WHERE cfi = 'one'", []).unwrap();
            db.execute(
                "INSERT INTO tombstones (book_id, kind, cfi, deleted_at) VALUES ('book', 'highlight', 'one', ?1)",
                [now() + 1000],
            )
            .unwrap();
        }
        block_on(async {
            run(&a, &cloud).await.unwrap();
            run(&b, &cloud).await.unwrap();
        });
        assert_eq!(highlights(&b, "book"), ["two"]);

        // A second sync with nothing new uploads nothing.
        let report = block_on(run(&b, &cloud)).unwrap();
        assert!(!report.uploaded);
    }

    #[test]
    fn an_unreadable_remote_file_is_never_overwritten() {
        let (a, cloud) = (device("c"), Memory::default());
        *cloud.0.lock().unwrap() = Some(b"not json".to_vec());
        assert!(block_on(run(&a, &cloud)).is_err());
        assert_eq!(cloud.0.lock().unwrap().as_deref(), Some(&b"not json"[..]));
    }
}
