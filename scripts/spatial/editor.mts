import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { bakeBody } from '../../src/characters/body'
import { example } from '../body/demo.mts'
import type { Stage } from '../../src/spatial/schema'
import type { BodyRig, BodyPlan } from '../../src/characters/body'
import type { StudioProject } from '../../src/motion/core'

/** Bundle the spatial editor and a frame-matched M49 reference. */
export async function editor(
  out: string,
  base: StudioProject,
  rig: BodyRig,
  plan: BodyPlan,
  stage: Stage,
) {
  const original = example()
  const reference = bakeBody(original.base, original.rig, original.plan).project
  const js = await build({
    entryPoints: [fileURLToPath(new URL('./editor.ts', import.meta.url))],
    bundle: true,
    write: false,
    format: 'iife',
    minify: true,
    target: 'es2022',
    platform: 'browser',
  })
  const code = js.outputFiles[0]!.text.replace(/<\/script/gi, '<\\/script')
  const hash = createHash('sha256').update(code).digest('base64')
  const data = JSON.stringify({ base, rig, plan, stage, reference }).replace(
    /</g,
    '\\u003c',
  )
  const html = readFileSync(new URL('./editor.html', import.meta.url), 'utf8')
    .replace('__HASH__', hash)
    .replace(/__DATA__|__SCRIPT__/g, (token) =>
      token === '__DATA__' ? data : code,
    )
  writeFileSync(join(out, 'review.html'), html)
}
