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

// Made by the publications plugin in vite.config.ts: each published book's version and page sizes.
declare module 'virtual:publications' {
  const books: Record<string, { version: string; pages: [number, number][] }>
  export default books
}
