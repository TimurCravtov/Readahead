//! Books the computer asks the app to open ("Open with", a double click). Android's come in through MainActivity.kt.

use std::path::Path;
use std::sync::Mutex;

use tauri::{AppHandle, Emitter, Manager, State};

/// Files waiting for the page to take them.
#[derive(Default)]
pub struct Opened(pub Mutex<Vec<String>>);

/// The files among a program's arguments, made whole against the folder it was started in.
pub fn files_in(args: impl IntoIterator<Item = String>, cwd: &Path) -> Vec<String> {
    args.into_iter()
        .skip(1)
        .filter(|a| !a.starts_with('-'))
        .map(|a| cwd.join(a))
        .filter(|p| p.is_file())
        .map(|p| p.to_string_lossy().into_owned())
        .collect()
}

/// A second start of the app: hand its files to the one already running, and bring that forward.
#[cfg(desktop)]
pub fn started_again(app: &AppHandle, args: Vec<String>, cwd: String) {
    if let (Some(opened), files) = (app.try_state::<Opened>(), files_in(args, Path::new(&cwd))) {
        if !files.is_empty() {
            if let Ok(mut waiting) = opened.0.lock() {
                waiting.extend(files);
            }
            let _ = app.emit("open-files", ());
        }
    }
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

#[tauri::command]
pub fn take_opened_files(opened: State<'_, Opened>) -> Vec<String> {
    opened.0.lock().map(|mut waiting| std::mem::take(&mut *waiting)).unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_existing_files_are_taken_from_the_arguments() {
        let dir = std::env::temp_dir();
        let name = format!("readahead-open-{}.epub", std::process::id());
        std::fs::write(dir.join(&name), "x").unwrap();
        let args = ["readahead.exe", "--flag", name.as_str(), "missing.epub"].map(String::from);
        assert_eq!(files_in(args, &dir), vec![dir.join(&name).to_string_lossy().into_owned()]);
        std::fs::remove_file(dir.join(&name)).unwrap();
    }
}
