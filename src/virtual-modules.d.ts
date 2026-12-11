// Made by the image-widths plugin in vite.config.ts: [width, height] in pixels of each published photo.
// Made by the layouts plugin in vite.config.ts: saved design-editor layouts by project file name.
declare module 'virtual:layouts' {
  const layouts: Record<string, unknown>
  export default layouts
}

declare module 'virtual:image-widths' {
  const widths: Record<string, [number, number]>
  export default widths
}

declare const __BUILT_AT__: number
declare const __EDITOR_BRANCH__: string
// The Bin's investigation board (staging only, scripts/staging-board.mjs); null when the build has none.
declare const __BIN_BOARD__: import('#/components/desktop/bin-board').BoardData | null

// Made by the publications plugin in vite.config.ts: each published book's version and page sizes.
declare module 'virtual:publications' {
  const books: Record<string, { version: string; pages: [number, number][] }>
  export default books
}
