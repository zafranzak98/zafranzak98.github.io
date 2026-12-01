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

// Made by the fonts plugin in vite.config.ts: the font CSS (empty while every role is on the built-in
// Instrument Sans) and the font library record.
declare module 'virtual:fonts' {
  export const css: string
  export const typography: import('./lib/typography').Typography
}

declare const __BUILT_AT__: number
