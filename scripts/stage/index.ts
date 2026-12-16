import {
  domains,
  stageReport,
  findingKey,
  verifyDecision,
  type Decision,
  type Finding,
  type StagingPlan,
} from '../../src/film/staging'
import { inside } from '../../src/film/visual-review'
import type { Review } from './cli.mts'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const boot: Review = JSON.parse(el('data').textContent!)
el('data').remove()
const { frames, rows, proofs, revision } = boot
const blank: Decision = { version: 1, revision, accepted: [] }
let plan = structuredClone(boot.plan),
  record = structuredClone(blank),
  tab = 'beats',
  mode = 'Full',
  index = 0,
  selected: Finding | undefined
let result = stageReport(plan, rows, boot.width)
const history: { plan: StagingPlan; record: Decision }[] = []
const status = (s: string) => (el('status').textContent = s)
function remember() {
  history.push(structuredClone({ plan, record }))
  if (history.length > 30) history.shift()
}
function button(id: string, text: string, click: () => void, active = false) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = click
  b.classList.toggle('active', active)
  el(id).append(b)
  return b
}
function img(src: string) {
  const i = new Image()
  i.src = src
  i.alt = 'Shot evidence'
  return i
}
const frame = (f: number) => frames.find((v) => v.frame === f)!
const pool = () =>
  tab === 'cuts'
    ? plan.cuts
    : tab === 'proofs'
      ? proofs
      : frames.filter((v) => plan.beats.some((b) => inside(v.frame, b.range)))
function select(at: number, id = '', issue?: Finding) {
  index = Math.min(pool().length - 1, Math.max(0, at))
  selected = issue
  input('note').value = ''
  input('landmark').replaceChildren()
  const f = pool()[index]!.frame
  if (tab === 'beats') {
    for (const r of rows.filter((r) => r.frame === f))
      input('landmark').append(new Option(r.id, r.id))
    if (id && rows.some((r) => r.frame === f && r.id === id))
      input('landmark').value = id
  }
  render()
}
function go(f: number, id = '', issue?: Finding) {
  select(
    pool().findIndex((v) => v.frame === f),
    id,
    issue,
  )
}
function poster(b: StagingPlan['beats'][number]) {
  const first = result.first[b.primary] ?? b.range[0]
  return Math.min(b.range[1] - 1, Math.floor((first + b.range[1]) / 2))
}
function switchTab(t: string) {
  tab = t
  mode = t === 'cuts' ? 'Pair' : 'Full'
  el('strip').replaceChildren()
  for (const s of ['beats', 'cuts', 'proofs'])
    el(s).classList.toggle('active', t === s)
  const cards =
    tab === 'beats'
      ? plan.beats.map((b) => ({
          title: b.title,
          src: frame(poster(b)).small,
          at: pool().findIndex((v) => v.frame === poster(b)),
        }))
      : tab === 'cuts'
        ? plan.cuts.map((c, at) => ({
            title: c.frame + ' ' + c.incoming,
            src: frame(c.frame).small,
            at,
          }))
        : proofs.map((c, at) => ({
            title: c.frame + ' ' + c.title,
            src: c.small,
            at,
          }))
  for (const c of cards)
    button('strip', c.title, () => select(c.at)).prepend(img(c.src))
  select(t === 'beats' ? cards[0]!.at : 0)
}
function render() {
  const cuts = tab === 'cuts',
    tests = tab === 'proofs'
  const f = pool()[index]!.frame,
    cut = plan.cuts[index],
    proof = proofs[index]
  const issue = selected
  const data = tests ? proof! : frame(f)
  const r = tests
    ? proof
    : rows.find((v) => v.frame === f && v.id === input('landmark').value)
  const mark = plan.beats
    .flatMap((b) => b.marks)
    .find((m) => m.id === input('landmark').value)
  el('caption').textContent = tests
    ? proof!.title
    : cuts
      ? cut!.outgoing + ' → ' + cut!.incoming
      : frame(f).shot
  el('frame').textContent = cuts ? f - 1 + ' / ' + f : 'Frame ' + f
  input('seek').max = String(pool().length - 1)
  input('seek').value = String(index)
  input('landmark').hidden = tests || cuts
  const images = el('images')
  images.replaceChildren()
  el('mode').replaceChildren()
  const modes = [
    ...(cuts ? ['Pair'] : []),
    'Full',
    '320 px',
    ...(r?.crop ? ['Crop'] : []),
    ...(r?.mask ? ['Silhouette'] : []),
  ]
  if (!modes.includes(mode)) mode = modes[0]!
  for (const m of modes)
    button(
      'mode',
      m,
      () => {
        mode = m
        render()
      },
      m === mode,
    )
  images.className = mode === 'Pair' ? 'pair' : mode === '320 px' ? 'small' : ''
  const sources =
    mode === 'Pair'
      ? [frame(f - 1).full, data.full]
      : [
          mode === 'Full'
            ? data.full
            : mode === '320 px'
              ? data.small
              : mode === 'Crop'
                ? r!.crop
                : r!.mask,
        ]
  for (const src of sources) {
    const image = img(src)
    image.onclick = () => images.classList.toggle('zoom')
    images.append(image)
  }
  el('changes').textContent = cuts
    ? domains
        .map((k) => k + '    ' + cut!.before[k] + ' → ' + cut!.after[k])
        .join('\n') +
      '\nLayers    ' +
      cut!.before.layer +
      ' → ' +
      cut!.after.layer
    : (tests ? proof!.status + '   ·   ' : '') +
      (r?.support
        ? r.changed + ' of ' + r.support + ' pixels visible.'
        : 'No painted support in this view.') +
      (mode === 'Silhouette'
        ? ' White shows visible pixels. Grey shows covered paint.'
        : '') +
      (mark
        ? ' First visible frame ' + (result.first[mark.id] ?? 'none') + '.'
        : '')
  el('policy').hidden = !mark
  if (mark) {
    input('overlap').value = String(mark.overlap)
    input('reveal').value = String(mark.reveal ?? '')
  }
  const list = el('list'),
    scroll = list.scrollTop
  list.replaceChildren()
  const issues = result.findings.filter(
    (v) => domains.includes(v.kind as (typeof domains)[number]) === cuts,
  )
  el('count').textContent = String(tests ? proofs.length : issues.length)
  el('heading').textContent = tests ? 'Reference tests' : 'Review prompts'
  if (tests)
    proofs.forEach((p, i) =>
      button(
        'list',
        p.frame + ' · ' + p.title + ' / ' + p.status,
        () => select(i),
        i === index,
      ),
    )
  else
    for (const v of issues) {
      const accepted =
        v.accepted || record.accepted.some((e) => e.key === findingKey(v))
      button(
        'list',
        (accepted ? '✓ ' : '') + v.frame + ' · ' + v.id + ' / ' + v.kind,
        () => go(v.frame, v.id, v),
        issue === v,
      )
    }
  list.scrollTop = scroll
  const note = issue && record.accepted.find((e) => e.key === findingKey(issue))
  el('reason').textContent = issue
    ? issue.reason + (note ? ' · ' + note.reason : '')
    : tests
      ? 'These tests use separate copies. The original take is unchanged.'
      : 'Choose a prompt to inspect its first frame. Click an image to view it at its original size.'
  el('decision').hidden =
    !issue ||
    issue.accepted ||
    !!note ||
    JSON.stringify(plan) !== JSON.stringify(boot.plan)
  el('response').textContent = record.response
    ? 'First viewing · ' +
      (record.response.frame ?? 'unmarked') +
      ' · ' +
      record.response.answer
    : 'No audience response recorded.'
}
for (const t of ['beats', 'cuts', 'proofs']) el(t).onclick = () => switchTab(t)
el('proofs').hidden = !proofs.length
el('cuts').hidden = !plan.cuts.length
input('seek').oninput = () =>
  select(Number(input('seek').value), input('landmark').value)
