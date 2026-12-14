import { createFilm, type FilmController } from '../src/film/player'
import {
  evaluateFilm,
  shotMotion,
  totalFrames,
  type FilmProject,
} from '../src/film/core'
import { compileMotion } from '../src/motion/core'
import { previewSequence } from '../src/film/continuity/compile'
import { inspectSequence } from '../src/film/continuity/inspect'
import {
  fingerprint,
  resolveSequence,
  type Sequence,
  type Operation,
} from '../src/film/continuity/schema'

export function continuityControls(
  current: () => FilmProject | undefined,
  publish: (film: FilmProject, frame: number) => Promise<void>,
  download: (name: string, value: unknown) => void,
  pause: () => void,
  verifyCut?: (film: FilmProject) => void,
) {
  const get = (name: string) => document.getElementById('seq-' + name)!
  const button = (name: string) => get(name) as HTMLButtonElement
  const input = (name: string) => get(name) as HTMLInputElement
  const panel = document.getElementById('continuity') as HTMLDetailsElement
  const cut = get('cut') as HTMLSelectElement,
    rule = get('rule') as HTMLSelectElement
  const scrub = input('scrub'),
    lock = input('lock')
  const message = (text: unknown) => {
    get('message').textContent = String(text)
  }
  let sequence: Sequence, report: ReturnType<typeof inspectSequence>
  type Snapshot = { film: FilmProject; sequence: Sequence; frame: number }
  const history: Snapshot[] = []
  let pending: (Snapshot & { base: FilmProject }) | undefined
  let ticket = 0
  const views: FilmController[] = []
  const selected = () => report.cuts[cut.selectedIndex]!
  function clear() {
    ticket++
    for (const v of views.splice(0)) v.destroy()
    pending = undefined
    get('comparison').hidden = true
    button('apply').disabled = true
    message('')
  }
  function describe() {
    clear()
    const c = selected()
    if (!c) return
    const failed = report.findings.filter((f) => f.cut === c.frame)
    const rules = sequence.rules.filter((r) => c.rules.includes(r.id))
    rule.replaceChildren(
      ...rules.map((r) => new Option(r.id + ' · ' + r.policy, r.id)),
    )
    if (c.suggestion)
      rule.add(new Option('Share weather from ' + c.outgoing, ''))
    if (failed.length) rule.value = failed[0]!.rule
    get('status').textContent = [
      'Frame ' +
        c.frame +
        ' · ' +
        c.status +
        ' · ' +
        c.rules.length +
        ' declared rules',
      ...rules.map(
        (r) =>
          r.id +
          ' · ' +
          r.domain +
          ' · ' +
          (r.reason ?? r.source?.shot ?? r.entity ?? r.policy),
      ),
      ...failed.map(
        (f) => f.rule + ' · ' + f.cause + ' · ' + f.confidence + ' confidence',
      ),
      ...(c.suggestion
        ? [
            'Check ' +
              c.suggestion.emitters.join(', ') +
              ' from ' +
              c.outgoing +
              '. Confirm continuation or a reset.',
          ]
        : []),
    ].join('\n')
    input('reason').value = ''
    button('undo').disabled = !history.length
    button('move').disabled = !sequence.handles.some(
      (h) => h.incoming === c.incoming,
    )
    available()
  }
  function available() {
    const r = sequence.rules.find((r) => r.id === rule.value)
    button('fix').disabled = r
      ? r.domain !== 'particles' || r.policy !== 'continue'
      : !selected().suggestion
    button('reset').disabled = r ? r.shots.length !== 2 : !selected().suggestion
  }
  function open(value: unknown, prefer?: string) {
    const film = current()!
    const checked = resolveSequence(film, value).sequence
    const result = inspectSequence(film, checked)
    if (!prefer) history.length = 0
    sequence = checked
    report = result
    panel.hidden = !report.cuts.length
    cut.replaceChildren(
      ...report.cuts.map(
        (c) => new Option(c.outgoing + ' → ' + c.incoming, c.incoming),
      ),
    )
    cut.value =
      prefer ??
      result.findings[0]?.shot ??
      result.cuts.find((c) => c.rules.length)?.incoming ??
      cut.options[0]?.value ??
      ''
    describe()
  }
  function reset(film: FilmProject, preserve = false) {
    if (preserve && sequence?.filmId === film.id)
      try {
        open(sequence)
        return
      } catch {
        /* An unrelated export may reuse a film ID. */
      }
    open({ version: 1, filmId: film.id, rules: [] })
  }
  function select(id: string) {
    if (report?.cuts.some((c) => c.incoming === id)) {
      cut.value = id
      describe()
    }
  }
  async function compare() {
    if (!pending || views.length !== 3) return
    const frame = scrub.valueAsNumber
    get('frame').textContent = 'Frame ' + frame
    const camera = evaluateFilm(pending.base, selected().frame).camera
    await Promise.all(
      [pending.base, pending.film].map(async (film, i) => {
        const state = evaluateFilm(film, frame),
          shot = film.shots[state.shotIndex]!
        const pose = lock.checked
          ? {
              camera,
              samples: compileMotion(
                shotMotion(film.projects[shot.project]!.motion, shot, film.fps),
              ).sample(state.motionTime),
            }
          : undefined
        await views[i + 1]!.seek(frame / film.fps, pose)
      }),
    )
  }
  async function preview(kind: Operation['operation']) {
    clear()
    pause()
    const token = ticket,
      base = current()!,
      c = selected()
    try {
      const intent = structuredClone(sequence)
      const ruleId = rule.value || 'air-' + c.frame
      if (!rule.value && kind !== 'moveCut')
        intent.rules.push({
          id: ruleId,
          shots: [c.outgoing, c.incoming],
          domain: 'particles',
          policy: 'continue',
          clock: 'sequence',
          source: { shot: c.outgoing, field: 'particles' },
        })
      const edit: Operation =
        kind === 'moveCut'
          ? {
              operation: kind,
              outgoing: c.outgoing,
              incoming: c.incoming,
              deltaFrames: input('delta').valueAsNumber,
            }
          : kind === 'reset'
            ? { operation: kind, rule: ruleId, reason: input('reason').value }
            : { operation: kind, rule: ruleId }
      if (kind === 'reset' && !input('reason').value.trim())
        throw Error('Enter a reason for this reset.')
      const result = previewSequence(base, intent, edit)
      if (edit.operation === 'moveCut') verifyCut?.(result.film)
      const frame = result.impact.cuts[cut.selectedIndex]!.frame
      pending = { film: result.film, sequence: result.sequence, frame, base }
      scrub.min = String(Math.max(0, Math.min(frame, c.frame) - 6))
      scrub.max = String(
        Math.min(totalFrames(base) - 1, Math.max(frame, c.frame) + 5),
      )
      scrub.value = String(c.frame)
      get('left').textContent = 'Outgoing · frame ' + (c.frame - 1)
      get('impact').textContent = JSON.stringify(result.impact, null, 2)
      get('comparison').hidden = false
      message('Preparing comparison…')
      for (const name of ['last', 'before', 'after']) {
        const host = get(name)
        host.style.aspectRatio = base.width + '/' + base.height
        const film = name === 'after' ? result.film : base
        const view = await createFilm(
          host,
          { ...film, audio: undefined },
          { observeVisibility: false },
        )
        if (ticket !== token) {
          view.destroy()
          return
        }
        views.push(view)
      }
      await views[0]!.seek((c.frame - 1) / base.fps)
      if (ticket !== token) return
      await compare()
      if (ticket !== token || current() !== base) return
      message(
        'Preview · ' +
          (result.impact.changed.map((s) => s.shot).join(', ') || 'Rule only') +
          ' · cut ' +
          c.frame +
          ' → ' +
          frame +
          ' · ' +
          result.impact.verifiedFrames +
          ' weather frames verified',
      )
      button('apply').disabled = false
    } catch (e) {
      if (ticket === token) {
        clear()
        message(e)
      }
    }
  }
  async function apply(undo: boolean) {
    const item = undo ? history.at(-1) : pending
    if (!item || (!undo && current() !== pending?.base)) return
    const previous = { film: current()!, sequence, frame: selected().frame }
    const id = cut.value
    clear()
    button('undo').disabled = true
    const token = ticket
    const mounted = publish(item.film, item.frame)
    const candidate = current()
    try {
      await mounted
      if (current() !== candidate) return
      if (undo) history.pop()
      else {
        history.push(previous)
        if (history.length > 8) history.shift()
      }
      open(item.sequence, id)
      message(
        (undo ? 'Restored' : 'Applied') +
          ' · ' +
          fingerprint([item.film, item.sequence]).slice(0, 12) +
          ' · Save both film and sequence to keep this edit.',
      )
    } catch (e) {
      if (token !== ticket) return
      await publish(previous.film, previous.frame)
      open(previous.sequence, id)
      message(e)
    }
  }
  cut.onchange = describe
  rule.onchange = () => {
    clear()
    available()
  }
  input('delta').oninput = input('reason').oninput = clear
  input('open').onchange = async () => {
    const file = input('open').files?.[0],
      film = current()
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (film === current()) open(data)
    } catch (e) {
      clear()
      message(e)
    }
    input('open').value = ''
  }
  button('save').onclick = () =>
    download(current()!.id + '.sequence.json', sequence)
  button('report').onclick = () =>
    download(current()!.id + '.checks.json', report)
  button('fix').onclick = () => void preview('repair')
  button('reset').onclick = () => void preview('reset')
  button('move').onclick = () => void preview('moveCut')
  button('review').onclick = () => {
    clear()
    message('Kept for review. No change applied.')
  }
  button('apply').onclick = () => void apply(false).catch(message)
  button('undo').onclick = () => void apply(true).catch(message)
  scrub.oninput = lock.onchange = () => void compare().catch(message)
  return { reset, select, open, current: () => sequence }
}
