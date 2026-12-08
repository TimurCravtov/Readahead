//! Google Drive as a sync target.
//!
//! The document and the book files are kept in a "Readahead" folder in My Drive.
//! The `drive.file` scope only covers files the app created itself, so Readahead
//! can see nothing else in the account. The files are visible (and count towards
//! the storage), so they can be browsed or backed up; if the folder is deleted or
//! renamed, the next sync simply uploads everything into a new one.
//!
//! Signing in uses the installed-app OAuth flow: the system browser opens Google's
//! consent page, which sends the result back to a one-shot server on 127.0.0.1,
//! protected with PKCE. The OAuth client (ID and secret) is the user's own, made
//! in their Google Cloud project; for a desktop client Google does not treat the
//! secret as confidential, but it is kept in the credential store all the same.

use super::{Provider, FILE_NAME};
use crate::library::{chain, err};
use async_trait::async_trait;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use rand::{distr::Alphanumeric, Rng};
use reqwest::{Client, Url};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    time::{Duration, Instant},
};
use tauri_plugin_opener::OpenerExt;
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpListener,
    time::timeout,
};

const AUTH_URL: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL: &str = "https://oauth2.googleapis.com/token";
const FILES_URL: &str = "https://www.googleapis.com/drive/v3/files";
const UPLOAD_URL: &str = "https://www.googleapis.com/upload/drive/v3/files";
const SCOPE: &str = "https://www.googleapis.com/auth/drive.file";
// A test build syncs through a folder of its own, so nothing tried in it (a deleted book above all) reaches the real
// library.
const FOLDER_NAME: &str = if cfg!(debug_assertions) { "Readahead Dev" } else { "Readahead" };
const FOLDER_MIME: &str = "application/vnd.google-apps.folder";
/// How long a sign-in may wait for the person: Google's page and, on a phone, coming back to the app. When Google
/// refuses the sign-in on its own page (an app in testing, say) it never comes back here, so the wait must end. The
/// sign-in button counts down the same time (`SIGN_IN_MS` in src/lib/sync.svelte.ts), and on a phone Android ends the
/// service that keeps the app reachable after about as long (SignInService.kt).
const SIGN_IN_TIMEOUT: Duration = Duration::from_secs(180);
/// Trading the code for a token once the person is done, which normally takes well under a second.
const EXCHANGE_TIMEOUT: Duration = Duration::from_secs(30);

/// Set by the Cancel button to stop waiting for the browser.
static CANCEL: AtomicBool = AtomicBool::new(false);

pub fn cancel_sign_in() {
    CANCEL.store(true, Ordering::SeqCst);
}

/// Whether the app is in front. Android (15 and later) blocks all network use, name lookups included, of an app in
/// the background, and during the sign-in a phone shows Google's page in a browser tab on top of the app.
#[cfg(mobile)]
static IN_FRONT: AtomicBool = AtomicBool::new(true);

/// Told by the app's event loop when Android pauses or resumes the activity.
#[cfg(mobile)]
pub fn set_in_front(in_front: bool) {
    IN_FRONT.store(in_front, Ordering::SeqCst);
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: String,
    refresh_token: Option<String>,
}

fn random(n: usize) -> String {
    rand::rng().sample_iter(Alphanumeric).take(n).map(char::from).collect()
}

fn http() -> Client {
    Client::builder().timeout(Duration::from_secs(60)).build().expect("HTTP client")
}

/// Explain a failed Google response in a sentence a person can act on.
async fn failure(what: &str, res: reqwest::Response) -> String {
    let status = res.status();
    let body = res.text().await.unwrap_or_default();
    let reason = serde_json::from_str::<serde_json::Value>(&body)
        .ok()
        .and_then(|v| {
            v["error_description"]
                .as_str()
                .or_else(|| v["error"]["message"].as_str())
                .or_else(|| v["error"].as_str())
                .map(str::to_string)
        })
        .unwrap_or_default();
    if body.contains("invalid_grant") || body.contains("insufficientPermissions") || body.contains("ACCESS_TOKEN_SCOPE_INSUFFICIENT") {
        return "Google no longer accepts this sign-in (or it lacks the permission to use your Drive folder). Disconnect and connect again.".into();
    }
    format!("{what} failed ({status}){}", if reason.is_empty() { String::new() } else { format!(": {reason}") })
}

