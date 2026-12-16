import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import {
  bakeDialogue,
  parseDialogue,
  replaceLine,
  undoDialogue,
  type DialogueResult,
} from '../../src/film/dialogue'
import { importTake } from '../../src/film/voice'
import { review } from './review.mts'
import { demo } from './demo.mts'
import { writeSound } from '../film-audio.mts'

function read(file: string) {
  return JSON.parse(readFileSync(file, 'utf8'))
}
function save(dir: string, name: string, value: unknown) {
  writeFileSync(
    join(dir, name),
    typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n',
    { flag: 'wx' },
  )
}
async function deliver(dir: string, r: DialogueResult, editor = true) {
  if (existsSync(dir)) throw Error('Choose a new output folder')
  mkdirSync(dir, { recursive: true })
  save(dir, 'dialogue.json', r.session)
  save(dir, 'film.json', r.film)
  save(dir, 'captions.srt', r.srt)
  save(dir, 'report.json', r.report)
  await writeSound(r.film, dir)
  if (editor) await review(dir, r.session)
}
export async function command(args: string[]) {
  const [op, ...values] = args
  const [input, a, b, c, d] = values
  if (op === 'rehearse') {
    const { rehearsalCommand } = await import('./rehearse.mts')
    return rehearsalCommand(values)
  }
  let result: DialogueResult
  if (op === 'demo' && values.length === 1) {
    result = bakeDialogue(demo())
    const longer = replaceLine(result.session, 'intro', 'long')
    const restored = undoDialogue(longer.session, longer.undo)
    if (restored.report.filmHash !== result.report.filmHash)
      throw Error('Undo did not restore the source film')
    const feature = replaceLine(longer.session, 'answer', 'whisper')
    await deliver(input!, result)
    for (const [name, edit] of [
      ['long', longer],
      ['whisper', feature],
    ] as const) {
      const dest = join(input!, name)
      await deliver(dest, edit, false)
      save(dest, 'undo.json', edit.undo)
      save(dest, 'changes.json', edit.changes)
    }
  } else if (op === 'bake' && values.length === 2) {
    result = bakeDialogue(read(input!))
    await deliver(a!, result)
  } else if (op === 'replace' && (values.length === 4 || values.length === 5)) {
    const next = replaceLine(
      read(input!),
      a!,
      b!,
      d === undefined ? undefined : Number(d),
    )
    await deliver(c!, next)
    save(c!, 'changes.json', next.changes)
    save(c!, 'undo.json', next.undo)
    result = next
  } else if (op === 'undo' && values.length === 3) {
    result = undoDialogue(read(input!), read(a!))
    await deliver(b!, result)
  } else if (op === 'import' && (values.length === 4 || values.length === 5)) {
    const session = parseDialogue(read(input!))
    const data = d ? read(d) : undefined
    const alignment = Array.isArray(data)
      ? { kind: 'kokoro', tokens: data }
      : data?.mouthCues
        ? { kind: 'rhubarb', ...data }
        : data
    const { cues, ...metadata } = read(a!)
    const voice = importTake(
      metadata,
      readFileSync(b!),
      session.film.fps,
      alignment ?? (cues ? { kind: 'manual' } : undefined),
      cues,
    )
    if (!session.lines.some((l) => l.speaker === voice.speaker))
      throw Error('Unknown speaker ' + voice.speaker)
    session.takes.push(voice)
    result = bakeDialogue(session)
    await deliver(c!, result)
  } else
    throw Error(
      'Use dialogue rehearse OUT [PLAN [METADATA WAV]] | demo OUT | bake SESSION OUT | replace SESSION LINE TAKE OUT [PAUSE] | undo SESSION UNDO OUT | import SESSION METADATA WAV OUT [TIMING]',
    )
  const { revision, frames, fps, mix } = result.report
  console.log(
    JSON.stringify({ ok: true, revision, frames, fps, clipped: mix.clipped }),
  )
}
