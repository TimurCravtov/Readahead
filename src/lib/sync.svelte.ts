import { invoke } from '@tauri-apps/api/core'

export interface SyncStatus {
  provider: 'folder' | 'gdrive' | null
  folder: string | null
  gdriveClientId: string | null
  /** This build has a Google client of its own, so signing in needs no setup. */
  gdriveBuiltin: boolean
  lastSync: number | null
}

export interface SyncReport {
  booksUpdated: number
  uploaded: boolean
  at: number
}

export const sync = $state({
  status: null as SyncStatus | null,
  busy: false,
  error: '',
  /** Bumped whenever a sync changed this device's books, so the library can reload. */
  changes: 0,
})

const message = (e: unknown) => (typeof e === 'string' ? e : e instanceof Error ? e.message : String(e))

export async function loadSyncStatus() {
  sync.status = await invoke<SyncStatus>('sync_status')
}

/** Run a sync-related action: one at a time, with the error kept for the UI. */
async function guarded<T>(action: () => Promise<T>): Promise<T | undefined> {
  if (sync.busy) return
  sync.busy = true
  sync.error = ''
  try {
    return await action()
  } catch (e) {
    sync.error = message(e)
  } finally {
    sync.busy = false
  }
}

export async function syncNow() {
  const report = await guarded(() => invoke<SyncReport>('sync_now'))
  await loadSyncStatus()
  if (report?.booksUpdated) sync.changes++
  return report
}

export const connectFolder = (path: string) =>
  guarded(async () => {
    await invoke('sync_use_folder', { path })
    await loadSyncStatus()
  }).then(() => (sync.error ? undefined : syncNow()))

/** With no client given, the one built into the app is used. */
export const connectGoogleDrive = (clientId?: string, clientSecret?: string) =>
  guarded(async () => {
    await invoke('sync_connect_gdrive', { clientId: clientId || null, clientSecret: clientSecret || null })
    await loadSyncStatus()
  }).then(() => (sync.error ? undefined : syncNow()))

/** Stop waiting for the browser during a Google sign-in. */
export const cancelSignIn = () => invoke('sync_cancel_sign_in')

export const disconnectSync = () =>
  guarded(async () => {
    await invoke('sync_disconnect')
    await loadSyncStatus()
  })

let last = 0
/** Sync in the background when the library opens (at most every half minute); failures stay quiet. */
export async function autoSync() {
  if (Date.now() - last < 30_000) return
  last = Date.now()
  await loadSyncStatus().catch(() => {})
  if (sync.status?.provider) await syncNow()
}