/// Run the browser sign-in and return a refresh token.
pub async fn authorize(app: &tauri::AppHandle, client_id: &str, client_secret: &str) -> Result<String, String> {
    let deadline = Instant::now() + SIGN_IN_TIMEOUT;
    let verifier = random(64);
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let state = random(24);

    let listener = TcpListener::bind("127.0.0.1:0").await.map_err(err)?;
    let redirect = format!("http://127.0.0.1:{}", listener.local_addr().map_err(err)?.port());

    let url = Url::parse_with_params(
        AUTH_URL,
        [
            ("client_id", client_id),
            ("redirect_uri", &redirect),
            ("response_type", "code"),
            ("scope", SCOPE),
            ("code_challenge", &challenge),
            ("code_challenge_method", "S256"),
            ("state", &state),
            // Ask for a refresh token every time, even if this app was authorised before.
            ("access_type", "offline"),
            ("prompt", "consent"),
        ],
    )
    .map_err(err)?;
    CANCEL.store(false, Ordering::SeqCst);
    open_sign_in_page(app, url.as_str())?;

    // On a phone, the redirect sends the browser on to this link, which opens the app again (closing the tab), so
    // the app is in front, and allowed on the network, when it trades the code for a token.
    #[cfg(mobile)]
    let back_to_app = Some(format!("intent://signed-in#Intent;scheme=readahead;package={};end", app.config().identifier));
    #[cfg(not(mobile))]
    let back_to_app: Option<String> = None;
    let code = wait_for_code(&listener, &state, back_to_app.as_deref(), deadline).await?;
    // The browser opens the app as it leaves; a few seconds for that even if Google took up all the time.
    #[cfg(mobile)]
    wait_until_in_front(deadline.max(Instant::now() + Duration::from_secs(10))).await?;

    let exchange = async {
        let mut attempt = 0;
        loop {
            attempt += 1;
            let sent = http()
                .post(TOKEN_URL)
                .form(&[
                    ("code", code.as_str()),
                    ("client_id", client_id),
                    ("client_secret", client_secret),
                    ("redirect_uri", &redirect),
                    ("grant_type", "authorization_code"),
                    ("code_verifier", &verifier),
                ])
                .send()
                .await;
            match sent {
                Ok(res) => break Ok(res),
                // Android lifts the block a moment after the app comes back; give that moment, not more.
                Err(e) if cfg!(mobile) && e.is_connect() && attempt < 3 => tokio::time::sleep(Duration::from_secs(1)).await,
                Err(e) => break Err(format!("Could not reach Google: {}", chain(&e))),
            }
        }
    };
    let res = timeout(EXCHANGE_TIMEOUT, exchange)
        .await
        .map_err(|_| "Google did not answer in time. Check the internet connection and try again.".to_string())??;
    if !res.status().is_success() {
        return Err(failure("Signing in", res).await);
    }
    let token: TokenResponse = res.json().await.map_err(err)?;
    token
        .refresh_token
        .ok_or_else(|| "Google did not return a refresh token. Remove the app's access in your Google account and try again.".into())
}

/// Show Google's sign-in page. On a computer that is the default browser. On a phone it is a
/// Chrome Custom Tab on top of the app (the activity opens it): with the browser as a separate
/// app, Android freezes this one in the background and it could not answer the redirect.
fn open_sign_in_page(app: &tauri::AppHandle, url: &str) -> Result<(), String> {
    #[cfg(mobile)]
    {
        use tauri::Emitter;
        app.emit("open-sign-in-page", url).map_err(err)
    }
    #[cfg(not(mobile))]
    {
        app.opener().open_url(url, None::<&str>).map_err(|e| format!("Could not open the browser: {e}"))
    }
}

