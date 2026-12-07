<script lang="ts">
  import { open } from '@tauri-apps/plugin-dialog'
  import {
    sync,
    syncNow,
    connectFolder,
    connectGoogleDrive,
    cancelSignIn,
    disconnectSync,
    loadSyncStatus,
    restoreExcluded,
    ago,
  } from './sync.svelte'
  import { onMount } from 'svelte'

  let choosing = $state<'own' | null>(null)
  let clientId = $state('')
  let clientSecret = $state('')
  /** Waiting for Google in the browser. */
  const signingIn = $derived(sync.signInUntil !== null)
  /** Ticks every second while signing in, for the time left on the button ("2:41"). */
  let now = $state(Date.now())
  $effect(() => {
    if (!sync.signInUntil) return
    now = Date.now()
    const tick = setInterval(() => (now = Date.now()), 1000)
    return () => clearInterval(tick)
  })
  const timeLeft = $derived.by(() => {
    const s = Math.max(0, Math.ceil(((sync.signInUntil ?? 0) - now) / 1000))
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  })

  onMount(() => {
    loadSyncStatus().catch(() => {})
  })

  const st = $derived(sync.status)
  const label = $derived(st?.provider === 'gdrive' ? 'Google Drive' : st?.provider === 'folder' ? 'Folder' : '')

  async function pickFolder() {
    const dir = await open({ directory: true, title: 'Choose a folder to sync through' })
    if (typeof dir === 'string') {
      await connectFolder(dir)
      if (!sync.error) choosing = null
    }
  }

  async function connectDrive(own: boolean) {
    await connectGoogleDrive(own ? clientId : undefined, own ? clientSecret : undefined)
    if (!sync.error) {
      choosing = null
      clientSecret = ''
    }
  }
</script>

<section>
  <h3>Sync</h3>
  {#if st?.provider}
    <p class="line"><strong>{label}</strong>{#if st.provider === 'folder'}<span class="path" title={st.folder}> · {st.folder}</span>{/if}</p>
    <p class="note">
      {st.lastSync ? `Synced ${ago(st.lastSync)}` : 'Not synced yet'}{sync.summary ? ` · ${sync.summary}` : ''}. Your books,
      reading position, highlights and bookmarks follow you between devices; a book removed here is removed everywhere.
    </p>
    <p class="note">Right-click a book to sync it or keep it on this device only.</p>
    {#if st.excluded}
      <p class="note">
        {st.excluded} {st.excluded === 1 ? 'book was' : 'books were'} removed from this device only.
        <button class="link inline" onclick={restoreExcluded} disabled={sync.busy}>Download {st.excluded === 1 ? 'it' : 'them'} again</button>
      </p>
    {/if}
    <div class="actions">
      <button class="primary" onclick={syncNow} disabled={sync.busy}>{sync.busy ? 'Syncing…' : 'Sync now'}</button>
      <button onclick={disconnectSync} disabled={sync.busy}>Disconnect</button>
    </div>
  {:else if choosing === 'own'}
    <p class="note">
      To use your own Google project: in Google Cloud Console enable the Drive API, create an OAuth client ID
      of type “Desktop app” and paste its ID and secret here. Readahead keeps its files in a “Readahead”
      folder in your Drive and can only see files it created itself.
    </p>
    <input placeholder="Client ID" bind:value={clientId} spellcheck="false" autocomplete="off" />
    <input placeholder="Client secret" type="password" bind:value={clientSecret} autocomplete="off" />
    <div class="actions">
      <button class="primary" onclick={() => connectDrive(true)} disabled={sync.busy || !clientId.trim() || !clientSecret.trim()}>
        {signingIn ? `Waiting for the browser… ${timeLeft}` : 'Sign in with Google'}
      </button>
      {#if signingIn}
        <button onclick={cancelSignIn}>Cancel</button>
      {:else}
        <button onclick={() => (choosing = null)} disabled={sync.busy}>Back</button>
      {/if}
    </div>
  {:else}
    <p class="note">Keep your books, reading position, highlights and bookmarks in step across your devices.</p>
    <div class="actions">
      {#if st?.gdriveBuiltin}
        <button onclick={() => connectDrive(false)} disabled={sync.busy}>
          {signingIn ? `Waiting for the browser… ${timeLeft}` : 'Google Drive'}
        </button>
      {:else}
        <button onclick={() => (choosing = 'own')}>Google Drive</button>
      {/if}
      {#if signingIn}
        <button onclick={cancelSignIn}>Cancel</button>
      {:else}
        <button onclick={pickFolder} disabled={sync.busy}>Folder…</button>
      {/if}
    </div>
    {#if signingIn}
      <p class="note wait">
        Finish signing in in your browser within {timeLeft}. If Google shows an error there instead, cancel here.
      </p>
    {/if}
    {#if st?.gdriveBuiltin && !signingIn}
      <button class="link" onclick={() => (choosing = 'own')} disabled={sync.busy}>Advanced: use my own Google client</button>
    {/if}
  {/if}
  {#if sync.error}<p class="error" role="alert">{sync.error}</p>{/if}
</section>

<style>
  p { margin: 0 0 0.5rem; }
  .line { display: flex; min-width: 0; }
  .path { color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; direction: rtl; text-align: left; }
  .note { color: var(--muted); font-size: 0.78rem; line-height: 1.4; }
  .actions { display: flex; gap: 0.4rem; flex-wrap: wrap; }
  button {
    padding: 0.4rem 0.75rem; border-radius: 8px; font-size: 0.8rem;
    border: 1px solid color-mix(in srgb, var(--muted) 40%, transparent);
  }
  button:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
  button:disabled { opacity: 0.5; cursor: default; }
  button.primary { border-color: var(--accent); color: var(--accent); }
  button.link.inline { padding: 0; font-size: inherit; }
  button.link { border: none; padding: 0.5rem 0 0; color: var(--muted); font-size: 0.74rem; text-decoration: underline; }
  button.link:hover:not(:disabled) { color: var(--accent); }
  input {
    width: 100%; box-sizing: border-box; margin-bottom: 0.4rem; padding: 0.4rem 0.55rem; border-radius: 8px;
    border: 1px solid color-mix(in srgb, var(--muted) 40%, transparent); background: transparent; color: var(--fg); font: inherit; font-size: 0.8rem;
  }
  input:focus { outline: none; border-color: var(--accent); }
  .wait { margin: 0.5rem 0 0; }
  .error { color: var(--accent); font-size: 0.78rem; margin: 0.5rem 0 0; }
</style>
