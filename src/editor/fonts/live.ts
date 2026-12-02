import { css as builtCss } from 'virtual:fonts'
import { FONTS_DIR, faceName, familyStack, familyVar, roleCss, type Family, type Typography } from '#/lib/typography'
import { fontBytes, fonts } from './library'

// The website's typography as the editor holds it now, shown in the page preview (never on the website).
//
// The website gets its fonts from the build (scripts/fonts.ts). In the editor the library can change
// before anything is built, so the preview is given the same rules worked out from the record here:
// the library fonts as FontFace objects made from their bytes (the editor's security policy allows no
// font addresses other than the website's own), and the role and family variables from roleCss, the
// function the build uses. A record being tried (Try on page) is shown instead of the saved one.
//
// The preview can be rebuilt by the editor (a new screen size, for example), so the rules are put back
// whenever they are missing.

let trying: Typography | null = null
const listeners = new Set<() => void>()
export const tryRecord = (t: Typography | null) => { trying = t; listeners.forEach((l) => l()); apply() }
export const triedRecord = () => trying
export const onTry = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

const frameDoc = () => (document.getElementById('preview-frame') as HTMLIFrameElement | null)?.contentDocument ?? null
const MARK = 'site-fonts-live'
const shown = new WeakMap<Document, { key: string; faces: FontFace[] }>()
let run = 0

// The CSS the record gives, for the families whose files could be read.
const cssFor = (t: Typography, loaded: Family[]) => {
  const available = new Map(loaded.map((f) => [f.id, f]))
  const stacks = loaded.map((f) => `${familyVar(f.id)}: ${familyStack(f, false)}`)
  return [stacks.length ? `:root { ${stacks.join('; ')}; }` : '', roleCss(t, available)].filter(Boolean).join('\n')
}

async function apply() {
  const doc = frameDoc()
  if (!doc?.head) return
  const t = trying ?? fonts.get().record
  const key = JSON.stringify(t) + [...fonts.get().files.keys()].join('|')
  if (shown.get(doc)?.key === key && doc.getElementById(MARK)) return
  const mine = ++run
  const win = doc.defaultView as (Window & typeof globalThis) | null
  if (!win) return
  // Every library font is made available to the preview: an element can name any of them.
  const faces: FontFace[] = []
  const loaded: Family[] = []
  for (const fam of t.families) {
    let ok = true
    for (const file of fam.files) {
      try {
        const bytes = await fontBytes(`${FONTS_DIR}/${file.file}`)
        const weight = Array.isArray(file.weight) ? `${file.weight[0]} ${file.weight[1]}` : String(file.weight)
        const stretch = file.stretch === undefined ? undefined : Array.isArray(file.stretch) ? `${file.stretch[0]}% ${file.stretch[1]}%` : `${file.stretch}%`
        const face = new win.FontFace(faceName(fam.id), bytes.slice().buffer, { weight, style: file.style, ...(stretch ? { stretch } : {}) })
        await face.load()
        faces.push(face)
      } catch { ok = false }
    }
    if (ok) loaded.push(fam)
  }
  if (mine !== run || frameDoc() !== doc) return // a newer change or a rebuilt preview took over
  const before = shown.get(doc)
  before?.faces.forEach((f) => doc.fonts.delete(f))
  faces.forEach((f) => doc.fonts.add(f))
  // The build's copy of the rules (from the editor page) is replaced by these while they differ.
  for (const s of doc.querySelectorAll<HTMLStyleElement>('style')) if (s.id !== MARK && builtCss && s.textContent === builtCss) s.media = 'not all'
  let style = doc.getElementById(MARK) as HTMLStyleElement | null
  if (!style) { style = doc.createElement('style'); style.id = MARK; doc.head.append(style) }
  style.textContent = cssFor(t, loaded)
  shown.set(doc, { key, faces })
}

// Keeps the preview in step with the library, and puts the rules back after the preview is rebuilt.
export function startLivePreview() {
  const stop = fonts.subscribe(() => { void apply() })
  const timer = window.setInterval(() => { void apply() }, 1000)
  void apply()
  return () => { stop(); window.clearInterval(timer) }
}
