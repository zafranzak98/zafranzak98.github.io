import { css } from 'virtual:fonts'

// The library fonts and typography roles, added to the page once. Nothing is added while every role
// is on the built-in Instrument Sans, so the website then looks exactly as designed. In the editor,
// the page preview copies this from the editor page with the rest of the styles.
if (css && typeof document !== 'undefined' && !document.getElementById('site-fonts')) {
  const style = document.createElement('style')
  style.id = 'site-fonts'
  style.textContent = css
  document.head.append(style)
}
