// Project tags (Deliverables, Tools, Skills shown) are shown in Title Case: the first letter of every
// word is a capital (also after a hyphen or slash). Only lowercase first letters change, so the wording
// and existing capitals (AR, InDesign) stay exactly as written. Zafran's portfolio-wide rule, 8 Dec 2026.
export const titleCase = (s: string) => s.replace(/(^|[\s\-/[(])([a-z])/g, (_m, before: string, letter: string) => before + letter.toUpperCase())
