import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { parseFilm } from '../../src/film/core'
import { mixSound, mediaHash } from '../../src/film/audio'
import { type Source, type Caption } from '../../src/film/retake'
import { bridge } from '../dialogue/call.mts'
import {
  control,
  switchTakes,
  artwork,
  replaceArt,
} from '../performance/switch.mts'
import { toWav } from '../film-audio.mts'
export type Productions = Record<'press' | 'sky' | 'water', Source>
const inventory = JSON.parse(
  readFileSync(
    new URL(
      '../../examples/performance/phase-7/inventory.json',
      import.meta.url,
    ),
    'utf8',
  ),
)
export function sources(dir: string): Productions {
  function load(id: 'sky' | 'lagos') {
    const spec = inventory.sources[id]
    const get = (path: string) =>
      execFileSync('unzip', ['-p', join(dir, spec.archive), path], {
        maxBuffer: 128 * 1024 * 1024,
      })
    const raw = get(spec.withAudio)
    if (mediaHash(raw) !== spec.audioProjectSha256)
      throw Error('Wrong archive ' + id)
    const film = parseFilm(JSON.parse(raw.toString('utf8')))
    const mix = mixSound(film, film.audio!)
    if (
      mix.report.clipped ||
      mix.report.sampleRate !== 48000 ||
      mix.report.samples !== spec.frames * 2000
    )
      throw Error('Invalid source sound')
    const master = {
      terms: film.audio!.sources.map((s) => s.terms).join(' '),
      wav: toWav(mix).toString('base64'),
    }
    delete film.audio
    return { get, film, master }
  }
  const sky = load('sky'),
    water = load('lagos')
  const p = sky.film.projects.meridian!,
    old = artwork(p),
    tag = '<path d="M820 802Q934 821 1002 722L994 711Q926 790 826 781Z"'
  if (old.split(tag).length !== 2) throw Error('Check cuff binding')
  replaceArt(
    p,
    old.replace(tag, tag.replace('<path ', '<path id="cuff-stripe" ')),
  )
  const lines: Caption[] = JSON.parse(
    water.get('Waterfront-Property/timing.json').toString(),
  ).lines.map(({ start, end, line, name }: Caption) => ({
    start,
    end,
    line,
    name,
  }))
  const slice = (name: string, start: number, end: number) => {
    const file = water.get('Waterfront-Property/' + name + '.wav')
    if (file.length !== 44 + 1012 * 8000) throw Error('Unexpected stem ' + name)
    const b = Buffer.concat([
      file.subarray(0, 44),
      file.subarray(44 + 8000 * start, 44 + 8000 * end),
    ])
    b.writeUInt32LE(b.length - 8, 4)
    b.writeUInt32LE(b.length - 44, 40)
    return b.toString('base64')
  }
  const takes = bridge().takes.filter((t) => t.speaker === 'Junior')
  const { a, c } = switchTakes(control())
  return {
    press: { film: a, contact: { shot: 'Switch', solved: c } },
    sky: {
      film: sky.film,
      master: sky.master,
      reaction: { shot: 'Joy', frame: 868, targets: ['gasp', 'laugh'] },
      paint: { shot: 'Ask', id: 'cuff-stripe', from: 'url(#copper)' },
    },
    water: {
      film: water.film,
      master: water.master,
      dialogue: {
        shot: 'Oga',
        line: 5,
        start: 260,
        horn: 961,
        takes,
        captions: lines,
        bed: slice('no-voices', 260, 294),
        voice: slice('j', 237, 294),
        mouth: [
          'jclosed',
          'jsmall',
          'jteeth',
          'jwide',
          'jopen',
          'joh',
          'jsmile',
          'jfrown',
        ],
        bank: {
          rest: 'jsmile',
          teeth: 'jteeth',
          open: 'jwide',
          round: 'joh',
          seal: 'jsmall',
        },
      },
    },
  }
}
