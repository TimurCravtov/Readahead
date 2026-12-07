package dev.readahead.app

import android.app.Activity
import android.net.Uri
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.browser.customtabs.CustomTabsIntent

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  override fun onWebViewCreate(webView: WebView) {
    webView.addJavascriptInterface(Browser(this), "ReadaheadBrowser")
  }

  override fun onResume() {
    super.onResume()
    // Back in front (Google's page sends the browser here when it is done): the sign-in service is not needed now.
    SignInService.stop(this)
  }
}

/** Opens a web page as a Custom Tab on top of the app, so the app stays alive while it is shown. */
class Browser(private val activity: Activity) {
  @JavascriptInterface
  fun open(url: String) {
    if (!url.startsWith("https://")) return
    activity.runOnUiThread {
      // Only Google's sign-in page opens here, and the app must stay reachable behind it (see SignInService).
      SignInService.start(activity)
      CustomTabsIntent.Builder().build().launchUrl(activity, Uri.parse(url))
    }
  }
}
