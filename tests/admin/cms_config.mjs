// Website editor (Sveltia CMS) safety checks, run before and after every Sveltia upgrade:
//   node tests/admin/cms_config.mjs
// 1. Sveltia is pinned to one exact version (no ^ or ~), so it never updates by itself.
// 2. Every value saved in content/ has a field in public/admin/config.yml. Sveltia drops keys that
//    have no field when it saves an entry, so a missing field would quietly delete content.
//    (Fields inside tabs, "field_groups", count as fields.)
// 3. The editor saves to main (preview builds rewrite this to their own branch).
// The full browser round-trip (open, edit and save every content file in Sveltia) is described in
// tests/desktop-cms/README.md and was last run for the 5.12.0 upgrade on 20 Dec 2026.
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parse } from 'yaml'

const repo = resolve(import.meta.dirname, '../..')
let failures = 0
const check = (ok, text) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`); if (!ok) failures++ }

const pkg = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'))
const version = pkg.devDependencies?.['@sveltia/cms'] ?? pkg.dependencies?.['@sveltia/cms']
check(/^\d+\.\d+\.\d+$/.test(version || ''), `Sveltia is pinned to one exact version (${version})`)

const config = parse(readFileSync(join(repo, 'public/admin/config.yml'), 'utf8'), { maxAliasCount: -1 })
check(config.backend?.branch === 'main', 'the editor saves to main')
const fieldsOf = (c) => (c.field_groups ? c.field_groups.flatMap((g) => g.fields) : c.fields || [])
const frontmatter = (text, file) => (file.endsWith('.md') ? parse(text.match(/^---\n([\s\S]*?)\n---/)?.[1] || '') : parse(text)) || {}

// Compares saved values with fields, also inside objects and lists of objects.
function missing(value, fields, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return []
  const byName = new Map(fields.map((f) => [f.name, f]))
  return Object.entries(value).flatMap(([key, v]) => {
    const f = byName.get(key)
    if (!f) return [`${path}${key}`]
    if (f.widget === 'hidden') return []
    if (f.widget === 'object' && f.fields) return missing(v, f.fields, `${path}${key}.`)
    if (f.widget === 'list' && f.fields && Array.isArray(v)) return v.flatMap((item, i) => missing(item, f.fields, `${path}${key}[${i}].`))
    return []
  })
}

const files = [
  ...config.collections.flatMap((c) => readdirSync(join(repo, c.folder)).filter((f) => f.endsWith(`.${c.extension || 'md'}`)).map((f) => [join(c.folder, f), c])),
  ...(config.singletons || []).map((s) => [s.file, s]),
]
for (const [file, c] of files) {
  const gone = missing(frontmatter(readFileSync(join(repo, file), 'utf8'), file), fieldsOf(c), '')
  check(gone.length === 0, `${file}: every saved value has a field${gone.length ? ` (missing: ${gone.join(', ')})` : ''}`)
}
console.log(failures ? `\n${failures} FAILED` : `\nAll ${files.length + 2} checks passed`)
process.exit(failures ? 1 : 0)
