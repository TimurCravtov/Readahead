/** A phone or tablet (the Android build; iOS is listed for when it gets one). */
export const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

// Styles for phones hang off this class on <html> (see `html.mobile` rules).
if (isMobile) document.documentElement.classList.add('mobile')
