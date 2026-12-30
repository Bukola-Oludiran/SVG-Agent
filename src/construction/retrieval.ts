import { curriculum as lessons } from './curriculum'
import type { Lesson } from './lessons'
import { examples } from './library'
import {forceLessons} from './force/lessons'
import { inkLessons } from './ink-lessons'
import { vocabulary } from './vocabulary'
import type { SearchPolicy } from './search-policy'

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/(one|two|three|five|four)[- ]point/g, '$1 point')
    .replace(/\b1\b/g, 'one')
    .replace(/\b2\b/g, 'two')
    .replace(/\b3\b/g, 'three')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const ignore = new Set(
  'on a for the of at or to by my we and your it is an into you me can could give draw drawing make create illustration from sketch using with how want would should have show this his her their through'.split(
    ' ',
  ),
)
const aliases: Record<string, string> = {
  rest: 'balance',
  resting: 'balance',
  gripping: 'grip',
  holding: 'grip',
  grasping: 'grasp',
  running: 'run',
  runner: 'run',
  carrying: 'carry',
  standing: 'stance',
  people: 'figure',
  person: 'figure',
  human: 'figure',
  wristband: 'wrist',
  walking: 'stride',
  automobile: 'vehicle',
  automotive: 'vehicle',
  airplane: 'aircraft',
  aeroplane: 'aircraft',
  archway: 'arch',
  doorway: 'opening',
  banner: 'cloth',
  curving: 'curve',
  twisted: 'twist',
  twisting: 'twist',
  foreshorten: 'foreshortening',
  vanishing: 'vanishing',
  hands: 'hand',
  headshot: 'portrait',
  driving: 'driver',
  photograph: 'photo',
  receding: 'perspective',
  wheelhouse: 'wheel',
}

const studioIgnore = new Set(
  'was be am are as has had will very seems seem looks look does do why what where get please when like wrong problem feel feels somehow help its there she he than dont about so something really too after need decide much which i then around'.split(
    ' ',
  ),
)
const studio: Record<string, string> = {
  feet: 'foot',
  bent: 'bend',
  bending: 'bend',
  held: 'grip',
  hold: 'grip',
  holds: 'grip',
  vanish: 'vanishing',
  vp: 'vanishing',
  distort: 'distortion',
  distorted: 'distortion',
  distorting: 'distortion',
  elliptic: 'ellipse',
  elliptical: 'ellipse',
  flying: 'fly',
  airplanes: 'aircraft',
  automobiles: 'vehicle',
  sketching: 'sketch',
  drawn: 'draw',
  photographs: 'photo',
  leaning: 'lean',
  rotating: 'rotate',
  rotated: 'rotate',
  rotation: 'rotate',
  tilted: 'tilt',
  turning: 'turn',
  flipped: 'flip',
  flipping: 'flip',
  stacking: 'stack',
  bunched: 'bunch',
  bunching: 'bunch',
  floating: 'float',
  planted: 'plant',
  sinking: 'sink',
  hovering: 'hover',
  sloping: 'slope',
  curved: 'curve',
  draped: 'drape',
  stretched: 'stretch',
  stretchedout: 'stretch',
  reaching: 'reach',
  larger: 'big',
  bigger: 'big',
  muscular: 'muscle',
  orthogonal: 'orthographic',
  coloured: 'colored',
  tyre: 'tire',
  tyres: 'tire',
  centre: 'center',
  colour: 'color',
  stairway: 'stair',
  staircase: 'stair',
  roofing: 'roof',
  women: 'figure',
  man: 'figure',
  woman: 'figure',
  men: 'figure',
  teeth: 'tooth',
  calves: 'calf',
  lifting: 'lift',
  rubbing: 'rub',
  eyeball: 'eye',
  eyeballs: 'eye',
}
const stem = (key: string): string =>
  Object.hasOwn(aliases, key)
    ? aliases[key]!
    : key.length > 4 && key.endsWith('ies')
      ? key.slice(0, -3) + 'y'
      : key.length > 3 && key.endsWith('s') && !key.endsWith('ss')
        ? key.slice(0, -1)
        : key
