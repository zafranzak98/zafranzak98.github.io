// Runs a build step and, on GitHub Actions only, repeats its errors as GitHub error lines, so the
// editors' publish status can show why a build failed in plain words. The step's output, exit code
// and result are unchanged. Used for the site build (vite), whose content errors read like:
//   Validation failed on content/publications/cancel-me-not.md:
//   - status: Invalid option: expected one of "Draft"|"Published"
// Usage: node scripts/ci-errors.mjs <command> [args...]
import { spawn } from 'node:child_process'

const [cmd, ...args] = process.argv.slice(2)
const child = spawn(cmd, args, { stdio: ['inherit', 'pipe', 'pipe'] })
const lines = []
const keep = (chunk, out) => { out.write(chunk); lines.push(...String(chunk).split(/\r?\n/)); if (lines.length > 4000) lines.splice(0, lines.length - 4000) }
child.stdout.on('data', (c) => keep(c, process.stdout))
child.stderr.on('data', (c) => keep(c, process.stderr))
child.on('error', (e) => { console.error(e.message); process.exit(1) })
child.on('close', (code) => {
  if (code && process.env.GITHUB_ACTIONS) {
    const plain = lines.map((l) => l.replace(/\x1b\[[0-9;]*m/g, '').trimEnd())
    const errors = []
    plain.forEach((l, i) => {
      if (/^Validation failed on /.test(l)) {
        const details = []
        for (let j = i + 1; j < plain.length && /^\s*- /.test(plain[j]); j++) details.push(plain[j].replace(/^\s*- /, ''))
        errors.push(`${l.replace(/:$/, '')}: ${details.join('; ') || 'see the log'}`)
      } else if (/^(error|Error|\[vite\]|✘|x Build failed)/.test(l.trim()) && !/^npm notice/.test(l)) errors.push(l.trim())
    })
    for (const e of [...new Set(errors)].slice(0, 5)) console.log(`::error title=Site build::${e.slice(0, 500).replace(/%/g, '%25')}`)
  }
  process.exit(code ?? 1)
})
