package dev.readahead.app

import android.content.ContentResolver
import android.net.Uri
import android.os.SystemClock
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import android.webkit.MimeTypeMap
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import org.json.JSONArray
import org.json.JSONObject

/**
 * The text files in a folder the reader picked for a plugin. Android gives no paths to it, only a number for each file,
 * found by looking through the folders on the way. Which names a plugin may use is for plugins/folder.rs to say: what
 * comes here has been checked. `unfinished` is where a text waits while it is written.
 */
class TextFiles(private val files: ContentResolver, private val unfinished: File) {
  private class Child(val id: String, val name: String, val isFolder: Boolean)
  private class Listing(val at: Long, val children: List<Child>)

  /** What was in a folder a moment ago: a plugin reads many files one after the other. */
  private val listings = ConcurrentHashMap<String, Listing>()

  fun list(root: String, names: List<String>): JSONArray {
    val tree = Uri.parse(root)
    val list = JSONArray()
    val folder = find(tree, names) ?: return list
    if (folder.isFolder) for (c in look(tree, folder)) list.put(JSONObject().put("name", c.name).put("folder", c.isFolder))
    return list
  }

  /** The text of a file, or null if there is no such file. */
  fun read(root: String, names: List<String>): String? {
    finish()
    val tree = Uri.parse(root)
    val file = find(tree, names)?.takeIf { !it.isFolder } ?: return null
    val bytes = try {
      bytesOf(uriOf(tree, file))
    } catch (e: FileNotFoundException) {
      // It was there a moment ago. Look again: it may have been written anew.
      listings.clear()
      find(tree, names)?.takeIf { !it.isFolder }?.let { bytesOf(uriOf(tree, it)) }
    }
    return bytes?.toString(Charsets.UTF_8)
  }

  @Synchronized
  fun write(root: String, names: List<String>, text: String) {
    finish()
    val tree = Uri.parse(root)
    // What another app changed meanwhile must not be made a second time.
    listings.clear()
    var folder = top(tree)
    for (name in names.dropLast(1)) {
      val next = childOf(tree, folder, name) ?: make(tree, folder, name, Document.MIME_TYPE_DIR)
      if (!next.isFolder) throw IOException("$name is a file, not a folder")
      folder = next
    }
    val name = names.last()
    val type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.').lowercase()) ?: "application/octet-stream"
    val file = childOf(tree, folder, name) ?: make(tree, folder, name, type)
    if (file.isFolder) throw IOException("$name is a folder, not a file")
    put(uriOf(tree, file), text)
  }

  private fun top(tree: Uri) = Child(DocumentsContract.getTreeDocumentId(tree), "", true)

  private fun uriOf(tree: Uri, file: Child): Uri = DocumentsContract.buildDocumentUriUsingTree(tree, file.id)

  private fun find(tree: Uri, names: List<String>): Child? {
    var at = top(tree)
    for (name in names) {
      if (!at.isFolder) return null
      at = childOf(tree, at, name) ?: return null
    }
    return at
  }

  /** Android's own storage sees no difference between capital and small letters, so neither may this. */
  private fun childOf(tree: Uri, folder: Child, name: String): Child? {
    fun among(list: List<Child>) = list.find { it.name == name } ?: list.find { it.name.equals(name, ignoreCase = true) }
    val recent = listings[keyOf(tree, folder)]?.takeIf { SystemClock.elapsedRealtime() - it.at < RECENT }
    return recent?.let { among(it.children) } ?: among(look(tree, folder))
  }

  private fun keyOf(tree: Uri, folder: Child) = "$tree\n${folder.id}"

  private fun look(tree: Uri, folder: Child): List<Child> {
    val columns = arrayOf(Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE)
    val children = mutableListOf<Child>()
    try {
      val inside = files.query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, folder.id), columns, null, null, null)
        ?: throw FileNotFoundException(folder.name)
      inside.use {
        while (it.moveToNext()) children.add(Child(it.getString(0) ?: continue, it.getString(1) ?: continue, it.getString(2) == Document.MIME_TYPE_DIR))
      }
    } catch (e: Exception) {
      // The picked folder itself has to open. Saying that it is empty could pass for the reader having deleted it all.
      if (folder.name.isEmpty()) throw IOException("The folder picked for the plugin cannot be opened. Pick it again", e)
      return emptyList()
    }
    listings[keyOf(tree, folder)] = Listing(SystemClock.elapsedRealtime(), children)
    return children
  }

  private fun make(tree: Uri, folder: Child, name: String, type: String): Child {
    val made = DocumentsContract.createDocument(files, uriOf(tree, folder), type, name) ?: throw IOException("$name could not be made")
    listings.remove(keyOf(tree, folder))
    val called = files.query(made, arrayOf(Document.COLUMN_DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null }
    if (called != null && !called.equals(name, ignoreCase = true)) {
      // Under another name, the plugin would not find it again, and would make one more each time.
      DocumentsContract.deleteDocument(files, made)
      throw IOException("$name could not be made: the folder's app would call it $called")
    }
    return Child(DocumentsContract.getDocumentId(made), name, type == Document.MIME_TYPE_DIR)
  }

  private fun bytesOf(file: Uri): ByteArray {
    val bytes = ByteArrayOutputStream()
    (files.openInputStream(file) ?: throw FileNotFoundException(file.toString())).use {
      val part = ByteArray(64 * 1024)
      while (true) {
        val n = it.read(part)
        if (n < 0) break
        bytes.write(part, 0, n)
        if (bytes.size() > MAX_FILE) throw IOException("The file is over ${MAX_FILE / 1024 / 1024} MB")
      }
    }
    return bytes.toByteArray()
  }

  /**
   * A file here cannot be put in place of another, only emptied and filled again. If the app is ended in between, the
   * reader's note would be lost: its text is kept until it is all there.
   */
  private fun put(file: Uri, text: String) {
    unfinished.writeText(JSONObject().put("file", file.toString()).put("text", text).toString())
    fill(file, text)
    unfinished.delete()
  }

  private fun fill(file: Uri, text: String) {
    (files.openOutputStream(file, "wt") ?: throw IOException("The file cannot be written to")).use { it.write(text.toByteArray()) }
  }

  /** Write the rest of what was being written when the app was ended, unless the file was changed since. */
  @Synchronized
  private fun finish() {
    if (!unfinished.exists()) return
    try {
      val left = JSONObject(unfinished.readText())
      val file = Uri.parse(left.getString("file"))
      val text = left.getString("text")
      val there = bytesOf(file)
      val whole = text.toByteArray()
      if (there.size < whole.size && there.contentEquals(whole.copyOf(there.size))) fill(file, text)
    } catch (e: Exception) {
      // Cut short itself, before the file was touched; or the file is gone.
    }
    unfinished.delete()
  }

  companion object {
    private const val RECENT = 10_000L
    /** The same as on a computer (plugins/folder.rs). */
    private const val MAX_FILE = 10 * 1024 * 1024
  }
}
