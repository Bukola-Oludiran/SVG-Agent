import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { bakeFace } from '../../src/characters/face'
import { example } from './demo.mts'

/** Build a standalone, silent review. Only the local demo artwork is embedded. */
export async function review(out: string) {
  const { base, rig, takes, line } = example()
  const clips = takes.map((take) => {
    const readings = new Set(take.keys.map((key) => key.expression))
    readings.delete('neutral')
    if (readings.size !== 1) throw Error('Expected one reading per take')
    return {
      intended: [...readings][0],
      motion: bakeFace(base, rig, take).project.motion,
      fps: take.fps,
      frames: take.frames,
    }
  })
  const js = await build({
    entryPoints: [fileURLToPath(new URL('./review.ts', import.meta.url))],
    bundle: true,
    minify: true,
    write: false,
    target: 'es2022',
    platform: 'browser',
  })
  const html = readFileSync(new URL('./review.html', import.meta.url), 'utf8')
    .replace('__DATA__', () =>
      JSON.stringify({ asset: base.asset, clips, line }).replace(
        /</g,
        '\\u003c',
      ),
    )
    .replace('__SCRIPT__', () =>
      js.outputFiles[0]!.text.replace(/<\/script/gi, '<\\/script'),
    )
  writeFileSync(join(out, 'review.html'), html)
}
