import { fileURLToPath } from 'node:url'
/** Keep filesystem font loading out of compiler consumers served to a browser. */
export function browserCompilerPlugin() {
  return {
    name: 'browser-font-loader',
    enforce: 'pre' as const,
    resolveId(source: string, importer?: string) {
      if (
        source === './font-loader' &&
        importer?.replaceAll('\\', '/').endsWith('/src/type/glyphs.ts')
      )
        return fileURLToPath(
          new URL('./font-loader.browser.ts', import.meta.url),
        )
      return null
    },
  }
}
