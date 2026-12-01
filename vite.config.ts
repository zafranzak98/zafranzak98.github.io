import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import viteReact from '@vitejs/plugin-react'
import contentCollections from '@content-collections/vite'
import sharp from 'sharp'
import { isPhoto } from './src/lib/image-variants.js'
import { publishedLayouts, publishedMedia } from './scripts/published-media.mjs'
import { buildFonts, readTypography, type FontBuild } from './scripts/fonts'
import { FONTS_DIR, TYPOGRAPHY_FILE, type Typography } from './src/lib/typography'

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

// The font library (content/typography.yml and content/fonts), turned into the website's fonts:
// see scripts/fonts.ts. The website and the editor import the CSS from virtual:fonts; the files are
// written to /assets/fonts, and fonts.json tells scripts/postbuild.mjs what to preload and report.
function fonts(): Plugin {
  const id = 'virtual:fonts'
  let typography: Typography
  let made: FontBuild
  const make = async () => {
    typography = readTypography()
    made = await buildFonts(typography, publishedLayouts(process.env.VITE_SITE_MODE === 'preview'))
  }
  const TYPES: Record<string, string> = { woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf' }
  return {
    name: 'fonts',
    async buildStart() {
      await make()
      for (const w of made.warnings) this.warn(w)
    },
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(resolved) {
      if (resolved !== `\0${id}`) return
      return `export const css = ${JSON.stringify(made.css)}\nexport const typography = ${JSON.stringify(typography)}`
    },
    generateBundle() {
      for (const f of made.files) this.emitFile({ type: 'asset', fileName: f.fileName, source: f.source })
      this.emitFile({ type: 'asset', fileName: 'fonts.json', source: JSON.stringify({ preload: made.preload, builtInUsed: made.builtInUsed, warnings: made.warnings }) })
    },
    // While developing: the fonts are served from memory and rebuilt when the library changes.
    configureServer(server) {
      server.watcher.add([TYPOGRAPHY_FILE, FONTS_DIR])
      const refresh = async (file: string) => {
        if (!file.replace(/\\/g, '/').match(/content\/(typography\.yml|fonts\/)/)) return
        try { await make() } catch (e) { server.config.logger.error((e as Error).message); return }
        const mod = server.moduleGraph.getModuleById(`\0${id}`)
        if (mod) server.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload' })
      }
      for (const event of ['add', 'change', 'unlink'] as const) server.watcher.on(event, refresh)
      server.middlewares.use((req, res, next) => {
        const f = made.files.find((x) => `/${x.fileName}` === req.url?.split('?')[0])
        if (!f) return next()
        res.setHeader('Content-Type', TYPES[f.fileName.split('.').pop() ?? ''] ?? 'application/octet-stream')
        res.end(Buffer.from(f.source))
      })
    },
  }
}

const config = defineConfig({
  // When this copy of the site was built: the editor uses it to tell whether a page it published has
  // reached the website yet.
  define: { __BUILT_AT__: JSON.stringify(Date.now()) },
  resolve: { tsconfigPaths: true },
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    viteReact(),
    contentCollections(),
    imageWidths(),
    layouts(),
    fonts(),
  ],
  // The design editor is its own page (design.html), built beside the website and moved to
  // /admin/design/ after the build. Visitors to the website never load it.
  build: { rollupOptions: { input: { main: 'index.html', design: 'design.html' } } },
})

export default config