function words(s: string, extra: boolean) {
  const tokens = normalize(s).split(' ')
  return tokens
    .filter((k) => k && !ignore.has(k) && (!extra || !studioIgnore.has(k)))
    .map((k) => (extra && Object.hasOwn(studio, k) ? studio[k]! : stem(k)))
}
const weights = {
  repairs: [5, 4.7, 5.2, 1.45, 3.85, 1.2, .85, 1.35],
  names: [10, 7, 5, 2.6, 0.78, 2, 1.25, 1.7],
  tags: [6.2, 6, 7.5, 2, 1, 1.8, 1, 1.55],
  procedures: [6.5, 6, 5, 2, 2, 1.6, 0.95, 1.8],
} as const
const pairs = (words: string[]) => words.slice(1).map((w, i) => words[i] + ' ' + w)

function createIndex(cfg: SearchPolicy,extended:boolean) {
  const extra = cfg.terminology === 'studio'
  const df = new Map<string, number>()
  const list = (extended?[...lessons,...inkLessons,...forceLessons]:lessons).map((l) => {
    const fields = new Map<string, number>(),
      bigrams = new Set<string>()
    const add = (s: string, w: number, span: boolean) => {
      const tokens = words(s, extra)
      for (const k of tokens) fields.set(k, Math.max(w, fields.get(k) ?? 0))
      if (span) for (const pair of pairs(tokens)) bigrams.add(pair)
    }
    const sample = examples[l.example]
    const full = [
      l.id,
      l.title,
      l.tags,
      l.area,
      l.draw + ' ' + l.inspect + ' ' + l.revise,
      l.example,
      sample.family,
      sample.plan.items.map((i) => i.type).join(' '),
    ]
    full.forEach((s, i) => add(s, weights[cfg.focus][i]!, i <= 2))
    const terms = cfg.hints !== 'none' ? (vocabulary[l.id] ?? '').split('|') : []
    for (const term of terms) add(term, cfg.hints === 'full' ? 6.3 : 3.4, true)
    for (const key of fields.keys()) df.set(key, (df.get(key) ?? 0) + 1)
    return { l, fields, bigrams, phrases: [l.id, l.title, l.tags].map(normalize) }
  })
  return { list, df }
}
const memo = new Map<string, ReturnType<typeof createIndex>>()
/** Local ranked lookup. A page number and a named fold bypass ranking in searchLessons. */
export function rankMethods(q: string, n: number, cfg: SearchPolicy,extended=false): Lesson[] {
  const key = [cfg.terminology, cfg.hints, cfg.focus,extended].join(':')
  let index = memo.get(key)
  if (!index) {
    index = createIndex(cfg,extended)
    memo.set(key, index)
  }
  const { list, df } = index
  const norm = normalize(q)
  const tokens = words(q, cfg.terminology === 'studio').slice(0, 160)
  const terms = [...new Set(tokens)].slice(0, 80)
  const adjacent = cfg.spans === 'off' ? [] : [...new Set(pairs(tokens))]
  return list
    .map(({ l, fields, phrases, bigrams }) => {
      let score = 0,
        matched = 0
      for (const w of terms) {
        const v = fields.get(w) ?? 0
        if (v >= 1.7) matched++
        score += v * Math.log(1 + list.length / ((df.get(w) ?? 0) + 1))
      }
      if (cfg.coverage === 'strong' && matched) score *= 1 + matched * 0.75
      if (cfg.coverage === 'normal' && matched) score *= 1 + matched / (terms.length || 1)
      for (const pair of adjacent) if (bigrams.has(pair)) score += cfg.spans === 'pairs' ? 24 : 85
      if (q === l.id) score += 300
      else if (norm && phrases.some((p) => p === norm)) score += 140
      else if (norm && phrases.some((p) => (' ' + p + ' ').includes(' ' + norm + ' '))) score += 18
      return { l, score, matched }
    })
    .filter((x) => x.score >= 3 && (x.matched > 0 || x.score >= 100))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.l)
}
