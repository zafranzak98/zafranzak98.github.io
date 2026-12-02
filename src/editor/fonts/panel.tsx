import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import layouts from 'virtual:layouts'
import { BUILT_IN, BUILT_IN_NAME, ROLES, ROLE_NAMES, roleSettings, typographySchema, type Family, type FontFile } from '#/lib/typography'
import { categories, projects } from '#/lib/site'
import { TrashIcon } from '../icons'
import { fontBytes, fontPath, fonts, useFonts } from './library'
import { offers } from './sync'
import { familyBytes, familyStyles, filePaths, mergeIntake, missingStyles, removeFamily, renameFamily, replaceFile, styleName, takeIn, whereUsed, type Refused } from './intake'
import './fonts.css'

// The Fonts panel on the left: the website's font library. Add font files, see each font in its own
// letters, read its licence, rename, replace or remove it, and try it on the page being edited.
// Nothing here changes the published website until the library is saved and published; trying a font
// on the page shows it in the editor's preview only and is never saved.

const ACCEPT = '.woff2,.woff,.ttf,.otf'
const SAMPLE = 'Cancel Me, Not!\nabcdefghijklmnopqrstuvwxyz 0123456789'
const INSTRUMENT_STACK = "'Instrument Sans Variable', system-ui, sans-serif"

// Pages by the names Zafran knows them by, for "where it is used".
const PAGE_NAMES: Record<string, string> = Object.fromEntries([
  ...projects.map((p) => [p.slug, p.title]),
  ...categories.map((c) => [`category:${c.slug}`, c.name]),
])
const LAYOUTS = layouts as Record<string, unknown>

const fileName = (f: FontFile) => f.file.split('/')[1]
const pathOf = (fam: Family, f: FontFile) => fontPath(fam.id, fileName(f))
const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// The CSS descriptors of a file, so one name covers every style of a family.
const descriptors = (f: FontFile): FontFaceDescriptors => ({
  weight: Array.isArray(f.weight) ? `${f.weight[0]} ${f.weight[1]}` : String(f.weight),
  style: f.style,
  ...(f.stretch === undefined ? {} : { stretch: Array.isArray(f.stretch) ? `${f.stretch[0]}% ${f.stretch[1]}%` : `${f.stretch}%` }),
})

// The file closest to Regular, used to show a family's name in its own letters.
const regularOf = (fam: Family) =>
  [...fam.files].sort((a, b) => {
    const d = (f: FontFile) => (f.style === 'italic' ? 1000 : 0) + (Array.isArray(f.weight) ? (f.weight[0] <= 400 && f.weight[1] >= 400 ? 0 : Math.abs(400 - f.weight[0])) : Math.abs(400 - f.weight))
    return d(a) - d(b)
  })[0]

// ---- Loading fonts from their bytes

// Saved files are read once per visit; files not saved yet come straight from the library state.
const saved = new Map<string, Promise<Uint8Array>>()
function bytesFor(path: string): Promise<Uint8Array> {
  const pending = fonts.get().files.get(path)
  if (pending) return Promise.resolve(pending)
  let p = saved.get(path)
  if (!p) {
    p = fontBytes(path)
    saved.set(path, p)
    p.catch(() => saved.delete(path)) // a failed read is tried again next time
  }
  return p
}

let faceCount = 0
type Faces = { name: string; ready: boolean; error?: string }

// Registers the given files of a family on the editor's own document under one new name, for
// previews. Removed again when the view closes or the files change.
function useFaces(fam: Family | undefined, files: FontFile[]): Faces {
  const key = fam ? files.map((f) => `${pathOf(fam, f)}:${f.sha256 ?? ''}`).join('|') : ''
  const [faces, setFaces] = useState<Faces>({ name: '', ready: false })
  useEffect(() => {
    if (!fam || !key) return
    const name = `fm-preview-${++faceCount}`
    const added: FontFace[] = []
    let gone = false
    setFaces({ name, ready: false })
    Promise.all(files.map(async (f) => {
      const face = new FontFace(name, (await bytesFor(pathOf(fam, f))).slice().buffer as ArrayBuffer, descriptors(f))
      await face.load()
      if (gone) return
      document.fonts.add(face)
      added.push(face)
    })).then(
      () => { if (!gone) setFaces({ name, ready: true }) },
      (e: Error) => { if (!gone) setFaces({ name, ready: false, error: e?.message || 'The font could not be loaded.' }) },
    )
    return () => { gone = true; added.forEach((f) => document.fonts.delete(f)) }
  }, [key])
  return faces
}

