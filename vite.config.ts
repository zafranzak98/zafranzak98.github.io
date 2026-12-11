import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import viteReact from '@vitejs/plugin-react'
import contentCollections from '@content-collections/vite'
import sharp from 'sharp'
import { isPhoto } from './src/lib/image-variants.js'
import { publishedBooks, publishedLayouts, publishedMedia } from './scripts/published-media.mjs'
import { readBoard } from './scripts/staging-board.mjs'

// Responsive images: the width and height of every published photo, so each image on a page can list the
// smaller copies the build makes of it (see src/lib/image-variants.js). Only photos the published
// content uses are listed, so in production a draft's file names never reach the website's code.
function imageWidths(): Plugin {
  const id = 'virtual:image-widths'
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
  return {
    name: 'image-widths',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    async load(resolved) {
      if (resolved !== `\0${id}`) return
      const published = publishedMedia(process.env.VITE_SITE_MODE === 'preview')
      const widths: Record<string, [number, number]> = {}
      for (const file of walk('public/media').filter(isPhoto)) {
        const path = `/${relative('public', file).split('\\').join('/')}`
        if (!published.has(path)) continue
        const { width, height } = await sharp(file).metadata()
        if (width && height) widths[path] = [width, height]
      }
      return `export default ${JSON.stringify(widths)}`
    },
  }
}

// Saved design-editor layouts (content/layouts), keyed by project file name. In production,
// layouts of draft projects are left out, like everything else about drafts.
function layouts(): Plugin {
  const id = 'virtual:layouts'
  return {
    name: 'layouts',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(resolved) {
      if (resolved !== `\0${id}`) return
      return `export default ${JSON.stringify(publishedLayouts(process.env.VITE_SITE_MODE === 'preview'))}`
    },
  }
}

// Publications: for each published book that scripts/publications.mjs has made, its current version and
// each page's size, so the flipbook can lay out pages before their images arrive. Drafts are left out
// in production. The page text is not included here; the Read as text page loads it when opened.
function publications(): Plugin {
  const id = 'virtual:publications'
  return {
    name: 'publications',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(resolved) {
      if (resolved !== `\0${id}`) return
      const cache = process.env.PUBLICATIONS_CACHE || '.publications'
      const index = existsSync(join(cache, 'index.json')) ? JSON.parse(readFileSync(join(cache, 'index.json'), 'utf8')) : {}
      const books: Record<string, { version: string; pages: [number, number][] }> = {}
      for (const slug of publishedBooks(process.env.VITE_SITE_MODE === 'preview')) {
        const v = index[slug]?.version
        const file = v && join(cache, slug, v, 'book.json')
        if (!file || !existsSync(file)) continue
        const book = JSON.parse(readFileSync(file, 'utf8'))
        books[slug] = { version: v, pages: book.pages.map((p: { w: number; h: number }) => [p.w, p.h]) }
      }
      return `export default ${JSON.stringify(books)}`
    },
  }
}

// The branch the design editor (U.V.E) saves to. Always main, except in a staging (preview) build of
// another branch, whose editor saves to that branch only (Zafran, 6 Dec: staging edits go to
// desktop-redesign, never main). The same rule as the website editor's copy in scripts/postbuild.mjs.
const stagingBranch = process.env.VITE_SITE_MODE === 'preview' && process.env.CMS_BRANCH && process.env.CMS_BRANCH !== 'main' ? process.env.CMS_BRANCH : null
if (stagingBranch && !/^[\w./-]+$/.test(stagingBranch)) throw new Error(`CMS_BRANCH "${stagingBranch}" is not a branch name`)

const config = defineConfig({
  // When this copy of the site was built: the editor uses it to tell whether a page it published has
  // reached the website yet.
  // __BIN_BOARD__: the Bin's investigation board, in a staging (preview) build that fetched it
  // (scripts/staging-board.mjs). Always null in the live build, which keeps the ordinary Bin.
  define: {
    __BUILT_AT__: JSON.stringify(Date.now()),
    __EDITOR_BRANCH__: JSON.stringify(stagingBranch ?? 'main'),
    __BIN_BOARD__: JSON.stringify(process.env.VITE_SITE_MODE === 'preview' ? readBoard() : null),
  },
  resolve: { tsconfigPaths: true },
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    viteReact(),
    contentCollections(),
    imageWidths(),
    layouts(),
    publications(),
  ],
  // The design editor is its own page (design.html), built beside the website and moved to
  // /admin/design/ after the build. Visitors to the website never load it.
  build: { rollupOptions: { input: { main: 'index.html', design: 'design.html' } } },
})

export default config
