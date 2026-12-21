import { comparisonSheet, comparisonOptions, comparisonLabels } from '../../../src/construction/variations'
import firstStride from '../corrections/stride.json'
import { traceView, axisColors, type Focus } from './overlay'
import { expandRecipe } from '../../../src/construction/recipe'
import {
  lengthenLens,
  diagnoseProjection,
  projectionRows,
  type Alignment,
} from '../../../src/construction/alignment'
import { expressions, poseExpression } from '../../../src/construction/expression'
import { Trace, underlayIn, markedView, applyRegistration } from './calibration'
import type { registerUnderlay } from '../../../src/construction/registration'
import { examples, example, type ExampleId, studyLessons as topic } from '../../../src/construction/library'
import { lesson, lessons, exercise, locator, type Lesson } from '../../../src/construction/lessons'
import { findDrawingMethods, suggestedStudies } from '../../../src/construction/lookup'
import {bodyMeasures} from '../../../src/construction/proportions'
import {armDirection} from '../../../src/construction/girdle'
import {drawingStage,drawingStages,type DrawingStage} from '../../../src/construction/scaffold'
import {studyHead,headViews,type HeadStudy} from '../../../src/construction/study-head'
import {fittedEarControls} from '../../../src/construction/ear-performance'
import {fittedMouthControls} from '../../../src/construction/mouth-performance'
import {mouthCues,type MouthCue} from '../../../src/construction/mouth-cue'
import {cuts,materials,lines,feathers,spotInk,inkPolicy,isHeadStage,isBodyStage} from '../../../src/construction/ink-policy'
import type {ActionRequest,studyAction} from '../../../src/construction/action'
import type { ConstructionPlan, StudyReport } from '../../../src/construction'
const assets = JSON.parse(document.getElementById('data')!.textContent!) as {
  worker: string
  assets: Record<string, string>
  poster: string
}
const workerURL = URL.createObjectURL(new Blob([assets.worker], { type: 'text/javascript' }))

import { camera, type V, type P } from '../../../src/construction/space'

type Tab = 'edit' | 'read' | 'check' | 'source'
type Mode = 'studies' | 'methods'
type Plan = ConstructionPlan
type Layer = NonNullable<Plan['layers']>[number]
type Frame = 'fit' | 'stage' | undefined
type State = {
  savedInk?:Plan['spot']
  savedGuides?:Plan['guides']
  id: ExampleId | null
  method?: string
  plan: Plan
  initial: Plan
  title: string
  family: string
}
type Result = {
  svg: string
  xml: string
  plan: Plan
  report: StudyReport
  action?:Omit<ReturnType<typeof studyAction>,'plan'>
  staging?: { policy: unknown; candidates: { azimuth: number; elevation: number; score: number }[] }
  warnings: string[]
  outlines: V[][]
  error?: string
}
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, style = '', content = '') => {
  const box = document.createElement(tag)
  box.className = style
  box.textContent = content
  return box
}
const button = (label: string, action: () => void, style = '') => {
  const b = make('button', style, label)
  b.type = 'button'
  b.onclick = action
  return b
}
function icon(name: string) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const u = document.createElementNS('http://www.w3.org/2000/svg', 'use')
  s.setAttribute('aria-hidden', 'true')
  u.setAttribute('href', '#' + name)
  s.append(u)
  return s
}
const setPressed = (b: Element, v: boolean) => b.setAttribute('aria-pressed', String(v))
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const wrap = (v: number) => ((((v + 180) % 360) + 360) % 360) - 180
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const textNumber = (n: number, d = 2) => Number(n.toFixed(d)).toString()
const order = [
  'A Song for Six',
  'Action and ink',
  'Figure',
  'Head and extremities',
  'Anatomy',
  'Cloth and light',
  'Lines and planes',
  'View and scale',
  'Sections and surfaces',
  'Sites',
  'Aircraft',
  'Vehicles',
]
const priority = [
  'relay',
  'key-flight','raised-arm','arm-forward','overhead','oru-neck','oru-head',
  'adult-female','adult-male','pelvic-basin','forearm-roll','knee-bend','palm-arc','foot-base',
  'run',
  'carry',
  'quay',
  'watchmaker',
  'pip',
  'dispatch',
  'post-van',
  'sprint',
  'signal',
  'action',
  'reach',
  'masses',
  'planes',
  'portrait',
  'face',
  'compass',
  'bell',
  'fingers',
  'pinch',
  'sleeve',
  'fold-cape',
  'light',
  'wheel',
  'cube',
  'spiral',
]
const rank = (v: string) => (priority.includes(v) ? priority.indexOf(v) : 900)
const keys = (Object.keys(examples) as ExampleId[]).sort(
  (a, b) => order.indexOf(examples[a].family) - order.indexOf(examples[b].family) || rank(a) - rank(b),
)
const title = (id: ExampleId) => examples[id].title.split(' · ')[0]!
const reference = (l: Lesson) => l.book + locator(l).pdf
const area = (l: Lesson) => l.book + '  /  ' + l.area
const methodsFor = (s: State) => [
  ...new Set([
    ...(s.method ? [lesson(s.method)] : []),
    ...(s.id ? topic(s.id) : findDrawingMethods(s.plan.items.map((i) => i.type).join(' '), 7)),
  ]),
]
const underlay = new Set(['underlay', 'divide', 'transfer', 'measure', 'brewer', 'drill'])
const drills = (p: Plan) => p.items.filter((i) => i.type === 'drill')
const isSheet = (p: Plan) => p.items.every((i) => underlay.has(i.type))
const canStage = (p: Plan) => !p.sheet && p.items.some((i) => i.type === 'figure' && !i.mount)
const paper = el('paper'),
  art = el<HTMLImageElement>('art'),
  pad = el<HTMLCanvasElement>('attempt'),
  context = pad.getContext('2d')!
const photo = new Trace(paper)
const tracing = el<HTMLImageElement>('tracing')
let focus: Focus | undefined
function traceSelection() {
  const svg = focus && tab === 'check' && !busy && result ? traceView(result.report, focus) : ''
  tracing.hidden = !svg
  if (svg) tracing.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  else tracing.removeAttribute('src')
}
function locate(type: Focus['type'], name: string, on: string, off: string, style = '') {
  const active = focus?.type === type && focus?.name === name
  const b = sButton(
    active ? off : on,
    'locate-' + type + '-' + name,
    () => {
      focus = active ? undefined : { type, name }
      paintPanel()
    },
    'locator ' + style,
  )
  setPressed(b, active)
  return b
}
const library = el('library'),
  term = el<HTMLInputElement>('term'),
  subject = el<HTMLSelectElement>('subject'),
  panel = el('panel')
const original = (id: ExampleId, m?: Lesson): State => {
  const ex = example(id)
  const plan = m ? exercise(m) : ex.plan
  return { id, method: m?.id, plan, initial: plan, title: m?.title ?? title(id), family: ex.family }
}
let current = original('relay'),
  settled: State | undefined,
  result: Result | undefined
let tab: Tab = 'edit',
  mode: Mode = 'studies',
  portion = 'all',
  currentDrill = '',
  busy = false
let selected: string[] = [],
  thread: Worker | undefined,
  watchdog = 0
let url = '',
  notice = '',
  ticket = 0,
  readID = '',
  editDraft = '',
  drawKey = '',
  graphicID = 0,
  gesture: Drag | undefined
