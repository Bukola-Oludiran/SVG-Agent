import { buildSync } from 'esbuild'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { mixSound } from '../../src/film/audio'
import { toWav } from '../film-audio.mts'
import { bridge, defaultCall } from './call.mts'
import {
  addRecording,
  parseRehearsal,
  rehearse,
  rehearsalReport,
  glanceFrames,
  audition,
  type Rehearsal,
} from './rehearsal'
const local = (name: string) => fileURLToPath(new URL(name, import.meta.url))
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))

export function rehearsalCommand(args: string[]) {
  const [out, file, metadata, wav] = args
  if (!out || ![1, 2, 4].includes(args.length))
    throw Error('Use dialogue rehearse OUT [PLAN [METADATA WAV]]')
  const source = bridge()
  let plan = file ? parseRehearsal(read(file)) : defaultCall()
  if (metadata)
    plan = addRecording(
      plan,
      read(metadata),
      readFileSync(wav!),
      source.film.fps,
    )
  function exportTake(folder: string, input: Rehearsal) {
    const silent = rehearse(source, input, true)
    const result = rehearse(source, input)
    const report = rehearsalReport(result)
    const looks = glanceFrames.map((f) => audition(source, result, f))
    mkdirSync(folder)
    const save = (name: string, data: unknown) =>
      writeFileSync(
        join(folder, name),
        typeof data === 'string' || Buffer.isBuffer(data)
          ? data
          : JSON.stringify(data, null, name.endsWith('.film.json') ? 0 : 2) +
              '\n',
        { flag: 'wx' },
      )
    save('acting.json', result.plan)
    save('scene.film.json', result.film)
    save('silent.film.json', silent.film)
    save('report.json', { ...report, looks })
    save('captions.srt', result.srt)
    save('music-effects.wav', toWav(mixSound(result.film, result.clean)))
    save('voices-room.wav', toWav(mixSound(result.film, result.dialogue)))
    save('mix.wav', toWav(mixSound(result.film, result.film.audio!)))
    console.log(
      JSON.stringify({
        folder,
        frames: result.frames,
        clipped: report.mix.clipped,
        hash: report.filmHash,
      }),
    )
  }
  exportTake(out, plan)
  if (!file) exportTake(join(out, 'long'), { ...plan, call: 'long' })
  const script = buildSync({
    entryPoints: [local('rehearse-view.ts')],
    write: false,
    bundle: true,
    platform: 'browser',
    minify: true,
  }).outputFiles[0]!.text
  const html = readFileSync(local('rehearse.html'), 'utf8')
    .replace('BOOT_JSON', () =>
      JSON.stringify({ source, plan }).replaceAll('<', '\\u003c'),
    )
    .replace('PLAYER_JS', () => script.replace(/<\/script/gi, '<\\/script'))
  writeFileSync(join(out, 'review.html'), html, { flag: 'wx' })
}
