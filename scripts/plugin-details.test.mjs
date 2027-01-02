// npm test: what a plugin may change about a book (src/lib/plugins/details.ts).
import assert from 'node:assert/strict'
import test from 'node:test'
import { withChanges } from '../src/lib/plugins/details.ts'

const details = { series: '', seriesIndex: '', publisher: 'Ace', language: 'en', published: '', isbn: '', description: 'Sand.', genres: ['Fiction'] }
const book = { id: '1', title: 'dune', author: 'Herbert', details }

test('only what is named changes', () => {
  const made = withChanges(book, { title: ' Dune ', series: 'Dune', seriesIndex: '1', description: '' })
  assert.deepEqual(made, { title: 'Dune', author: 'Herbert', details: { ...details, series: 'Dune', seriesIndex: '1', description: '' } })
  assert.equal(details.series, '', 'the book given stays as it was')
  assert.deepEqual(withChanges(book, {}), { title: 'dune', author: 'Herbert', details })
})

test('what cannot be used is refused', () => {
  for (const [given, says] of [
    [null, 'object'],
    [['a'], 'object'],
    [{ title: ' ' }, 'empty'],
    [{ series: 1 }, 'text'],
    [{ seriesIndex: '1'.repeat(21) }, 'longer'],
    [{ id: '2' }, 'cannot be changed'],
    [{ genres: [] }, 'cannot be changed'],
    [JSON.parse('{"__proto__": "x"}'), 'cannot be changed'],
  ])
    assert.throws(() => withChanges(book, given), (e) => e.message.includes(says), JSON.stringify(given))
})
