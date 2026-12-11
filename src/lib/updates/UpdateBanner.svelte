<script lang="ts">
  import { updater, installUpdate, dismissUpdate } from './updater.svelte'
  import { updateNotes } from './changelog'
  import WhatsNewDialog from './WhatsNewDialog.svelte'

  // What the update brings (the notes of every version since this one), in a dialog.
  const notes = $derived(updater.available ? updateNotes(updater.available) : [])
  let showNotes = $state(false)

  const visible = $derived(Boolean(updater.available && !updater.dismissed))
  const actionLabel = $derived(
    updater.installing
      ? updater.progress !== null
        ? `${updater.progress}%`
        : 'Updating…'
      : updater.available?.mode === 'in-app'
        ? 'Update'
        : 'Download',
  )
</script>

{#if visible && updater.available}
  <div class="update-banner" role="status" aria-live="polite">
    <span class="text">
      Readahead <strong>v{updater.available.version}</strong> is available
    </span>
    <div class="actions">
      {#if notes.length}
        <button onclick={() => (showNotes = true)}>What's new</button>
      {/if}
      <button class="primary" onclick={installUpdate} disabled={updater.installing}>
        {actionLabel}
      </button>
      <button onclick={dismissUpdate} disabled={updater.installing} aria-label="Dismiss update notice">
        Later
      </button>
    </div>
  </div>
  {#if showNotes}
    <WhatsNewDialog
      title="Readahead {updater.available.version} is available"
      releases={notes}
      onClose={() => (showNotes = false)}
      action={{ label: actionLabel, run: installUpdate, disabled: updater.installing }}
    />
  {/if}
{/if}

<style>
  .update-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.5rem 0.85rem;
    margin: 0 0 0.75rem;
    border-radius: 10px;
    border: 1px solid color-mix(in srgb, var(--muted) 35%, transparent);
    background: color-mix(in srgb, var(--muted) 10%, transparent);
    font-size: 0.82rem;
  }
  .text { min-width: 0; }
  .actions { display: flex; gap: 0.4rem; flex-shrink: 0; }
  button {
    padding: 0.3rem 0.65rem;
    border-radius: 7px;
    font-size: 0.78rem;
    border: 1px solid color-mix(in srgb, var(--muted) 40%, transparent);
  }
  button.primary {
    background: var(--accent, currentColor);
    color: var(--bg, #fff);
    border-color: transparent;
  }
  button:disabled { opacity: 0.55; cursor: default; }
</style>
