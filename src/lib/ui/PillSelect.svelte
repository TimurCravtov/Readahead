<script lang="ts" generics="T extends string">
  import Icon from '../Icon.svelte'

  // A choice that reads as a line of text: the sort order, how notes are grouped.
  let {
    value = $bindable(),
    options,
    label,
  }: { value: T; options: readonly { id: T; label: string }[]; label: string } = $props()
</script>

<!-- With an arrow of our own: the system's sits hard against the edge of the box. -->
<span class="select">
  <select bind:value aria-label={label}>
    {#each options as o}<option value={o.id}>{o.label}</option>{/each}
  </select>
  <Icon name="chevron" size={14} />
</span>

<style>
  .select { position: relative; display: flex; }
  .select :global(svg) {
    position: absolute; right: 0.55rem; top: 50%; translate: 0 -50%; rotate: 90deg; color: var(--muted); pointer-events: none;
  }
  select {
    appearance: none; -webkit-appearance: none; field-sizing: content; cursor: pointer;
    height: 34px; padding: 0 1.9rem 0 0.7rem; border: none; border-radius: 999px; font: inherit; font-size: 0.85rem;
    font-weight: 550; color: var(--fg); background: transparent;
  }
  select:hover { background: color-mix(in srgb, var(--fg) 7%, transparent); }
  select option { background: var(--bg); color: var(--fg); }
  /* A phone: the words start at the left edge of the page. */
  :global(html.mobile) select { height: 40px; padding-left: 0.15rem; padding-right: 1.6rem; font-size: 0.98rem; }
  :global(html.mobile) select:hover { background: transparent; }
  :global(html.mobile) .select :global(svg) { right: 0.4rem; }
</style>
