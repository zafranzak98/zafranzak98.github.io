// Project tags (Deliverables, Tools, Skills shown) are shown in Title Case: the first letter of each
// word is a capital (also after a hyphen or slash). Only lowercase first letters change, so the wording
// and existing capitals (AR, InDesign) stay exactly as written. Zafran's portfolio-wide rule, 8 Dec 2026.
// Short joining words (and, a, the, of, ...) after the first word are left as written, so a tag in
// conventional Title Case ("A Short Film and a Live Showcase") shows exactly as typed.
const MINOR = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'nor', 'of', 'on', 'or', 'the', 'to', 'vs', 'with'])
export const titleCase = (s: string) =>
  s.replace(/(^|[\s\-/[(])([a-z][a-z']*)/g, (_m, before: string, word: string, at: number) =>
    at > 0 && before.trim() === '' && MINOR.has(word) ? before + word : before + word[0].toUpperCase() + word.slice(1))
