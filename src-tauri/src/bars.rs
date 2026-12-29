//! The iPhone's and iPad's own bars, which are out of the way while a book is read in full screen
//! (src/lib/platform/fullscreen.svelte.ts). Android does it in MainActivity.kt (`Screen`).

/// Show or hide the status bar, and with it the line at the bottom for going home, which then fades by itself.
#[tauri::command]
pub fn show_bars(window: tauri::WebviewWindow, show: bool) -> Result<(), String> {
    #[cfg(target_os = "ios")]
    {
        use objc2::runtime::NSObjectProtocol;
        use objc2::{msg_send, sel};
        use objc2_ui_kit::UIViewController;

        // Runs on the main thread, the only one that may touch the app's views.
        window
            .with_webview(move |page| {
                let Some(ours) = (unsafe { page.view_controller().cast::<UIViewController>().as_ref() }) else {
                    return;
                };
                // The window library's own class has these two, each telling the system at once.
                if ours.respondsToSelector(sel!(setPrefersStatusBarHidden:)) {
                    let _: () = unsafe { msg_send![ours, setPrefersStatusBarHidden: !show] };
                }
                if ours.respondsToSelector(sel!(setPrefersHomeIndicatorAutoHidden:)) {
                    let _: () = unsafe { msg_send![ours, setPrefersHomeIndicatorAutoHidden: !show] };
                }
            })
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "ios"))]
    {
        let _ = (window, show);
        Ok(())
    }
}
