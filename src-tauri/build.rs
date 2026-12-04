fn main() {
    // The Google client built into the app (see sync/gdrive.rs); rebuild when it changes.
    println!("cargo:rerun-if-env-changed=READAHEAD_GOOGLE_CLIENT_ID");
    println!("cargo:rerun-if-env-changed=READAHEAD_GOOGLE_CLIENT_SECRET");
    tauri_build::build()
}
