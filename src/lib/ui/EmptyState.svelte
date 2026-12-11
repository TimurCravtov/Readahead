<script lang="ts">
  import Icon, { type IconName } from './Icon.svelte'

  // A list with nothing in it yet: what goes there, how to add some, and (where it can be done from here) a button that
  // adds the first one.
  let {
    icon,
    title,
    text,
    action,
    actionIcon = 'plus',
    onAction,
  }: {
    icon: IconName
    title: string
    text: string
    /** The button's words; without them there is no button. */
    action?: string
    actionIcon?: IconName
    onAction?: () => void
  } = $props()
</script>

<div class="empty">
  <span class="round"><Icon name={icon} size={26} /></span>
  <strong>{title}</strong>
  <p>{text}</p>
  {#if action && onAction}
    <button onclick={onAction}><Icon name={actionIcon} size={16} />{action}</button>
  {/if}
</div>

<style>
  .empty {
    display: flex; flex-direction: column; align-items: center; gap: 0.45rem; padding: 2rem 1rem 1.5rem; text-align: center;
    animation: rise 260ms ease-out;
  }
  @keyframes rise { from { opacity: 0; translate: 0 6px; } }
  .round {
    display: grid; place-items: center; width: 60px; height: 60px; margin-bottom: 0.35rem; border-radius: 50%;
    color: color-mix(in srgb, var(--accent) 80%, var(--fg)); background: color-mix(in srgb, var(--accent) 9%, transparent);
  }
  strong { font-size: 1rem; }
  p { margin: 0; max-width: 26ch; color: var(--muted); font-size: 0.85rem; line-height: 1.5; }
  button {
    display: inline-flex; align-items: center; gap: 0.45rem; margin-top: 0.6rem; padding: 0.55rem 1.1rem; border: none;
    border-radius: 999px; font-size: 0.9rem; font-weight: 600;
    color: color-mix(in srgb, var(--accent) 85%, var(--fg)); background: color-mix(in srgb, var(--accent) 13%, transparent);
  }
  button:hover { color: var(--accent); background: color-mix(in srgb, var(--accent) 20%, transparent); }
  :global(html.mobile) .empty button { padding: 0.7rem 1.3rem; font-size: 1rem; }
</style>
