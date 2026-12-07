//! Online catalogs (OPDS). The webview cannot read them itself (catalogs send no CORS headers), so Rust fetches them,
//! and downloads their books straight into the library.

use std::time::Duration;

use reqwest::header::ACCEPT;
use rusqlite::{params, Connection};
use serde::Serialize;
use tauri::State;

use crate::library::{chain, err, now, sniff_format, ImportResult, Library, SUPPORTED};

const MAX_FEED: usize = 8 * 1024 * 1024;
const MAX_BOOK: usize = 400 * 1024 * 1024;

#[derive(Serialize)]
pub struct Page {
    /// Where it was read from after any redirects: links in it are relative to this.
    url: String,
    body: String,
}

async fn get(url: &str, accept: &str, limit: usize) -> Result<(String, Vec<u8>), String> {
    let url = reqwest::Url::parse(url).map_err(|_| "That is not a web address")?;
    if !matches!(url.scheme(), "http" | "https") {
        return Err("Catalog addresses start with http:// or https://".into());
    }
    let client = reqwest::Client::builder()
        .user_agent(concat!("Readahead/", env!("CARGO_PKG_VERSION")))
        .connect_timeout(Duration::from_secs(20))
        .read_timeout(Duration::from_secs(60))
        .build()
        .map_err(|e| chain(&e))?;
    let mut response = client
        .get(url)
        .header(ACCEPT, accept)
        .send()
        .await
        .map_err(|e| format!("Could not reach the catalog: {}", chain(&e)))?;
    let status = response.status();
    if matches!(status.as_u16(), 401 | 403) {
        return Err("The catalog refused access (it may need an account)".into());
    }
    if !status.is_success() {
        return Err(format!("The catalog answered with an error ({status})"));
    }
    let end = response.url().to_string();
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|e| format!("The download stopped: {}", chain(&e)))? {
        if body.len() + chunk.len() > limit {
            return Err("That is too large to download".into());
        }
        body.extend_from_slice(&chunk);
    }
    Ok((end, body))
}

#[tauri::command]
pub async fn opds_fetch(url: String) -> Result<Page, String> {
    let accept = "application/atom+xml;profile=opds-catalog, application/opds+json, application/xml;q=0.9, */*;q=0.5";
    let (url, body) = get(&url, accept, MAX_FEED).await?;
    Ok(Page { url, body: String::from_utf8_lossy(&body).into_owned() })
}

/// Download a book a catalog offers and add it to the library. `format` is what the catalog says it is.
#[tauri::command]
pub async fn opds_download(
    lib: State<'_, Library>,
    url: String,
    format: String,
    title: String,
) -> Result<ImportResult, String> {
    let (_, bytes) = get(&url, "*/*", MAX_BOOK).await?;
    let format = book_format(&bytes, &format)?;
    let title = title.trim();
    lib.add_book(&bytes, &format, if title.is_empty() { "Untitled" } else { title })
}

fn book_format(bytes: &[u8], said: &str) -> Result<String, String> {
    // A sign-in or "please wait" page in place of the book.
    let start = String::from_utf8_lossy(&bytes[..bytes.len().min(256)]).trim_start().to_lowercase();
    if bytes.is_empty() || start.starts_with("<!doctype html") || start.starts_with("<html") {
        return Err("The catalog sent a web page instead of the book".into());
    }
    if SUPPORTED.contains(&said) {
        return Ok(said.into());
    }
    sniff_format(bytes).map(str::to_string).ok_or_else(|| "That is not a book this app can read".into())
}

/// A catalog the reader added.
#[derive(Serialize)]
pub struct Catalog {
    url: String,
    name: String,
}

fn saved(db: &Connection) -> rusqlite::Result<Vec<Catalog>> {
    let mut q = db.prepare("SELECT url, name FROM catalogs WHERE removed = 0 ORDER BY lower(name), url")?;
    let rows = q.query_map([], |r| Ok(Catalog { url: r.get(0)?, name: r.get(1)? }))?.collect();
    rows
}

/// Add, rename or (with `removed`) drop one. The change time is always later than the one it replaces, so that it
/// wins when synced.
fn save(db: &Connection, url: &str, name: &str, removed: bool) -> rusqlite::Result<()> {
    db.execute(
        "INSERT INTO catalogs (url, name, removed, updated_at) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(url) DO UPDATE SET name = excluded.name, removed = excluded.removed,
             updated_at = MAX(excluded.updated_at, updated_at + 1)",
        params![url, name, removed, now()],
    )?;
    Ok(())
}

#[tauri::command]
pub async fn list_catalogs(lib: State<'_, Library>) -> Result<Vec<Catalog>, String> {
    saved(&*lib.db.lock().map_err(err)?).map_err(err)
}

#[tauri::command]
pub async fn add_catalog(lib: State<'_, Library>, url: String, name: String) -> Result<(), String> {
    save(&*lib.db.lock().map_err(err)?, &url, &name, false).map_err(err)
}

#[tauri::command]
pub async fn remove_catalog(lib: State<'_, Library>, url: String) -> Result<(), String> {
    save(&*lib.db.lock().map_err(err)?, &url, "", true).map_err(err)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn web_pages_are_not_taken_for_books() {
        assert!(book_format(b"\n<!DOCTYPE html><html>", "epub").is_err());
        assert!(book_format(b"", "epub").is_err());
        assert_eq!(book_format(b"%PDF-1.7", "pdf").unwrap(), "pdf");
        assert_eq!(book_format(b"%PDF-1.7", "").unwrap(), "pdf");
    }
}