// ---- Trying a font on the page (the editor's preview only, never saved)

type Trial = { id: string; role: 'text' | 'titles' }
let trying: { doc: Document; faces: FontFace[] } | null = null
let tryRun = 0

function stopTrying() {
  tryRun++
  if (!trying) return
  trying.doc.getElementById('font-try')?.remove()
  for (const f of trying.faces) try { trying.doc.fonts.delete(f) } catch { /* the preview was already reloaded */ }
  trying = null
}

async function tryOnPage(fam: Family, role: Trial['role']) {
  stopTrying()
  const run = tryRun
  const frame = document.getElementById('preview-frame') as HTMLIFrameElement | null
  const win = frame?.contentWindow as (Window & typeof globalThis) | null | undefined
  const doc = frame?.contentDocument
  if (!win || !doc) throw new Error('The page preview is not open.')
  const name = `fm-try-${++faceCount}`
  // The preview's own FontFace: a font made in this window cannot be added to the preview's document.
  const faces = await Promise.all(fam.files.map(async (f) => {
    const face = new win.FontFace(name, (await bytesFor(pathOf(fam, f))).slice().buffer as ArrayBuffer, descriptors(f))
    await face.load()
    return face
  }))
  if (run !== tryRun) return // switched off or changed while loading
  faces.forEach((f) => doc.fonts.add(f))
  const style = doc.createElement('style')
  style.id = 'font-try'
  // Titles: the titles only. Text: the page's text, with titles kept on the built-in font as designed.
  style.textContent = role === 'titles'
    ? `.c { font-family: '${name}' !important; }`
    : `body { font-family: '${name}' !important; } .c { font-family: ${INSTRUMENT_STACK} !important; }`
  doc.head.append(style)
  trying = { doc, faces }
}

// ---- The panel

