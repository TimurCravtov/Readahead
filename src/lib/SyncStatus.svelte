<script lang="ts">
  import { onMount } from 'svelte'
  import Icon from './Icon.svelte'
  import { sync, syncNow } from './sync.svelte'

  // Shown in the title bar while Google Drive is the sync target: one glance says
  // whether everything is up to date, and a click syncs now.
  let now = $state(Date.now())
  onMount(() => {
    const t = setInterval(() => (now = Date.now()), 30_000)
    return () => clearInterval(t)
  })

  const phase = $derived(sync.busy ? 'busy' : sync.error ? 'error' : 'ok')

  function ago(t: number) {
    const s = Math.max(0, Math.round((now - t) / 1000))
    if (s < 60) return 'just now'
    if (s < 3600) return `${Math.round(s / 60)} min ago`
    if (s < 86400) return `${Math.round(s / 3600)} h ago`
    return new Date(t).toLocaleDateString()
  }

  const label = $derived(
    phase === 'busy'
      ? 'Syncing with Google Drive…'
      : phase === 'error'
        ? `Sync problem: ${sync.error}. Click to try again.`
        : sync.status?.lastSync
          ? `Google Drive: synced ${ago(sync.status.lastSync)}${sync.summary ? ` (${sync.summary})` : ''}. Click to sync now.`
          : 'Google Drive: not synced yet. Click to sync now.',
  )
</script>

{#if sync.status?.provider === 'gdrive'}
  <button
    class="ghost nav sync"
    class:error={phase === 'error'}
    class:busy={phase === 'busy'}
    title={label}
    aria-label={label}
    disabled={phase === 'busy'}
    onclick={syncNow}
  >
    <span class="icon" aria-hidden="true">
      {#if phase === 'busy'}
        <Icon name="cloudSync" size={20} />
        <span class="spin"><Icon name="refresh" size={9} /></span>
      {:else}
        <Icon name={phase === 'error' ? 'cloudAlert' : 'cloudCheck'} size={20} />
      {/if}
    </span>
  </button>
{/if}

<style>
  .sync { position: relative; }
  .icon { position: relative; display: grid; place-items: center; }
  .sync.error { color: var(--accent); }
  .sync.busy { opacity: 1; }
  /* The sync arrows turn inside the cloud while a sync runs. */
  .spin { position: absolute; top: 9px; display: grid; place-items: center; animation: turn 1s linear infinite; }
  @keyframes turn { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
</style>
