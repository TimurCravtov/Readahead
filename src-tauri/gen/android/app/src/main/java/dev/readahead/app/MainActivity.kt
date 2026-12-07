package dev.readahead.app

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.content.FileProvider
import java.io.File

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  override fun onWebViewCreate(webView: WebView) {
    webView.addJavascriptInterface(Browser(this), "ReadaheadBrowser")
    webView.addJavascriptInterface(Files(this), "ReadaheadFiles")
    webView.addJavascriptInterface(Share(this), "ReadaheadShare")
    webView.addJavascriptInterface(Reminders(this), "ReadaheadReminder")
  }

  override fun onResume() {
    super.onResume()
    // Back in front (Google's page sends the browser here when it is done): the sign-in service is not needed now.
    SignInService.stop(this)
  }
}

/** What the file picker's content:// links often leave out: the file's name ("" when Android does not say). */
class Files(private val activity: Activity) {
  @JavascriptInterface
  fun name(uri: String): String =
    try {
      activity.contentResolver.query(Uri.parse(uri), arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
        if (it.moveToFirst()) it.getString(0) ?: "" else ""
      } ?: ""
    } catch (e: Exception) {
      ""
    }
}

/** Android's share sheet, for sending a book to a messenger: the file, with a line of text. */
class Share(private val activity: Activity) {
  @JavascriptInterface
  fun file(path: String, text: String): Boolean {
    val file = File(path).canonicalFile
    // Only what was copied there to be shared (the library's share_copy).
    if (!file.isFile || !file.path.startsWith(File(activity.cacheDir, "share").canonicalPath + File.separator)) return false
    val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file)
    val send = Intent(Intent.ACTION_SEND).apply {
      type = when (file.extension.lowercase()) {
        "epub" -> "application/epub+zip"
        "pdf" -> "application/pdf"
        else -> "application/octet-stream"
      }
      putExtra(Intent.EXTRA_STREAM, uri)
      putExtra(Intent.EXTRA_TEXT, text)
      clipData = ClipData.newRawUri(file.name, uri)
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    activity.runOnUiThread { activity.startActivity(Intent.createChooser(send, null)) }
    return true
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