const undo: State[] = []
function option(value: string, title: string) {
  const opt = make('option', '', title)
  opt.value = value
  return opt
}
function setMode(next: Mode) {
  mode = next
  for (const b of el('browse').querySelectorAll<HTMLButtonElement>('[data-tab]'))
    setPressed(b, b.dataset.tab === mode)
  term.value = ''
  term.placeholder = next === 'methods' ? 'ID, H69, R53 or M61' : 'Find a study'
  const categories = mode === 'studies' ? order : [...new Set(lessons.map(area))]
  subject.replaceChildren(option('all', mode === 'studies' ? 'All subjects' : 'All three books'))
  if (mode === 'methods')
    subject.append(option('H', 'H  /  Figure Drawing'), option('R', 'R  /  How to Draw'),option('M', 'M  /  Action and ink'))
  for (const cat of categories) subject.append(option(cat, cat))
  library.scrollTop = 0
  list()
}
function toggleMenu(show: boolean) {
  document.body.classList.toggle('library-open', show)
  el('shade').hidden = !show
  if (show) term.focus()
}
function list() {
  const q = term.value.trim().toLowerCase(),
    filter = subject.value
  const groups = new Map<string, string[]>()
  const group = (label: string, id: string) => {
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label)!.push(id)
  }
  if (mode === 'studies') {
    for (const id of keys) {
      const s = examples[id]
      if (filter !== 'all' && s.family !== filter) continue
      const words = [
        id,
        s.title,
        s.family,
        ...s.plan.items.map((i) => i.type),
        ...topic(id).flatMap((l) => [l.id, l.title, reference(l), l.tags]),
      ]
        .join(' ')
        .toLowerCase()
      if (!q || q.split(/\s+/).every((w) => words.includes(w))) group(s.family, id)
    }
    if (q && !groups.size)
      for (const id of suggestedStudies(q)) {
        if (filter === 'all' || examples[id].family === filter) group('Related studies', id)
      }
  } else
    for (const l of q ? findDrawingMethods(q, lessons.length) : lessons) {
      if (!['all', area(l), l.book].includes(filter)) continue
      group(q ? 'Matches' : area(l), l.id)
    }
  const fragment = document.createDocumentFragment()
  selected = []
  for (const [name, ids] of groups) {
    const h = make('div', 'lib-group', name)
    h.append(make('span', '', String(ids.length)))
    const grid = make('div', mode === 'studies' ? 'thumbs' : 'methods')
    for (const id of ids) {
      selected.push(id)
      const b = button('', () => choose(id), mode === 'studies' ? 'tile' : 'method-row')
      b.dataset.id = id
      if (mode === 'studies') {
        const img = make('img')
        img.loading = 'lazy'
        img.alt = ''
        img.src = assets.assets[id]!
        b.append(img, make('span', '', title(id as ExampleId)))
        b.title = examples[id as ExampleId].title
      } else {
        const l = lesson(id)
        b.append(document.createTextNode(l.title), make('span', '', reference(l) + '  ·  ' + l.support))
      }
      grid.append(b)
    }
    fragment.append(h, grid)
  }
  if (!selected.length)
    fragment.append(make('p', 'empty', 'No matches. Try a shorter phrase or change the subject.'))
  library.replaceChildren(fragment)
  markSelection()
}
function markSelection() {
  const id = mode === 'studies' ? current.id : current.method
  for (const b of library.querySelectorAll<HTMLButtonElement>('button')) setPressed(b, b.dataset.id === id)
  for (const k of ['earlier', 'later']) el<HTMLButtonElement>(k).disabled = selected.length < 2
}
function choose(key: string) {
  toggleMenu(false)
  const card = mode === 'methods' ? lesson(key) : undefined
  tab = card ? 'read' : 'edit'
  readID = card?.id ?? ''
  start(card ? original(card.example, card) : original(key as ExampleId))
}
function step(by: number) {
  if (!selected.length) return
  const i = selected.indexOf((mode === 'studies' ? current.id : current.method) ?? '')
  choose(selected[i < 0 ? 0 : (i + by + selected.length) % selected.length]!)
  library.querySelector('button[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
}
function start(s: State) {
  photo.reset()
  focus = undefined
  openFolders.clear()
  panel.replaceChildren()
  portion = 'all'
  currentDrill = drills(s.plan)[0]?.id ?? ''
  undo.length = 0
  editDraft = ''
  drawKey = ''
  graphicID = 0
  gesture = undefined
  panel.scrollTop = 0
  render(s, undefined, true)
}

function errorMessage(msg: string) {
  notice = msg
  const failure = el('fail')
  failure.hidden = !msg
  failure.querySelector('span')!.textContent = msg
}
function draftChange(change: (p: Plan) => void, framing?: Frame, keepWire = false) {
  const plan = clone(current.plan)
  change(plan)
  render({ ...current, plan }, framing, false, true, keepWire)
}
function render(s: State, framing?: Frame, replace = false, save = true, keepWire = false,pose?:ActionRequest) {
  if (photo.active) photo.finish()
  validation++
  const serial = ++ticket
  if (busy) {
    thread?.terminate()
    thread = undefined
  }
  if (!thread) thread = new Worker(workerURL)
  const active = thread
  const prior = settled
  busy = true
  if (replace) {
    if (s.id) art.src = s.id === 'relay' ? assets.poster : assets.assets[s.id]!
    el('stats').textContent = ''
  }
  if (!keepWire) pad.hidden = true
  current = s
  errorMessage('')
  refresh(replace)
  if (replace || tab !== 'source') paintPanel()
  active.onerror = (e) => {
    e.preventDefault()
    fail(e.message || 'Unable to run the local drawing engine.')
  }
  function idle() {
    busy = false
    clearTimeout(watchdog)
    pad.hidden = true
    el('busy').hidden = true
  }
  function fail(message: string) {
    if (serial !== ticket) return
    idle()
    active.terminate()
    thread = undefined
    if (prior) {
      current = prior
      if (url) art.src = url
      if (tab !== 'source') paintPanel()
    }
    refresh(false)
    errorMessage(message)
    const problem = document.getElementById('edit-problem')
    if (problem) problem.textContent = message
  }
  window.clearTimeout(watchdog)
  watchdog = window.setTimeout(
    () => fail('Rendering took longer than 75 seconds. Reduce the number of faces or use ink.'),
    75000,
  )
  active.onmessage = ({ data: r }: MessageEvent<Result>) => {
    if (serial !== ticket) return
    if (r.error) {
      fail(r.error)
      return
    }
    if (!replace && save && prior && JSON.stringify(prior.plan) !== JSON.stringify(r.plan)) {
      undo.push(prior)
      if (undo.length > 32) undo.shift()
    }
    idle()
    settled = current = { ...s, plan: r.plan,
      savedInk:r.plan.spot??s.savedInk,savedGuides:r.plan.scaffold?s.savedGuides:r.plan.guides??s.savedGuides
    }
    result = r
    const old = url
    url = URL.createObjectURL(new Blob([r.svg], { type: 'image/svg+xml' }))
    art.src = url
    if (old) URL.revokeObjectURL(old)
    if (tab === 'source') editDraft = ''
    if (!drills(r.plan).some((i) => i.id === currentDrill)) currentDrill = drills(r.plan)[0]?.id ?? ''
    refresh(false)
    paintPanel()
  }
  active.postMessage({ plan: s.plan, framing,pose })
}
function refresh(newStudy: boolean) {
  const p = current.plan,
    d = drills(p).length > 0,
    sheet = isSheet(p),
    has = !!result && !!settled
  const live = result?.report
  el('family').textContent =
    current.family + (current.id ? '  /  ' + String(keys.indexOf(current.id) + 1).padStart(2, '0') : '')
  el('title').textContent = current.title
  art.alt = current.id === 'relay' ? 'Oru reaches for the key in Pip’s beak' : current.title
  paper.classList.toggle('movable', !sheet)
  paper.classList.toggle('trace', d)
  el('instructions').replaceChildren(
    ...(sheet || photo.active ? [] : [icon('turn')]),
    document.createTextNode(
      photo.active
        ? photo.cues[photo.lines.length]!
        : d
          ? 'Draw on a guide'
          : sheet
            ? 'Page construction'
            : 'Drag to turn',
    ),
  )
  paper.setAttribute(
    'aria-label',
    photo.active
      ? photo.cues[photo.lines.length]!
      : d
        ? 'Draw on the selected guide'
        : sheet
          ? 'Page construction'
          : 'Drag to turn the study or use arrow keys',
  )
  const look = p.layers ?? ['ink']
  for (const b of el('looks').querySelectorAll<HTMLButtonElement>('button')) {
    const k = b.dataset.look
    b.disabled =
      (d ||
        p.items.every((i) =>
          [
            'measure',
            'underlay',
            'brewer',
            'divide',
            'transfer',
            'circle',
            'stroke',
            'mirror',
            'square',
            'sight',
            'grid',
          ].includes(i.type),
        )) &&
      (k === 'flat' || k === 'tone')
    setPressed(
      b,
      k === 'structure'
        ? look.some((x) => !['ink', 'values'].includes(x))
        : k === 'ink'
          ? !p.spot && look.length === 1 && look.includes('ink')
          : look.includes('values') &&
            !look.some((x) => !['ink', 'values'].includes(x)) &&
            (p.light?.mode === 'flat') === (k === 'flat'),
    )
  }
  const h = el<HTMLButtonElement>('home')
  h.disabled = JSON.stringify(current.plan) === JSON.stringify(current.initial) && !busy
  el<HTMLButtonElement>('backstep').disabled = !undo.length || busy
  el<HTMLButtonElement>('export').disabled = !has || busy
  el('busy').hidden = !busy
  el('busy').textContent = busy ? 'Drawing…' : ''
  if (live && !busy)
    el('stats').textContent = (p.size ?? 1200) + ' px · ' + live.counts.paths.toLocaleString('en') + ' paths'
  if (newStudy || !busy) markSelection()
  el('tabs')
    .querySelector('button[data-tab=check]')!
    .classList.toggle('flag', !busy && !!live?.evidence.some((e) => e.state === 'attention'))
}
function changeTab(t: Tab, reset = true) {
  tab = t
  if (reset) panel.scrollTop = 0
  paintPanel()
}
function paintPanel() {
  // A change can rebuild the editor before the browser fires the deferred
  // toggle event. Save the live disclosure state before replacing controls.
  for (const field of panel.querySelectorAll<HTMLDetailsElement>('details[data-folder]')) {
    const key = field.dataset.folder!
    if (field.open) openFolders.add(key)
    else openFolders.delete(key)
  }
  traceSelection()
  const top = panel.scrollTop
  const previous = (document.activeElement as HTMLElement | null)?.id
  for (const b of el('tabs').querySelectorAll<HTMLButtonElement>('button'))
    setPressed(b, b.dataset.tab === tab)
  panel.replaceChildren()
  switch (tab) {
    case 'edit':
      controls()
      break
    case 'read':
      read()
      break
    case 'check':
      diagnostics()
      break
    case 'source':
      source()
      break
  }
  panel.scrollTop = top
  if (previous && panel.querySelector('#' + CSS.escape(previous))) el(previous).focus({ preventScroll: true })
}
function section(title: string, action?: HTMLElement) {
  const div = make('section', 'section')
  const label = make('div', 'subhead', title)
  if (action) label.append(action)
  div.append(label)
  panel.append(div)
  return div
}
function slider(
  parent: HTMLElement,
  id: string,
  name: string,
  n: number,
  min: number,
  max: number,
  step: number,
  change: (x: number) => void,
  unit = '',
  live?: (x: number) => void,
) {
  const label = make('label', 'line')
  const input = make('input'),
    out = make('output')
  input.id = 'slider-' + id
  input.type = 'range'
  input.min = String(Math.min(n, min))
  input.max = String(Math.max(n, max))
  input.step = String(step)
  input.value = String(n)
  input.setAttribute('aria-label', name)
  const update = (v: number) => {
    out.textContent = textNumber(v, step < 0.01 ? 3 : step < 1 ? 2 : 0) + unit
    input.style.setProperty(
      '--progress',
      (100 * (v - Number(input.min))) / (Number(input.max) - Number(input.min)) + '%',
    )
  }
  update(n)
  input.oninput = () => {
    update(input.valueAsNumber)
    live?.(input.valueAsNumber)
  }
  input.onchange = () => change(input.valueAsNumber)
  label.append(make('span', '', name), input, out)
  parent.append(label)
}
function select(
  parent: HTMLElement,
  id: string,
  name: string,
  choices: (string | [string, string])[],
  selected: string,
  change: (k: string) => void,
) {
  const label = make('label', 'line'),
    wrap = make('span', 'selector'),
    s = make('select')
  s.id = 'pick-' + id
  s.setAttribute('aria-label', name)
  for (const choice of choices)
    if (Array.isArray(choice)) s.append(option(...choice))
    else s.append(option(choice, choice[0]!.toUpperCase() + choice.slice(1).replaceAll('-', ' ')))
  s.value = selected
  s.onchange = () => change(s.value)
  wrap.append(s, icon('chev'))
  label.append(make('span', '', name), wrap)
  parent.append(label)
  return s
}
function sButton(title: string, id: string, click: () => void, style = '', symbol?: string) {
  const b = button(title, click, style)
  b.id = id
  if (symbol) b.prepend(icon(symbol))
  return b
}
const note = (t: string) => make('p', 'note', t)
const noChange = () => {}
function view() {
  const p = current.plan
  const fit = sButton('Fit view', 'fit', () => draftChange(noChange, 'fit'), '', 'fit-icon')
  const area = section('Camera', p.sheet ? undefined : fit)
  if (p.items.every((i) => !underlay.has(i.type))) {
    select(
      area,
      'sheet',
      'Views',
      [
        ['single', 'One view'],
        ['draft', 'Draft sheet'],
        ['turn', 'Four turns'],
        ['compare', 'Compare variants'],
      ],
      p.sheet?.kind ?? 'single',
      (k) =>
        draftChange((d) => {
          if (k === 'single') delete d.sheet
          else if (k === 'compare') {
            d.sheet =
              current.initial.sheet?.kind === 'compare'
                ? clone(current.initial.sheet)
                : comparisonSheet(d).sheet
          } else {
            const { pins, margin, lines } = d.sheet ?? current.initial.sheet ?? {}
            d.sheet = { pins, margin, lines, kind: k as 'turn' | 'draft' }
          }
        }),
    )
    if (p.sheet) {
      const sheet = p.sheet
      if (sheet.kind === 'compare') {
        select(
          area,
          'comparison',
          'Compare',
          [
            ['', 'Choose a preset'],
            ...comparisonOptions(p).map((k) => [k, comparisonLabels[k]] as [string, string]),
          ],
          '',
          (name) => {
            if (name)
              draftChange((d) => {
                d.sheet = comparisonSheet(d, name).sheet
              })
          },
        )
        const labels = ['Original', ...sheet.choices.map((c) => c.name)]
        const diagram = make('ol', 'quadrants')
        for (const text of labels) diagram.append(make('li', '', text))
        area.append(diagram)
      }
      slider(area, 'margin', 'Margin', sheet.margin ?? 0.1, 0.03, 0.35, 0.01, (n) =>
        draftChange((d) => {
          d.sheet = { ...sheet, margin: n }
        }),
      )
      if (sheet.kind === 'draft' || sheet.pins?.length)
        select(
          area,
          'align',
          'Witnesses',
          [
            ['on', 'Show'],
            ['off', 'Hide'],
          ],
          sheet.lines === false ? 'off' : 'on',
          (k) =>
            draftChange((d) => {
              d.sheet = { ...sheet, lines: k === 'on' }
            }),
        )
      const v = camera(p.camera).view
      slider(
        area,
        'azimuth',
        'Turn',
        wrap(v.azimuth),
        -180,
        180,
        1,
        (n) =>
          draftChange((d) => {
            d.camera = { ...d.camera, azimuth: n }
          }),
        '°',
      )
      slider(
        area,
        'elevation',
        'Elevation',
        v.elevation,
        -89,
        89,
        1,
        (n) =>
          draftChange((d) => {
            d.camera = { ...d.camera, elevation: n }
          }),
        '°',
      )
      area.append(
        note(
          sheet.kind === 'compare'
            ? 'Each tile uses the same scale. Edit the three choices in Plan. The original stays at the top left.'
            : sheet.kind === 'draft'
              ? 'Top and oblique views above the elevation and end view. All four views share one scale. Drag to turn the oblique view.'
              : 'Each view turns 90° from the last one. The scale and elevation stay fixed.',
        ),
      )
      return
    }
  }
  const v = camera(p.camera).view
  select(
    area,
    'projection',
    'Projection',
    ['perspective', 'orthographic', 'curvilinear'],
    v.projection,
    (k) =>
      draftChange((d) => {
        d.camera = { ...d.camera, projection: k as typeof v.projection }
      }, 'fit'),
  )
  const move = (
    key: 'azimuth' | 'elevation' | 'roll' | 'fov' | 'distance' | 'span',
    label: string,
    value: number,
    min: number,
    max: number,
    step = 1,
    unit = '°',
  ) => {
    const setting = (x: number) => ({ ...v, [key]: x })
    slider(
      area,
      key,
      label,
      value,
      min,
      max,
      step,
      (x) =>
        draftChange(
          (d) => {
            d.camera = setting(x)
          },
          undefined,
          true,
        ),
      unit,
      (x) => wire(setting(x)),
    )
  }
  move('azimuth', 'Turn', wrap(v.azimuth), -180, 180)
  move('elevation', 'Elevation', v.elevation, -88, 88)
  if (photo.savedView)
    area.append(
      sButton(
        'Use stored lens',
        'use-lens',
        () => {
          const { azimuth, elevation, fov, shift, roll } = photo.savedView!
          draftChange((d) => {
            d.camera = { ...d.camera, azimuth, elevation, fov, shift, roll, projection: 'perspective' }
          }, 'fit')
        },
        'outline wide',
      ),
    )
  const extra = make('details')
  extra.open = advanced
  extra.ontoggle = () => {
    if (extra.isConnected) advanced = extra.open
  }
  extra.append(make('summary', '', 'Lens and roll'))
  area.append(extra)
  const start = area.children.length
  move('roll', 'Roll', wrap(v.roll), -180, 180)
  if (v.projection === 'orthographic') move('span', 'Span', v.span, 0.1, Math.max(2, v.span * 2), 0.01, '')
  else {
    move('fov', 'View angle', v.fov, 2, 160, 0.1)
    move('distance', 'Distance', v.distance, 0.1, Math.max(3, v.distance * 2), 0.01, '')
  }
  if (v.projection === 'perspective' && v.fov >= 3.5 && v.distance < 5800) {
    area.append(
      sButton(
        'Lengthen lens ×1.7',
        'longer',
        () =>
          draftChange((d) => {
            d.camera = lengthenLens(v)
          }),
        'outline wide',
      ),
    )
    area.append(
      note(
        'Moves the camera back and holds the size at the target. This reduces the scale difference between near and far objects.',
      ),
    )
  }
  for (const node of Array.from(area.children).slice(start)) extra.append(node)
  if (canStage(p))
    area.append(
      sButton('Find an oblique view', 'stage', () => draftChange(noChange, 'stage'), 'outline wide', 'turn'),
    )
  if (result?.staging && !busy)
    area.append(
      note(
        'SkillOpt selected ' + v.azimuth + '° at ' + v.elevation + '° elevation. Check the action in ink.',
      ),
    )
}
let advanced = false

function passes() {
  const p = current.plan,
    active = p.layers ?? ['ink']
  const sectionEl = section('Drawing layers')
  const switches = make('div', 'toggles')
  const opts: [Layer, string][] = [
    ['gesture', 'Gesture'],
    ['landmarks', 'Landmarks'],
    ['forms', 'Forms'],
    ['anatomy', 'Anatomy'],
    ['values', 'Color / value'],
    ['ink', 'Ink'],
  ]
  const types = p.items.map((i) => i.type)
  for (const [key, label] of opts) {
    const box = make('label', 'switch'),
      cb = make('input')
    cb.type = 'checkbox'
    cb.id = 'layer-' + key
    cb.checked = active.includes(key)
    cb.disabled =
      (cb.checked && active.length === 1) ||
      (!cb.checked &&
        ((key === 'anatomy' &&
          !types.some((t) =>
            ['head', 'hand', 'foot', 'figure', 'drape', 'vehicle', 'aircraft', 'stroke', 'site'].includes(t),
          )) ||
          (key === 'values' &&
            el<HTMLButtonElement>('looks').querySelector<HTMLButtonElement>('[data-look=flat]')!.disabled)))
    cb.onchange = () =>
      draftChange((d) => {
        if(key==='values' || (key==='ink'&&!cb.checked))delete d.spot
        d.layers = cb.checked ? [...active, key] : active.filter((k) => k !== key)
      })
    box.append(cb, document.createTextNode(label))
    switches.append(box)
  }
  sectionEl.append(switches)
  const pen = section('Line and finish')
  const profiles = [
    'digital',
    'ballpoint',
    'marker-ballpoint',
    'graphite',
    'colored-pencil',
    'newsprint',
    'marker-pen',
    'blue-brush',
    'brush',
    'marker-gouache',
    'gouache',
    'toned',
  ]
  select(pen, 'medium', 'Medium', profiles, p.medium ?? 'digital', (k) =>
    draftChange((d) => {
      d.medium = k as Plan['medium']
    }),
  )
  slider(
    pen,
    'weight',
    'Weight',
    p.weight ?? 1,
    0.22,
    3.6,
    0.01,
    (n) =>
      draftChange((d) => {
        d.weight = n
      }),
    '×',
  )
  if (active.includes('values')) {
    const style = p.light?.mode ?? 'model'
    select(
      pen,
      'light',
      'Shading',
      [
        ['flat', 'Flat'],
        ['planes', 'Planes'],
        ['model', 'Modeled'],
      ],
      style,
      (k) =>
        draftChange((d) => {
          d.light = { ...d.light, mode: k as typeof style }
        }),
    )
    if (style !== 'flat') {
      const [a, b, c] = p.light?.direction ?? [-0.55, 1, 0.6]
      const direction = (Math.atan2(a, c) * 180) / Math.PI
      const r = Math.hypot(a, c) || 1
      slider(
        pen,
        'light-turn',
        'Light turn',
        Math.round(direction),
        -180,
        180,
        1,
        (n) =>
          draftChange((d) => {
            const w = (n * Math.PI) / 180
            d.light = { ...d.light, direction: [Math.sin(w) * r, b, Math.cos(w) * r] }
          }),
        '°',
      )
      slider(pen, 'contrast', 'Contrast', p.light?.contrast ?? 0.68, 0, 1, 0.01, (n) =>
        draftChange((d) => {
          d.light = { ...d.light, contrast: n }
        }),
      )
    }
  }
}
const openFolders = new Set<string>()
function folder(parent: HTMLElement, id: string, title: string) {
  const details = make('details')
  details.dataset.folder = id
  details.open = openFolders.has(id)
  details.append(make('summary', '', title))
  parent.append(details)
  return details
}
type Performer = Extract<Plan['items'][number], { type: 'figure' | 'head' }>
type Upright=Extract<Performer,{type:'figure'}>
type Tune=(key:string,v:unknown)=>void
function neckEditor(parent:HTMLElement,actor:Performer,edit:Tune){
  const area=folder(parent,actor.id+'-neck','Head and shoulder support')
  const n=actor.neck??{}
  const set=(key:string,v:unknown)=>edit('neck',{...n,[key]:v})
  if(actor.type==='head')select(area,'neck-bust','Shoulders',['show','hide'],actor.bust===false?'hide':'show',k=>edit('bust',k==='show'))
  select(area,'neck-slope','Slope',['fitted','simple'],n.slope??'fitted',k=>set('slope',k))
  for(const [key,title,start,lo,hi,by] of [
     ['length','Neck length',1,.77,1.25,.01],['width','Neck width',1,.73,1.29,.01],
     ['advance','Head forward',.243,.03,.36,.001],['throat','Throat',.86,0,1.8,.01],
     ['muscle','Neck muscle',1,0,1.65,.01],
  ] as const)slider(area,'neck-'+key,title,n[key]??start,lo,hi,by,v=>set(key,v))
  area.append(note('The head turns at the base of the skull. Choose Neck map to see both branches of the neck muscle.'))
}
function proportionEditor(parent:HTMLElement,actor:Upright,edit:Tune){
  const area=folder(parent,actor.id+'-proportion','Body proportions')
  const design=actor.physique,fit=bodyMeasures(design)
  select(area,'physique','Build',[['','Original'],['neutral','Neutral'],['female','Female'],['male','Male']],
    design?.template??(design?'neutral':''),t=>edit('physique',t?{template:t}:undefined))
  area.append(note('Select a starting build to reset these proportions. Each slider can then move independently.'))
  const set=(key:string,value:number)=>edit('physique',{...design,[key]:value})
  for(const [key,label] of [['shoulders','Shoulders'],['cage','Rib width'],['lowerRibs','Lower ribs'],
   ['chestDepth','Chest depth'],['neck','Neck scale'],['waist','Waist'],['pelvis','Hip width'],
   ['pelvicHeight','Pelvic height'],['pelvicDepth','Pelvic depth'],['inlet','Pelvic inlet'],
   ['sacrum','Sacrum'],['socketSpan','Hip sockets'],['seat','Seat'],['upperArm','Upper arm'],
   ['forearm','Forearm'],['thigh','Thigh'],['calf','Calf']] as const)
     slider(area,'body-'+key,label,fit[key],.72,1.3,.005,n=>set(key,n))
  for(const [key,label,low,high,by] of [
    ['pectoral','Pectoral',.2,1.8,.01],['breast','Breast depth',0,.298,.001],
    ['breastLevel','Breast height',.65,.849,.001],['breastSpread','Breast spacing',.295,.594,.001],
    ['pubicArch','Pubic arch',50,116,1],
  ] as const)slider(area,'body-'+key,label,fit[key],low,high,by,n=>set(key,n),key==='pubicArch'?'°':'')
}
function armEditor(parent:HTMLElement,actor:Upright,side:'leftArm'|'rightArm',edit:Tune){
 const arm=actor[side]??{},s=side==='leftArm'?1:-1,key=s===1?'L':'R'
 const area=folder(parent,actor.id+'-'+side,s===1?'Left shoulder and arm':'Right shoulder and arm')
 const set=(item:string,value:unknown)=>edit(side,{...arm,[item]:value})
 select(area,key+'-hand-detail','Hand detail',['compact','full'],arm.handDetail??'compact',v=>set('handDetail',v))
 if(arm.reach){
   area.append(note('The wrist target controls this arm. The shoulder follows the direction of the upper arm.'))
   for(const axis of [0,2] as const){
     const goal=arm.reach
     slider(area,key+'-target-'+axis,'Wrist '+(axis?'Z':'X'),goal.target[axis],-5.6,5.6,.01,n=>{
       const target=clone(goal.target);target[axis]=n;set('reach',{...goal,target})
     })
   }
 }else{
   const direction=armDirection(s,{spread:arm.spread??14,swing:arm.swing??4,shrug:arm.shrug??0,raise:undefined})
   const [x,y,z]=direction.upper
   const height=arm.raise?.elevation??Math.round(Math.acos(Math.max(-1,Math.min(1,-y)))*180/Math.PI)
   const plane=arm.raise?.plane??(arm.raise?0:Math.max(-90,Math.min(135,Math.round(Math.atan2(z,s*x)*180/Math.PI))))
   slider(area,key+'-raise','Arm elevation',height,0,180,1,n=>set('raise',{elevation:n,plane}),'°')
   slider(area,key+'-plane','Lift direction',plane,-90,135,1,n=>set('raise',{elevation:height,plane:n}),'°')
   slider(area,key+'-swivel','Elbow turn',arm.swivel??0,-180,180,1,n=>set('swivel',n),'°')
   area.append(note('At 90° the upper arm is level with the shoulder. Set direction to 0° for a side lift or 90° to reach forward.'))
   if(arm.raise)area.append(sButton('Use swing and spread',key+'-swing-mode',()=>set('raise',undefined),'outline wide'))
 }
 slider(area,key+'-shrug','Shrug',arm.shrug??0,-.2,.4,.005,n=>set('shrug',n))
 for(const k of [0,1,2] as const){
  const wrist=arm.wrist??[0,0,0]
  slider(area,key+'-hand-turn-'+k,['Hand turn','Hand pitch','Hand roll'][k]!,wrist[k],-90,90,1,n=>{
     const q=clone(wrist);q[k]=n;set('wrist',q)
  },'°')
 }
}
function faceEditor(parent: HTMLElement, actor: Performer) {
  const face = actor.type === 'head' ? actor : (actor.face ?? {})
  function set(values: Record<string, unknown>) {
    draftChange((d) => {
      const a = d.items.find((i) => i.id === actor.id) as Performer
      if (a.type === 'head') Object.assign(a, values)
      else a.face = { ...a.face, ...values }
    })
  }
  const head=folder(parent,actor.id+'-volumes','Head studies')
  const look=select(head,'isolate-head','View',[['','Isolate head'],...headViews.map(v=>[v,v.charAt(0).toUpperCase()+v.slice(1).replace('-',' ')] as [string,string])],'',k=>{
    if(!k)return
    try{
      const plan=studyHead(current.plan,{view:k as HeadStudy['view'],actor:actor.id})
      render({...current,plan,savedInk:plan.spot,savedGuides:undefined})
    }catch(e){errorMessage((e as Error).message)}
  })
  look.options[0]!.disabled=true
  head.append(note('Select a view to isolate the bare head. Use Undo to return to the scene. In Drawing, choose Dental arch or Ear map to see the guides.'))
  if(!face.planes){
    head.append(sButton('Build facial volumes','add-volumes',()=>set({planes:{}}),'outline wide'))
  }else{
    const planes=face.planes
    const change=(props:Record<string,unknown>)=>set({planes:{...planes,...props}})
    const mouth=select(head,'oral-cue','Mouth cue',[['','SkillOpt study'],...mouthCues],'',k=>{
      if(!k)return
      const action=fittedMouthControls(k as MouthCue)
      set({...action,planes:{...planes,...action.planes,bite:'auto'}})
    })
    mouth.options[0]!.disabled=true
    select(head,'bite','Teeth',['auto','grin','open','covered'],planes.bite??'auto',k=>change({bite:k}))
    select(head,'lip-line','Profile',['free','diagonal'],planes.lipLine??'free',k=>change({lipLine:k}))
    select(head,'jaw-rule','Jaw corner',['simple','fitted'],planes.jawRule??'fitted',k=>change({jawRule:k}))
    head.append(sButton('Try the fitted ear','ear-fit',()=>change({earForm:'cup',...fittedEarControls}),'outline wide'))
    head.append(note('The optional ear test tilts the top back by 4° and widens the lobe. Use Undo to return to your drawing.'))
    const rows=[
      ['skullRadius','Skull radius',.38,.355,.401,.001],
      ['jawSweep','Jaw sweep',0,-.75,1.36,.01],['jawSwing','Hinge travel',1,0,1.34,.01],
      ['chinRound','Chin roundness',0,0,1.4,.01],['dentalWidth','Dental width',1,.84,1.18,.01],
      ['mouthWidth','Mouth width',1,.65,1.34,.01],['mouthLevel','Seam height',0,-.018,.018,.001],
      ['muzzle','Arch depth',0,-.043,.043,.001],['lipLead','Upper lip',0,-.032,.032,.001],
      ['lowerFullness','Lower lip',1,.62,1.55,.01],['lipVolume','Lip volume',1,.64,1.44,.01],
      ['cornerLift','Corner lift',1,.65,1.46,.01],['earHeight','Ear height',1,.76,1.15,.01],
      ['earWidth','Ear width',1,.68,1.32,.01],['earFlare','Ear flare',1,.56,1.42,.01],
      ['earTilt','Extra back tilt (°)',0,-18,18,1],['rimWidth','Upper rim width',1,.74,1.32,.01],
      ['lobeWidth','Lower ear width',1,.74,1.36,.01],
      ['earLift','Ear level',0,-.075,.075,.001],['earAdvance','Ear position',0,-.116,.116,.001],
    ] as const
    for(const [key,title,initial,lo,hi,by] of rows)
       slider(head,'planes-'+key,title,planes[key]??initial,lo,hi,by,n=>change({[key]:n}))
    head.append(note('The fitted cue changes the mouth and its support. Check each expression from the side before you use it.'))
  }
  const expression = select(
    parent,
    'expression',
    'Expression',
    [['', 'Choose a pose'], ...Object.keys(expressions)],
    '',
    (name) => {
      if (name)
        draftChange((d) => {
          d.items = poseExpression(d, name, actor.id).items
        })
    },
  )
  expression.options[0]!.disabled = true
  const area = folder(parent, actor.id + '-face', 'Face and gaze')
  slider(area, 'smile', 'Smile', face.smile ?? 0, -1, 1, 0.01, (n) => set({ smile: n }))
  slider(area, 'mouth', 'Jaw open', face.mouth ?? 0, 0, 1, 0.01, (n) => set({ mouth: n }))
  slider(area, 'purse', 'Purse', face.purse ?? 0, 0, 1, 0.01, (n) => set({ purse: n }))
  slider(area, 'brow', 'Brows', face.brow ?? 0, -1, 1, 0.01, (n) => set({ brow: n }))
  slider(area, 'browTilt', 'Brow tilt', face.browTilt ?? 0, -1, 1, 0.01, (n) => set({ browTilt: n }))
  slider(area, 'blink', 'Both lids', face.blink ?? 0, 0, 1, 0.01, (n) => set({ blink: n, lids: {} }))
  for (const side of ['left', 'right'] as const)
    slider(
      area,
      'lid-' + side,
      side === 'left' ? 'Left lid' : 'Right lid',
      face.lids?.[side] ?? face.blink ?? 0,
      0,
      1,
      0.01,
      (n) => set({ lids: { ...face.lids, [side]: n } }),
    )
  slider(area, 'roundness', 'Roundness', face.roundness ?? 0, 0, 1, 0.01, (n) => set({ roundness: n }))
  if (!face.lookAt) {
    if(!face.planes)select(area, 'eye-model', 'Eyes', ['surface', 'sphere'], face.eyeModel ?? 'surface', (k) =>
      set({ eyeModel: k }),
    )
    slider(area, 'look-x', 'Look X', face.gaze?.[0] ?? 0, -1, 1, 0.01, (n) =>
      set({ gaze: [n, face.gaze?.[1] ?? 0] }),
    )
    slider(area, 'look-y', 'Look Y', face.gaze?.[1] ?? 0, -1, 1, 0.01, (n) =>
      set({ gaze: [face.gaze?.[0] ?? 0, n] }),
    )
  } else if (!Array.isArray(face.lookAt)) {
    const earlier = current.plan.items
      .slice(0, current.plan.items.indexOf(actor))
      .filter(
        (i) => 'at' in i || result?.report.controls[i.id]?.mount || i.type === 'loft' || i.type === 'lathe',
      )
    const goals = Array.from(new Set([face.lookAt.pin, ...earlier.map((i) => i.id + '/origin')]))
    select(area, 'look-at', 'Target', goals, face.lookAt.pin, (k) => set({ lookAt: { pin: k } }))
    area.append(note('Both eyes aim at this pin. The Check tab reports any miss.'))
  } else {
    const original = face.lookAt
    for (const j of [0, 1, 2] as const)
      slider(area, 'aim-' + j, 'Aim ' + 'XYZ'[j], original[j], -3, 3, 0.01, (n) => {
        const v = clone(original)
        v[j] = n
        set({ lookAt: v })
      })
  }
  const angle = (actor.type === 'figure' ? actor.head : actor.rotate) ?? [0, 0, 0]
  for (const j of [0, 1, 2] as const) {
    slider(
      area,
      'face-' + j,
      ['Head turn', 'Nod', 'Head tilt'][j]!,
      angle[j],
      -80,
      80,
      1,
      (n) => {
        const v = clone(angle)
        v[j] = n
        draftChange((d) => {
          const a = d.items.find((i) => i.id === actor.id) as Performer
          if (a.type === 'figure') a.head = v
          else a.rotate = v
        })
      },
      '°',
    )
  }
}
function direction(){
  const p=current.plan,actors=p.items.filter(i=>i.type==='figure')
  const faces=actors.length||p.items.some(i=>i.type==='head')
  const area=section(actors.length?'Action and ink':'Ink studies')
  const steps=drawingStages.filter(k=>isHeadStage(k)?faces:isBodyStage(k)?
    actors.length||k==='hand-map'&&p.items.some(q=>q.type==='hand')||k==='foot-map'&&p.items.some(q=>q.type==='foot'):
    !['sweep','stick','blocks','depth'].includes(k)||actors.length)
  const step=p.scaffold??p.spot?.pass??(!p.spot&&(p.layers??['ink']).join()==='ink'?'clean':'')
  const custom:[string,string]=['','Choose a pass']
  const menu=select(area,'drawing-step','Drawing',['',...steps].map(k=>k?[k,k.charAt(0).toUpperCase()+k.slice(1).replace('-',' ')]:custom),step,k=>{
    if(!k)return
    const study=clone(p)
    if(p.scaffold)study.guides=current.savedGuides
    if(!p.spot&&current.savedInk)study.spot=current.savedInk
    try{
      if(k==='head-block'&&study.items.length===1&&study.camera?.projection==='orthographic')
          study.camera.span=Math.max(1.70,study.camera.span??0)
      render({...current,plan:drawingStage(study,k as DrawingStage)})
    }catch(e){errorMessage((e as Error).message)}
  })
  menu.options[0]!.disabled=true
  if(p.spot){
    const rule=spotInk(p.spot)
    const set=(x:Plan['spot'])=>draftChange(d=>{d.spot={...d.spot,...x}})
    if(['finish','contour'].includes(rule.pass))select(area,'ink-line','Line',[...lines],rule.line,k=>set({line:k as typeof lines[number]}))
    if(['finish','shadow'].includes(rule.pass)){
      select(area,'ink-cut','Shadow',[...cuts],rule.cut,k=>set({cut:k as typeof cuts[number]}))
      select(area,'ink-material','Tone',[...materials],rule.material,k=>set({material:k as typeof materials[number]}))
      select(area,'ink-feather','Feather',[...feathers],rule.feather,k=>set({feather:k as typeof feathers[number]}))
    }
    if(rule.pass!=='silhouette'){
      const tools=folder(area,'print-options','Ink direction and defaults')
      if(rule.key!=='world'){
        const [x,y,z]=rule.key
        slider(tools,'ink-key-x','Across',x,-2,2,.01,n=>set({key:[n,y,z]}))
        slider(tools,'ink-key-y','Up',y,-2,2,.01,n=>set({key:[x,n,z]}))
        slider(tools,'ink-key-z','Forward',z,-2,2,.01,n=>set({key:[x,y,n]}))
      }
      if(rule.feather!=='none')slider(tools,'ink-slant','Slant',rule.angle,-180,180,1,n=>set({angle:n}),'°')
      tools.append(sButton('Apply trained ink rule','ink-rule',()=>set(inkPolicy),'outline wide'))
      tools.append(note('Keep the direction and local tones. The rule resets the line, shadow, tone and feather controls.'))
    }
  }
  if(p.details?.length)area.append(note(p.details.length+' strokes follow the surfaces. Inspect them after a turn.'))
  if(!actors.length)return
  const draft=folder(area,'action-request','Try another pose')
  const request:ActionRequest={actor:actors[0]!.id,intent:'drive',strength:1}
  if(actors.length>1)select(draft,'pose-actor','Actor',actors.map(i=>i.id),request.actor!,k=>request.actor=k)
  select(draft,'pose-intent','Action',['drive','recoil','brace'],request.intent,k=>request.intent=k as ActionRequest['intent'])
  select(draft,'pose-lead','Lead',['auto','left','right'],'auto',k=>request.lead=k==='auto'?undefined:k as ActionRequest['lead'])
  slider(draft,'pose-power','Strength',1,0,1,.05,n=>request.strength=n)
  select(draft,'pose-reach','Free wrist',['neither','left','right','both'],'neither',k=>request.carryWrist=k==='neither'?undefined:k as ActionRequest['carryWrist'])
  draft.append(note('Keep wrist targets unless the hand can leave its mark. Check the new pose from another angle. Undo to try again from the same start.'))
  const push=sButton('Compare roughs and fit','apply-action',()=>render(current,'fit',false,true,false,request),'outline wide')
  push.disabled=busy
  draft.append(push)
  if(result?.action&&!busy){
    const a=result.action
    const out=note('Selected '+a.selected+'. Set aside '+a.skipped.length+' roughs. See Check for the scores and constraints.')
    out.id='selected-rough'
    draft.append(out)
  }
}
function controls() {
  const plan = current.plan
  if (underlayIn(plan)) {
    calibrate()
    if (photo.active) return
  }
  if (drills(plan).length) practice()
  if (!isSheet(plan)) view()
  else if (!drills(plan).length && !underlayIn(plan))
    section('Page construction').append(
      note('This exercise uses marks on the sheet. Edit the labeled points in the Plan tab.'),
    )
  if(!plan.sheet&&!isSheet(plan)&&!underlayIn(plan))direction()
  passes()
  const choices = plan.items.filter((i) =>
    [
      'figure',
      'hand',
      'foot',
      'drape',
      'head',
      'vehicle',
      'aircraft',
      'grid',
      'site',
      'hinge',
      'circle',
      'spiral',
      'lathe',
      'loft',
      'patch',
      'fillet',
      'square',
      'divide',
      'transfer',
      'sight',
      'orthos',
    ].includes(i.type),
  )
  if (choices.length) {
    const part =
      choices.find((i) => i.id === drawKey) ??
      choices.find((i) => i.type === 'head' || i.type === 'figure') ??
      choices[0]!
    const area = section('Subject')
    if (choices.length > 1)
      select(
        area,
        'part',
        'Part',
        choices.map((i): [string, string] => [i.id, i.id + ' · ' + i.type]),
        part.id,
        (id) => {
          drawKey = id
          graphicID = 0
          paintPanel()
        },
      )
    const update = (prop: string, value: unknown) =>
      draftChange((d) => {
        Object.assign(d.items.find((i) => i.id === part.id)!, { [prop]: value })
      })
    const dial = (
      prop: string,
      name: string,
      initial: number,
      min: number,
      max: number,
      step = 1,
      unit = '',
    ) => {
      const v = (part as Record<string, unknown>)[prop] as number | undefined
      slider(area, prop, name, v ?? initial, min, max, step, (n) => update(prop, n), unit)
    }
    const list = (prop: string, title: string, options: string[], initial: string) =>
      select(
        area,
        prop,
        title,
        options,
        ((part as Record<string, unknown>)[prop] as string) ?? initial,
        (k) => update(prop, k),
      )
    switch (part.type) {
      case 'figure':
        if (part.finish !== 'masses') faceEditor(area, part)
        proportionEditor(area,part,update)
        neckEditor(area,part,update)
        dial('forward', 'Bend', 0, -60, 90, 1, '°')
        dial('lean', 'Lean', 0, -48, 48, 1, '°')
        dial('twist', 'Twist', 0, -100, 100, 1, '°')
        dial('hipTilt', 'Hip tilt', 0, -36, 36, 1, '°')
        list('muscles', 'Muscles', ['rhythm', 'shape', 'volume'], 'shape')
        list('muscleView', 'Visibility', ['surface', 'through'], 'surface')
        select(
          area,
          'garment',
          'Clothing',
          part.belt ? ['tunic', 'unitard'] : ['study', 'tunic', 'unitard'],
          part.garment ?? 'study',
          (k) =>
            draftChange((d) => {
              const a = d.items.find((i) => i.id === part.id)!
              if (a.type !== 'figure') return
              a.garment = k as 'study' | 'tunic' | 'unitard'
              if (k !== 'tunic') delete a.tunic
              if (k === 'study') delete a.facings
            }),
        )
        if (part.garment === 'tunic') {
          slider(area, 'tunic-flare', 'Flare', part.tunic?.flare ?? 0.134, 0, 0.47, 0.01, (n) =>
            update('tunic', { ...part.tunic, flare: n }),
          )
          slider(area, 'tunic-trail', 'Trail', part.tunic?.trail ?? 0, 0, 0.9, 0.01, (n) =>
            update('tunic', { ...part.tunic, trail: n }),
          )
        }
        if (part.shoes) {
          slider(area, 'boots', 'Boot height', part.shoes.height ?? 0.48, 0, 0.88, 0.01, (n) =>
            update('shoes', { ...part.shoes, height: n }),
          )
        } else area.append(sButton('Add shoes', 'add-shoes', () => update('shoes', {}), 'outline wide'))
        for (const side of ['leftLeg', 'rightLeg'] as const) {
          const leg = part[side] ?? {},
            tag = side === 'leftLeg' ? 'L' : 'R'
          const controls = folder(
            area,
            part.id + side,
            tag === 'L' ? 'Left leg and foot' : 'Right leg and foot',
          )
          const target = leg.plant
          if (target) {
            select(controls, tag + '-pad', 'Pivot', ['ball', 'heel', 'outer'], target.pad ?? 'ball', (k) =>
              update(side, { ...leg, plant: { ...target, pad: k } }),
            )
            for (const j of [0, 1, 2] as const)
              slider(controls, tag + '-plant-' + j, 'Plant ' + 'XYZ'[j], target.at[j], -4, 4, 0.01, (n) => {
                const at = clone(target.at)
                at[j] = n
                update(side, { ...leg, plant: { ...target, at } })
              })
          } else if (!leg.reach) {
            slider(
              controls,
              tag + '-swing',
              'Swing',
              leg.swing ?? 3,
              -90,
              110,
              1,
              (n) => update(side, { ...leg, swing: n }),
              '°',
            )
            slider(
              controls,
              tag + '-knee',
              'Knee',
              leg.bend ?? 6,
              0,
              161,
              1,
              (n) => update(side, { ...leg, bend: n }),
              '°',
            )
          }
          const angle = leg.foot ?? [0, 0, 0]
          for (const j of [0, 1, 2] as const)
            slider(
              controls,
              tag + '-foot-' + j,
              ['Toe turn', 'Foot pitch', 'Foot roll'][j]!,
              angle[j],
              -180,
              180,
              1,
              (n) => {
                const v = clone(angle)
                v[j] = n
                update(side, { ...leg, foot: v })
              },
              '°',
            )
        }
        for (const side of ['leftArm', 'rightArm'] as const) {
          armEditor(area,part,side,update)
          const arm = part[side] ?? {}
          const key = side === 'leftArm' ? 'L' : 'R'
          slider(
            area,
            key + '-pronation',
            key + ' forearm',
            arm.pronation ?? 55,
            -180,
            180,
            1,
            (n) => update(side, { ...arm, pronation: n }),
            '°',
          )
          if (arm.hand?.grasp) {
            slider(
              area,
              key + '-grasp',
              key + ' grip radius',
              arm.hand.grasp.radius,
              0.055,
              0.16,
              0.001,
              (n) => update(side, { ...arm, hand: { ...arm.hand, grasp: { radius: n } } }),
            )
            area.append(
              note(
                'The grip follows the wrist. Parts on the grip-axis pin scale with the radius. Check the space around the arm after changing it.',
              ),
            )
          }
          if (arm.reach) {
            const goal = arm.reach
            slider(area, key + '-wrist', key + ' wrist Y', goal.target[1], -2.5, 5.75, 0.01, (n) =>
              update(side, { ...arm, reach: { ...goal, target: [goal.target[0], n, goal.target[2]] } }),
            )
          } else
            slider(
              area,
              key + '-bend',
              key + ' elbow',
              arm.bend ?? 16,
              0,
              160,
              1,
              (n) => update(side, { ...arm, bend: n }),
              '°',
            )
        }
        break
      case 'head':
        faceEditor(area, part)
        neckEditor(area,part,update)
        dial('expressive', 'Stylize', 0, 0, 1, 0.01)
        dial('jaw', 'Jaw width', 1, 0.72, 1.25, 0.01)
        list('hair', 'Hair', ['none', 'crop', 'swept', 'coils'], 'none')
        break
      case 'hand':
        if (part.grasp)
          slider(area, 'grasp-radius', 'Grip radius', part.grasp.radius, 0.055, 0.16, 0.001, (n) =>
            update('grasp', { radius: n }),
          )
        else dial('spread', 'Spread', 1, -0.3, 2, 0.01)
        dial('cup', 'Cup', 0.3, 0, 1, 0.01)
        dial('thumbRoll', 'Nail turn', 26, -85, 85, 1, '°')
        if (part.grasp) {
          area.append(
            note(
              'The fingers close around a straight handle. The radius uses hand lengths. Parts on the grip-axis pin scale with the radius. Check each pad on the drawn handle.',
            ),
          )
          break
        }
        if (part.touch)
          area.append(
            note(
              'The finger sliders set the preferred bend. A fingertip target takes priority. Use Check to read the tip error.',
            ),
          )
        for (const [j, v] of ['Index', 'Middle', 'Ring', 'Little'].entries()) {
          const bends =
            part.bends ??
            ([
              [8, 14, 6],
              [12, 17, 8],
              [16, 24, 12],
              [21, 27, 14],
            ] as [number, number, number][])
          slider(
            area,
            'finger-' + j,
            v,
            bends[j]![1],
            -25,
            110,
            1,
            (n) => {
              const b = clone(bends)
              b[j]![1] = n
              update('bends', b)
            },
            '°',
          )
        }
        break
      case 'foot':
        dial('arch', 'Arch', 1, 0, 1.5, 0.01)
        dial('load', 'Load', 0.75, 0, 1, 0.01)
        break
      case 'drape':
        dial('fullness', 'Fullness', 1, 0, 2, 0.01)
        if (['cape', 'cylinder', 'end'].includes(part.fold)) dial('count', 'Folds', 4, 1, 12)
        if (['pinch', 'spiral', 'zigzag', 'end'].includes(part.fold)) {
          dial('endRadius', 'Cuff radius', (part.radius ?? 0.49) * 0.83, 0.04, 1.4, 0.01)
          dial('hemTilt', 'Hem tilt', 0, -45, 45, 1, '°')
          dial('crown', 'Sleeve cap', 0, 0, 1.4, 0.01)
        } else dial('length', 'Length', 2.4, 0.1, 6, 0.01)
        if (part.fold === 'spiral' || part.combine?.some((c) => c.fold === 'spiral'))
          dial('turns', 'Turns', 0.56, -3, 3, 0.01)
        for (const [i, c] of (part.combine ?? []).entries()) {
          slider(
            area,
            'combine-' + i,
            c.fold === 'spiral' ? 'Twist' : c.fold === 'pinch' ? 'Pinch' : 'Stack',
            c.amount ?? 0.5,
            0,
            1,
            0.01,
            (n) => {
              const b = clone(part.combine!)
              b[i]!.amount = n
              update('combine', b)
            },
          )
        }
        if (part.fold === 'cape') {
          const wind = part.wind ?? [0, 0, 0]
          for (const [i, label] of ['Wind X', 'Wind Y', 'Wind Z'].entries())
            slider(area, 'wind-' + i, label, wind[i]!, -6, 6, 0.01, (n) => {
              const v = clone(wind)
              v[i] = n
              update('wind', v)
            })
        }
        break
      case 'vehicle':
        list('purpose', 'Body', ['coupe', 'delivery', 'expedition'], 'coupe')
        dial('steer', 'Steering', 0, -45, 45, 1, '°')
        dial('spokes', 'Spokes', 5, 3, 16)
        dial('wheelbase', 'Wheelbase', 3.6, 2.3, 6, 0.05)
        dial('tire', 'Tire radius', 0.56, 0.26, 0.89, 0.01)
        dial('travel', 'Wheel travel', 0.08, 0.015, 0.3, 0.005)
        dial('track', 'Track', 2, 1.2, 3.4, 0.01)
        dial('tumblehome', 'Side slope', 18, 0, 34, 1, '°')
        dial('overhang', 'Overhang', 1.08, 0.45, 1.8, 0.01)
        if (part.finish) {
          select(area, 'lamps', 'Headlights', ['round', 'slot'], part.finish.lights ?? 'round', (lights) =>
            update('finish', { ...part.finish, lights }),
          )
          area.append(
            sButton('Simplify body', 'no-coachwork', () => update('finish', undefined), 'outline wide'),
          )
        } else
          area.append(sButton('Add body details', 'coachwork', () => update('finish', {}), 'outline wide'))
        dial('exploded', 'Separate', 0, 0, 2, 0.01)
        break
      case 'aircraft':
        list('engines', 'Engines', ['glider', 'nose', 'twin'], 'twin')
        if ((part.engines ?? 'twin') === 'twin')
          dial('engineStation', 'Mount station', 0.33, 0.18, 0.74, 0.01)
        dial('aileron', 'Ailerons', 0, -40, 40, 1, '°')
        dial('rudder', 'Rudder', 0, -40, 40, 1, '°')
        dial('dihedral', 'Dihedral', 7, -16, 28, 1, '°')
        dial('sweep', 'Sweep', 19, -32, 48, 1, '°')
        dial('flap', 'Flaps', 12, -30, 60, 1, '°')
        dial('exploded', 'Separate', 0, 0, 2, 0.01)
        break
      case 'circle':
        dial('spokes', 'Spokes', 0, 0, 36)
        dial('radius', 'Radius', 1, 0.1, 4, 0.05)
        break
      case 'grid':
      case 'square':
        dial('columns', 'Columns', part.type === 'grid' ? 8 : 3, 1, 12)
        dial('rows', 'Rows', part.type === 'grid' ? 6 : 2, 1, 12)
        break
      case 'divide':
        dial('cols', 'Columns', 5, 1, 23)
        dial('rows', 'Rows', 2, 1, 18)
        break
      case 'hinge':
        dial('angle', 'Hinge', -60, -180, 180, 1, '°')
        break
      case 'sight':
        dial('plane', 'Plane', 2.65, 0.1, 4.52, 0.01)
        break
      case 'transfer':
        list('method', 'Transfer', ['corner', 'midpoint', 'chosen', 'box'], 'corner')
        break
      case 'site': {
        list('detail', 'Detail', ['mass', 'facade', 'drawing'], 'drawing')
        dial('haze', 'Haze', 0.24, 0, 1, 0.01)
        for (const e of part.elements ?? []) {
          if (e.kind !== 'arcade' && e.kind !== 'pier') continue
          area.append(make('div', 'subhead', e.id + ' · ' + e.kind))
          const control = (
            key: string,
            title: string,
            initial: number,
            min: number,
            max: number,
            step = 1,
          ) => {
            const now = (e as Record<string, unknown>)[key] as number | undefined
            slider(area, e.id + '-' + key, title, now ?? initial, min, max, step, (n) =>
              draftChange((d) => {
                const site = d.items.find((i) => i.id === part.id)
                if (site?.type === 'site')
                  Object.assign(site.elements!.find((i) => i.id === e.id)!, { [key]: n })
              }),
            )
          }
          if (e.kind === 'arcade') {
            control('bays', 'Openings', 4, 1, 16)
            control('span', 'Clear span', 3.2, 0.3, 8, 0.01)
            control('spring', 'Spring height', 1.5, 0.12, 5, 0.01)
            control('rise', 'Arch rise', 1.6, 0.1, 4, 0.01)
          } else {
            control('boards', 'Boards', 24, 1, 96)
            control('width', 'Deck width', 3, 0.35, 12, 0.01)
            if (e.posts !== 0) control('postHeight', 'Post height', 0.72, 0.1, 3, 0.01)
          }
        }
        break
      }
      case 'spiral':
        dial('turns', 'Turns', 1, -3, 3, 0.05)
        dial('steps', 'Steps', 16, 1, 48)
        break
      case 'fillet':
        dial('radius', 'Near radius', 0.45, 0.03, 2.4, 0.01)
        dial('endRadius', 'Far radius', part.radius ?? 0.45, 0.03, 2.4, 0.01)
        dial('wall', 'Wall', 0, 0, 0.55, 0.01)
        dial('steps', 'Arc steps', 32, 4, 90)
        break
      case 'lathe':
        dial('aspect', 'Aspect', 1, 0.22, 3, 0.01)
        dial('ribs', 'Ribs', 0, 0, 40)
        break
      case 'loft':
      case 'orthos': {
        dial('around', 'Facets', 32, 8, 96)
        const details = part.details ?? []
        if (details.length) {
          const j = Math.min(graphicID, details.length - 1),
            g = details[j]!
          area.append(make('div', 'subhead', 'Surface graphic'))
          if (details.length > 1)
            select(
              area,
              'graphic',
              'Graphic',
              details.map((m, i): [string, string] => [String(i), m.id ?? 'Mark ' + (i + 1)]),
              String(j),
              (v) => {
                graphicID = Number(v)
                paintPanel()
              },
            )
          const mutate = (fields: Partial<typeof g>) => {
            const all = clone(details)
            Object.assign(all[j]!, fields)
            update('details', all)
          }
          select(
            area,
            'mapping',
            'Mapping',
            [
              ['wrap', 'Wrap by distance'],
              ['project', 'Project by height'],
            ],
            g.mode ?? 'wrap',
            (k) => mutate({ mode: k as 'wrap' | 'project' }),
          )
          if (g.fill) {
            const label = make('label', 'line'),
              sample = make('input')
            sample.type = 'color'
            sample.id = 'paint'
            sample.value = g.fill
            sample.onchange = () => mutate({ fill: sample.value })
            label.append(make('span', '', 'Color'), sample, make('output', '', g.fill.toUpperCase()))
            area.append(label)
            select(
              area,
              'border',
              'Outline',
              [
                ['yes', 'Show'],
                ['no', 'Hide'],
              ],
              g.outline === false ? 'no' : 'yes',
              (v) => mutate({ outline: v === 'yes' }),
            )
            const size = result?.report.controls[part.id]?.['detail-' + (g.id ?? j) + '-area'] as
              | { px2: number }
              | undefined
            if (size && !busy)
              area.append(
                note('Projected footprint before overlapping paint · ' + textNumber(size.px2, 1) + ' px²'),
              )
          } else if (g.closed && g.points.length >= 3)
            area.append(
              sButton('Fill this shape', 'fill-shape', () => mutate({ fill: '#e98236' }), 'outline wide'),
            )
          if (g.outline !== false)
            slider(
              area,
              'border-weight',
              'Line width',
              g.width ?? 1,
              0.1,
              6,
              0.1,
              (k) => mutate({ width: k }),
              '×',
            )
          area.append(
            note(
              (g.mode ?? 'wrap') === 'wrap'
                ? 'The second coordinate measures travel around the section.'
                : 'The second coordinate gives the height of a ray from the front. All rays need to meet the surface.',
            ),
          )
        }
        if (!part.extend) break
        const rails =
          part.type === 'loft'
            ? [part.sections.map((s) => s.x)]
            : [part.lower, part.upper, part.width, ...(part.center ? [part.center] : [])].map((ps) =>
                ps.map((p) => p[0]),
              )
        const a = Math.max(...rails.map((r) => r[0]!)),
          b = Math.min(...rails.map((r) => r.at(-1)!))
        for (const side of ['before', 'after'] as const) {
          const end = part.extend[side]
          if (!end) continue
          const set = (key: 'x' | 'halfWidth', value: number) =>
            draftChange((d) => {
              const model = d.items.find((i) => i.id === part.id)
              if (model?.type === 'loft' || model?.type === 'orthos')
                Object.assign(model.extend![side]!, { [key]: value })
            })
          const start = side === 'before' ? a : b,
            sign = side === 'before' ? -1 : 1
          area.append(
            make('div', 'subhead', side === 'before' ? 'Before the first section' : 'After the last section'),
          )
          slider(area, side + '-span', 'Extension', sign * (end.x - start), 0.01, 2 * (b - a), 0.01, (v) =>
            set('x', start + sign * v),
          )
          slider(area, side + '-width', 'End half-width', end.halfWidth, 0.001, (b - a) / 2, 0.001, (v) =>
            set('halfWidth', v),
          )
        }
        break
      }
      case 'patch':
        dial('tension', 'Tension', 0.85, 0, 1.4, 0.01)
        break
    }
    const followers = plan.items
      .flatMap((i) =>
        i.type === 'hand'
          ? [i.touch]
          : i.type === 'figure'
            ? [i.leftArm?.hand?.touch, i.rightArm?.hand?.touch]
            : [],
      )
      .flatMap((targets) =>
        Object.entries(targets ?? {})
          .filter(([, goal]) => goal && !Array.isArray(goal) && goal.pin.startsWith(part.id + '/'))
          .map(([finger]) => finger),
      )
    const aimed = plan.items.some((i) => {
      const goal = i.type === 'figure' ? i.face?.lookAt : i.type === 'head' ? i.lookAt : undefined
      return !!goal && !Array.isArray(goal) && goal.pin.startsWith(part.id + '/')
    })
    if (
      (aimed || followers.length) &&
      !['underlay', 'transfer', 'divide', 'measure', 'brewer', 'drill'].includes(part.type)
    ) {
      area.append(make('div', 'subhead', aimed ? 'Gaze target' : 'Fingertip targets'))
      if (aimed)
        area.append(note('Move the target to turn both eyes. Use Check to inspect the gaze and eyelids.'))
      if (followers.length)
        area.append(
          note(
            'Move this object to change the reach of the ' +
              followers.join(' and ') +
              '. Check the contact from two angles.',
          ),
        )
      const local = ('at' in part ? part.at : undefined) ?? [0, 0, 0]
      const orig = current.initial.items.find((i) => i.id === part.id)
      const ref = (orig && 'at' in orig ? orig.at : undefined) ?? local
      const range = followers.length ? 0.15 : part.type === 'aircraft' ? 1.2 : 0.46
      for (const [i, label] of ['Move X', 'Move Y', 'Move Z'].entries()) {
        const center = Math.round(ref[i]! * 1000)
        slider(
          area,
          'move-' + i,
          label,
          local[i]!,
          (center - range * 1000) / 1000,
          (center + range * 1000) / 1000,
          0.001,
          (n) => {
            const v = clone(local)
            v[i] = n
            update('at', v)
          },
        )
      }
    }
    if (
      'rotate' in part ||
      ['loft', 'lathe', 'patch', 'fillet', 'head', 'hand', 'foot'].includes(part.type)
    ) {
      const rot = ('rotate' in part ? part.rotate : undefined) ?? [0, 0, 0]
      for (const [i, label] of ['Yaw', 'Pitch', 'Roll'].entries())
        slider(
          area,
          'part-axis-' + i,
          label,
          wrap(rot[i]!),
          -180,
          180,
          1,
          (n) => {
            const v = clone(rot)
            v[i] = n
            update('rotate', v)
          },
          '°',
        )
    }
    area.append(
      sButton(
        'Edit ' + part.id + ' in plan',
        'edit-part',
        () => {
          portion = part.id
          editDraft = ''
          changeTab('source')
        },
        'hint',
      ),
    )
  }
  const recommended = methodsFor(current)
  if (recommended.length) {
    const related = section('Related methods')
    for (const l of recommended.slice(0, 6)) related.append(methodLink(l))
  }
}

function methodLink(l: Lesson) {
  const b = button(
    l.title,
    () => {
      readID = l.id
      changeTab('read')
    },
    'study-ref',
  )
  b.append(make('span', '', reference(l)))
  return b
}
function read() {
  const related = methodsFor(current)
  const card = readID ? lesson(readID) : related[0]
  if (!card) {
    section('Library').append(note('No method linked. Search the Methods tab.'))
    return
  }
  const div = make('section', 'section')
  panel.append(div)
  const src = locator(card)
  const support = {
    engine: 'Engine construction',
    judgment: 'Artist judgment',
    practice: 'Practice',
    approximation: 'Approximation',
  }
  div.append(make('div', 'tag', card.area + '  /  ' + support[card.support]), make('h2', '', card.title))
  for (const [i, [heading, detail]] of (
    [
      ['Draw', card.draw],
      ['Check', card.inspect],
      ['Correct', card.revise],
    ] as const
  ).entries()) {
    const paragraph = make('div', 'step')
    const h = make('h4', '', heading)
    h.prepend(make('span', '', '0' + (i + 1)))
    paragraph.append(h, make('p', '', detail))
    div.append(paragraph)
  }
  if(card.stage)div.append(make('p','sub','Drawing stage • '+card.stage))
  const sample = title(card.example)
  if (card.example !== current.id || (card.stage&&card.id!==current.method) || (card.medium && card.medium !== current.plan.medium)) {
    div.append(
      button(
        'Open study · ' + sample,
        () => {
          readID = card.id
          start(original(card.example, card))
        },
        'outline wide',
      ),
    )
  } else div.append(button('Try the controls', () => changeTab('edit'), 'outline wide'))
  const meta = make('div', 'meta')
  meta.append(
    make('strong', '', src.author),
    make('div', '', src.title),
    make('div', '', 'PDF ' + src.pdf + '  ·  Printed ' + src.printed),
    make('div', '', 'Method ID  /  ' + card.id),
  )
  div.append(meta)
  if(card.buildsOn?.length){
    const foundations=section('Builds on')
    for(const id of card.buildsOn)foundations.append(methodLink(lesson(id)))
  }
  const extra = related.filter((l) => l.id !== card.id&&!card.buildsOn?.includes(l.id))
  if (extra.length) {
    const more = section('On this study')
    for (const l of extra) more.append(methodLink(l))
  }
}
function disclosures(parent: HTMLElement, title: string, data: unknown) {
  const d = make('details'),
    sum = make('summary', '', title),
    pre = make('pre')
  d.append(sum, pre)
  d.ontoggle = () => {
    if (d.open) pre.textContent = JSON.stringify(data, null, 2)
    else pre.textContent = ''
  }
  parent.append(d)
}
function diagnostics() {
  if (busy || !result) {
    panel.append(note('Calculating the current view…'))
    return
  }
  const { counts, controls, evidence, warnings, checks, unrepresented } = result.report
  const summary = section('Current view')
  const tally = make('dl', 'tally')
  for (const [name, value] of [
    ['Paths', counts.paths],
    ['Facets', counts.faces],
    ['Hidden strokes', counts.hidden],
    ['At frame', counts.clipped],
  ] as const) {
    const group = make('div')
    group.append(make('dt', '', name), make('dd', '', value.toLocaleString('en')))
    tally.append(group)
  }
  summary.append(tally)
  if (result.report.sheet) {
    const sheet = result.report.sheet
    summary.append(
      note('Primary view · ' + sheet.primary + '  /  ' + textNumber(sheet.scale, 2) + ' pixels per unit'),
    )
    disclosures(summary, 'Measurements by view', sheet.views)
  }
  if (result.action) disclosures(summary,'SkillOpt pose shortlist',result.action)
  if (result.report.gaps?.length) disclosures(summary,'Gaps before inking',result.report.gaps)
  if (result.staging) disclosures(summary, 'SkillOpt camera shortlist', result.staging)
  for (const [name, part] of Object.entries(controls))
    if (part.alignment) {
      const a = part.alignment as Alignment
      const detail = section('Projection · ' + name)
      const tilt = (angle: number | null) => (angle == null ? 'end on' : textNumber(angle, 1) + '°')
      const rows: [string, string][] = []
      if (a.face)
        rows.push(['Eye line', tilt(a.face.eyes.tilt)], ['Head turn', textNumber(a.face.yaw, 1) + '°'])
      if (a.face) {
        const base = a.body ? 'head-' : ''
        for (const side of ['left', 'right']) {
          const meter = part[base + side + '-pupil-area'] as { px2: number } | undefined
          if (meter)
            rows.push([side === 'left' ? 'Left pupil' : 'Right pupil', textNumber(meter.px2, 1) + ' px²'])
        }
      }
      if (a.body)
        rows.push(
          ['Shoulders', textNumber(a.body.shoulders.px, 1) + ' px'],
          ['Wrist scale', textNumber(a.body.wristScale.ratio, 3) + '×'],
          ['Shoulder tilt', tilt(a.body.shoulders.tilt)],
          ['Hip tilt', tilt(a.body.hips.tilt)],
        )
      const grid = make('dl', 'tally')
      for (const [label, value] of rows) {
        const pair = make('div')
        pair.append(make('dt', '', label), make('dd', '', value))
        grid.append(pair)
      }
      detail.append(grid)
      if (a.face && rows.some(([key]) => key === 'Left pupil' || key === 'Right pupil'))
        detail.append(
          note(
            'Pupil area is measured after the lids, foreground objects and frame hide parts of the eye. Left and right refer to the character.',
          ),
        )
      if (a.body)
        detail.append(
          note(
            'Wrist scale compares the apparent size of equal marks. A value of 1 means equal magnification.',
          ),
        )
      if (!result.report.sheet) {
        const b = locate('axes', name, 'Show axes', 'Hide axes', 'outline wide')
        detail.append(b)
        if (b.getAttribute('aria-pressed') === 'true') {
          const list = make('div', 'axis-key')
          for (const [key, color] of Object.entries(axisColors)) {
            if (key === 'eyes' ? !a.face : !a.body) continue
            const label = make('span', '', key),
              swatch = make('i')
            swatch.style.backgroundColor = color
            label.prepend(swatch)
            list.append(label)
          }
          detail.append(list, note('Lines connect the projected centers. The export omits these guides.'))
        }
      }
      if (!result.report.sheet) {
        const test = diagnoseProjection(result.report, result.plan.size ?? 1200, 2, name)
        const subject = test.subjects[0]!
        const lens = make('details', 'projection-test')
        lens.id = 'compare-lens-' + name
        lens.append(make('summary', '', test.trial ? 'Compare lens distances' : 'Check projection'))
        if (test.trial) {
          const table = make('table')
          table.setAttribute('aria-label', 'Projected joint positions at two camera distances')
          const header = table.createTHead().insertRow()
          for (const label of ['Measure', 'Now', 'Twice as far']) {
            const th = make('th', '', label)
            th.scope = 'col'
            header.append(th)
          }
          const list = table.createTBody()
          for (const [key, now, trial] of projectionRows(subject)) {
            const row = list.insertRow()
            const title = make('th', '', key)
            title.scope = 'row'
            row.append(title, make('td', '', now), make('td', '', trial ?? ''))
          }
          lens.append(
            table,
            note(
              'Only the camera distance and lens change. The scale at the target stays fixed. Percentages compare equal marks at two depths.',
            ),
          )
        }
        if (test.reason) lens.append(note(test.reason))
        for (const cue of subject.cues) lens.append(note(cue.message))
        if (test.trial) {
          const trial = test.trial
          lens.append(
            sButton(
              'Try this lens',
              'try-lens-' + name,
              () =>
                draftChange((d) => {
                  d.camera = trial
                }),
              'outline wide',
            ),
          )
        }
        detail.append(lens)
      }
      disclosures(detail, 'All projection readings', a)
    }
  if (checks.length) {
    const block = section('Named points')
    for (const t of checks) {
      const item = make('div', 'evidence')
      const status = t.within == null ? 'Measurement' : t.within ? 'Within range' : 'Outside range'
      const caption = make(
        'div',
        'tag ' + (t.within == null ? 'neutral' : t.within ? 'ok' : ''),
        status + '  /  ' + t.space,
      )
      const heading = make(
        'strong',
        '',
        t.id + ' · ' + textNumber(t.value, 4) + (t.unit === 'ratio' ? '' : ' ' + t.unit),
      )
      item.append(caption, heading, make('small', '', t.pins.join(' → ')))
      if (t.min != null || t.max != null)
        item.append(
          make('div', '', 'Range ' + (t.min ?? (t.kind === 'offset' ? '−∞' : 0)) + ' to ' + (t.max ?? '∞')),
        )
      if (t.cylinder)
        item.append(
          make(
            'div',
            '',
            'Radial clearance ' +
              textNumber(t.cylinder.clearance, 5) +
              ' · Past end ' +
              textNumber(t.cylinder.overhang, 5),
          ),
        )
      if (t.support)
        item.append(
          make(
            'div',
            '',
            'Plane gap ' +
              textNumber(t.support.normalGap, 5) +
              ' · ' +
              (t.support.inside
                ? 'Inset ' + textNumber(t.support.inset, 3)
                : 'Overhang ' + textNumber(t.support.overhang, 3)),
          ),
        )
      if (t.kind === 'distance')
        item.append(
          make('div', '', textNumber(t.pixelDistance, 1) + ' px  ·  depth ' + textNumber(t.depthDistance, 4)),
        )
      if (!result.report.sheet) item.append(locate('check', t.id, 'Locate', 'Hide'))
      block.append(item)
    }
  }
  if (warnings.length || result.warnings.length || unrepresented.length) {
    const alerts = section('Review notes')
    for (const t of [...warnings, ...result.warnings]) alerts.append(note(t))
    if (unrepresented.length)
      disclosures(alerts, 'Parts with no visible marks (' + unrepresented.length + ')', unrepresented)
  }
  const cues = section('Inspection')
  const messages = evidence.filter((e) => !checks.some((k) => k.id === e.item))
  if (!messages.length)
    cues.append(note('No automatic finding. Compare two views and check the intended overlap.'))
  messages.sort((a, b) => Number(b.state === 'attention') - Number(a.state === 'attention'))
  for (const v of messages) {
    const text = make('div', 'evidence')
    text.append(
      make(
        'div',
        'tag ' + (v.state === 'attention' ? '' : v.state === 'review' ? 'neutral' : 'ok'),
        v.state + '  /  ' + v.item,
      ),
      make('strong', '', v.finding),
      note(v.next),
      methodLink(lesson(v.method)),
    )
    cues.append(text)
  }
  const all = section('Reported controls')
  for (const [name, data] of Object.entries(controls)) disclosures(all, name, data)
}
function source() {
  const p = current.plan
  const edit = section('Edit JSON')
  if (portion !== 'all' && !p.items.some((i) => i.id === portion)) portion = 'all'
  select(
    edit,
    'item',
    'Selection',
    [['all', 'Full plan'], ...p.items.map((i) => [i.id, i.id + ' · ' + i.type] as [string, string])],
    portion,
    (k) => {
      portion = k
      editDraft = ''
      paintPanel()
    },
  )
  const input = make('textarea')
  input.id = 'source-code'
  input.setAttribute('aria-label', 'JSON source')
  input.autocapitalize = 'none'
  input.spellcheck = false
  const value = portion === 'all' ? p : p.items.find((i) => i.id === portion)
  input.value = editDraft || JSON.stringify(value, null, 2)
  input.oninput = () => {
    editDraft = input.value
  }
  const bar = make('div', 'actions'),
    feedback = make('div', 'edit-error')
  feedback.id = 'edit-problem'
  feedback.setAttribute('role', 'alert')
  function apply() {
    try {
      const data = JSON.parse(input.value)
      const draft = clone(p)
      if (portion !== 'all') draft.items[draft.items.findIndex((i) => i.id === portion)] = data
      const candidate = portion === 'all' ? expandRecipe(data) : draft
      if (
        !Array.isArray(candidate?.items) ||
        !candidate.items.every((i: unknown) => i && typeof i === 'object' && 'type' in i && 'id' in i)
      )
        throw Error('Supply a drawing plan with an items array. Each item needs a type and id.')
      editDraft = input.value
      tryPlan({ ...current, plan: candidate })
    } catch (e) {
      feedback.textContent = String((e as Error).message)
    }
  }
  input.onkeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      apply()
    }
  }
  bar.append(
    sButton('Apply', 'apply', apply, 'primary'),
    button(
      'Revert text',
      () => {
        editDraft = ''
        errorMessage('')
        paintPanel()
      },
      'outline',
    ),
  )
  edit.append(
    input,
    bar,
    feedback,
    note(
      'Apply validates the plan. A failed change leaves the last drawing intact. Export the plan to keep the edited version.',
    ),
  )
  const key = section('Coordinates')
  key.append(
    note(
      'The center of the page is [0, 0]. Page edges are ±1. X points right. Y points up. Z points toward the viewer at zero turn. Angles use degrees.',
    ),
    note(
      'A mounted part uses its parent pin. Put the parent earlier in the items array. The Checks tab lists reported points and measurements.',
    ),
  )
}
function tryPlan(s: State, importing = false) {
  if (JSON.stringify(s.plan).length > 131072) throw Error('The compact drawing plan exceeds 128 KiB.')
  // Validate unfamiliar plans in an isolated worker before building any controls.
  const validator = new Worker(workerURL)
  const token = ++validation
  const end = () => {
    validator.terminate()
    clearTimeout(timeout)
  }
  const fail = (msg: string) => {
    end()
    if (token !== validation) return
    el('busy').hidden = true
    errorMessage(msg)
    if (document.getElementById('edit-problem')) el('edit-problem').textContent = msg
  }
  const timeout = window.setTimeout(() => fail('Validation timed out.'), 45000)
  el('busy').hidden = false
  el('busy').textContent = 'Checking…'
  validator.onmessage = ({ data }) => {
    if (data.error) {
      fail(data.error)
      return
    }
    end()
    if (token !== validation) return
    el('busy').hidden = true
    if (importing) {
      tab = 'edit'
      readID = ''
      start(s)
    } else render(s)
  }
  validator.onerror = (e) => fail(e.message)
  validator.postMessage({ plan: s.plan, validate: true })
}
let validation = 0

