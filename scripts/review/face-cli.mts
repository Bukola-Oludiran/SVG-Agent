import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { parseFilm } from '../../src/film/core'
import { applyFaces, undoFaces } from '../../src/characters/face-coverage'
import { fingerprint } from '../../src/film/continuity/schema'
import { faceDemo } from './face-demo.mts'
import { verifyFaces } from './face-check.mts'

const read = (s: string) => JSON.parse(readFileSync(s, 'utf8'))
const write = (s: string, v: unknown) =>
  writeFileSync(s, JSON.stringify(v), { flag: 'wx' })
export async function faceCommand(mode: string, args: string[]) {
  if (args.length !== (mode === 'face-demo' ? 2 : 3))
    throw Error(
      'face-demo out archives | face-patch film.json out patches.json | face-undo revised.json undo.json new.json',
    )
  if (mode === 'face-undo') {
    const restored = undoFaces(read(args[0]!), read(args[1]!))
    write(args[2]!, restored)
    console.log('Restored ' + fingerprint(restored))
    return
  }
  const demo = mode === 'face-demo'
  const out = args[demo ? 0 : 1]!
  const { source, recipe } = demo
    ? faceDemo(args[1]!)
    : { source: parseFilm(read(args[0]!)), recipe: read(args[2]!) }
  const { film, undo, plan } = applyFaces(source, recipe)
  undoFaces(film, undo)
  const count = source.shots
    .filter((s) => plan.patches.some((p) => p.shots.includes(s.id)))
    .reduce((sum, s) => sum + s.durationFrames, 0)
  if (count > 360)
    throw Error('Choose up to 360 frames of shots for face review')
  mkdirSync(out)
  const proof = await verifyFaces(source, film, plan)
  const report = {
    version: 1,
    sourceHash: undo.source,
    editedHash: undo.edited,
    planHash: fingerprint(plan),
    fps: film.fps,
    ok: proof.ok,
    frames: proof.frames.map((f) => ({
      ...f,
      faces: f.faces.map(({ crops, ...v }) => v),
    })),
  }
  const data = JSON.stringify({ proof, plan, fps: film.fps }).replaceAll(
    '<',
    '\\u003c',
  )
  const script = (
    await build({
      entryPoints: [fileURLToPath(new URL('./face-view.ts', import.meta.url))],
      bundle: true,
      platform: 'browser',
      format: 'iife',
      write: false,
      minify: true,
    })
  ).outputFiles[0]!.text
  const html = readFileSync(
    new URL('./face-view.html', import.meta.url),
    'utf8',
  )
    .replace('__DATA__', () => data)
    .replace('__SCRIPT__', () => script.replace(/<\/script/gi, '<\\/script'))
  write(join(out, 'source.json'), source)
  write(join(out, 'revised.json'), film)
  write(join(out, 'undo.json'), undo)
  write(join(out, 'report.json'), report)
  writeFileSync(join(out, 'patches.json'), JSON.stringify(plan, null, 2) + '\n')
  writeFileSync(join(out, 'index.html'), html)
  console.log(
    JSON.stringify({
      ok: proof.ok,
      frames: proof.frames.length,
      faces: proof.frames.flatMap((f) => f.faces).length,
      firstFailure: proof.frames.find((f) => !f.ok)?.frame,
    }),
  )
  if (!proof.ok)
    throw Error(
      'Unverified patch. Inspect the saved face review before using the revised film.',
    )
}
