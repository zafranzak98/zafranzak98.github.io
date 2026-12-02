import { useId, useSyncExternalStore } from 'react'
import { BUILT_IN, BUILT_IN_NAME, ROLES, ROLE_DEFAULTS, ROLE_NAMES, roleSettings, type Role } from '#/lib/typography'
import { caseStudies, categories } from '#/lib/site'
import { PAGES } from '../pages'
import { fonts, useFonts } from './library'
import { atDefault, familyName, familyWeights, resetRole, weightName, withRole } from './roles-logic'
export { familyName, familyWeights, weightName } from './roles-logic'
import { onTry, triedRecord, tryRecord } from './live'

// The website's typography: which font each role uses (Text, Titles, Labels) and at what weight.
// Choosing shows the change in the page preview only ("trying"); the pages it changes are listed, and
// nothing is changed until Apply. Applied changes are saved with Save draft and go live with Publish.

const ROLE_HELP: Record<Role, string> = {
  text: 'Paragraphs and the words around them',
  titles: 'The large capitals: page titles and project names',
  labels: 'The small labels above sections',
}
// Every page shows all three roles, so a role change reaches all of them.
export const ALL_PAGES = [...PAGES.filter((p) => !p.shared).map((p) => p.label), ...caseStudies.map((p) => p.title)]
const pagesLine = () => `${PAGES.filter((p) => p.group === 'Pages').map((p) => p.label).join(', ')}, the ${categories.length} category pages and the ${caseStudies.length} project pages (every page of the website)`

const useTried = () => useSyncExternalStore(onTry, triedRecord, triedRecord)

// The bar shown while a change is being tried: what changes, where, and Apply or Cancel.
export function TrialBar({ say }: { say: (m: string) => void }) {
  const tried = useTried()
  const s = useFonts()
  if (!tried) return null
  const changed = ROLES.filter((r) => JSON.stringify(roleSettings(tried, r)) !== JSON.stringify(roleSettings(s.record, r)))
  const what = changed.map((r) => { const x = roleSettings(tried, r); return `${ROLE_NAMES[r]} in ${familyName(tried, x.family)} ${weightName(x.weight)}` }).join('; ')
  return (
    <div className="fm-trial" role="region" aria-label="Trying a typography change">
      <p><b>Trying:</b> {what || 'no change'}. Only you see this, in the page preview.</p>
      <p className="fm-hint">Applying it changes {pagesLine()}. Elements given their own font keep it.</p>
      <div className="fm-actions">
        <button type="button" className="fm-button" onClick={() => { fonts.update((now) => ({ ...now, record: tried })); tryRecord(null); say(`Applied: ${what}. Save a draft or publish to keep it.`) }}>Apply</button>
        <button type="button" className="fm-button is-quiet" onClick={() => { tryRecord(null); say('Nothing was changed.') }}>Cancel</button>
      </div>
    </div>
  )
}

// Starts trying a family for a role (from a font's own page in the panel).
export async function tryFor(role: Role, family: string) {
  tryRecord(await withRole(triedRecord() ?? fonts.get().record, role, { family }))
}

// The three roles, each with its font and weight.
export function TypographyRoles({ say }: { say: (m: string) => void }) {
  const s = useFonts()
  const tried = useTried()
  const t = tried ?? s.record
  const id = useId()
  const change = async (role: Role, c: { family?: string; weight?: number }) => {
    try { tryRecord(await withRole(t, role, c)) } catch (e) { say(`That font could not be measured: ${(e as Error).message}`) }
  }
  return (
    <section className="fm-group fm-roles" aria-labelledby={`${id}-h`}>
      <h3 className="fm-heading" id={`${id}-h`}>Website typography</h3>
      <p className="fm-hint">The font for each kind of text on every page. Choosing shows it in the preview first.</p>
      {ROLES.map((role) => {
        const r = roleSettings(t, role)
        const weights = familyWeights(t, r.family)
        return (
          <fieldset key={role} className="fm-role">
            <legend><b>{ROLE_NAMES[role]}</b> <span className="fm-hint">{ROLE_HELP[role]}</span></legend>
            <label className="fm-field">
              <span>Font</span>
              <select value={r.family} onChange={(e) => change(role, { family: e.target.value })}>
                <option value={BUILT_IN}>{BUILT_IN_NAME} (built in)</option>
                {t.families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
            <label className="fm-field">
              <span>Weight</span>
              <select value={r.weight} onChange={(e) => change(role, { weight: Number(e.target.value) })}>
                {weights.map((w) => <option key={w} value={w}>{weightName(w)}</option>)}
              </select>
            </label>
            {!atDefault(t, role) && <button type="button" className="fm-link" onClick={() => tryRecord(resetRole(t, role))}>Back to the design default ({BUILT_IN_NAME} {weightName(ROLE_DEFAULTS[role].weight)})</button>}
          </fieldset>
        )
      })}
      <TrialBar say={say} />
    </section>
  )
}
