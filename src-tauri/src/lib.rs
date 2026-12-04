use tauri::ipc::Response;

/// Read a book file and hand the bytes to the webview as a raw binary
/// response (avoids serialising a large file as a JSON number array).
#[tauri::command]
fn read_book(path: String) -> Result<Response, String> {
    std::fs::read(&path)
        .map(Response::new)
        .map_err(|e| format!("Could not read {path}: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![read_book])
        .run(tauri::generate_context!())
        .expect("error while running Readiohead");
}