export function FontsPanel() {
  const s = useFonts()
  const offer = useSyncExternalStore(offers.subscribe, offers.get, offers.get).draft
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [result, setResult] = useState<{ added: string[]; refused: Refused[] } | null>(null)
  const [said, setSaid] = useState('')
  const [trial, setTrial] = useState<Trial | null>(null)
  const [trialError, setTrialError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const lastOpened = useRef<string | null>(null)

  const used = useMemo(() => whereUsed(s.record, LAYOUTS, PAGE_NAMES), [s.record])
  const builtInUse = ROLES.filter((r) => roleSettings(s.record, r).family === BUILT_IN).map((r) => ROLE_NAMES[r])
  const families = s.record.families.filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase()))
  const showBuiltIn = BUILT_IN_NAME.toLowerCase().includes(query.trim().toLowerCase())
  const open = s.record.families.find((f) => f.id === openId)
  const triedFamily = trial ? s.record.families.find((f) => f.id === trial.id) : undefined
  const tryKey = triedFamily ? `${trial!.role}|${filePaths(triedFamily).join('|')}` : ''

  // Try on page follows the choice, and is undone when switched off, changed, or the panel closes.
  useEffect(() => {
    if (!triedFamily || !trial) { stopTrying(); return }
    setTrialError('')
    tryOnPage(triedFamily, trial.role).catch((e: Error) => { setTrialError(e?.message || 'The font could not be shown on the page.'); setTrial(null) })
  }, [tryKey])
  useEffect(() => () => stopTrying(), [])

  // Back to the list: focus returns to the font that was open.
  useEffect(() => {
    if (open || !lastOpened.current) return
    const id = lastOpened.current
    lastOpened.current = null
    // A removed font is no longer listed: focus goes to the list's heading instead.
    setTimeout(() => (list.current?.querySelector<HTMLElement>(`[data-font="${id}"]`) ?? document.getElementById('fm-my-fonts'))?.focus(), 0)
  }, [open])

  const add = async (files: File[]) => {
    if (!files.length || busy) return
    setBusy(true)
    setResult(null)
    setSaid(`Checking ${plural(files.length, 'file')}.`)
    try {
      const r = await takeIn(files, fonts.get().record)
      if (r.files.size) fonts.update((now) => mergeIntake(now, { record: r.record, files: r.files }))
      setResult({ added: r.added, refused: r.refused })
      setSaid([r.added.length ? `${plural(r.added.length, 'file')} added.` : '', r.refused.length ? `${plural(r.refused.length, 'file')} not added.` : ''].filter(Boolean).join(' '))
    } catch (e) {
      setSaid(`The files could not be added: ${(e as Error).message}`)
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div className="fm-panel">
      <h2 className="fm-title">Fonts</h2>
      {open ? (
        <FamilyView
          fam={open}
          pending={filePaths(open).some((p) => s.files.has(p))}
          usedBy={used.get(open.id) ?? []}
          trial={trial?.id === open.id ? trial : null}
          trialError={trialError}
          onTry={setTrial}
          onBack={() => { lastOpened.current = open.id; setOpenId(null) }}
          announce={setSaid}
        />
      ) : (
        <>
          {offer && (
            <div className="fm-result fm-offer">
              <p>A fonts draft saved {new Date(offer.date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} has not been published.</p>
              <button type="button" className="fm-button" disabled={busy} onClick={async () => {
                setBusy(true)
                try { setSaid(await offer.open()) } catch (e) { setSaid(`The fonts draft could not be opened: ${(e as Error).message}`) } finally { setBusy(false) }
              }}>Open the fonts draft</button>
            </div>
          )}
          <div
            className={`fm-drop${over ? ' is-over' : ''}`}
            onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]) }}
          >
            <p className="fm-drop-text">Drop font files here</p>
            <p className="fm-hint">.woff2, .woff, .ttf or .otf, up to 10 MB each</p>
            <button type="button" className="fm-button" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Checking files' : 'Choose files'}</button>
            <input ref={input} className="sr-only" type="file" multiple accept={ACCEPT} tabIndex={-1} aria-label="Choose font files" onChange={(e) => add([...(e.target.files ?? [])])} />
          </div>

          {result && (result.added.length > 0 || result.refused.length > 0) && (
            <div className="fm-result">
              {result.added.length > 0 && <><h3>Added</h3><ul>{result.added.map((m) => <li key={m}>{m}</li>)}</ul></>}
              {result.refused.length > 0 && <><h3>Not added</h3><ul>{result.refused.map((r, i) => <li key={i}><b>{r.name}</b>: {r.why}</li>)}</ul></>}
              <button type="button" className="fm-link" onClick={() => setResult(null)}>Hide this message</button>
            </div>
          )}

          <label className="fm-field fm-search">
            <span>Search my fonts</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>

          <h3 className="fm-heading" id="fm-my-fonts" tabIndex={-1}>My fonts</h3>
          <ul className="fm-list" aria-labelledby="fm-my-fonts" ref={list}>
            {showBuiltIn && (
              <li className="fm-row is-built-in">
                <span className="fm-name" style={{ fontFamily: INSTRUMENT_STACK }}>{BUILT_IN_NAME}</span>
                <span className="fm-meta"><span className="fm-tag">Built in</span> 400 to 700 variable, with narrow widths</span>
                <span className="fm-meta">{builtInUse.length ? `Used for ${builtInUse.join(', ')}` : 'Not used at the moment'}</span>
              </li>
            )}
            {families.map((f) => <FamilyRow key={f.id} fam={f} pending={filePaths(f).some((p) => s.files.has(p))} usedBy={used.get(f.id) ?? []} trying={trial?.id === f.id} onOpen={() => setOpenId(f.id)} />)}
          </ul>
          {!families.length && (query.trim() ? <p className="fm-hint fm-pad">No font matches “{query.trim()}”.</p> : <p className="fm-hint fm-pad">Fonts you add appear here.</p>)}
        </>
      )}
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
    </div>
  )
}

