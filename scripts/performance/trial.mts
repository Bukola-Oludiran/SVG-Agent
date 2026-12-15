import { existsSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { performance } from 'node:perf_hooks'
import { captureReport } from './report.mts'
import {
  openStage,
  save,
  digest,
  switchMarks,
  scoreSwitch,
} from './capture.mts'
import { control, switchTakes } from './switch.mts'
import {
  change,
  holds,
  inventory,
  lockedSource,
  offset,
  reveal,
  sole,
  parcel,
  arms,
  type Source,
} from './takes.mts'
import type { FilmProject } from '../../src/film/core'
import type { Point } from '../../src/motion/spaces'

const [, , out, archives, section] = process.argv
if (
  !out ||
  (section &&
    !['press', 'arms', 'acting', 'lagos', 'sky', 'weight', 'report'].includes(
      section,
    ))
)
  throw Error(
    'trial.mts <new-directory> [studio-archive-folder] [press|arms|acting|lagos|sky|weight|report]',
  )
const dir = resolve(out)
if (!section && existsSync(dir)) throw Error('Choose a fresh output directory')
mkdirSync(dir, { recursive: true })
const full = !!archives
const families = full
  ? ['press', 'arms', 'acting', 'weight', 'lagos', 'sky']
  : ['press', 'weight']
if (section === 'report') {
  captureReport(dir, full)
  process.exit(0)
}
if (section && !families.includes(section))
  throw Error('Supply the project archives for this section')
const stage = await openStage()
const started = performance.now()
async function run(family: string) {
  const path = join(dir, family)
  mkdirSync(path)
  const notes: Record<string, unknown> = { chromium: stage.version }
  const takes: unknown[] = []
  async function record(name: string, f: FilmProject, pcm?: Buffer) {
    const begin = performance.now()
    const shot = f.shots[0]!,
      start = offset(f),
      n = shot.durationFrames
    const folder = join(path, name)
    const marks: Record<string, [string, Point]> = {}
    if (shot.id === 'Switch')
      Object.assign(marks, switchMarks(name !== 'original'))
    if (shot.id === 'Revelation')
      for (const { name: id, at } of arms) {
        marks[id + 'Base'] = [id, at(0, 0)]
        marks[id + 'Mid'] = [id, at(338, -26)]
        marks[id + 'Tip'] = [name === 'jointed' ? id + 'Tip' : id, at(543, -88)]
      }
    if (shot.id === 'Timeout') marks.chin = ['otherChin', [0, 0]]
    if (shot.id === 'Tap') {
      marks.mitten = ['raeright', [124, 377]]
      marks.label = ['refusal', [1253, 585]]
    }
    if (shot.id === 'Oga') {
      marks.pupil = ['jlooks', [45, 12]]
      marks.palm = ['hail', [1110, 582]]
    }
    if (shot.id === 'CareerChange') {
      marks.badge = ['realtor', [1329, 808]]
    }
    const rows = await stage.capture(f, marks, folder)
    const measured = performance.now() - begin
    save(folder, 'film', f)
    save(folder, 'samples', rows)
    const sound = pcm?.subarray(start * 8000, (start + n) * 8000)
    if (sound?.length !== undefined && sound.length !== n * 8000)
      throw Error('Incorrect sample count')
    // One input mix slice is shared by all versions of a shot.
    execFileSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-framerate',
        '24',
        '-start_number',
        String(start),
        '-i',
        join(folder, '%d.png'),
        ...(sound
          ? [
              '-f',
              's16le',
              '-ar',
              '48000',
              '-ac',
              '2',
              '-i',
              'pipe:0',
              '-c:a',
              'aac',
              '-b:a',
              '160k',
            ]
          : []),
        '-c:v',
        'libx264',
        '-threads',
        '3',
        '-pix_fmt',
        'yuv420p',
        '-preset',
        'veryfast',
        '-crf',
        '16',
        '-movflags',
        'faststart',
        join(folder, 'clip.mp4'),
      ],
      { input: sound },
    )
    const info = JSON.parse(
      execFileSync(
        'ffprobe',
        [
          '-v',
          'error',
          '-show_entries',
          'stream=codec_type,width,height,nb_frames,duration,avg_frame_rate',
          '-of',
          'json',
          join(folder, 'clip.mp4'),
        ],
        { encoding: 'utf8' },
      ),
    ).streams
    if (
      Number(info[0].nb_frames) !== n ||
      info[0].avg_frame_rate !== '24/1' ||
      (sound && Math.abs(Number(info[1].duration) - n / 24) > 0.002)
    )
      throw Error('Media clock mismatch')
    takes.push({
      name,
      shot: shot.id,
      start,
      n,
      sourceHash: digest(JSON.stringify(f)),
      audio: sound ? digest(sound) : null,
      streams: info,
      captureMs: Math.round(measured),
    })
    console.log(family, name, n, Math.round(measured) + ' ms')
    return rows
  }
  const source = (key: Source) => lockedSource(key, resolve(archives!))
  if (family === 'press') {
    const src = full ? source('skip') : undefined
    const t = switchTakes(src ? src.extract('Switch') : control())
    save(path, 'rest.project', t.rest)
    save(path, 'action', t.action)
    save(path, 'chart', t.chart)
    notes.solver = t.report
    for (const [name, f] of [
      ['original', t.a],
      ['split', t.b],
      ['solved', t.c],
    ] as const) {
      const rows = await record(name, f, src?.pcm)
      const score = scoreSwitch(rows)
      notes[name] = score
      if (score.ok !== (name === 'solved'))
        throw Error(
          name +
            ' unexpected contact result ' +
            JSON.stringify(score).slice(0, 300),
        )
    }
    const faults = []
    for (const px of [1, 2, 4]) {
      const broken = structuredClone(t.c)
      // Inject a known document offset through the actual film camera.
      const scale = broken.shots[0]!.camera[0]!.scale
      sole(broken).motion.tracks.push({
        id: 'defect',
        target: 'finger',
        property: 'x',
        keys: [
          { time: 0, value: 0, ease: 'hold' },
          { time: 468 / 24, value: px / scale, ease: 'hold' },
          { time: 469 / 24, value: 0 },
        ],
      })
      const marks = switchMarks(true)
      const [r] = await stage.capture(broken, marks, undefined, [468])
      const a = r!.points.tip!,
        b = r!.points.surface!
      const observed = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (Math.abs(observed - px) > 0.01)
        throw Error('Offset calibration failed')
      faults.push({ frame: 468, px, observed })
    }
    notes.calibration = faults
  } else if (family === 'arms') {
    const { extract, pcm } = source('skip'),
      f = extract('Revelation')
    for (const [name, film] of [
      ['original', f],
      ['offset', reveal(f, false)],
      ['jointed', reveal(f, true)],
    ] as const)
      await record(name, film, pcm)
  } else if (family === 'weight') {
    for (const k of ['control', 'heavy', 'miss'] as const) {
      const { film, plan, report } = parcel(k)
      if (report.ok === (k === 'miss'))
        throw Error('Unexpected handoff feasibility ' + k)
      notes[k] = report
      save(path, k + '.plan', plan)
      if (film) await record(k, film)
    }
  } else {
    for (const key of family === 'acting'
      ? (['tip', 'skip'] as const)
      : family === 'sky'
        ? (['sky'] as const)
        : (['lagos'] as const)) {
      const { extract, pcm } = source(key)
      for (const { shot } of inventory.cases.filter(
        (c) => c.source === key && !['Revelation', 'Switch'].includes(c.shot),
      )) {
        const f = extract(shot),
          b = change(f)
        if (shot === 'Timeout') {
          const a = holds(sole(f)),
            bad = holds(sole(b))
          if (!a.still || !a.released || bad.released)
            throw Error('Hold test failed')
          notes.pause = { a, bad }
        }
        await record(shot + '-a', f, pcm)
        await record(shot + '-b', b, pcm)
      }
    }
  }
  save(path, 'results', { takes, notes })
}
try {
  for (const name of section ? [section] : families) await run(name)
  if (!section) captureReport(dir, full)
  console.log(Math.round(performance.now() - started) + ' ms')
} finally {
  await stage.close()
}
