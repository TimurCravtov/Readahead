use tauri::Manager;
#[tauri::command]
pub fn ci_say(text: String) {
    use std::io::Write;
    println!("CI {text}");
    let _ = std::io::stdout().flush();
    if let Ok(path) = std::env::var("CI_LOG") {
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(path) {
            let _ = writeln!(f, "CI {text}");
        }
    }
}
#[tauri::command]
pub fn ci_open(app: tauri::AppHandle, name: String, bytes: Vec<u8>) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let path = dir.join(name);
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    crate::opened::handed_over(&app, &[tauri::Url::from_file_path(&path).map_err(|_| "path")?]);
    Ok(())
}
#[tauri::command]
pub fn ci_rotate(window: tauri::WebviewWindow, mask: usize) -> Result<(), String> {
    #[cfg(target_os = "ios")]
    return window
        .with_webview(move |page| unsafe {
            let vc = page.view_controller().cast::<objc2_ui_kit::UIViewController>().as_ref().unwrap();
            let _: () = objc2::msg_send![vc, setSupportedInterfaceOrientations: mask];
            let _: () = objc2::msg_send![vc, setNeedsUpdateOfSupportedInterfaceOrientations];
        })
        .map_err(|e| e.to_string());
    #[cfg(not(target_os = "ios"))]
    {
        let _ = (window, mask);
        Ok(())
    }
}

#[tauri::command]
pub fn ci_insets(window: tauri::WebviewWindow) -> Result<(), String> {
    #[cfg(target_os = "ios")]
    return window
        .with_webview(|page| unsafe {
            use objc2::runtime::AnyObject;
            use objc2::{class, msg_send};
            let web = page.inner().cast::<AnyObject>().as_ref().unwrap();
            let window: *mut AnyObject = msg_send![web, window];
            let scene: *mut AnyObject = msg_send![window, windowScene];
            let way: isize = msg_send![scene, interfaceOrientation];
            let mut said = format!("NATIVE orientation={way}");
            for (name, view) in [("window", window as *const AnyObject), ("web", web as *const AnyObject)] {
                for key in ["safeAreaInsets", "frame"] {
                    let k = std::ffi::CString::new(key).unwrap();
                    let k: *mut AnyObject = msg_send![class!(NSString), stringWithUTF8String: k.as_ptr()];
                    let v: *mut AnyObject = msg_send![view, valueForKey: k];
                    let v: *mut AnyObject = msg_send![v, description];
                    let v: *const std::ffi::c_char = msg_send![v, UTF8String];
                    said += &format!(" {name}.{key}={}", std::ffi::CStr::from_ptr(v).to_string_lossy());
                }
            }
            ci_say(said);
        })
        .map_err(|e| e.to_string());
    #[cfg(not(target_os = "ios"))]
    {
        let _ = window;
        Ok(())
    }
}
