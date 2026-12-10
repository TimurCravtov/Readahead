package dev.readahead.app

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import android.view.KeyEvent
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.content.FileProvider
import java.io.File
import java.util.Locale
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : TauriActivity() {
  private var page: WebView? = null
  private val speech by lazy { Speech(this) }

  /** The reader wants the volume buttons for turning pages (set by the page, see `Keys`). */
  @Volatile var volumeTurnsPages = false

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    // Not when Android rebuilds the activity or reopens it from the recent apps: that book was opened already.
    if (savedInstanceState == null && intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0) Opened.take(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    if (Opened.take(intent)) page?.evaluateJavascript("window.dispatchEvent(new Event('readahead-open'))", null)
  }

  override fun onWebViewCreate(webView: WebView) {
    page = webView
    webView.addJavascriptInterface(Browser(this), "ReadaheadBrowser")
    webView.addJavascriptInterface(Files(this), "ReadaheadFiles")
    webView.addJavascriptInterface(Share(this), "ReadaheadShare")
    webView.addJavascriptInterface(Reminders(this), "ReadaheadReminder")
    webView.addJavascriptInterface(Keys(this), "ReadaheadKeys")
    webView.addJavascriptInterface(Screen(this), "ReadaheadScreen")
    webView.addJavascriptInterface(speech, "ReadaheadSpeech")
  }

  /** Run a line of script in the page (from any thread). */
  fun tell(script: String) {
    runOnUiThread { page?.evaluateJavascript(script, null) }
  }

  override fun onDestroy() {
    speech.shutdown()
    super.onDestroy()
  }

  /** Volume down is the next page, volume up the one before. Both halves of the press are taken, so no volume bar. */
  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    val step = when (event.keyCode) {
      KeyEvent.KEYCODE_VOLUME_DOWN -> 1
      KeyEvent.KEYCODE_VOLUME_UP -> -1
      else -> 0
    }
    if (step == 0 || !volumeTurnsPages) return super.dispatchKeyEvent(event)
    // One page a press: holding the button does not run through the book.
    if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
      page?.evaluateJavascript("window.dispatchEvent(new CustomEvent('readahead-volume', { detail: $step }))", null)
    }
    return true
  }

  override fun onResume() {
    super.onResume()
    // Back in front (Google's page sends the browser here when it is done): the sign-in service is not needed now.
    SignInService.stop(this)
  }
}

/** Hardware buttons the page may borrow. */
class Keys(private val activity: MainActivity) {
  @JavascriptInterface
  fun volumeTurnsPages(on: Boolean) {
    activity.volumeTurnsPages = on
  }
}

/**
 * Reading aloud with Android's text to speech (the page's speech.ts): the voices there are, and a paragraph's sentences
 * said one after another. Each sentence's start and end go back to the page as a "readahead-speech" event, so it can
 * mark the sentence and fetch the next paragraph.
 */
class Speech(private val activity: MainActivity) : TextToSpeech.OnInitListener {
  private val tts = TextToSpeech(activity.applicationContext, this)
  @Volatile private var ready = false

  override fun onInit(status: Int) {
    ready = status == TextToSpeech.SUCCESS
    if (!ready) return
    tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
      override fun onStart(id: String) = send("start", id)
      override fun onDone(id: String) = send("done", id)
      @Deprecated("Deprecated in Java")
      override fun onError(id: String) = send("error", id, "The voice could not say it")
      override fun onError(id: String, code: Int) = send("error", id, "The voice could not say it ($code)")
    })
  }

  private fun send(type: String, id: String, message: String? = null) {
    val detail = JSONObject().put("type", type).put("id", id)
    if (message != null) detail.put("message", message)
    activity.tell("window.dispatchEvent(new CustomEvent('readahead-speech', { detail: $detail }))")
  }

  /** The voices, as a JSON list; "null" while the engine is still starting. */
  @JavascriptInterface
  fun voices(): String {
    if (!ready) return "null"
    val default = tts.defaultVoice?.name
    val list = JSONArray()
    for (v in tts.voices.orEmpty().sortedWith(compareBy<Voice>({ it.locale.toLanguageTag() }, { -it.quality }, { it.name }))) {
      if (v.features?.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) == true) continue
      list.put(
        JSONObject()
          .put("id", v.name)
          .put("name", nameOf(v))
          .put("lang", v.locale.toLanguageTag())
          .put("isDefault", v.name == default)
          .put("online", v.isNetworkConnectionRequired)
          .put("natural", v.quality >= Voice.QUALITY_VERY_HIGH),
      )
    }
    return list.toString()
  }

  /** Google's voice names ("ru-ru-x-ruf-network") as something to read: the language and the voice's letters. */
  private fun nameOf(v: Voice): String {
    val code = Regex("-x-([a-z]+)").find(v.name)?.groupValues?.get(1)?.uppercase()
    val language = v.locale.getDisplayName(Locale.getDefault())
    return if (code != null) "$language $code" else v.name
  }

  /** Say the sentences in `json` ([{id, text}]) in place of what is being said. */
  @JavascriptInterface
  fun speak(json: String, rate: Float, pitch: Float, voice: String, lang: String) {
    if (!ready) return send("error", "", "The voice is not ready yet")
    val chosen = tts.voices.orEmpty().firstOrNull { it.name == voice }
    if (chosen != null) tts.voice = chosen
    else if (lang.isNotEmpty()) tts.language = Locale.forLanguageTag(lang)
    tts.setSpeechRate(rate)
    tts.setPitch(pitch)
    val lines = JSONArray(json)
    for (i in 0 until lines.length()) {
      val line = lines.getJSONObject(i)
      tts.speak(line.getString("text"), if (i == 0) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD, null, line.getString("id"))
    }
  }

  @JavascriptInterface
  fun stop() {
    if (ready) tts.stop()
  }

  fun shutdown() {
    tts.shutdown()
  }
}

/** Keeps the screen from turning off while a book is read (the page decides when, see keepAwake.ts). */
class Screen(private val activity: Activity) {
  @JavascriptInterface
  fun keepOn(on: Boolean) {
    activity.runOnUiThread {
      if (on) activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }
  }
}

/** Books other apps asked this one to open, until the page takes them. */
object Opened {
  private val waiting = mutableListOf<String>()

  /** From "Open with" or "Share"; false when the intent brings no file. */
  @Synchronized
  @Suppress("DEPRECATION")
  fun take(intent: Intent?): Boolean {
    val sent: List<Uri> = when (intent?.action) {
      Intent.ACTION_VIEW -> listOfNotNull(intent.data)
      Intent.ACTION_SEND -> listOfNotNull(intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM))
      Intent.ACTION_SEND_MULTIPLE -> intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM).orEmpty()
      else -> emptyList()
    }
    val files = sent.filter { it.scheme == "content" || it.scheme == "file" }
    waiting.addAll(files.map { it.toString() })
    return files.isNotEmpty()
  }

  @Synchronized
  fun drain(): List<String> = waiting.toList().also { waiting.clear() }
}

/** What the file picker's content:// links often leave out: the file's name ("" when Android does not say). */
class Files(private val activity: Activity) {
  /** The books asked to be opened since the last time, as a JSON list of links. */
  @JavascriptInterface
  fun opened(): String = JSONArray(Opened.drain()).toString()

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
