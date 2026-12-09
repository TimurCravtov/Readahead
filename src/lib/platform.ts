/** A phone or tablet (the Android build; iOS is listed for when it gets one). */
export const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

/** The Google Play build (see .github/workflows/play.yml): the store updates it, and allows no other way. */
export const fromStore = !!import.meta.env.VITE_READAHEAD_STORE

// Styles for phones hang off this class on <html> (see `html.mobile` rules).
if (isMobile) document.documentElement.classList.add('mobile')
