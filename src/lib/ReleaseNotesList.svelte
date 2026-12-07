<script lang="ts">
  import type { ReleaseNotes } from './changelog'

  let { releases }: { releases: ReleaseNotes[] } = $props()

  function when(date: string | null): string {
    if (!date) return ''
    const d = new Date(`${date}T12:00:00`)
    return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
  }
</script>

<div class="notes">
  {#each releases as r (r.version)}
    <section>
      {#if releases.length > 1}
        <h3>Version {r.version}{#if r.date}<span class="date">{when(r.date)}</span>{/if}</h3>
      {/if}
      {#each r.groups as g, i (i)}
        {#if g.title}<h4>{g.title}</h4>{/if}
        <ul>
          {#each g.items as item, j (j)}<li>{item}</li>{/each}
        </ul>
      {/each}
    </section>
  {/each}
</div>

<style>
  .notes { text-align: left; font-size: 0.88rem; line-height: 1.45; }
  section + section { margin-top: 1rem; padding-top: 0.8rem; border-top: 1px solid color-mix(in srgb, var(--muted) 25%, transparent); }
  h3 { display: flex; align-items: baseline; gap: 0.5rem; margin: 0 0 0.3rem; font-size: 0.95rem; }
  .date { color: var(--muted); font-size: 0.8rem; font-weight: normal; }
  h4 { margin: 0.6rem 0 0.25rem; color: var(--accent); font-size: 0.78rem; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
  h3 + h4, section > h4:first-child { margin-top: 0.2rem; }
  ul { margin: 0; padding-left: 1.1rem; }
  li { margin: 0.2rem 0; }
  li::marker { color: var(--muted); }

  :global(html.mobile) .notes { font-size: 0.98rem; }
</style>
