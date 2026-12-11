<script lang="ts">
  import { onMount } from 'svelte'
  import type { ReleaseNotes } from './changelog'
  import ReleaseNotesList from './ReleaseNotesList.svelte'

  let {
    title,
    releases,
    onClose,
    action = null,
  }: {
    title: string
    releases: ReleaseNotes[]
    onClose: () => void
    /** A main button beside Close (Update, for an update that is available). */
    action?: { label: string; run: () => void; disabled?: boolean } | null
  } = $props()

  let closeButton: HTMLButtonElement

  /** Move the dialog to the page's root, so no panel around it can clip it or stack above it. */
  function toBody(node: HTMLElement) {
    document.body.appendChild(node)
    return { destroy: () => node.remove() }
  }

  onMount(() => closeButton.focus())

  function keydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
    }
  }
</script>

<svelte:window onkeydown={keydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" use:toBody onclick={onClose}>
  <div class="dialog" role="dialog" tabindex="-1" aria-modal="true" aria-label={title} onclick={(e) => e.stopPropagation()}>
    <h2>{title}</h2>
    <div class="body"><ReleaseNotesList {releases} /></div>
    <div class="buttons">
      <button bind:this={closeButton} onclick={onClose}>{action ? 'Later' : 'Close'}</button>
      {#if action}
        <button class="primary" onclick={action.run} disabled={action.disabled}>{action.label}</button>
      {/if}
    </div>
  </div>
</div>

<style>
  .backdrop {
    position: fixed; inset: 0; z-index: 100; display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; align-content: center; padding: 1rem;
    background: rgb(0 0 0 / 0.45); backdrop-filter: blur(2px); animation: fade 120ms ease-out;
  }
  .dialog {
    display: flex; flex-direction: column; width: 100%; max-width: 440px; max-height: min(80vh, 640px); padding: 1.2rem 1.2rem 1rem;
    border-radius: 16px; color: var(--fg); box-sizing: border-box;
    background: color-mix(in srgb, var(--fg) 5%, var(--bg));
    border: 1px solid color-mix(in srgb, var(--muted) 30%, transparent);
    box-shadow: 0 20px 60px rgb(0 0 0 / 0.35); animation: pop 140ms ease-out;
  }
  h2 { margin: 0 0 0.8rem; font-size: 1.1rem; overflow-wrap: anywhere; }
  .body { min-height: 0; overflow-y: auto; margin-right: -0.6rem; padding-right: 0.6rem; }
  .buttons { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1rem; }
  button { padding: 0.5rem 1.1rem; border-radius: 9px; font-size: 0.9rem; border-color: color-mix(in srgb, var(--muted) 40%, transparent); }
  button.primary { background: var(--accent); border-color: transparent; color: var(--bg); font-weight: 600; }
  button:disabled { opacity: 0.55; cursor: default; }

  :global(html.mobile) .dialog { max-width: 480px; }
  :global(html.mobile) button { min-height: 46px; font-size: 1rem; }

  @keyframes fade { from { opacity: 0; } }
  @keyframes pop { from { opacity: 0; transform: translateY(8px) scale(0.98); } }
</style>
