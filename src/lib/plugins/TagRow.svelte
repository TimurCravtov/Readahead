<script lang="ts">
  import { t } from '../i18n'
  import Tag from '../library/Tag.svelte'
  import { tagName } from './tags'

  // The tags of the plugins here and in the store, on one line that scrolls sideways: pressing one leaves only the
  // plugins with it, and pressing it again brings the others back.
  let { tags, picked = $bindable() }: { tags: string[]; picked: string } = $props()

  let line = $state<HTMLElement>()
  let width = $state(0)
  /** Whether there is more of it at either end, where it fades out. */
  let more = $state({ left: false, right: false })
  function look() {
    if (line) more = { left: line.scrollLeft > 2, right: line.scrollLeft < line.scrollWidth - line.clientWidth - 2 }
  }
  $effect(() => {
    void [tags, width]
    look()
  })
  // One picked on a plugin may be out of sight here.
  $effect(() => {
    if (picked) line?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  })
  /** A mouse has only a wheel to go along it with. At its end the wheel is the page's again. */
  function onwheel(e: WheelEvent) {
    if (!line || !e.deltaY || e.deltaX || e.shiftKey || e.ctrlKey) return
    const from = line.scrollLeft
    line.scrollLeft += e.deltaY
    if (line.scrollLeft !== from) e.preventDefault()
  }
</script>

{#if tags.length}
  <div class="line" class:left={more.left} class:right={more.right} role="group" aria-label={t('tags.filter')} bind:this={line} bind:clientWidth={width} onscroll={look} {onwheel}>
    {#each tags as tag (tag)}
      <Tag name={tagName(tag)} on={picked === tag} onclick={() => (picked = picked === tag ? '' : tag)} />
    {/each}
  </div>
{/if}

<style>
  .line {
    --l: 0px; --r: 0px; --reach: -6px; display: flex; gap: 0.3rem; margin: -0.5rem 0 0; overflow-x: auto; scrollbar-width: none; overscroll-behavior-x: contain;
    mask-image: linear-gradient(to right, transparent, #000 var(--l), #000 calc(100% - var(--r)), transparent);
  }
  .line.left { --l: 28px; }
  .line.right { --r: 28px; }
  :global(html.mobile) .line { padding-block: 6px; margin-block: calc(-0.5rem - 6px) -6px; }
</style>