type Drag = { id: number; start: P; azimuth: number; elevation: number; points: P[]; trace: boolean }
function canvas() {
  const n = Math.min(2200, Math.ceil(paper.clientWidth * window.devicePixelRatio))
  if (pad.width !== n) {
    pad.width = n
    pad.height = n
  }
  pad.hidden = false
  context.resetTransform()
  context.clearRect(0, 0, n, n)
  context.setTransform(n / 2, 0, 0, -n / 2, n / 2, n / 2)
  context.lineJoin = 'round'
  context.lineCap = 'round'
}
function path(points: P[], stroke: string, width: number) {
  context.beginPath()
  points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)))
  context.strokeStyle = stroke
  context.lineWidth = width
  context.stroke()
}
function wire(view: Plan['camera']) {
  if (!result?.outlines.length || current.id !== settled?.id) return
  canvas()
  context.fillStyle = '#fffcf7'
  context.fillRect(-1, -1, 2, 2)
  const c = camera(view)
  context.strokeStyle = '#243542a6'
  context.lineWidth = 0.0027
  context.beginPath()
  for (const run of result.outlines) {
    let first = true
    for (const q of run) {
      if (c.depth(q) <= c.lens.near) {
        first = true
        continue
      }
      const [x, y] = c.plot(q)
      if (first) context.moveTo(x, y)
      else context.lineTo(x, y)
      first = false
    }
  }
  context.stroke()
}
const at = (e: PointerEvent): P => {
  const r = paper.getBoundingClientRect()
  return [
    clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1),
    clamp(1 - (2 * (e.clientY - r.top)) / r.height, -1, 1),
  ]
}

