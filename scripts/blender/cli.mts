import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  bakeProjectedReach,
  inspectProjection,
  projectionRequest,
} from '../../src/spatial/blender'
import { parseFilm } from '../../src/film/core'
const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'))
const file = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const mac = '/Applications/Blender.app/Contents/MacOS/Blender'
function run(script: string, args: string[], exe?: string, scene?: string) {
  const bin = exe ?? (existsSync(mac) ? mac : 'blender')
  try {
    execFileSync(
      bin,
      [
        '--background',
        '--factory-startup',
        '--disable-autoexec',
        '--python-exit-code',
        '1',
        ...(scene ? [resolve(scene)] : []),
        '--python',
        file(script),
        '--',
        ...args,
      ],
      { timeout: 180000, stdio: ['ignore', 'pipe', 'pipe'] },
    )
  } catch (err) {
    const e = err as {
      code?: string
      stdout?: Buffer
      stderr?: Buffer
      message: string
    }
    if (e.code === 'ENOENT')
      throw Error(
        'Blender executable missing. Supply its path or replay an exported cache.',
      )
    throw Error(
      'Blender export failed. ' +
        [e.message, e.stdout, e.stderr].filter(Boolean).join('\n').slice(-3000),
    )
  }
}
const usage =
  'film blender demo NEW_DIR [BLENDER] | export SCENE.blend POINTS NEW_DIR [BLENDER] | inspect CACHE [EXPECTED] | bake BASE CACHE BINDING NEW_DIR | replay CACHE NEW_DIR'
export async function command(args: string[]) {
  const [mode, a, b, c, d] = args
  if (mode === 'inspect' && a && args.length <= 3) {
    const { expected, report } = inspectProjection(
      read(a),
      b ? read(b) : undefined,
    )
    console.log(JSON.stringify({ expected, report }))
    return
  }
  const destination =
    mode === 'demo' && args.length <= 3
      ? a
      : mode === 'export' && args.length <= 5
        ? c
        : mode === 'bake' && args.length === 5
          ? d
          : mode === 'replay' && args.length === 3
            ? b
            : undefined
  if (!destination) throw Error(usage)
  const out = resolve(destination)
  if (existsSync(out)) throw Error('Choose a new output directory')
  const save = (name: string, v: unknown, pretty = false) =>
    writeFileSync(
      join(out, name + '.json'),
      JSON.stringify(v, null, pretty ? 2 : 0) + '\n',
      { flag: 'wx' },
    )
  const create = () => mkdirSync(out, { recursive: true })
  const publish = (r: ReturnType<typeof bakeProjectedReach>) => {
    save('action', r.action, true)
    save('reach', r.report, true)
    save('projection', r.projection, true)
  }
  if (mode === 'bake') {
    const result = bakeProjectedReach(read(a!), read(b!), read(c!))
    create()
    publish(result)
    save('project', result.project)
    save('motion', result.project.motion)
    console.log(
      JSON.stringify({
        projection: result.projection.revision,
        reach: result.report.maxError,
      }),
    )
    return
  }
  const cacheFile = join(out, 'cache.json')
  if (mode === 'demo' || mode === 'export') {
    const demo = mode === 'demo'
    const config = demo ? file('../../examples/blender/points.json') : b!
    const request = projectionRequest.parse(read(config))
    const scene = demo ? join(out, 'cafe.blend') : resolve(a!)
    if (
      !demo &&
      (!existsSync(scene) || !scene.toLowerCase().endsWith('.blend'))
    )
      throw Error('Supply an existing .blend file')
    create()
    save('points', request, true)
    if (demo) run('study.py', [scene], b)
    run('export.py', [join(out, 'points.json'), cacheFile], demo ? b : d, scene)
  }
  const result = inspectProjection(read(mode === 'replay' ? a! : cacheFile))
  if (mode === 'replay') {
    create()
    save('cache', result.cache)
  }
  save('expected', result.expected, true)
  if (mode === 'export') save('projection', result.report, true)
  else {
    const { study } = await import('./demo.mts')
    const scene = study(result.cache)
    save('base', scene.base)
    save('binding', scene.binding, true)
    publish(scene.reach)
    save('project', scene.project)
    save('motion', scene.project.motion)
    save('film', scene.film)
    const clear = structuredClone(scene.film)
    clear.shots[0]!.visibility = [
      { target: 'medallion', frame: 0, visible: false },
    ]
    save('clear.film', parseFilm(clear))
    await (await import('./review.mts')).review(out, scene)
  }
  console.log(JSON.stringify(result.report))
}
