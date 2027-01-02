<script lang="ts">
  import { untrack } from 'svelte'
  import { t } from '../i18n'
  import CardDialog from '../stats/CardDialog.svelte'
  import { today, weeksOf } from '../stats/compute'
  import { monthName, number } from '../stats/format'
  import type { StatsCard } from '../stats/statsCard'
  import type { SharedCard } from './shareCards'

  // What a plugin counts, as a picture to share: made in the same dialog as the app's statistics.
  let { cards, show, onClose }: { cards: SharedCard[]; show: string; onClose: () => void } = $props()

  let shown = $state(untrack(() => show))
  const given = $derived(cards.find((c) => c.id === shown) ?? cards[0]!)
  const withShow = (f: SharedCard['main']) => ({ ...f, show: number })
  function chartOf(chart: SharedCard['chart']): StatsCard['chart'] {
    if (chart.kind === 'goal') return chart
    const { from, to, levels } = chart
    return { kind: 'calendar', weeks: weeksOf(from, to).map((week) => week.map((day) => ({ level: day ? (levels[day] ?? 0) : null, month: day?.endsWith('-01') ? monthName(day) : '' }))) }
  }
  const card = $derived<StatsCard>({ ...given, main: withShow(given.main), facts: given.facts.map(withShow), chart: chartOf(given.chart) })
</script>

<CardDialog title={t('quote.shareAction')} name="{given.name} {today()}" {card} kinds={cards.map((c) => ({ id: c.id, label: c.name }))} kind={shown} onKind={(id) => (shown = id)} {onClose} />
