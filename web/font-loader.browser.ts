/// <reference types="vite/client" />
import * as opentypeNs from 'opentype.js'
const opentype = ((opentypeNs as { default?: unknown }).default ??
  opentypeNs) as { parse(bytes: ArrayBuffer): unknown }
const files = import.meta.glob('../src/type/fonts/*.ttf', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>
const fonts = new Map<string, unknown>()
let pending: Promise<void> | undefined
export function vendoredFontPath(file: string): string {
  const url = files[`../src/type/fonts/${file}`]
  if (!url) throw new Error(`Unknown vendored font ${file}`)
  return url
}
export function preloadFonts(): Promise<void> {
  return (pending ??= Promise.all(
    Object.entries(files).map(async ([path, url]) => {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`Unable to load font ${path}`)
      fonts.set(
        path.split('/').at(-1)!,
        opentype.parse(await response.arrayBuffer()),
      )
    }),
  )
    .then(() => undefined)
    .catch((error) => {
      pending = undefined
      throw error
    }))
}
export function loadVendoredFont(file: string): unknown {
  if (!fonts.has(file))
    throw new Error('Preload vendored fonts before compiling outlined text')
  return fonts.get(file)
}
