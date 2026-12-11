import { invoke } from '@tauri-apps/api/core'

/**
 * Open a web or mail address in the browser or mail app. A webview left to follow it would put it over the app, with no
 * way back. Other kinds of address are ignored: a book's links are not to be trusted, and the capability files allow
 * only these.
 */
export function openLink(url: string) {
  if (!/^(https?|mailto):/i.test(url)) return
  invoke('plugin:opener|open_url', { url }).catch((e) => console.error('Could not open the link', e))
}
