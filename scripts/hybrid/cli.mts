import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { courier, production } from './demo.mts'
import { cameraRevision } from '../../src/spatial/hybrid'
import { lensAt, parseStage } from '../../src/spatial/schema'
import { review } from './review.mts'
import { fingerprint } from '../../src/film/continuity/schema'
import { totalFrames } from '../../src/film/core'

export function openScene(dir: string): ReturnType<typeof courier> {
  const load = (key: string) =>
    JSON.parse(readFileSync(join(dir, key + '.json'), 'utf8'))
  return {
    base: load('art'),
    plan: load('body'),
    rig: load('rig'),
    turn: load('turn'),
    stage: load('stage'),
    set: load('set'),
    timing: load('timing'),
  }
}
export async function command(args: string[]) {
  const [mode, name, dest, edit] = args
  if (mode === 'check' && args.length === 3 && name && dest) {
    const { check } = await import('./check.mts')
    console.log(
      JSON.stringify(
        check(
          production(openScene(name)),
          JSON.parse(readFileSync(dest, 'utf8')),
        ),
      ),
    )
    return
  }
  const demo = mode === 'demo' && args.length === 2
  const inspect = mode === 'inspect' && args.length === 2
  if (
    !name ||
    !(
      inspect ||
      demo ||
      (mode === 'bake' && dest && (args.length === 3 || args.length === 4))
    )
  )
    throw Error(
      'film hybrid demo NEW_DIR | hybrid inspect DIR | hybrid check DIR CACHE | hybrid bake DIR NEW_DIR [CAMERA.json]',
    )
  const out = demo ? name : dest!
  if (!inspect && existsSync(out)) throw Error('Choose a new output directory')
  const source = demo ? courier() : openScene(name)
  const previous = parseStage(source.stage, source.rig, source.plan).stage
  if (edit) source.stage.camera = JSON.parse(readFileSync(edit, 'utf8'))
  const scene = production(source)
  const {
    base,
    rig,
    plan,
    stage,
    set,
    turn,
    timing,
    film,
    project,
    projection,
  } = scene
  if (
    film.fps !== plan.fps ||
    totalFrames(film) !== plan.frames ||
    film.shots.length !== 1
  )
    throw Error('Keep the same shot clock')
  const delta = cameraRevision(
    {
      ...projection,
      lenses: projection.lenses.map((_, i) => lensAt(previous, i)),
    },
    projection,
  )
  const summary = {
    frames: plan.frames,
    fps: plan.fps,
    geometry: fingerprint(set),
    camera: fingerprint(projection.lenses),
    surfaces: set.layers.reduce((n, l) => n + l.surfaces.length, 0),
    masks: set.layers.filter((l) => l.hull).length,
    ...delta,
  }
  if (!inspect) {
    mkdirSync(out, { recursive: true })
    for (const [key, data] of Object.entries({
      art: base,
      rig,
      body: plan,
      stage,
      set,
      turn,
      timing,
      film,
      project,
      summary,
      camera: stage.camera,
    }))
      writeFileSync(
        join(out, key + '.json'),
        JSON.stringify(
          data,
          null,
          ['art', 'timing', 'film', 'project'].includes(key) ? 0 : 2,
        ) + '\n',
        { flag: 'wx' },
      )
    await review(out, scene)
  }
  console.log(JSON.stringify(summary))
}