function drawTrace(q?: P) {
  canvas()
  photo.draw(context, q)
  el('instructions').textContent = photo.cues[photo.lines.length]!
}
function finishTrace(clear = false) {
  if (clear) photo.reset()
  else photo.finish()
  pad.hidden = true
  errorMessage('')
  refresh(false)
  paintPanel()
}
function calibrate() {
  const sheet = underlayIn(current.plan)
  if (!sheet) return
  const area = section('Match a camera')
  if (photo.active) {
    const entry = make('label', 'trace-entry', 'First edge length')
    const input = make('input')
    input.type = 'number'
    input.min = '0.01'
    input.max = '1000'
    input.step = 'any'
    input.id = 'known-length'
    input.value = String(photo.length)
    input.oninput = () => {
      photo.length = input.valueAsNumber
    }
    entry.append(input)
    const count = photo.lines.length
    area.append(
      make('div', 'trace-cue', (count < 4 ? String(count + 1) + ' / 4   ' : '') + photo.cues[count]!),
      entry,
    )
    area.append(
      note(
        'Drag along long, straight edges. The first stroke sets positive X. Z runs at a right angle on the ground. An upright can check the fit.',
      ),
    )
    const extra = make('details')
    extra.append(make('summary', '', 'Principal point for a crop'))
    for (const [i, t] of ['Offset X', 'Offset Y'].entries()) {
      slider(extra, 'center-' + i, t, photo.principal[i]!, -1, 1, 0.005, (n) => {
        photo.principal[i] = n
        drawTrace()
      })
    }
    area.append(extra)
    const apply = sButton(
      'Apply camera',
      'apply-camera',
      () => {
        try {
          const item = markedView(sheet.id, photo.lines, photo.length, photo.principal)
          const plan = applyRegistration(current.plan, item)
          photo.finish()
          pad.hidden = true
          render({ ...current, plan })
        } catch (e) {
          errorMessage((e as Error).message)
        }
      },
      'primary wide',
    )
    apply.disabled = count < 4
    const back = sButton(
      'Last edge',
      'last-edge',
      () => {
        photo.lines.pop()
        errorMessage('')
        drawTrace()
        paintPanel()
      },
      'outline',
      'undo',
    )
    back.disabled = !count
    const tools = make('div', 'trace-tools')
    tools.append(
      back,
      sButton('Cancel', 'stop-trace', () => finishTrace(!sheet.reference), 'outline'),
    )
    area.append(apply, tools)
    return
  }
  const field = make('input')
  field.type = 'file'
  field.accept = 'image/png,image/jpeg,image/webp'
  field.hidden = true
  field.id = 'photo-file'
  field.onchange = async () => {
    const file = field.files?.[0]
    if (!file) return
    try {
      if (!(await photo.load(file))) return
      errorMessage('')
      drawTrace()
      paintPanel()
      refresh(false)
    } catch (e) {
      errorMessage((e as Error).message)
    }
  }
  const choose = sButton(
    photo.url ? 'Replace local picture' : 'Open a local picture',
    'photo-open',
    () => field.click(),
    'outline wide',
    'upload',
  )
  choose.disabled = busy
  area.append(
    field,
    choose,
    note(
      'PNG, JPEG or WebP. The picture stays in memory and is excluded from exports. The first edge sets scale and position.',
    ),
  )
  const tools = make('div', 'trace-tools')
  const trace = sButton(
    'Mark four edges',
    'begin-trace',
    () => {
      photo.begin()
      errorMessage('')
      drawTrace()
      paintPanel()
      refresh(false)
    },
    'outline',
  )
  trace.disabled = busy
  tools.append(trace)
  if (photo.url) tools.append(sButton('Remove', 'remove-photo', () => finishTrace(true), 'outline'))
  area.append(tools)
  if (busy) return
  const measured = result?.report.controls[sheet.id]?.match as ReturnType<typeof registerUnderlay> | undefined
  if (!measured) return
  area.append(
    note(
      'Turn ' +
        textNumber(measured.view.azimuth, 1) +
        '°  ·  Elevation ' +
        textNumber(measured.view.elevation, 1) +
        '°  ·  Field ' +
        textNumber(measured.view.fov, 1) +
        '°',
    ),
  )
  for (const edge of measured.verification)
    area.append(
      note('Independent ' + edge.axis.toUpperCase() + ' edge error ' + textNumber(edge.degrees, 2) + '°.'),
    )
  area.append(
    sButton(
      photo.savedView ? 'Replace stored lens' : 'Store lens for another study',
      'store-lens',
      () => {
        photo.savedView = clone(measured.view)
        paintPanel()
      },
      'outline wide',
    ),
  )
  if (photo.savedView)
    area.append(
      note('Open a 3D study and choose Use stored lens. This copies perspective and fits the new subject.'),
    )
}