/// Wait until the app is back in front (see `IN_FRONT`), until `deadline`.
#[cfg(mobile)]
async fn wait_until_in_front(deadline: Instant) -> Result<(), String> {
    while !IN_FRONT.load(Ordering::SeqCst) {
        if CANCEL.swap(false, Ordering::SeqCst) {
            return Err("Sign-in cancelled.".into());
        }
        if Instant::now() >= deadline {
            return Err("Signed in, but Readahead was not opened again to finish. Close the browser tab and try again.".into());
        }
        tokio::time::sleep(Duration::from_millis(200)).await;
    }
    Ok(())
}

/// Serve the browser's redirect and return the authorisation code from it. With `back_to_app` (a phone) a successful
/// redirect is answered by sending the browser on to that link, which opens the app; otherwise with a page to read.
async fn wait_for_code(listener: &TcpListener, state: &str, back_to_app: Option<&str>, deadline: Instant) -> Result<String, String> {
    loop {
        // Wake every half second to notice a cancel or the deadline.
        let accepted = timeout(Duration::from_millis(500), listener.accept()).await;
        if CANCEL.swap(false, Ordering::SeqCst) {
            return Err("Sign-in cancelled.".into());
        }
        if Instant::now() >= deadline {
            return Err(format!(
                "Sign-in timed out after {} minutes. Try again; if Google showed an error page instead, that needs fixing first.",
                SIGN_IN_TIMEOUT.as_secs() / 60
            ));
        }
        let Ok(accepted) = accepted else { continue };
        let (mut socket, _) = accepted.map_err(err)?;
        let mut buf = vec![0u8; 8192];
        // Browsers open spare connections that never send anything. Do not wait on one: drop it
        // and go on to accept the connection that carries the real request.
        let n = match timeout(Duration::from_secs(1), socket.read(&mut buf)).await {
            Ok(Ok(n)) if n > 0 => n,
            _ => continue,
        };
        let request = String::from_utf8_lossy(&buf[..n]);
        // "GET /?code=...&state=... HTTP/1.1"
        let path = request.lines().next().and_then(|l| l.split_whitespace().nth(1)).unwrap_or("/");
        let params: Vec<(String, String)> = Url::parse(&format!("http://127.0.0.1{path}"))
            .map(|u| u.query_pairs().map(|(k, v)| (k.into_owned(), v.into_owned())).collect())
            .unwrap_or_default();
        let get = |k: &str| params.iter().find(|(key, _)| key == k).map(|(_, v)| v.clone());

        // Browsers also ask for /favicon.ico and the like; those carry neither.
        if get("code").is_none() && get("error").is_none() {
            let _ = socket.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").await;
            continue;
        }
        let result = if get("state").as_deref() != Some(state) {
            Err("The sign-in response did not match the request. Try again.".to_string())
        } else if let Some(e) = get("error") {
            Err(if e == "access_denied" { "Access was not granted.".into() } else { format!("Google refused: {e}") })
        } else {
            Ok(get("code").unwrap_or_default())
        };
        if let (Ok(_), Some(link)) = (&result, back_to_app) {
            let reply = format!("HTTP/1.1 302 Found\r\nLocation: {link}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
            let _ = socket.write_all(reply.as_bytes()).await;
            return result;
        }
        let message = if result.is_ok() { "Signed in. You can close this tab and go back to Readahead." } else { "Signing in did not work. You can close this tab." };
        let body = format!(
            "<!doctype html><meta charset=utf-8><title>Readahead</title>\
             <body style=\"font:16px system-ui;margin:4rem auto;max-width:28rem\"><p>{message}</p>"
        );
        let _ = socket
            .write_all(
                format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                    body.len()
                )
                .as_bytes(),
            )
            .await;
        return result;
    }
}

/// Book files can be large: give their transfers far longer than small requests.
const BLOB_TIMEOUT: Duration = Duration::from_secs(30 * 60);

