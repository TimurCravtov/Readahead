<script lang="ts" generics="T extends string">
  import { tick } from 'svelte'
  import { cubicOut } from 'svelte/easing'
  import Icon from './Icon.svelte'
  import { settings } from '../settings/settings.svelte'

  // A choice that reads as a line of text (the sort order, how notes are grouped), with a list of our own that opens
  // under it: the system's looks different on every device.
  let {
    value = $bindable(),
    options,
    label,
  }: { value: T; options: readonly { id: T; label: string }[]; label: string } = $props()

  let open = $state(false)
  /** The list lines up with the button's right edge where it would run off the screen. */
  let fromRight = $state(false)
  let button: HTMLButtonElement
  let list = $state<HTMLElement>()
  const current = $derived(options.find((o) => o.id === value)?.label ?? '')

  const items = () => [...(list?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])]

  async function toggle() {
    if (open) return close()
    fromRight = button.getBoundingClientRect().left + 220 > innerWidth
    open = true
    await tick()
    items()[options.findIndex((o) => o.id === value)]?.focus({ preventScroll: true })
  }

  function close() {
    open = false
    button.focus({ preventScroll: true })
  }

  function pick(id: T) {
    value = id
    close()
  }

  const outside = (e: Event) => !list?.contains(e.target as Node) && !button.contains(e.target as Node)

  function keydown(e: KeyboardEvent) {
    if (!open) return
    const all = items()
    const at = all.indexOf(document.activeElement as HTMLButtonElement)
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key]
    if (to !== undefined) all[(to + all.length) % all.length]?.focus()
    else if (e.key === 'Escape' || e.key === 'Tab') close()
    else return
    // The page's own keys (Escape goes back) wait until the list is closed.
    if (e.key !== 'Tab') {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  }

  const pop = (_: Element) => ({
    duration: settings.animations ? 150 : 0,
    easing: cubicOut,
    css: (t: number) => `opacity: ${t}; transform: scale(${0.9 + 0.1 * t})`,
  })
</script>

<svelte:window
  onkeydowncapture={keydown}
  onpointerdowncapture={(e) => open && outside(e) && (open = false)}
  onscrollcapture={(e) => open && outside(e) && (open = false)}
  onblur={() => (open = false)}
/>

<span class="select">
  <button
    bind:this={button}
    class="value"
    class:open
    onclick={toggle}
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-label="{label}: {current}"
    title={label}
  >
    {current}
    <Icon name="chevron" size={14} />
  </button>
  {#if open}
    <div class="list" class:from-right={fromRight} role="listbox" aria-label={label} bind:this={list} transition:pop>
      {#each options as o (o.id)}
        <button role="option" aria-selected={o.id === value} onclick={() => pick(o.id)}>
          {o.label}
          {#if o.id === value}<Icon name="check" size={16} />{/if}
        </button>
      {/each}
    </div>
  {/if}
</span>

<style>
  .select { position: relative; display: flex; }
  button { border: none; background: transparent; color: var(--fg); font: inherit; cursor: pointer; }
  .value {
    display: flex; align-items: center; gap: 0.45rem; height: 34px; padding: 0 0.6rem 0 0.7rem; border-radius: 999px;
    font-size: 0.85rem; font-weight: 550; white-space: nowrap;
  }
  .value:hover, .value.open { background: color-mix(in srgb, var(--fg) 7%, transparent); color: var(--fg); }
  .value :global(svg) { rotate: 90deg; color: var(--muted); transition: rotate 150ms ease; }
  .value.open :global(svg) { rotate: -90deg; }
  .list {
    position: absolute; top: calc(100% + 4px); left: 0; z-index: 50; display: flex; flex-direction: column; min-width: 190px;
    max-height: min(60dvh, 360px); overflow-y: auto; padding: 5px; border-radius: 14px; transform-origin: top left;
    background: var(--bg); border: 1px solid color-mix(in srgb, var(--muted) 28%, transparent);
    box-shadow: 0 12px 32px rgb(0 0 0 / 0.25);
  }
  .list.from-right { left: auto; right: 0; transform-origin: top right; }
  .list button {
    display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-shrink: 0; padding: 0.5rem 0.7rem;
    border-radius: 10px; text-align: left; font-size: 0.88rem; white-space: nowrap;
  }
  .list button:hover, .list button:focus-visible { background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--fg); outline: none; }
  .list button[aria-selected='true'] { color: var(--accent); font-weight: 600; }
  /* A phone: the words start at the left edge of the page. */
  :global(html.mobile) .value { height: 40px; min-height: 0; padding: 0 0.4rem 0 0.15rem; font-size: 0.98rem; }
  :global(html.mobile) .value:hover, :global(html.mobile) .value.open { background: transparent; }
  :global(html.mobile) .list button { font-size: 1rem; padding: 0.75rem 0.8rem; }
</style>