function practice() {
  const list = drills(current.plan)
  const div = section('Stroke practice')
  const opts = list.map((d, i): [string, string] => [
    d.id,
    i + 1 + ' · ' + d.mode + (d.mode === 'ellipse' ? ' ' + d.degree + '°' : ''),
  ])
  select(div, 'guide', 'Guide', opts, currentDrill, (k) => {
    currentDrill = k
    paintPanel()
    highlight(k)
  })
  const d = list.find((d) => d.id === currentDrill)!
  const count = (d.count ?? 1) > 1 ? ' Draw the first line of the set.' : ''
  div.append(
    note(
      (d.mode === 'ellipse' ? 'Follow the oval and close the stroke.' : 'Draw one stroke along the guide.') +
        count +
        ' The nearest guide is selected when you start.',
    ),
  )
  const clear = sButton(
    'Clear attempt',
    'clear',
    () =>
      draftChange((p) => {
        const d = drills(p).find((i) => i.id === currentDrill)
        if (d) delete d.attempt
      }),
    'outline',
  )
  clear.disabled = !d.attempt
  const bar = make('div', 'actions')
  bar.append(
    sButton('Locate', 'locate', () => highlight(currentDrill), 'outline'),
    clear,
  )
  div.append(bar)
  const measured = result?.report.evidence.find((e) => e.item === currentDrill && e.state === 'measured')
  if (measured && !busy && d.attempt)
    div.append(
      note(measured.finding),
      make('p', '', measured.next),
      button('See all checks', () => changeTab('check'), 'hint'),
    )
}
let highlightTimer = 0
function highlight(id: string) {
  const d = drills(current.plan).find((x) => x.id === id)
  if (!d) return
  canvas()
  path(d.anchors, '#be532a', 0.007)
  clearTimeout(highlightTimer)
  highlightTimer = window.setTimeout(() => {
    if (!gesture) pad.hidden = true
  }, 800)
}
function nearestGuide(p: P) {
  let best = Infinity
  for (const d of drills(current.plan)) {
    const [a, b] = d.anchors as [P, P]
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy)
    let score = Infinity
    if (d.mode === 'ellipse') {
      const u = p[0] - (a[0] + b[0]) / 2,
        v = p[1] - (a[1] + b[1]) / 2
      const sn = Math.sin(((d.degree ?? 35) * Math.PI) / 180)
      score = Math.abs(Math.hypot((u * dx + v * dy) / l, ((v * dx - u * dy) / l) * sn) - l / 2)
    } else
      for (let i = 1; i < d.anchors.length; i++) {
        const [x, y] = d.anchors[i - 1]!,
          [a, b] = d.anchors[i]!,
          u = a - x,
          v = b - y
        const t = clamp(((p[0] - x) * u + (p[1] - y) * v) / (u * u + v * v || 1), 0, 1)
        score = Math.min(score, Math.hypot(p[0] - x - u * t, p[1] - y - v * t))
      }
    if (score < best) {
      currentDrill = d.id
      best = score
    }
  }
}
function orbit(g: Drag, q: P) {
  return {
    azimuth: Math.round(wrap(g.azimuth - (q[0] - g.start[0]) * 90)),
    elevation: Math.round(clamp(g.elevation - (q[1] - g.start[1]) * 61, -89, 89)),
  }
}
paper.onpointerdown = (e) => {
  if (e.button !== 0 || !e.isPrimary || busy) return
  const start = at(e),
    trace = drills(current.plan).length > 0
  if (photo.active) {
    if (photo.lines.length >= 5) return
    e.preventDefault()
    paper.setPointerCapture(e.pointerId)
    photo.drag = { id: e.pointerId, start }
    return
  }
  if (isSheet(current.plan) && !trace) return
  clearTimeout(highlightTimer)
  e.preventDefault()
  if (trace) {
    nearestGuide(start)
    canvas()
  }
  const { azimuth, elevation } = camera(current.plan.camera).view
  gesture = { id: e.pointerId, start, trace, azimuth, elevation, points: [start] }
  paper.setPointerCapture(e.pointerId)
}
paper.onpointermove = (e) => {
  if (photo.active && photo.drag?.id === e.pointerId) {
    drawTrace(at(e))
    return
  }
  if (!gesture || e.pointerId !== gesture.id) return
  const q = at(e)
  if (gesture.trace) {
    const points = gesture.points,
      last = points[points.length - 1]!
    points.push(q)
    path([last, q], '#b84020', 0.006)
  } else {
    const v = orbit(gesture, q)
    wire({ ...current.plan.camera, ...v })
    el('instructions').textContent = v.azimuth + '° turn  ·  ' + v.elevation + '° elevation'
  }
}
paper.onpointerup = (e) => {
  if (photo.active && photo.drag?.id === e.pointerId) {
    paper.releasePointerCapture(e.pointerId)
    try {
      photo.add(at(e))
      errorMessage('')
    } catch (error) {
      errorMessage((error as Error).message)
    }
    tab = 'edit'
    drawTrace()
    paintPanel()
    return
  }
  if (!gesture || e.pointerId !== gesture.id) return
  const g = gesture
  gesture = undefined
  paper.releasePointerCapture(e.pointerId)
  const end = at(e)
  if (g.trace) {
    if (g.points.length < 3) {
      pad.hidden = true
      if (tab === 'edit') paintPanel()
      return
    }
    const points = [...g.points, end]
    const samples =
      points.length <= 800
        ? points
        : Array.from({ length: 800 }, (_, i) => points[Math.round((i * (points.length - 1)) / 799)]!)
    tab = 'edit'
    panel.scrollTop = 0
    draftChange((p) => {
      const d = drills(p).find((d) => d.id === currentDrill)!
      d.attempt = samples.map(([x, y]): P => [+x.toFixed(5), +y.toFixed(5)])
      p.layers = ['forms', 'ink', 'landmarks']
    })
  } else {
    const v = orbit(g, end)
    if (v.azimuth === g.azimuth && v.elevation === g.elevation) {
      pad.hidden = true
      refresh(false)
      return
    }
    draftChange(
      (p) => {
        p.camera = { ...p.camera, ...v }
      },
      undefined,
      true,
    )
  }
}
paper.onpointercancel = () => {
  if (photo.active) {
    photo.drag = undefined
    drawTrace()
    return
  }
  gesture = undefined
  pad.hidden = true
  refresh(false)
}
paper.onkeydown = (e) => {
  if (isSheet(current.plan) || !['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
  e.preventDefault()
  const v = camera(current.plan.camera).view
  const n = e.shiftKey ? 15 : 5
  const azimuth = wrap(v.azimuth + (e.key === 'ArrowRight' ? n : e.key === 'ArrowLeft' ? -n : 0))
  const elevation = clamp(v.elevation + (e.key === 'ArrowUp' ? n : e.key === 'ArrowDown' ? -n : 0), -89, 89)
  draftChange((p) => {
    p.camera = { ...p.camera, azimuth, elevation }
  })
}

function formats(open: boolean) {
  el('formats').hidden = !open
  el('export').setAttribute('aria-expanded', String(open))
}
function download(blob: Blob, name: string) {
  const a = make('a')
  const path = URL.createObjectURL(blob)
  a.href = path
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(path), 15000)
}
function exportArt(format: string) {
  if (!result || busy) return
  const base = current.id ?? 'drawing'
  if (format === 'png') {
    const canvas = make('canvas')
    canvas.width = canvas.height = current.plan.size ?? 1200
    const image = new Image()
    image.onload = () => {
      try {
        canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
        canvas.toBlob((b) => (b ? download(b, base + '.png') : errorMessage('Unable to encode PNG.')))
      } catch {
        errorMessage('PNG export is unavailable in this browser. Export SVG instead.')
      }
    }
    image.onerror = () => errorMessage('Cannot load the drawing for PNG export.')
    image.src = url
    return
  }
  const report = { ...result.report, staging: result.staging, action:result.action, compileWarnings: result.warnings }
  const data =
    format === 'svg'
      ? result.svg
      : format === 'xml'
        ? result.xml
        : JSON.stringify(format === 'report' ? report : result.plan, null, 2)
  const ext = format === 'report' ? 'report.json' : format
  const type = ext === 'svg' ? 'image/svg+xml' : ext === 'xml' ? 'application/xml' : 'application/json'
  download(new Blob([data], { type }), base + '.' + ext)
}
function expand(on: boolean) {
  document.body.classList.toggle('full', on)
  const label = on ? 'Close expanded view' : 'Expand drawing'
  el('expand').setAttribute('aria-label', label)
  el('expand').title = label
  el('expand').replaceChildren(icon(on ? 'close' : 'max'))
}
function look(k: string) {
  draftChange((p) => {
    delete p.spot
    if(p.scaffold){delete p.scaffold;p.guides=current.savedGuides??current.initial.guides}
    if (k === 'structure') {
      const bone = p.items.some((i) => ['figure', 'head', 'hand', 'foot', 'drape'].includes(i.type))
      p.layers = bone ? ['gesture', 'landmarks', 'forms'] : ['forms', 'landmarks', 'ink']
      if (p.items.length > 22 && !p.guides) p.layers = ['gesture', 'landmarks']
      if (p.guides) p.layers = ['gesture', 'landmarks', 'forms']
    } else if (k === 'ink') p.layers = ['ink']
    else {
      p.layers = ['values', 'ink']
      p.light = { ...p.light, mode: k === 'flat' ? 'flat' : p.light?.mode === 'planes' ? 'planes' : 'model' }
    }
  })
}
function undoLast() {
  if (busy) return
  const prior = undo.pop()
  if (!prior) return
  editDraft = ''
  render(prior, undefined, false, false)
}
for (const b of el('browse').querySelectorAll<HTMLButtonElement>('[data-tab]'))
  b.onclick = () => setMode(b.dataset.tab as Mode)
for (const b of el('tabs').querySelectorAll<HTMLButtonElement>('button'))
  b.onclick = () => changeTab(b.dataset.tab as Tab)
for (const b of el('looks').querySelectorAll<HTMLButtonElement>('button'))
  b.onclick = () => look(b.dataset.look!)
for (const b of el('formats').querySelectorAll<HTMLButtonElement>('button'))
  b.onclick = () => {
    formats(false)
    exportArt(b.dataset.format!)
  }
el('export').onclick = () => formats(el('formats').hidden)
el('open').onclick = () => el('file').click()
el('backstep').onclick = undoLast
el('home').onclick = () => {
  editDraft = ''
  render({ ...current, plan: current.initial })
}
el('earlier').onclick = () => step(-1)
el('later').onclick = () => step(1)
el('help').onclick = () => el<HTMLDialogElement>('about').showModal()
el('finish-help').onclick = () => el<HTMLDialogElement>('about').close()
el('expand').onclick = () => expand(!document.body.classList.contains('full'))
el('menu').onclick = () => toggleMenu(true)
el('shade').onclick = el('close-menu').onclick = () => toggleMenu(false)
el('dismiss').onclick = () => errorMessage('')
const file = el<HTMLInputElement>('file')
file.onchange = async () => {
  const selected = file.files?.[0]
  file.value = ''
  if (!selected) return
  try {
    if (selected.size > 1048576) throw Error('Use a JSON file up to 1 MiB.')
    const plan = expandRecipe(JSON.parse(await selected.text()))
    tryPlan(
      { id: null, title: selected.name.replace(/\.json$/i, ''), family: 'Open plan', initial: plan, plan },
      true,
    )
  } catch (e) {
    errorMessage(String((e as Error).message))
  }
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (el<HTMLDialogElement>('about').open) return
    toggleMenu(false)
    expand(false)
    formats(false)
    if (notice) errorMessage('')
  }
  if (
    (e.metaKey || e.ctrlKey) &&
    e.key === 'z' &&
    !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
  ) {
    e.preventDefault()
    undoLast()
  }
})
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('.exports')) formats(false)
})
term.oninput = subject.onchange = () => {
  library.scrollTop = 0
  list()
}
el('nstudies').textContent = String(keys.length)
el('nmethods').textContent = String(lessons.length)
// Local links may select a named exercise. Never load a plan or a URL
// from the fragment. A link is read only on opening the lab so a hash
// change cannot replace an active drawing.
function openStudy() {
  const link = new URLSearchParams(location.hash.slice(1))
  const method = lessons.find((l) => l.id === link.get('method'))
  const study = keys.find((id) => id === link.get('study'))
  const axes = link.get('axes'),
    check = link.get('check')
  const target = method ? original(method.example, method) : study ? original(study) : current
  // Both versions come from the same local correction study as the comparison page.
  const pose = link.get('stride')
  if (!method && study === 'run' && (pose === 'first' || pose === 'lens')) {
    const plan = clone(firstStride) as unknown as Plan
    if (pose === 'lens') plan.camera = lengthenLens(camera(plan.camera).view, 2)
    target.initial = target.plan = plan
    target.title = pose === 'first' ? 'Oru’s first stride' : 'Oru’s first stride · longer lens'
  }
  const compare = comparisonOptions(target.plan).find((id) => id === link.get('compare'))
  if (compare && target.plan.items.every((i) => !underlay.has(i.type))) {
    target.initial = target.plan = comparisonSheet(target.plan, compare)
  }
  const focusOn: Focus | undefined = target.plan.sheet
    ? undefined
    : axes && target.plan.items.some((i) => i.id === axes && (i.type === 'figure' || i.type === 'head'))
      ? { type: 'axes', name: axes }
      : check && target.plan.checks?.some((i) => i.id === check)
        ? { type: 'check', name: check }
        : undefined
  if (method) readID = method.id
  tab = focusOn ? 'check' : method ? 'read' : 'edit'
  setMode(method ? 'methods' : 'studies')
  start(target)
  focus = focusOn
  library.querySelector('button[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
}
openStudy()
