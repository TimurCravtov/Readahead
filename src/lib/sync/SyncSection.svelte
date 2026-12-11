<script lang="ts">
  import { open } from '@tauri-apps/plugin-dialog'
  import {
    sync,
    syncNow,
    connectFolder,
    connectGoogleDrive,
    cancelSignIn,
    disconnectSync,
    setSyncPaused,
    loadSyncStatus,
    restoreExcluded,
    ago,
  } from './sync.svelte'
  import { onMount } from 'svelte'
  import Icon from '../ui/Icon.svelte'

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
  {#if st?.provider}
    <div class="account">
      <span class="badge"><Icon name={st.provider === 'folder' ? 'folder' : 'cloud'} size={22} /></span>
      <span class="who">
        <strong>{label}</strong>
        <span class="sub">
          {#if st.paused}Sync is off{:else}{st.lastSync ? `Synced ${ago(st.lastSync)}` : 'Not synced yet'}{sync.summary ? ` · ${sync.summary}` : ''}{/if}
        </span>
        {#if st.provider === 'folder'}<span class="sub path" title={st.folder}>{st.folder}</span>{/if}
      </span>
    </div>
    <label class="line">
      <span>Sync</span>
      <input type="checkbox" role="switch" checked={!st.paused} disabled={sync.busy}
        onchange={(e) => setSyncPaused(!e.currentTarget.checked)} />
    </label>
    {#if st.paused}
      <p class="note">
        Nothing syncs while this is off: changes stay on this device. You stay {st.provider === 'gdrive' ? 'signed in' : 'set up'},
        so turning it back on catches up at once.
      </p>
    {:else}
      <p class="note">
        Your books, reading position, highlights and bookmarks follow you between devices; a book removed here is removed
        everywhere. A book’s ⋯ menu can keep it on this device only.
      </p>
    {/if}
    {#if st.excluded}
      <p class="note">
        {st.excluded} {st.excluded === 1 ? 'book was' : 'books were'} removed from this device only.
        <button class="link inline" onclick={restoreExcluded} disabled={sync.busy}>Download {st.excluded === 1 ? 'it' : 'them'} again</button>
      </p>
    {/if}
    <div class="actions">
      {#if !st.paused}
        <button class="primary" onclick={syncNow} disabled={sync.busy}>{sync.busy ? 'Syncing…' : 'Sync now'}</button>
      {/if}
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
    <button class="choice" onclick={() => (st?.gdriveBuiltin ? connectDrive(false) : (choosing = 'own'))} disabled={sync.busy}>
      <span class="badge"><Icon name="cloud" size={22} /></span>
      <span class="who">
        <strong>Google Drive</strong>
        <span class="sub">{signingIn ? `Waiting for the browser… ${timeLeft}` : 'In a folder of your own Drive'}</span>
      </span>
      <Icon name="chevron" size={16} />
    </button>
    {#if signingIn}
      <div class="actions"><button onclick={cancelSignIn}>Cancel</button></div>
    {:else}
      <button class="choice" onclick={pickFolder} disabled={sync.busy}>
        <span class="badge"><Icon name="folder" size={22} /></span>
        <span class="who">
          <strong>A folder</strong>
          <span class="sub">One that Dropbox, OneDrive or Syncthing keeps in step</span>
        </span>
        <Icon name="chevron" size={16} />
      </button>
    {/if}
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
  p { margin: 0 0 0.8rem; }
  .note { color: var(--muted); font-size: 0.82rem; line-height: 1.5; }
  .line { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; min-height: 2.4rem; margin-bottom: 0.4rem; cursor: pointer; }
  .account { display: flex; align-items: center; gap: 0.85rem; margin-bottom: 0.9rem; }
  .badge {
    flex-shrink: 0; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%;
    color: var(--accent); background: color-mix(in srgb, var(--accent) 15%, transparent);
  }
  .who { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0.15rem; text-align: left; }
  .who strong { font-size: 1rem; font-weight: 600; }
  .sub { color: var(--muted); font-size: 0.8rem; line-height: 1.35; }
  .path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; direction: rtl; text-align: left; }
  .actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
  .actions button { flex: 1; }
  button {
    padding: 0.55rem 1rem; border: none; border-radius: 999px; font-size: 0.9rem; font-weight: 550;
    background: color-mix(in srgb, var(--fg) 8%, transparent);
  }
  button:hover:not(:disabled) { color: var(--fg); background: color-mix(in srgb, var(--fg) 13%, transparent); }
  button:disabled { opacity: 0.5; cursor: default; }
  button.primary, button.primary:hover:not(:disabled) { color: #fff; background: var(--accent); }
  .choice { display: flex; align-items: center; gap: 0.85rem; width: 100%; margin-bottom: 0.6rem; padding: 0.7rem 0.85rem; border-radius: 14px; }
  .link { padding: 0.5rem 0 0; color: var(--muted); font-size: 0.78rem; font-weight: 400; text-decoration: underline; background: none; }
  .link:hover:not(:disabled) { color: var(--accent); background: none; }
  .link.inline { padding: 0; font-size: inherit; }
  input {
    width: 100%; box-sizing: border-box; margin-bottom: 0.5rem; padding: 0.65rem 0.85rem; border-radius: 12px;
    border: 1px solid color-mix(in srgb, var(--muted) 35%, transparent); background: transparent; color: var(--fg); font: inherit; font-size: 0.85rem;
  }
  input:focus { outline: none; border-color: var(--accent); }
  .wait { margin: 0.6rem 0 0; }
  .error { color: var(--accent); font-size: 0.82rem; margin: 0.6rem 0 0; }
</style>
