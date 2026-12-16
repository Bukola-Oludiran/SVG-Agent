import { atomic } from '../../src/film/delivery/package'
import { benchmark } from './benchmark.mts'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import {
  accept,
  buildRetake,
  current,
  journal,
  mastered,
  preview,
  reopen,
  srt,
  undo,
  type Source,
  type Journal,
  type Retake,
} from '../../src/film/retake'
import { parseFilm } from '../../src/film/core'
import { sources, type Productions } from './sources.mts'
import { contacts, project, recipes, proof } from './proof.mts'
import { rebuild, verifyCache } from './cache.mts'
import { recover, publish } from './store.mts'

const read = (s: string) => JSON.parse(readFileSync(s, 'utf8'))
const save = (s: string, v: unknown) =>
  writeFileSync(
    s,
    typeof v === 'string' || v instanceof Uint8Array ? v : JSON.stringify(v),
    { flag: 'wx' },
  )
function deliver(s: Source, t: Retake, out: string) {
  const film = s.master
    ? parseFilm({
        ...t.film,
        audio: mastered(
          t.wav,
          s.master.terms +
            (s.dialogue
              ? ' / Junior replacement from M90, Kokoro am_puck.'
              : ''),
        ),
      })
    : t.film
  save(join(out, 'film.json'), film)
  if (t.captions.length) save(join(out, 'captions.srt'), srt(t.captions))
  if (t.wav.length) save(join(out, 'mix.wav'), t.wav)
}
export function desk(data: unknown) {
  const here = (name: string) => fileURLToPath(new URL(name, import.meta.url))
  const js = buildSync({
    entryPoints: [here('view.ts')],
    bundle: true,
    write: false,
    minify: true,
    platform: 'browser',
  }).outputFiles[0]!.text
  return readFileSync(here('index.html'), 'utf8')
    .replace('INSPECTOR_SCRIPT', () => js.replace(/<\/script/gi, '<\\/script'))
    .replace('INSPECTOR_DATA', () =>
      JSON.stringify(data).replaceAll('<', '\\u003c'),
    )
}
export function edition(s: Productions, out: string) {
  const trace = read(join(out, 'trace/trace.json')).takes
  save(join(out, 'index.html'), desk({ sources: s, trace }))
}
function same(a: Uint8Array, b: Uint8Array) {
  return Buffer.from(a).equals(Buffer.from(b))
}
function sound(a: Retake, b: Retake) {
  const delta = (b.horn ?? 0) - (a.horn ?? 0),
    k = (f: number) => 44 + 8000 * f
  if (!a.horn || !b.horn) {
    if (!same(a.wav, b.wav)) throw Error('Changed score')
    return { identical: true }
  }
  if (
    !same(a.wav.slice(44, k(260)), b.wav.slice(44, k(260))) ||
    !same(a.wav.slice(k(294)), b.wav.slice(k(294 + delta)))
  )
    throw Error('Changed room sound or horn')
  if (
    !b.captions.every(
      (c, i) =>
        i === 5 ||
        (c.line === a.captions[i]!.line &&
          c.start === a.captions[i]!.start + (i > 5 ? delta : 0) &&
          c.end === a.captions[i]!.end + (i > 5 ? delta : 0)),
    )
  )
    throw Error('Caption drift')
  return {
    identicalThrough: 259,
    identicalFrom: 294 + delta,
    horn: b.horn,
    caption: b.captions[5],
  }
}
const reasons = {
  repair: 'Keep fingertip on the moving button',
  reaction: 'Let the gasp read before the laugh',
  stripe: 'Separate the cuff from the compass',
  shared: 'Test every Meridian instance',
  locked: 'Fit the new call before the protected cut',
  ripple: 'Make room for the full question',
}
export function guardChecks(s: Productions) {
  function refused(fn: () => unknown, pattern: RegExp) {
    try {
      fn()
    } catch (error) {
      if (error instanceof Error && pattern.test(error.message))
        return error.message
      throw error
    }
    throw Error('Expected refusal ' + pattern)
  }
  const j = journal(s.press),
    q = {
      version: 1,
      base: j.base,
      parent: current(j).parent,
      settings: recipes.repair,
      reason: reasons.repair,
    }
  const draft = preview(s.press, j, q).journal
  const accepted = accept(s.press, draft).journal
  return {
    locked: refused(
      () => buildRetake(s.water, { voice: 'long' }),
      /294: cut to Why.*49/,
    ),
    stale: refused(() => preview(s.press, accepted, q), /Stale edit/),
    approval: refused(
      () =>
        accept(s.press, {
          ...draft,
          draft: { ...draft.draft!, reason: 'Other work' },
        }),
      /Stale review/,
    ),
    binding: refused(
      () =>
        buildRetake(
          { ...s.sky, paint: { ...s.sky.paint!, id: 'missing' } },
          recipes.stripe,
        ),
      /Stale paint/,
    ),
  }
}
export function experiment(s: Productions, out: string) {
  save(join(out, 'refusals.json'), guardChecks(s))
  const reports: Record<string, unknown> = {}
  for (const id of ['press', 'water', 'sky'] as const) {
    const src = s[id],
      j = journal(src),
      root = join(out, id)
    mkdirSync(root)
    save(join(root, 'source.json'), src)
    const start = performance.now(),
      baseline = buildRetake(src, {}),
      cache = rebuild(baseline),
      cold = performance.now() - start
    const session = join(root, 'history')
    let generation = publish(session, src, 'initial', j)
    for (const name of Object.keys(recipes) as (keyof typeof recipes)[]) {
      if (project(name) !== id) continue
      const folder = join(root, name)
      mkdirSync(folder)
      const proposal = {
        version: 1,
        base: j.base,
        parent: current(j).parent,
        settings: recipes[name],
        reason: reasons[name],
      }
      const now = performance.now(),
        draft = preview(src, j, proposal),
        previewMs = performance.now() - now
      const applyStart = performance.now(),
        result = accept(src, draft.journal),
        applyMs = performance.now() - applyStart
      const undoStart = performance.now(),
        back = undo(result.journal),
        undoMs = performance.now() - undoStart
      if (current(back).parent !== current(j).parent || !back.draft)
        throw Error('Undo failed')
      const rebuildFromDisk = buildRetake(
        read(join(root, 'source.json')),
        recipes[name],
      )
      const checked = verifyCache(result.take, cache.cache, rebuildFromDisk)
      const measurement = {
        coldMs: cold,
        previewMs,
        applyMs,
        undoMs,
        ...checked,
        sound: sound(baseline, result.take),
      }
      save(join(folder, 'receipt.json'), result.receipt)
      save(join(folder, 'draft.json'), draft.journal)
      save(join(folder, 'accepted.json'), result.journal)
      save(join(folder, 'checks.json'), measurement)
      if (name !== 'shared') deliver(src, result.take, folder)
      if (name === 'repair') {
        generation = publish(session, src, generation, draft.journal)
        let interrupted = false
        try {
          publish(session, src, generation, result.journal, true)
        } catch (e) {
          interrupted = String(e).includes('Interrupted')
        }
        const restored = recover(session, src)
        if (
          !interrupted ||
          restored.head !== generation ||
          !restored.state?.draft
        )
          throw Error('Interrupted save lost draft')
        generation = publish(session, src, generation, result.journal)
        publish(session, src, generation, back)
      }
      reports[name] = measurement
      console.log(name, checked.rebuilt, checked.reused, checked.changes.length)
    }
  }
  save(join(out, 'checks.json'), reports)
}
export async function retakeCommand(mode: string, args: string[]) {
  const [a, b, c, d] = args
  if (mode === 'retake-demo') {
    if (!a || !b || args.length !== 2)
      throw Error('Use retake-demo OUT ARCHIVES')
    mkdirSync(a)
    const start = performance.now(),
      s = sources(b),
      prepMs = performance.now() - start
    const bench = await contacts(s, a)
    edition(s, a)
    experiment(s, a)
    save(join(a, 'benchmark.json'), {
      ...(await benchmark(s.press, a)),
      ...bench,
      prepMs,
    })
    await proof(s, join(a, 'frames'))
    return
  }
  if (!a || !b || !c || !d || args.length !== 4)
    throw Error('Use retake SOURCE JOURNAL preview|apply|undo|reopen OUT')
  const src: Source = read(a),
    j = reopen(src, read(b))
  let next: Journal = j,
    take: Retake,
    receipt
  if (c === 'preview' || c === 'apply') {
    const r = c === 'apply' ? accept(src, j) : preview(src, j, j.draft)
    take = r.take
    receipt = r.receipt
    next = r.journal
  } else if (c === 'undo' || c === 'reopen') {
    if (c === 'undo') next = undo(j)
    take = buildRetake(src, current(next).settings)
  } else throw Error('Unknown revision operation')
  mkdirSync(d)
  if (receipt) save(join(d, 'receipt.json'), receipt)
  deliver(src, take, d)
  atomic(join(d, 'journal.json'), JSON.stringify(next))
}
