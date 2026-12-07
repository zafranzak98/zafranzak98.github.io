// Large PDF uploader at /admin/upload/: sends a book's PDF of any size (up to 1 GB here) to the
// private repository zafranzak98/portfolio-publications without leaving the editor.
//
// How: GitHub's API refuses requests over about 45 MB, so the PDF is cut into 25 MB parts in this
// browser and saved, with upload.json (name, size, SHA-256, parts), on a branch upload/<slug>-<sha8>
// of the private repository. Its workflow "Rejoin uploaded PDF" joins the parts, checks the SHA-256,
// attaches the PDF to the release "publications" as <slug>-<sha8>.pdf and deletes the branch. This
// page waits for it, then sets the Publication's "PDF file name" on the editor's own branch, which
// starts the usual build that makes the flipbook pages.
//
// Sign-in: the website editor's own GitHub sign-in, read from this browser where the editor keeps it.
// Nothing new is stored and the key is only ever sent to api.github.com.
// Safe to retry: parts are stored by content, the branch and the file name come from the PDF's
// SHA-256, and a PDF already in the release is never uploaded or replaced again.
;(() => {
  const API = 'https://api.github.com'
  const PRIVATE = 'zafranzak98/portfolio-publications'
  const SITE = 'zafranzak98/zafranzak98.github.io'
  const RELEASE = 'publications'
  const PART = 25 * 1024 * 1024
  const MAX = 1024 * 1024 * 1024
  const $ = (id) => document.getElementById(id)
  const mb = (n) => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  let token = ''
  try { token = JSON.parse(localStorage.getItem('sveltia-cms.user') || 'null')?.token || '' } catch { token = '' }

  const status = (text, kind = '') => { const s = $('status'); s.textContent = text; s.dataset.kind = kind }
  const bar = (done, total) => { const p = $('progress'); p.hidden = false; p.max = total; p.value = done }

  async function gh(path, init = {}, tries = 3) {
    for (let i = 1; ; i++) {
      let res
      try {
        res = await fetch(`${API}${path}`, {
          ...init,
          headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(init.headers || {}) },
        })
      } catch (e) {
        if (i < tries) { await sleep(2000 * i); continue }
        throw new Error('No connection to GitHub. Check your internet connection and press Try again.')
      }
      if (res.status >= 500 && i < tries) { await sleep(2000 * i); continue }
      return res
    }
  }
  async function json(path, init) {
    const res = await gh(path, init)
    if (res.status === 401) throw new Error('Your editor sign-in has expired. Open the website editor, sign in again, then come back.')
    if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${path.split('?')[0]}.`)
    return res.status === 204 ? null : res.json()
  }
  const b64 = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] || '')
    r.onerror = () => reject(new Error('This browser could not read the PDF.'))
    r.readAsDataURL(blob)
  })
  const utf8b64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))
  const fromb64 = (text) => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\n/g, '')), (c) => c.charCodeAt(0)))
  const front = (md, key) => md.match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm'))?.[1]?.trim().replace(/^['"]|['"]$/g, '') ?? ''

  // The branch the website editor saves to (main on the live site, the staging branch on staging).
  async function editorBranch() {
    const text = await (await fetch('/admin/config.yml', { cache: 'no-store' })).text()
    return text.match(/^backend:\n(?:(?:[ \t].*)?\n)*?[ \t]+branch:[ \t]*['"]?([\w./-]+)/m)?.[1] || 'main'
  }

  let branch = 'main'
  let books = []
  let assets = []

  async function load() {
    if (!token) {
      status('Sign in to the website editor first (it opens in this tab), then come back to this page.', 'error')
      $('signin').hidden = false
      return
    }
    status('Loading your publications…')
    branch = await editorBranch()
    const list = await json(`/repos/${SITE}/contents/content/publications?ref=${encodeURIComponent(branch)}`)
    books = []
    for (const f of list.filter((f) => f.name.endsWith('.md'))) {
      const md = fromb64((await json(`/repos/${SITE}/contents/${f.path}?ref=${encodeURIComponent(branch)}`)).content)
      if ((front(md, 'kind') || 'Book') !== 'Book') continue
      books.push({ slug: f.name.replace(/\.md$/, ''), path: f.path, title: front(md, 'title') || f.name, original: front(md, 'original') })
    }
    books.sort((a, b) => a.title.localeCompare(b.title))
    const sel = $('book')
    sel.replaceChildren(new Option('Choose a publication…', ''), ...books.map((b) => new Option(b.original ? `${b.title} (now: ${b.original})` : b.title, b.slug)))
    await loadAssets()
    $('form').hidden = false
    status(branch === 'main' ? '' : `Staging: the publication is updated on the ${branch} branch only. The live site is not changed.`)
  }

  async function loadAssets() {
    const res = await gh(`/repos/${PRIVATE}/releases/tags/${RELEASE}`)
    assets = res.ok ? (await res.json()).assets || [] : []
    const ul = $('files')
    ul.replaceChildren(...assets.map((a) => { const li = document.createElement('li'); li.textContent = `${a.name} · ${mb(a.size)}`; return li }))
    $('files-none').hidden = assets.length > 0
  }

  async function sha256(file) {
    const buf = await file.arrayBuffer()
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('')
  }

  let busy = false
  async function start(e) {
    e.preventDefault()
    if (busy) return
    $('retry').hidden = true
    status('Starting…')
    const book = books.find((b) => b.slug === $('book').value)
    const file = $('pdf').files?.[0]
    if (!book) return status('Choose the publication this PDF is for.', 'error')
    if (!file) return status('Choose the PDF file.', 'error')
    if (file.size > MAX) return status(`This PDF is ${mb(file.size)}. This page takes up to 1 GB; use "Large PDFs on GitHub (backup)" in Publication PDFs for anything bigger.`, 'error')
    const head = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer())
    if (head !== '%PDF-') return status('That file is not a PDF.', 'error')
    busy = true
    $('go').disabled = true
    try {
      status('Checking the PDF…')
      const sha = await sha256(file)
      const name = `${book.slug}-${sha.slice(0, 8)}.pdf`
      const ref = `upload/${book.slug}-${sha.slice(0, 8)}`
      await loadAssets()
      if (assets.some((a) => a.name === name || a.digest === `sha256:${sha}`)) {
        const existing = assets.find((a) => a.digest === `sha256:${sha}`)?.name || name
        status(`This exact PDF is already uploaded as ${existing}. Nothing new was uploaded.`)
        return await setBook(book, existing)
      }
      const branchRes = await gh(`/repos/${PRIVATE}/git/ref/heads/${ref}`)
      if (branchRes.ok) {
        // Uploaded before: either still being joined, or it failed and is sent again.
        const err = await gh(`/repos/${PRIVATE}/contents/upload-error.txt?ref=${encodeURIComponent(ref)}`)
        if (err.ok) await rerun(ref, (await branchRes.json()).object.sha)
      } else await send(file, book, sha, name, ref)
      await wait(name, ref, file.size)
      await setBook(book, name)
    } catch (err) {
      status(err.message || String(err), 'error')
      $('retry').hidden = false
    } finally {
      busy = false
      $('go').disabled = false
    }
  }

  async function send(file, book, sha, name, ref) {
    const base = await json(`/repos/${PRIVATE}/git/ref/heads/main`)
    const baseCommit = await json(`/repos/${PRIVATE}/git/commits/${base.object.sha}`)
    const count = Math.ceil(file.size / PART)
    const parts = []
    bar(0, count)
    for (let i = 0; i < count; i++) {
      status(`Uploading part ${i + 1} of ${count} (${mb(Math.min(file.size, (i + 1) * PART))} of ${mb(file.size)})…`)
      const content = await b64(file.slice(i * PART, (i + 1) * PART))
      const blob = await json(`/repos/${PRIVATE}/git/blobs`, { method: 'POST', body: JSON.stringify({ content, encoding: 'base64' }) })
      parts.push({ path: `upload/part-${String(i + 1).padStart(3, '0')}`, sha: blob.sha })
      bar(i + 1, count)
    }
    const manifest = { name, sha256: sha, size: file.size, publication: book.slug, parts: parts.map((p) => p.path) }
    const tree = await json(`/repos/${PRIVATE}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({
        base_tree: baseCommit.tree.sha,
        tree: [...parts.map((p) => ({ path: p.path, mode: '100644', type: 'blob', sha: p.sha })), { path: 'upload.json', mode: '100644', type: 'blob', content: `${JSON.stringify(manifest, null, 2)}\n` }],
      }),
    })
    const commit = await json(`/repos/${PRIVATE}/git/commits`, { method: 'POST', body: JSON.stringify({ message: `PDF uploader: ${name} for "${book.title}"`, tree: tree.sha, parents: [base.object.sha] }) })
    await json(`/repos/${PRIVATE}/git/refs`, { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${ref}`, sha: commit.sha }) })
  }

  // After a failed join: remove the error note in a new commit, which runs the join again.
  async function rerun(ref, head) {
    status('Sending the earlier upload to be joined again…')
    const c = await json(`/repos/${PRIVATE}/git/commits/${head}`)
    const tree = await json(`/repos/${PRIVATE}/git/trees`, { method: 'POST', body: JSON.stringify({ base_tree: c.tree.sha, tree: [{ path: 'upload-error.txt', mode: '100644', type: 'blob', sha: null }] }) })
    const commit = await json(`/repos/${PRIVATE}/git/commits`, { method: 'POST', body: JSON.stringify({ message: 'PDF uploader: try again', tree: tree.sha, parents: [head] }) })
    await json(`/repos/${PRIVATE}/git/refs/heads/${ref}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) })
  }

  async function wait(name, ref, size) {
    $('progress').hidden = true
    const started = Date.now()
    while (Date.now() - started < 25 * 60 * 1000) {
      status(`Uploaded. GitHub is joining and checking the PDF (usually 1 to 3 minutes for ${mb(size)})…`)
      await sleep(10000)
      await loadAssets()
      if (assets.some((a) => a.name === name)) return
      const err = await gh(`/repos/${PRIVATE}/contents/upload-error.txt?ref=${encodeURIComponent(ref)}`, { headers: { Accept: 'application/vnd.github.raw' } })
      if (err.ok) throw new Error(`GitHub could not finish the upload: ${(await err.text()).trim()} Press Try again.`)
    }
    throw new Error('GitHub is taking longer than usual to join the PDF. Wait a few minutes, then press Try again: nothing will be uploaded twice.')
  }

  async function setBook(book, name) {
    if (!$('use').checked) {
      status(`Done. ${name} is in the private release. To use it, type ${name} in the Publication's "PDF file name".`, 'ok')
      return
    }
    const f = await json(`/repos/${SITE}/contents/${book.path}?ref=${encodeURIComponent(branch)}`)
    const md = fromb64(f.content)
    if (front(md, 'original') === name) {
      status(`Done. "${book.title}" already uses ${name}.`, 'ok')
      return
    }
    const next = /^original:.*$/m.test(md)
      ? md.replace(/^original:.*$/m, `original: ${name}`)
      : md.replace(/^---\n([\s\S]*?)\n---/, (all, body) => `---\n${body}\noriginal: ${name}\n---`)
    await json(`/repos/${SITE}/contents/${book.path}`, {
      method: 'PUT',
      body: JSON.stringify({ message: `PDF uploader: "${book.title}" uses ${name}`, content: utf8b64(next), sha: f.sha, branch }),
    })
    book.original = name
    status(`Done. "${book.title}" now uses ${name}. The ${branch === 'main' ? 'website' : 'staging site'} rebuilds now, and the book's pages appear in about 5 to 10 minutes.`, 'ok')
    $('book').selectedOptions[0].textContent = `${book.title} (now: ${name})`
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('form').addEventListener('submit', start)
    $('retry').addEventListener('click', () => $('form').requestSubmit())
    $('pdf').addEventListener('change', () => { const f = $('pdf').files?.[0]; $('size').textContent = f ? `${f.name} · ${mb(f.size)}` : '' })
    load().catch((err) => status(err.message || String(err), 'error'))
  })
})()
