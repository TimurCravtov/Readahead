package dev.readahead.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.os.Bundle
import android.util.Base64
import android.webkit.JavascriptInterface
import android.widget.RemoteViews
import java.io.File
import org.json.JSONObject

/**
 * The Continue reading widget: the book read last, with its cover and how far you are, one tap from your page.
 * The page sends the book whenever the library changes (widget.ts, through `ReadaheadWidget`); the widget keeps it
 * so it can draw itself while the app is closed. Its size picks the layout: 4 x 2, 2 x 2 or a 4 x 1 strip.
 */
class ContinueWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) draw(context, manager, id)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
    draw(context, manager, id)
  }

  /** What the page calls. */
  class Bridge(private val context: Context) {
    @JavascriptInterface
    fun set(json: String) = store(context, json)
  }

  companion object {
    private const val PREFS = "continue-widget"
    private const val BOOK = "book"
    private fun coverFile(context: Context) = File(context.filesDir, "widget-cover.png")

    /** Keep the book ({id, title, author, progress, status, cover as base64 PNG}, or {} for none) and redraw. */
    fun store(context: Context, json: String) {
      val data = JSONObject(json)
      val cover = data.optString("cover")
      data.remove("cover")
      val file = coverFile(context)
      if (cover.isNotEmpty()) file.writeBytes(Base64.decode(cover, Base64.DEFAULT)) else file.delete()
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(BOOK, data.toString()).apply()
      val manager = AppWidgetManager.getInstance(context)
      for (id in manager.getAppWidgetIds(ComponentName(context, ContinueWidget::class.java))) draw(context, manager, id)
    }

    private fun draw(context: Context, manager: AppWidgetManager, id: Int) {
      val book = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(BOOK, null)
        ?.let { JSONObject(it) }
        ?.takeIf { it.optString("id").isNotEmpty() }
      manager.updateAppWidget(id, if (book == null) empty(context) else reading(context, manager, id, book))
    }

    private fun open(context: Context, action: String, book: String? = null): PendingIntent {
      val intent = Intent(context, MainActivity::class.java).setAction(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      if (book != null) intent.putExtra("book", book)
      return PendingIntent.getActivity(
        context, if (book == null) 1 else 2, intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }

    private fun empty(context: Context) = RemoteViews(context.packageName, R.layout.widget_empty).apply {
      setOnClickPendingIntent(R.id.widget_root, open(context, Asks.ADD_BOOKS))
    }

    private fun reading(context: Context, manager: AppWidgetManager, id: Int, book: JSONObject): RemoteViews {
      // In dp, as the home screen shows it upright: the narrowest width, the tallest height.
      val options = manager.getAppWidgetOptions(id)
      val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH)
      val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
      val layout = when {
        height in 1 until 100 -> R.layout.widget_slim
        width in 1 until 200 -> R.layout.widget_small
        else -> R.layout.widget_large
      }
      val progress = book.optDouble("progress", 0.0).coerceIn(0.0, 1.0)
      val percent = "${Math.round(progress * 100)}%"
      val tap = open(context, Asks.OPEN_BOOK, book.getString("id"))
      return RemoteViews(context.packageName, layout).apply {
        coverFile(context).takeIf { it.exists() }?.let { BitmapFactory.decodeFile(it.path) }
          ?.let { setImageViewBitmap(R.id.cover, it) }
        setProgressBar(R.id.progress, 1000, (progress * 1000).toInt(), false)
        setOnClickPendingIntent(R.id.widget_root, tap)
        when (layout) {
          R.layout.widget_large -> {
            setTextViewText(R.id.title, book.optString("title"))
            setTextViewText(R.id.author, book.optString("author"))
            setTextViewText(R.id.status, book.optString("status").ifEmpty { percent })
            setOnClickPendingIntent(R.id.play, tap)
          }
          R.layout.widget_slim -> {
            setTextViewText(R.id.title, book.optString("title"))
            setTextViewText(R.id.percent, percent)
            setOnClickPendingIntent(R.id.play, tap)
          }
          else -> setTextViewText(R.id.percent, percent)
        }
      }
    }
  }
}
