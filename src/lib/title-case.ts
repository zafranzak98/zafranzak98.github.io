// Project tags (Deliverables, Tools, Skills shown) are shown in conventional Title Case (Zafran, 8 Dec
// 2026): the first letter of each word is a capital (also after a hyphen or slash), except short joining
// words (and, a, the, of, to, for, ...) after the first word, which are lowercase. Wording is never
// changed, and other capitals stay as written (AR, InDesign).
const MINOR = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'nor', 'of', 'on', 'or', 'the', 'to', 'vs', 'with'])
export const titleCase = (s: string) =>
  s.replace(/(^|[\s\-/[(])([A-Za-z][a-z']*)(?![A-Za-z])/g, (_m, before: string, word: string, at: number) => {
    if (at > 0 && before.trim() === '' && MINOR.has(word.toLowerCase())) return before + word.toLowerCase()
    return before + word[0].toUpperCase() + word.slice(1)
  })
