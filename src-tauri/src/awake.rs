//! Keeping the screen on while a book is read (the "Keep screen on" setting).
//! Only Windows is done here; Android does it in MainActivity.kt (`Screen`), other systems are not covered yet.

/// Ask for the display to stay on (`on`) or go back to the system's own timeout.
#[tauri::command]
pub fn keep_screen_on(on: bool) {
    #[cfg(windows)]
    windows::set(on);
    #[cfg(not(windows))]
    let _ = on;
}

#[cfg(windows)]
mod windows {
    use std::sync::{mpsc, Mutex, OnceLock};

    #[link(name = "kernel32")]
    extern "system" {
        fn SetThreadExecutionState(flags: u32) -> u32;
    }

    const CONTINUOUS: u32 = 0x8000_0000;
    const SYSTEM_REQUIRED: u32 = 0x0000_0001;
    const DISPLAY_REQUIRED: u32 = 0x0000_0002;

    /// The request belongs to the thread that made it and ends with that thread, so one thread of its own holds it.
    static HOLDER: OnceLock<Mutex<mpsc::Sender<bool>>> = OnceLock::new();

    pub fn set(on: bool) {
        let holder = HOLDER.get_or_init(|| {
            let (tx, rx) = mpsc::channel::<bool>();
            std::thread::spawn(move || {
                for on in rx {
                    let flags = if on { CONTINUOUS | DISPLAY_REQUIRED | SYSTEM_REQUIRED } else { CONTINUOUS };
                    // SAFETY: a plain call into Windows with a valid combination of flags.
                    unsafe { SetThreadExecutionState(flags) };
                }
            });
            Mutex::new(tx)
        });
        if let Ok(tx) = holder.lock() {
            let _ = tx.send(on);
        }
    }
}
