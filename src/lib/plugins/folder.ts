// The one folder a plugin may write its notes in (`fs:folder`). On a computer Rust does it all (plugins/folder.rs). On
// Android only Kotlin can use a picked folder (TextFiles.kt), so Rust says what is allowed and this has Kotlin do it.
import { invoke } from '@tauri-apps/api/core'
import { android, askAndroid, pickFolder } from '../library/folderSource'
import { watched } from '../library/watchedFolders.svelte'
import { foldersHere, listPlugins, type Plugin } from './plugins'

interface Entry {
  name: string
  folder: boolean
}

// The page of a new version in an app from before it, as when developing, has no such calls.
const phone = android && 'writeText' in android ? android : null

/** Not on an iPhone or in the web version. */
export const canUseFolder = foldersHere || !!phone

/** The plugin's folder as the reader knows it: Android's links say nothing to anyone. */
export function pathOf({ folder }: Pick<Plugin, 'folder'>): string | null {
  if (!folder?.startsWith('content://')) return folder
  const { host, pathname } = new URL(folder.replace(/^content:/, 'http:'))
  const id = decodeURIComponent(pathname.split('/').at(-1)!)
  // Such as primary:Documents/Notes, or the number of a memory card in place of `primary`.
  if (host === 'com.android.externalstorage.documents') return id.slice(id.indexOf(':') + 1) || id
  return phone?.nameOf(folder) || id
}

/** Ask the reader for the folder. Gives the one the plugin has afterwards: the old one if they would rather not. */
export async function chooseFolder(p: Plugin): Promise<string | null> {
  if (!phone) return invoke<string | null>('plugin_choose_folder', { id: p.id })
  const link = await pickFolder()
  if (!link) return pathOf(p)
  if (!phone.keepToWrite(link)) throw new Error('Nothing can be written in that folder')
  const old = p.folder
  await invoke('plugin_keep_folder', { id: p.id, link })
  if (old && old !== link) await letGo(old)
  return pathOf({ folder: link })
}

/** A plugin no longer uses this folder: unless another does, Readahead need not be let into it any more. */
export async function letGo(link: string) {
  if (!phone || !link.startsWith('content://') || (await listPlugins()).some((p) => p.folder === link)) return
  phone.letGo(link, watched.list.some((w) => w.root === link))
}

const placeOf = async (id: string, path: string, folder = false) => {
  const { root, names } = await invoke<{ root: string; names: string[] }>('plugin_folder_place', { id, path, folder })
  return [root, JSON.stringify(names)] as const
}

export async function listFolder(id: string, path: string): Promise<Entry[]> {
  if (!phone) return invoke('plugin_folder_list', { id, path })
  const place = await placeOf(id, path, true)
  return invoke('plugin_folder_seen', { entries: await askAndroid<Entry[]>((call) => phone.listText(call, ...place)) })
}

export async function readFile(id: string, path: string): Promise<string | null> {
  if (!phone) return invoke('plugin_folder_read', { id, path })
  const place = await placeOf(id, path)
  return askAndroid((call) => phone.readText(call, ...place))
}

const MAX_FILE = 10 * 1024 * 1024

export async function writeFile(id: string, path: string, text: string): Promise<void> {
  if (!phone) return invoke('plugin_folder_write', { id, path, text })
  if (new Blob([text]).size > MAX_FILE) throw new Error(`A file can be up to ${MAX_FILE / 1024 / 1024} MB`)
  const place = await placeOf(id, path)
  await askAndroid((call) => phone.writeText(call, ...place, text))
}
