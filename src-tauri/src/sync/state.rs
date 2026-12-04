//! What gets synced, and how two copies of it are merged.
//!
//! Everything a device knows about the reader's own data goes into one JSON
//! document: per book (keyed by the same content hash on every device) the
//! reading position, the highlights, the bookmarks and tombstones for the ones
//! that were deleted, and when the book was last added and removed. The book
//! files travel separately (see `mod.rs`); this document says which should exist.
//!
//! Merging is a pure function of two documents, so it works the same whichever
//! provider carries them and can be tested without a network or a database.

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// Deleted items are remembered this long (so a device that was off for a month
/// still learns about the deletion), then forgotten.
const TOMBSTONE_TTL_MS: i64 = 90 * 24 * 60 * 60 * 1000;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct SyncState {
    #[serde(default)]
    pub version: u32,
    #[serde(default)]
    pub books: BTreeMap<String, BookState>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct BookState {
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub author: String,
    #[serde(default)]
    pub format: String,
    /// Latest time any device added the book.
    #[serde(default)]
    pub added_at: i64,
    /// Latest time any device removed it. Adding it again later brings it back.
    #[serde(default)]
    pub removed_at: Option<i64>,
    #[serde(default)]
    pub progress: Option<ProgressState>,
    #[serde(default)]
    pub highlights: Vec<HighlightState>,
    #[serde(default)]
    pub bookmarks: Vec<BookmarkState>,
    #[serde(default)]
    pub tombstones: Vec<Tombstone>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProgressState {
    pub location: String,
    pub progress: f64,
    pub page: Option<i64>,
    pub total_pages: Option<i64>,
    pub last_read_at: i64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct HighlightState {
    pub cfi: String,
    pub section: i64,
    pub color: String,
    pub style: String,
    pub text: String,
    pub progress: Option<f64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BookmarkState {
    pub cfi: String,
    pub name: String,
    pub section: i64,
    pub label: String,
    pub excerpt: String,
    pub progress: f64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Tombstone {
    /// "highlight" or "bookmark".
    pub kind: String,
    pub cfi: String,
    pub deleted_at: i64,
}

impl BookState {
    /// Removed more recently than it was added, so it should not be on any device.
    pub fn is_removed(&self) -> bool {
        self.removed_at.is_some_and(|r| r >= self.added_at)
    }
}

/// Something with an address (`cfi`) and a time it last changed.
trait Item: Clone {
    fn cfi(&self) -> &str;
    /// The newer of created and updated: rows from before updates were tracked have only created.
    fn stamp(&self) -> i64;
}

impl Item for HighlightState {
    fn cfi(&self) -> &str {
        &self.cfi
    }
    fn stamp(&self) -> i64 {
        self.updated_at.max(self.created_at)
    }
}

impl Item for BookmarkState {
    fn cfi(&self) -> &str {
        &self.cfi
    }
    fn stamp(&self) -> i64 {
        self.updated_at.max(self.created_at)
    }
}

/// The newest copy of each address; on a tie, `a`'s.
fn newest<T: Item>(a: &[T], b: &[T]) -> BTreeMap<String, T> {
    let mut out: BTreeMap<String, T> = BTreeMap::new();
    for item in a.iter().chain(b) {
        match out.get(item.cfi()) {
            Some(have) if have.stamp() >= item.stamp() => {}
            _ => {
                out.insert(item.cfi().to_string(), item.clone());
            }
        }
    }
    out
}

fn prefer(a: &str, b: &str) -> String {
    if a.is_empty() { b } else { a }.to_string()
}

pub fn merge_book(a: &BookState, b: &BookState, now: i64) -> BookState {
    // The most recently read position wins.
    let progress = match (&a.progress, &b.progress) {
        (Some(x), Some(y)) => Some(if y.last_read_at > x.last_read_at { y } else { x }.clone()),
        (Some(x), None) => Some(x.clone()),
        (None, y) => y.clone(),
    };

    // A deletion is remembered by its newest time.
    let mut tombs: BTreeMap<(String, String), i64> = BTreeMap::new();
    for t in a.tombstones.iter().chain(&b.tombstones) {
        let at = tombs.entry((t.kind.clone(), t.cfi.clone())).or_insert(t.deleted_at);
        *at = (*at).max(t.deleted_at);
    }
    let deleted = |kind: &str, cfi: &str, stamp: i64| {
        tombs.get(&(kind.to_string(), cfi.to_string())).is_some_and(|&at| at >= stamp)
    };

    let highlights: Vec<_> = newest(&a.highlights, &b.highlights)
        .into_values()
        .filter(|h| !deleted("highlight", &h.cfi, h.stamp()))
        .collect();
    let bookmarks: Vec<_> = newest(&a.bookmarks, &b.bookmarks)
        .into_values()
        .filter(|m| !deleted("bookmark", &m.cfi, m.stamp()))
        .collect();

    // A tombstone stays while it is recent and nothing newer has taken the item's place.
    let tombstones = tombs
        .iter()
        .filter(|((kind, cfi), &at)| {
            let revived = match kind.as_str() {
                "highlight" => highlights.iter().any(|h| h.cfi == *cfi && h.stamp() > at),
                _ => bookmarks.iter().any(|m| m.cfi == *cfi && m.stamp() > at),
            };
            now - at < TOMBSTONE_TTL_MS && !revived
        })
        .map(|((kind, cfi), &deleted_at)| Tombstone { kind: kind.clone(), cfi: cfi.clone(), deleted_at })
        .collect();

    BookState {
        title: prefer(&a.title, &b.title),
        author: prefer(&a.author, &b.author),
        format: prefer(&a.format, &b.format),
        added_at: a.added_at.max(b.added_at),
        removed_at: a.removed_at.max(b.removed_at),
        progress,
        highlights,
        bookmarks,
        tombstones,
    }
}

/// Merge two documents. Books known to only one side are kept as they are, so
/// a device never drops what another device has synced.
pub fn merge(a: &SyncState, b: &SyncState, now: i64) -> SyncState {
    let empty = BookState::default();
    let mut books = BTreeMap::new();
    for id in a.books.keys().chain(b.books.keys()) {
        books.entry(id.clone()).or_insert_with(|| {
            merge_book(a.books.get(id).unwrap_or(&empty), b.books.get(id).unwrap_or(&empty), now)
        });
    }
    SyncState { version: 1, books }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DAY: i64 = 24 * 60 * 60 * 1000;

    fn hl(cfi: &str, color: &str, at: i64) -> HighlightState {
        HighlightState {
            cfi: cfi.into(),
            section: 0,
            color: color.into(),
            style: "highlight".into(),
            text: "t".into(),
            progress: None,
            created_at: at,
            updated_at: at,
        }
    }

    fn book(highlights: Vec<HighlightState>, tombstones: Vec<Tombstone>) -> BookState {
        BookState { highlights, tombstones, ..Default::default() }
    }

    fn state(b: BookState) -> SyncState {
        SyncState { version: 1, books: BTreeMap::from([("b".to_string(), b)]) }
    }

    fn progress(at: i64, loc: &str) -> Option<ProgressState> {
        Some(ProgressState { location: loc.into(), progress: 0.5, page: None, total_pages: None, last_read_at: at })
    }

    #[test]
    fn newest_reading_position_wins() {
        let a = BookState { progress: progress(100, "old"), ..Default::default() };
        let b = BookState { progress: progress(200, "new"), ..Default::default() };
        assert_eq!(merge_book(&a, &b, 1000).progress.unwrap().location, "new");
        assert_eq!(merge_book(&b, &a, 1000).progress.unwrap().location, "new");
    }

    #[test]
    fn highlights_from_both_sides_are_kept() {
        let a = book(vec![hl("a", "yellow", 1)], vec![]);
        let b = book(vec![hl("b", "blue", 2)], vec![]);
        let m = merge_book(&a, &b, 1000);
        assert_eq!(m.highlights.len(), 2);
    }

    #[test]
    fn the_newer_edit_of_the_same_highlight_wins() {
        let a = book(vec![hl("a", "yellow", 1)], vec![]);
        let b = book(vec![hl("a", "green", 5)], vec![]);
        assert_eq!(merge_book(&a, &b, 1000).highlights[0].color, "green");
        assert_eq!(merge_book(&b, &a, 1000).highlights[0].color, "green");
    }

    #[test]
    fn a_deletion_removes_the_older_copy_everywhere() {
        let a = book(vec![hl("a", "yellow", 1)], vec![]);
        let b = book(vec![], vec![Tombstone { kind: "highlight".into(), cfi: "a".into(), deleted_at: 3 }]);
        let m = merge_book(&a, &b, 1000);
        assert!(m.highlights.is_empty());
        assert_eq!(m.tombstones.len(), 1);
        // Merging the result with the stale copy again changes nothing.
        assert_eq!(merge_book(&m, &a, 1000), m);
    }

    #[test]
    fn a_highlight_made_again_after_deletion_survives_and_clears_the_tombstone() {
        let a = book(vec![hl("a", "pink", 9)], vec![]);
        let b = book(vec![], vec![Tombstone { kind: "highlight".into(), cfi: "a".into(), deleted_at: 3 }]);
        let m = merge_book(&a, &b, 1000);
        assert_eq!(m.highlights.len(), 1);
        assert!(m.tombstones.is_empty());
    }

    #[test]
    fn old_tombstones_are_forgotten() {
        let b = book(vec![], vec![Tombstone { kind: "highlight".into(), cfi: "a".into(), deleted_at: 1 }]);
        let m = merge_book(&BookState::default(), &b, 100 * DAY);
        assert!(m.tombstones.is_empty());
    }

    #[test]
    fn books_known_to_one_side_are_kept() {
        let a = state(book(vec![hl("a", "yellow", 1)], vec![]));
        let b = SyncState { version: 1, books: BTreeMap::from([("other".to_string(), BookState::default())]) };
        let m = merge(&a, &b, 1000);
        assert_eq!(m.books.len(), 2);
    }

    #[test]
    fn a_removed_book_stays_removed_until_added_again() {
        let kept = BookState { added_at: 5, ..Default::default() };
        let removed = BookState { added_at: 5, removed_at: Some(9), ..Default::default() };
        assert!(merge_book(&kept, &removed, 1000).is_removed());
        let readded = BookState { added_at: 12, ..Default::default() };
        assert!(!merge_book(&removed, &readded, 1000).is_removed());
    }

    #[test]
    fn merging_is_idempotent_and_symmetric() {
        let a = state(BookState {
            progress: progress(5, "x"),
            highlights: vec![hl("a", "yellow", 1), hl("c", "blue", 7)],
            tombstones: vec![Tombstone { kind: "highlight".into(), cfi: "b".into(), deleted_at: 4 }],
            ..Default::default()
        });
        let b = state(BookState {
            progress: progress(9, "y"),
            highlights: vec![hl("b", "green", 2), hl("c", "pink", 8)],
            ..Default::default()
        });
        let ab = merge(&a, &b, 1000);
        assert_eq!(ab, merge(&b, &a, 1000));
        assert_eq!(ab, merge(&ab, &a, 1000));
        assert_eq!(ab, merge(&ab, &b, 1000));
    }
}
