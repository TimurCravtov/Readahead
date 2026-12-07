<script lang="ts">
  import Icon from './Icon.svelte'
  import { isMobile } from './platform'
  import { HIGHLIGHT_COLORS, colorValue, type HighlightColor, type HighlightStyle } from './highlights'

  let {
    anchor,
    mode,
    style,
    color = null,
    onStyle,
    onColor,
    onCopy,
    onDelete,
  }: {
    /** The selected text's box, in window coordinates. */
    anchor: { left: number; right: number; top: number; bottom: number }
    /** "new" is a fresh selection; "edit" is an existing highlight that was clicked. */
    mode: 'new' | 'edit'
    style: HighlightStyle
    /** The colour of the highlight being edited. */
    color?: HighlightColor | null
    onStyle: (s: HighlightStyle) => void
    onColor: (c: HighlightColor) => void
    onCopy?: () => void
    onDelete?: () => void
  } = $props()

  let width = $state(0)
  let height = $state(0)

  const GAP = 10
  const TOP_LIMIT = 48 // keep clear of the title bar

  // Centered above the text; below it when there is no room above, and never off the bottom of the screen.
  // A phone's screen is narrow: there it is always in the middle of it.
  const left = $derived(
    isMobile
      ? Math.max(8, (window.innerWidth - width) / 2)
      : Math.max(8, Math.min(window.innerWidth - width - 8, (anchor.left + anchor.right) / 2 - width / 2)),
  )
  const top = $derived(
    anchor.top - height - GAP >= TOP_LIMIT
      ? anchor.top - height - GAP
      : Math.min(anchor.bottom + GAP, window.innerHeight - height - 8),
  )
</script>

<!-- Pressing a button must not steal the selection from the page. -->
<div
  class="toolbar"
  role="toolbar"
  aria-label="Highlight"
  tabindex="-1"
  style="left: {left}px; top: {top}px"
  bind:clientWidth={width}
  bind:clientHeight={height}
  onpointerdown={(e) => e.preventDefault()}
>
  <div class="styles" role="group" aria-label="Style">
    <button
      class:active={style === 'highlight'}
      aria-pressed={style === 'highlight'}
      title="Highlight"
      aria-label="Highlight"
      onclick={() => onStyle('highlight')}
    >
      <Icon name="marker" size={17} />
    </button>
    <button
      class:active={style === 'underline'}
      aria-pressed={style === 'underline'}
      title="Underline"
      aria-label="Underline"
      onclick={() => onStyle('underline')}
    >
      <Icon name="underline" size={17} />
    </button>
  </div>

  <span class="divider"></span>

  <div class="colors" role="group" aria-label="Colour">
    {#each HIGHLIGHT_COLORS as c}
      <button
        class="color"
        class:current={color === c.id}
        style="--c: {colorValue(c.id)}"
        title={c.label}
        aria-label={c.label}
        onclick={() => onColor(c.id)}
      >
        {#if color === c.id}<Icon name="check" size={13} />{/if}
      </button>
    {/each}
  </div>

  {#if mode === 'new' && onCopy}
    <span class="divider"></span>
    <button class="tool" title="Copy" aria-label="Copy" onclick={onCopy}><Icon name="copy" size={16} /></button>
  {:else if mode === 'edit' && onDelete}
    <span class="divider"></span>
    <button class="tool danger" title="Remove highlight" aria-label="Remove highlight" onclick={onDelete}>
      <Icon name="trash" size={16} />
    </button>
  {/if}
</div>

<style>
  .toolbar {
    position: fixed; z-index: 40; display: flex; align-items: center; gap: 0.35rem; padding: 5px 7px;
    border-radius: 12px; background: var(--bg); color: var(--fg);
    border: 1px solid color-mix(in srgb, var(--muted) 30%, transparent);
    box-shadow: 0 8px 28px rgb(0 0 0 / 0.25);
    animation: pop 110ms ease-out;
  }
  @keyframes pop { from { opacity: 0; transform: translateY(4px) scale(0.97); } }
  .divider { width: 1px; align-self: stretch; margin: 3px 2px; background: color-mix(in srgb, var(--muted) 30%, transparent); }
  button { border: none; padding: 0; }

  .styles { display: flex; gap: 2px; }
  .styles button, .tool {
    display: grid; place-items: center; width: 30px; height: 28px; border-radius: 8px;
  }
  .styles button:hover, .tool:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); color: var(--fg); }
  .styles button.active { background: color-mix(in srgb, var(--accent) 18%, transparent); color: var(--accent); }
  .tool.danger:hover { background: color-mix(in srgb, #e5484d 16%, transparent); color: #e5484d; }

  .colors { display: flex; gap: 5px; padding: 0 2px; }
  .color {
    display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%;
    background: var(--c); color: #fff;
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.15);
    transition: transform 100ms ease;
  }
  .color:hover { transform: scale(1.18); color: #fff; }
  .color.current { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--c); }

  /* A phone gives every button 44px of height, which made these tall and the colours pill-shaped: a little larger
     than with a mouse is enough. */
  :global(html.mobile) button { min-height: 0; }
  :global(html.mobile) .styles button, :global(html.mobile) .tool { width: 36px; height: 34px; }
  :global(html.mobile) .color { width: 26px; height: 26px; }
  :global(html.mobile) .colors { gap: 8px; }
</style>
