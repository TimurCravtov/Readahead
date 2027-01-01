// npm test: spoiler-free "Up to here" search boundary (src/lib/reader/searchBound.ts).

import assert from 'node:assert/strict'
import test from 'node:test'
import { isAtOrBefore } from '../src/lib/reader/searchBound.ts'

test('earlier chapters pass and later chapters are filtered out', () => {
  const here = 'epubcfi(/6/14!/4/2,/1:0,/4/1:50)'
  assert.equal(isAtOrBefore('epubcfi(/6/10!/4/2,/1:5,/1:10)', here), true)
  assert.equal(isAtOrBefore('epubcfi(/6/16!/4/2,/1:0,/1:5)', here), false)
})

test('same chapter: matches on or before the current page pass, matches past the page end are excluded', () => {
  const here = 'epubcfi(/6/14!/4/2,/2/1:0,/4/1:50)'
  // Before the visible page in the same chapter
  assert.equal(isAtOrBefore('epubcfi(/6/14!/4/2,/1:0,/1:8)', here), true)
  // Inside the visible page (after page start, before page end)
  assert.equal(isAtOrBefore('epubcfi(/6/14!/4/2,/4/1:10,/4/1:20)', here), true)
  // Exactly at the end of the visible page
  assert.equal(isAtOrBefore('epubcfi(/6/14!/4/2,/4/1:50,/4/1:55)', here), true)
  // After the end of the visible page (spoiler in same chapter)
  assert.equal(isAtOrBefore('epubcfi(/6/14!/4/2,/4/1:51,/4/1:56)', here), false)
  assert.equal(isAtOrBefore('epubcfi(/6/14!/4/2,/6/1:0,/6/1:5)', here), false)
})

test('whole-page section CFIs (e.g. PDFs without text range) include the whole current page and earlier', () => {
  for (const here of ['epubcfi(/6/20!)', 'epubcfi(/6/20)']) {
    assert.equal(isAtOrBefore('epubcfi(/6/18!/4/2/1:0)', here), true)
    assert.equal(isAtOrBefore('epubcfi(/6/20!/4/2/1:0)', here), true)
    assert.equal(isAtOrBefore('epubcfi(/6/22!/4/2/1:0)', here), false)
  }
})
