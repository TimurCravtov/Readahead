<script lang="ts">
  import { untrack } from 'svelte'
  import { t } from '../i18n'
  import CardDialog from './CardDialog.svelte'
  import { booksOf, daysOf, levels, recordsOf, startDay, streaks, totalsOf, today, weekHours, weeksOf, type Measure } from './compute'
  import { amount, briefDay, compact, dayName, duration, hourName, monthName, number } from './format'
  import type { Session } from './session'
  import { CARD_KINDS, type CardFact, type CardKind, type StatsCard } from './statsCard'

  // The statistics as a picture: what the page shows now, by its filters.
  let {
    sessions,
    from,
    to,
    calendar,
    measure,
    about,
    kind,
    onClose,
  }: {
    /** Of all time, of the book chosen if there is one. */
    sessions: Session[]
    from: string
    to: string
    calendar: { from: string; to: string }
    measure: Measure
    /** The title of the book chosen. */
    about: string
    kind: CardKind
    onClose: () => void
  } = $props()

  let shown = $state(untrack(() => kind))

  const within = (a: string, b: string) => sessions.filter((s) => (!a || startDay(s) >= a) && startDay(s) <= b)

  const card = $derived.by((): StatsCard => {
    // The year of squares is always a year: its numbers are of that, too.
    const [first, last] = shown === 'calendar' ? [calendar.from, calendar.to] : [from, to]
    const some = within(first, last)
    const sums = totalsOf(some)
    const days = daysOf(some)
    const begins = first || (some[0] ? startDay(some[0]) : last)
    const ends = last > today() ? today() : last
    const books: CardFact = { value: sums.books, show: number, label: t('stats.nBooks', { n: sums.books }) }
    const words: CardFact = { value: sums.words, show: compact, label: t('stats.words') }
    const read: CardFact = { value: sums.days, show: number, label: t('stats.days', { n: sums.days }) }
    const base = { about, period: `${briefDay(begins)} – ${briefDay(ends)}`, main: { value: sums.seconds, show: duration, label: t('stats.time') } }

    if (shown === 'calendar') {
      const longest = streaks(days, today()).longest
      const inside = [...days.values()].filter((d) => d.day >= first && d.day <= last)
      const level = levels(inside.map((d) => d[measure]))
      const weeks = weeksOf(first, last).map((week) =>
        week.map((day) => ({ level: day ? level(days.get(day)?.[measure] ?? 0) : null, month: day?.endsWith('-01') ? monthName(day) : '' })),
      )
      const streak = { value: longest, show: (n: number) => t('stats.nDays', { n }), label: t('stats.longestStreak') }
      return { ...base, title: t('stats.cardCalendar'), facts: about ? [read, streak, words] : [read, streak, books], chart: { kind: 'calendar', weeks } }
    }
    if (shown === 'clock') {
      const grid = weekHours(some)
      const level = levels(grid.flat().map((s) => s[measure]))
      const { hour, median } = recordsOf(some)
      const facts = [
        ...(hour === null ? [] : [{ value: 0, show: () => hourName(hour), label: t('stats.hour') }]),
        { value: median, show: duration, label: t('stats.median') },
        read,
      ]
      const chart = { kind: 'clock' as const, levels: grid.map((row) => row.map((s) => level(s[measure]))), days: grid.map((_, i) => dayName(i)), hours: [0, 6, 12, 18].map(hourName) }
      return { ...base, title: t('stats.cardClock'), facts, chart }
    }
    const list = booksOf(some).map((b) => ({ title: b.title || '?', sum: amount(b, measure), levels: b.strands.map(levels(b.strands)) }))
    const pages: CardFact = { value: sums.pages, show: compact, label: t('stats.pages') }
    return { ...base, title: t('stats.cardBooks'), facts: about ? [read, words, pages] : [books, words, pages], chart: { kind: 'books', books: list } }
  })

  const kinds = CARD_KINDS.map((id) => ({ id, label: t(id === 'calendar' ? 'stats.calendar' : id === 'clock' ? 'stats.clock' : 'stats.books') }))
</script>

<CardDialog
  title={t('stats.cardDialog')}
  name="{t('stats.fileName', { date: today() })} - {card.title}"
  {card}
  {kinds}
  kind={shown}
  onKind={(id) => (shown = id as CardKind)}
  {onClose}
/>