el('next').onclick = () => select(index + 1, input('landmark').value)
el('prev').onclick = () => select(index - 1, input('landmark').value)
input('landmark').onchange = () => {
  selected = undefined
  render()
}
el('accept').onclick = () => {
  const reason = input('note').value.trim()
  if (!reason || !selected) return status('Enter a reason.')
  remember()
  record.accepted.push({ key: findingKey(selected), reason })
  render()
  status('Exception recorded.')
}
el('apply').onclick = () => {
  const m = plan.beats
    .flatMap((b) => b.marks)
    .find((m) => m.id === input('landmark').value)!
  const overlap = Number(input('overlap').value),
    reveal = input('reveal').value ? Number(input('reveal').value) : undefined
  if (
    !input('overlap').value ||
    !(overlap >= 0 && overlap <= 1) ||
    (reveal !== undefined &&
      (!Number.isInteger(reveal) ||
        !inside(reveal, m.range) ||
        m.exceptions.some((e) => e.range[0] < reveal)))
  )
    return status('Check the overlap and reveal frame.')
  remember()
  m.overlap = overlap
  m.reveal = reveal
  record = structuredClone(blank)
  refresh()
  status('Preview only. Save the plan and rebuild to record new exceptions.')
}
function refresh() {
  result = stageReport(plan, rows, boot.width)
  select(index, input('landmark').value)
}
el('undo').onclick = () => {
  const old = history.pop()
  if (old) {
    plan = old.plan
    record = old.record
    refresh()
    status('Undone.')
  }
}
el('restore').onclick = () => {
  remember()
  plan = structuredClone(boot.plan)
  record = structuredClone(blank)
  refresh()
  status('Initial plan restored.')
}
function save(name: string, v: unknown) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(v, null, 2)], { type: 'application/json' }),
  )
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
el('plan').onclick = () => save('staging.json', plan)
el('save').onclick = () =>
  JSON.stringify(plan) === JSON.stringify(boot.plan)
    ? save('decisions.json', record)
    : status('Save the revised plan and rebuild first.')
input('load').onchange = async () => {
  try {
    if (JSON.stringify(plan) !== JSON.stringify(boot.plan))
      throw Error('Restore the original plan first.')
    const next = verifyDecision(
      JSON.parse(await input('load').files![0]!.text()),
      revision,
      result.findings,
      boot.length,
    )
    remember()
    if (!next.accepted.length && next.response) record.response = next.response
    else record = next
    render()
    status('Record reopened.')
  } catch (e) {
    status(String(e))
  }
  input('load').value = ''
}
switchTab('beats')