pub struct Drive {
    client_id: String,
    client_secret: String,
    refresh_token: String,
    http: Client,
    /// Access token for this sync (they last an hour; a sync is one Drive object).
    token: Mutex<Option<String>>,
    /// File ids by name, from the last listing.
    ids: Mutex<HashMap<String, String>>,
    /// The id of the "Readahead" folder, once found or created.
    folder: Mutex<Option<String>>,
}

impl Drive {
    pub fn new(client_id: String, client_secret: String, refresh_token: String) -> Self {
        Self {
            client_id,
            client_secret,
            refresh_token,
            http: http(),
            token: Mutex::new(None),
            ids: Mutex::new(HashMap::new()),
            folder: Mutex::new(None),
        }
    }

    async fn access_token(&self) -> Result<String, String> {
        if let Some(t) = self.token.lock().map_err(err)?.clone() {
            return Ok(t);
        }
        let res = self
            .http
            .post(TOKEN_URL)
            .form(&[
                ("client_id", self.client_id.as_str()),
                ("client_secret", &self.client_secret),
                ("refresh_token", &self.refresh_token),
                ("grant_type", "refresh_token"),
            ])
            .send()
            .await
            .map_err(|e| format!("Could not reach Google: {}", chain(&e)))?;
        if !res.status().is_success() {
            return Err(failure("Signing in to Google", res).await);
        }
        let token = res.json::<TokenResponse>().await.map_err(err)?.access_token;
        *self.token.lock().map_err(err)? = Some(token.clone());
        Ok(token)
    }

    /// The "Readahead" folder: found if the app made it earlier, created if `create`.
    async fn folder_id(&self, create: bool) -> Result<Option<String>, String> {
        if let Some(id) = self.folder.lock().map_err(err)?.clone() {
            return Ok(Some(id));
        }
        let token = self.access_token().await?;
        let res = self
            .http
            .get(FILES_URL)
            .bearer_auth(&token)
            .query(&[
                ("q", format!("name = '{FOLDER_NAME}' and mimeType = '{FOLDER_MIME}' and trashed = false")),
                ("fields", "files(id)".to_string()),
                ("orderBy", "createdTime".to_string()),
                ("pageSize", "1".to_string()),
            ])
            .send()
            .await
            .map_err(|e| format!("Could not reach Google Drive: {}", chain(&e)))?;
        if !res.status().is_success() {
            return Err(failure("Looking for the Readahead folder", res).await);
        }
        let v: serde_json::Value = res.json().await.map_err(err)?;
        let mut id = v["files"][0]["id"].as_str().map(str::to_string);
        if id.is_none() && create {
            let res = self
                .http
                .post(FILES_URL)
                .bearer_auth(&token)
                .json(&serde_json::json!({ "name": FOLDER_NAME, "mimeType": FOLDER_MIME }))
                .send()
                .await
                .map_err(|e| format!("Could not reach Google Drive: {}", chain(&e)))?;
            if !res.status().is_success() {
                return Err(failure("Creating the Readahead folder", res).await);
            }
            let v: serde_json::Value = res.json().await.map_err(err)?;
            id = v["id"].as_str().map(str::to_string);
        }
        *self.folder.lock().map_err(err)? = id.clone();
        Ok(id)
    }

