// npm test: the search over the plugins in the settings (src/lib/plugins/find.ts).

import assert from 'node:assert/strict'
import test from 'node:test'
import { findPlugins, tagsIn } from '../src/lib/plugins/find.ts'

const list = [
  { name: 'Dictionary', author: 'Readahead', readme: '## Short description\n\nLooks words up in Wiktionary, a translation too.', tags: ['Learning'] },
  { name: 'Book Translator', author: 'Readahead', readme: '## Short description\r\n\r\nReads a book in Română.\r\n', tags: ['Без интернета'] },
  { name: 'Étoile', author: 'Someone', readme: '', tags: [] },
]
const found = (words) => findPlugins(list, words, (p) => p).map((p) => p.name)

test('nothing written: the list as it is', () => {
  assert.equal(findPlugins(list, '', (p) => p), list)
  assert.equal(findPlugins(list, '  ', (p) => p), list)
})

test('the name, the author and what it does', () => {
  assert.deepEqual(found('someone'), ['Étoile'])
  assert.deepEqual(found('wiktionary'), ['Dictionary'])
  assert.deepEqual(found('camera'), [])
})

test('every word, in any order, a part of one too', () => {
  assert.deepEqual(found('transl book'), ['Book Translator'])
  assert.deepEqual(found('book wiktionary'), [])
})

test('capitals and accents make no difference', () => {
  assert.deepEqual(found('ETOILE'), ['Étoile'])
  assert.deepEqual(found('romana'), ['Book Translator'])
})

test('one with the words in its name comes first', () => assert.deepEqual(found('transla'), ['Book Translator', 'Dictionary']))

test('a heading is not something a plugin does', () => assert.deepEqual(found('description'), []))

test('its tags, in the words they are shown in', () => {
  assert.deepEqual(found('learn'), ['Dictionary'])
  assert.deepEqual(found('без book'), ['Book Translator'])
})

test('the tags there are: those of most plugins first, and a plugin that is here and in the store counts once', () => {
  const a = { id: 'A', tags: ['notes', 'audio'] }
  assert.deepEqual(tagsIn([a, a, { id: 'B', tags: ['pdf', 'audio'] }, { id: 'C', tags: ['pdf'] }, { id: 'D', tags: [] }]), ['audio', 'pdf', 'notes'])
})