function FamilyRow({ fam, pending, usedBy, trying, onOpen }: { fam: Family; pending: boolean; usedBy: string[]; trying: boolean; onOpen: () => void }) {
  const faces = useFaces(fam, [regularOf(fam)])
  return (
    <li className="fm-row">
      <button type="button" className="fm-open" data-font={fam.id} onClick={onOpen}>
        <span className="fm-name" style={faces.ready ? { fontFamily: `'${faces.name}', ${INSTRUMENT_STACK}` } : undefined}>{fam.name}</span>
        <span className="fm-meta">{familyStyles(fam)} · {size(familyBytes(fam))}</span>
        <span className="fm-meta">
          {pending && <><span className="fm-tag is-pending">Not saved yet</span>{' '}</>}
          {trying && <><span className="fm-tag">On the page now</span>{' '}</>}
          {usedBy.length ? `Used in ${usedBy.join(', ')}` : 'Not used yet'}
        </span>
      </button>
    </li>
  )
}

// ---- One font, opened

function FamilyView({ fam, pending, usedBy, trial, trialError, onTry, onBack, announce }: {
  fam: Family; pending: boolean; usedBy: string[]; trial: Trial | null; trialError: string
  onTry: (t: Trial | null) => void; onBack: () => void; announce: (s: string) => void
}) {
  const s = useFonts()
  const id = useId()
  const faces = useFaces(fam, fam.files)
  const [sample, setSample] = useState(SAMPLE)
  const [role, setRole] = useState<Trial['role']>(trial?.role ?? 'titles')
  const [name, setName] = useState(fam.name)
  const [renameError, setRenameError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [blocked, setBlocked] = useState<string[] | null>(null)
  const [replaceNote, setReplaceNote] = useState('')
  const replaceInput = useRef<HTMLInputElement>(null)
  const replacing = useRef<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  useEffect(() => setName(fam.name), [fam.name])

  const family = faces.ready ? `'${faces.name}', ${INSTRUMENT_STACK}` : undefined
  const missing = missingStyles(fam)

  const rename = () => {
    try {
      const record = renameFamily(fonts.get().record, fam.id, name)
      fonts.update((now) => ({ ...now, record }))
      setRenameError('')
      announce(`Renamed to ${record.families.find((f) => f.id === fam.id)?.name}. Pages using it keep it.`)
    } catch (e) {
      setRenameError((e as Error).message)
    }
  }

  const remove = () => {
    const r = removeFamily(fonts.get(), fam.id, LAYOUTS, PAGE_NAMES)
    if ('usedBy' in r) { setBlocked(r.usedBy); setConfirming(false); return }
    if (trial) onTry(null)
    fonts.set(r.state)
    announce(`${fam.name} removed. It leaves your website when you next save.`)
    onBack()
  }

  const replace = async (file: File | undefined) => {
    const old = replacing.current
    replacing.current = null
    if (replaceInput.current) replaceInput.current.value = ''
    if (!file || !old) return
    setReplaceNote(`Checking ${file.name}.`)
    const r = await replaceFile(fonts.get(), fam.id, old, file)
    if ('why' in r) { setReplaceNote(`${r.name} was not used: ${r.why}`); announce(`${r.name} was not used.`); return }
    fonts.set(r.state)
    setReplaceNote(r.message)
    announce(r.message)
  }

  const setLicence = (licence: Family['licence'] | undefined) => {
    const record = typographySchema.parse({ ...s.record, families: s.record.families.map((f) => (f.id === fam.id ? { ...f, licence } : f)) })
    fonts.update((now) => ({ ...now, record }))
    announce('Licence details saved to this font.')
  }

  // Previews: each file in its own style; a variable file at its lightest and heaviest.
  const previews = fam.files.flatMap((f) => (Array.isArray(f.weight)
    ? [...new Set(f.weight)].map((w) => ({ key: `${f.file}-${w}`, label: `${f.style === 'italic' ? 'Italic, weight' : 'Weight'} ${w}`, weight: w, style: f.style }))
    : [{ key: f.file, label: styleName(f), weight: f.weight, style: f.style }]))

  return (
    <div className="fm-family">
      <button type="button" className="fm-link fm-back" onClick={onBack}>‹ Back to my fonts</button>
      <h3 className="fm-family-name" ref={heading} tabIndex={-1} style={family ? { fontFamily: family } : undefined}>{fam.name}</h3>
      <p className="fm-meta">
        {pending && <><span className="fm-tag is-pending">Not saved yet</span>{' '}</>}
        {usedBy.length ? `Used in ${usedBy.join(', ')}` : 'Not used yet'}
      </p>

      <Group title="Try on page">
        <p className="fm-hint">Only you see this, in the page preview. Nothing on your website changes. Choosing it for real comes in the next step.</p>
        <fieldset className="fm-choice">
          <legend className="sr-only">Show it for</legend>
          {(['titles', 'text'] as const).map((r) => (
            <label key={r}>
              <input type="radio" name={`${id}-role`} checked={role === r} onChange={() => { setRole(r); if (trial) onTry({ id: fam.id, role: r }) }} />
              {ROLE_NAMES[r]}
            </label>
          ))}
        </fieldset>
        <button type="button" className="fm-button" aria-pressed={!!trial} onClick={() => onTry(trial ? null : { id: fam.id, role })}>
          {trial ? 'Stop trying it' : `Try it for ${ROLE_NAMES[role]}`}
        </button>
        {trialError && <p className="fm-error">{trialError}</p>}
      </Group>

      <Group title="Preview">
        <label className="fm-field">
          <span>Sample text</span>
          <textarea rows={3} value={sample} onChange={(e) => setSample(e.target.value)} />
        </label>
        {faces.error && <p className="fm-error">The preview could not load: {faces.error}</p>}
        <ul className="fm-previews">
          {previews.map((p) => (
            <li key={p.key}>
              <span className="fm-hint">{p.label}</span>
              <span className="fm-sample" style={{ fontFamily: family, fontWeight: p.weight, fontStyle: p.style }}>{sample || fam.name}</span>
            </li>
          ))}
        </ul>
        {missing.length > 0 && (
          <p className="fm-hint">Not included: {missing.join(', ')}. Where the website needs one of these, the browser imitates it by slanting or thickening the letters.</p>
        )}
      </Group>

      <Group title="Files">
        <ul className="fm-files">
          {fam.files.map((f) => {
            const path = pathOf(fam, f)
            return (
              <li key={f.file}>
                <span className="fm-file-name">{fileName(f)}</span>
                <span className="fm-meta">{styleName(f)} · {size(f.bytes ?? 0)}{s.files.has(path) ? ' · Not saved yet' : ''}</span>
                <button type="button" className="fm-small" aria-label={`Replace ${fileName(f)}`} onClick={() => { replacing.current = path; replaceInput.current?.click() }}>Replace</button>
              </li>
            )
          })}
        </ul>
        <input ref={replaceInput} className="sr-only" type="file" accept={ACCEPT} tabIndex={-1} aria-label="Choose the new font file" onChange={(e) => replace(e.target.files?.[0])} />
        {replaceNote && <p className="fm-hint">{replaceNote}</p>}
      </Group>

      <Licence fam={fam} onSave={setLicence} />

      <Group title="Name">
        <label className="fm-field">
          <span>Name shown in the editor</span>
          <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') rename() }} aria-describedby={renameError ? `${id}-rename` : undefined} />
        </label>
        <button type="button" className="fm-button" disabled={name.trim() === fam.name} onClick={rename}>Rename</button>
        {renameError && <p className="fm-error" id={`${id}-rename`}>{renameError}</p>}
        <p className="fm-hint">Pages and styles using this font keep it after renaming.</p>
      </Group>

      <Group title="Remove">
        {blocked ? (
          <div className="fm-note" role="alert">
            <p>{fam.name} cannot be removed while it is used. Choose another font in these places first:</p>
            <ul>{blocked.map((b) => <li key={b}>{b}</li>)}</ul>
            <button type="button" className="fm-link" onClick={() => setBlocked(null)}>Close</button>
          </div>
        ) : confirming ? (
          <div className="fm-note" role="alert">
            <p>Remove {fam.name} and its {plural(fam.files.length, 'file')} ({fam.files.map(fileName).join(', ')})? It leaves your website when you next save.</p>
            <div className="fm-actions">
              <button type="button" className="fm-button is-danger" onClick={remove}>Remove {fam.name}</button>
              <button type="button" className="fm-button is-quiet" onClick={() => setConfirming(false)}>Keep it</button>
            </div>
          </div>
        ) : (
          <button type="button" className="fm-button is-quiet" onClick={() => setConfirming(true)}><TrashIcon /> Remove this font</button>
        )}
      </Group>
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="fm-group" aria-labelledby={id}>
      <h4 id={id}>{title}</h4>
      {children}
    </section>
  )
}

const FROM: Record<string, string> = { file: 'From the font file', fontsource: 'From Fontsource', you: 'Added by you' }

function Licence({ fam, onSave }: { fam: Family; onSave: (l: Family['licence'] | undefined) => void }) {
  const id = useId()
  const l = fam.licence
  const [editing, setEditing] = useState(false)
  const [type, setType] = useState(l?.type ?? '')
  const [url, setUrl] = useState(l?.url ?? '')
  const [notes, setNotes] = useState(l?.notes ?? '')
  useEffect(() => { setType(l?.type ?? ''); setUrl(l?.url ?? ''); setNotes(l?.notes ?? '') }, [fam.id, editing])
  const unsure = !l?.type || /personal|non-?commercial/i.test(l.type)
  const save = () => {
    const next = { type: type.trim() || undefined, url: url.trim() || undefined, notes: notes.trim() || undefined }
    onSave(next.type || next.url || next.notes ? { ...next, from: 'you', ...(l?.reservedName ? { reservedName: true } : {}) } : undefined)
    setEditing(false)
  }
  return (
    <Group title="Licence">
      {l && (l.type || l.url || l.notes) ? (
        <dl className="fm-licence">
          {l.type && <><dt>Type</dt><dd>{l.type}</dd></>}
          {l.url && <><dt>Address</dt><dd>{/^https?:\/\//.test(l.url) ? <a href={l.url} target="_blank" rel="noreferrer">{l.url}<span className="sr-only"> (opens in a new tab)</span></a> : l.url}</dd></>}
          {l.notes && <><dt>Notes</dt><dd className="fm-notes">{l.notes}</dd></>}
          {l.from && <><dt>Source</dt><dd>{FROM[l.from]}</dd></>}
        </dl>
      ) : <p className="fm-hint">The font file does not say which licence it has.</p>}
      {unsure && <p className="fm-note">Publishing this font on your website is not blocked. Whether you may use it commercially is your decision, so check its licence if you are unsure.</p>}
      {editing ? (
        <div className="fm-form">
          <label className="fm-field"><span>Licence type</span><input value={type} maxLength={120} onChange={(e) => setType(e.target.value)} /></label>
          <label className="fm-field"><span>Licence web address</span><input type="url" value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} /></label>
          <label className="fm-field"><span>Notes</span><textarea rows={3} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} /></label>
          <div className="fm-actions">
            <button type="button" className="fm-button" onClick={save}>Save licence details</button>
            <button type="button" className="fm-button is-quiet" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" className="fm-button is-quiet" aria-describedby={`${id}-why`} onClick={() => setEditing(true)}>{l ? 'Correct the licence details' : 'Add licence details'}</button>
      )}
      <span id={`${id}-why`} className="sr-only">For your own records. Nothing is blocked because of a licence.</span>
    </Group>
  )
}

// "Aa": the Fonts panel in the editor's left rail.
export const FontsIcon = () => (
  <svg className="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M3 19 8 5h1l5 14M4.8 14h7.4" /><circle cx="18" cy="16" r="3" /><path d="M21 13v6" />
  </svg>
)
