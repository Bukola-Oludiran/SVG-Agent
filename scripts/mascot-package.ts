import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { MascotClips } from '../src/motion/interactive'
export type Card = { id: string; source: string; text: string }
export async function mascotPackage() {
  const read = (file: string) => readFileSync(file, 'utf8')
  const web = fileURLToPath(new URL('../web/', import.meta.url))
  const bundle = await build({
    entryPoints: [join(web, 'mascot.ts')],
    platform: 'browser',
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    target: 'es2022',
    legalComments: 'eof',
  })
  const html = read(join(web, 'mascot.html')).replace(
    '<script type="module" src="./mascot.ts"></script>',
    () => '<script>' + bundle.outputFiles[0]!.text + '</script>',
  )

  return function pageHtml(clips: MascotClips, cards: Card[]) {
    return html.replace(
      '<script id="project" type="application/json">',
      (tag) =>
        tag + JSON.stringify({ cards, clips }).replaceAll('<', '\\u003c'),
    )
  }
}