    /// Every file in the Readahead folder, as (name, id).
    async fn list(&self) -> Result<Vec<(String, String)>, String> {
        let Some(folder) = self.folder_id(false).await? else {
            self.ids.lock().map_err(err)?.clear();
            return Ok(vec![]);
        };
        let token = self.access_token().await?;
        let mut out = vec![];
        let mut page: Option<String> = None;
        loop {
            let mut query = vec![
                ("q", format!("'{folder}' in parents and trashed = false")),
                ("fields", "nextPageToken, files(id, name)".to_string()),
                ("pageSize", "1000".to_string()),
            ];
            if let Some(p) = &page {
                query.push(("pageToken", p.clone()));
            }
            let res = self
                .http
                .get(FILES_URL)
                .bearer_auth(&token)
                .query(&query)
                .send()
                .await
                .map_err(|e| format!("Could not reach Google Drive: {}", chain(&e)))?;
            if !res.status().is_success() {
                return Err(failure("Listing the synced files", res).await);
            }
            let v: serde_json::Value = res.json().await.map_err(err)?;
            for f in v["files"].as_array().into_iter().flatten() {
                if let (Some(name), Some(id)) = (f["name"].as_str(), f["id"].as_str()) {
                    out.push((name.to_string(), id.to_string()));
                }
            }
            match v["nextPageToken"].as_str() {
                Some(p) => page = Some(p.to_string()),
                None => break,
            }
        }
        let mut ids = self.ids.lock().map_err(err)?;
        ids.clear();
        ids.extend(out.iter().cloned());
        Ok(out)
    }

    /// The id of a file, listing the folder if it isn't known yet.
    async fn id_of(&self, name: &str) -> Result<Option<String>, String> {
        if let Some(id) = self.ids.lock().map_err(err)?.get(name) {
            return Ok(Some(id.clone()));
        }
        Ok(self.list().await?.into_iter().find(|(n, _)| n == name).map(|(_, id)| id))
    }

    async fn download(&self, name: &str) -> Result<Option<Vec<u8>>, String> {
        let Some(id) = self.id_of(name).await? else { return Ok(None) };
        let res = self
            .http
            .get(format!("{FILES_URL}/{id}"))
            .bearer_auth(self.access_token().await?)
            .query(&[("alt", "media")])
            .timeout(BLOB_TIMEOUT)
            .send()
            .await
            .map_err(|e| format!("Could not reach Google Drive: {}", chain(&e)))?;
        if !res.status().is_success() {
            return Err(failure(&format!("Downloading {name}"), res).await);
        }
        Ok(Some(res.bytes().await.map_err(err)?.to_vec()))
    }

    /// Create or replace a file. A resumable upload works for any size (a plain
    /// multipart upload is limited to 5 MB): one request opens it, one sends the bytes.
    async fn upload(&self, name: &str, mime: &str, data: Vec<u8>) -> Result<(), String> {
        let token = self.access_token().await?;
        let start = match self.id_of(name).await? {
            Some(id) => self.http.patch(format!("{UPLOAD_URL}/{id}")).json(&serde_json::json!({})),
            None => {
                let folder = self.folder_id(true).await?.ok_or("Could not create the Readahead folder")?;
                self.http.post(UPLOAD_URL).json(&serde_json::json!({ "name": name, "parents": [folder] }))
            }
        };
        let res = start
            .bearer_auth(&token)
            .query(&[("uploadType", "resumable")])
            .header("X-Upload-Content-Type", mime)
            .header("X-Upload-Content-Length", data.len())
            .send()
            .await
            .map_err(|e| format!("Could not reach Google Drive: {}", chain(&e)))?;
        if !res.status().is_success() {
            return Err(failure(&format!("Uploading {name}"), res).await);
        }
        let session = res
            .headers()
            .get("location")
            .and_then(|v| v.to_str().ok())
            .ok_or("Google Drive did not start the upload")?
            .to_string();
        let res = self
            .http
            .put(session)
            .bearer_auth(&token)
            .header("Content-Type", mime)
            .body(data)
            .timeout(BLOB_TIMEOUT)
            .send()
            .await
            .map_err(|e| format!("Could not upload {name}: {}", chain(&e)))?;
        if !res.status().is_success() {
            return Err(failure(&format!("Uploading {name}"), res).await);
        }
        if let Some(id) = res.json::<serde_json::Value>().await.ok().and_then(|v| v["id"].as_str().map(str::to_string)) {
            self.ids.lock().map_err(err)?.insert(name.to_string(), id);
        }
        Ok(())
    }
}

/// A content type from the file name, so Drive can preview what it can.
fn mime_of(name: &str) -> &'static str {
    match name.rsplit('.').next().unwrap_or("") {
        "epub" => "application/epub+zip",
        "pdf" => "application/pdf",
        "txt" => "text/plain",
        "csv" => "text/csv",
        "docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "pptx" => "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "xlsx" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "md" | "markdown" => "text/markdown",
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "svg" => "image/svg+xml",
        "cbz" | "fbz" => "application/zip",
        _ => "application/octet-stream",
    }
}

#[async_trait]
impl Provider for Drive {
    async fn read(&self) -> Result<Option<Vec<u8>>, String> {
        self.download(FILE_NAME).await
    }

    async fn write(&self, data: Vec<u8>) -> Result<(), String> {
        self.upload(FILE_NAME, "application/json", data).await
    }

    async fn list_blobs(&self) -> Result<Vec<String>, String> {
        Ok(self.list().await?.into_iter().map(|(n, _)| n).filter(|n| n != FILE_NAME).collect())
    }

    async fn read_blob(&self, name: &str) -> Result<Vec<u8>, String> {
        self.download(name).await?.ok_or_else(|| format!("{name} is not in Google Drive"))
    }

    async fn write_blob(&self, name: &str, data: Vec<u8>) -> Result<(), String> {
        self.upload(name, mime_of(name), data).await
    }

    async fn delete_blob(&self, name: &str) -> Result<(), String> {
        let Some(id) = self.id_of(name).await? else { return Ok(()) };
        let res = self
            .http
            .delete(format!("{FILES_URL}/{id}"))
            .bearer_auth(self.access_token().await?)
            .send()
            .await
            .map_err(|e| format!("Could not reach Google Drive: {}", chain(&e)))?;
        if !res.status().is_success() && res.status() != reqwest::StatusCode::NOT_FOUND {
            return Err(failure(&format!("Deleting {name}"), res).await);
        }
        self.ids.lock().map_err(err)?.remove(name);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};

    /// Browsers open a spare connection that stays silent; the redirect arrives on another.
    #[test]
    fn redirect_is_served_even_after_an_idle_connection() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
            let addr = listener.local_addr().unwrap();
            let client = std::thread::spawn(move || {
                let _idle = std::net::TcpStream::connect(addr).unwrap();
                let mut real = std::net::TcpStream::connect(addr).unwrap();
                real.write_all(b"GET /?code=abc&state=xyz HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n").unwrap();
                let mut reply = String::new();
                real.read_to_string(&mut reply).unwrap();
                reply
            });
            let code = wait_for_code(&listener, "xyz", None, Instant::now() + SIGN_IN_TIMEOUT).await;
            assert_eq!(code.as_deref(), Ok("abc"));
            assert!(client.join().unwrap().contains("Signed in"));
        });
    }

    /// Google never sends the browser back (it refused on its own page): the sign-in gives up at its deadline.
    #[test]
    fn a_sign_in_that_never_comes_back_times_out() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
            let started = Instant::now();
            let code = wait_for_code(&listener, "xyz", None, started + Duration::from_millis(300)).await;
            assert!(code.unwrap_err().contains("timed out"));
            assert!(started.elapsed() < Duration::from_secs(2));
        });
    }

    /// On a phone the redirect sends the browser on to the app, with a well-formed HTTP reply.
    #[test]
    fn a_phone_is_sent_back_to_the_app() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
            let addr = listener.local_addr().unwrap();
            let client = std::thread::spawn(move || {
                let mut real = std::net::TcpStream::connect(addr).unwrap();
                real.write_all(b"GET /?code=abc&state=xyz HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n").unwrap();
                let mut reply = String::new();
                real.read_to_string(&mut reply).unwrap();
                reply
            });
            let link = "intent://signed-in#Intent;scheme=readahead;package=dev.readahead.app;end";
            let code = wait_for_code(&listener, "xyz", Some(link), Instant::now() + SIGN_IN_TIMEOUT).await;
            assert_eq!(code.as_deref(), Ok("abc"));
            assert_eq!(client.join().unwrap(), format!("HTTP/1.1 302 Found\r\nLocation: {link}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"));
        });
    }
}
