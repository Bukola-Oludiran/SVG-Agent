import {
  compileExposures,
  editExposures,
  startExposures,
  type ExposureBook,
} from '../src/characters/exposures'
import { History } from '../src/edit/history'
import { compileMotion, type StudioProject } from '../src/motion/core'
import { svgRenderer } from '../src/motion/svg-player'
import { sanitizeSvg } from '../src/motion/svg-import'
import css from './exposure-panel.css?inline'

type Options = {
  save: (name: string, data: unknown) => void
  apply?: (project: StudioProject, book: ExposureBook, time: number) => Promise<void>
}
const sides = ['previous', 'next'] as const
type Side = (typeof sides)[number]

function overlay(side: Side, color: string) {
  return (
    '<label class="row"><input type="checkbox" id="' +
    side +
    '">' +
    (side === 'previous' ? 'Previous' : 'Next') +
    '<input id="' +
    side +
    '-offset" aria-label="' +
    side +
    ' frame offset" type="number" min="1" max="14400" value="2">' +
    '<input aria-label="' +
    side +
    ' tint" type="color" value="' +
    color +
    '" id="' +
    side +
    '-tint">' +
    '<input type="range" aria-label="' +
    side +
    ' opacity" min="0" max="1" step=".05" value=".45" id="' +
    side +
    '-opacity"></label>'
  )
}

function mount(canvas: HTMLElement, project: StudioProject, ghost: boolean) {
  if (project.asset.kind !== 'svg') throw Error('Expected SVG')
  const root = canvas.shadowRoot ?? canvas.attachShadow({ mode: 'open' })
  root.innerHTML = sanitizeSvg(project.asset.source).source
  const svg = root.querySelector('svg')!
  const v = svg.viewBox.baseVal
  const ratio = (v.width || svg.width.baseVal.value) / (v.height || svg.height.baseVal.value)
  canvas.style.setProperty('--ratio', String(Number.isFinite(ratio) && ratio > 0 ? ratio : 1))
  svg.style.cssText = 'display:block;width:100%;height:100%;overflow:hidden'
  const renderer = svgRenderer(svg, project.asset, { observeVisibility: false })
  const element = (id: string) => root.getElementById(id) as SVGGraphicsElement | null
  let filter: SVGFilterElement | undefined
  if (ghost) {
    const ns = 'http://www.w3.org/2000/svg'
    filter = document.createElementNS(ns, 'filter')
    let name = 'exposure-tint'
    while (element(name)) name += '-'
    filter.id = name
    filter.innerHTML = '<feFlood/><feComposite in2="SourceAlpha" operator="in"/>'
    svg.append(filter)
    svg.style.filter = 'url(#' + name + ')'
  }
  function isolate(id: string, color: string) {
    filter!.firstElementChild!.setAttribute('flood-color', color)
    const layer = element(id)!
    for (const node of Array.from(svg.querySelectorAll<SVGElement>('[id]'))) {
      if (node === filter || node.closest('defs,clipPath,mask,filter')) continue
      if (!node.contains(layer) && !layer.contains(node)) node.style.visibility = 'hidden'
      else node.style.removeProperty('visibility')
    }
  }
  function anchor(target: string, x: number, y: number) {
    const matrix = element(target)?.getScreenCTM()
    if (!matrix) throw Error('Unavailable registration target ' + target)
    return new DOMPoint(x, y).matrixTransform(matrix)
  }
  return { renderer, anchor, isolate }
}

export function exposurePanel(opts: Options) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = host.attachShadow({ mode: 'open' })
  root.innerHTML =
    `<style>` +
    css +
    `</style><dialog aria-label="Drawing exposures">
 <header><strong>Drawing exposures</strong><small id="rate"></small><span></span>
 <button id="open">Open sheet</button><input type="file" id="load" accept=".json" hidden>
 <button id="save">Save sheet</button><button id="export">Export project</button>
 <button class="primary" id="apply">Use in Studio</button><button id="close" aria-label="Close">×</button></header>
 <form id="setup" hidden>
 <strong>Start from drawing groups</strong>
 <p>Enter the IDs of groups that contain alternative drawings. Each drawing must be a named SVG group. Set all but the rest drawing to zero opacity.</p>
 <label>Layer IDs <input id="ids" placeholder="head, eyes, fringe"></label>
 <label>Frames per second <input type="number" id="fps" value="24" min="1" max="120"></label>
 <label>Frame count <input type="number" id="length" min="1" max="14400"></label>
 <button class="primary" id="start" type="button">Create sheet</button>
 </form>
 <main hidden>
 <section><div id="exposure-stage"><div id="art"></div><div id="previous-art"></div><div id="next-art"></div></div>
 <nav><button class="primary" id="play">Play</button><button id="back" aria-label="Previous frame">‹</button><button id="step" aria-label="Next frame">›</button>
 <input id="scrub" aria-label="Frame" type="range" min="0" step="1"><output id="count"></output></nav>
 </section>
 <aside><div class="row"><h3>Timing</h3><span></span><button id="undo">Undo</button><button id="redo">Redo</button></div>
 <label>Layer<select id="layer"></select></label>
 <label>Drawing<select id="drawing"></select></label>
 <div class="row"><label>Start<input id="from" type="number" min="0"></label><label>End<input id="to" type="number" min="1"></label></div>
 <small>Start included · End excluded</small>
 <div class="actions"><button id="replace">Replace</button><button id="correct">Insert correction</button>
 <button id="extend">Extend hold</button><button id="twos">Draw on twos</button></div>
 <div class="row"><label>Copy from<input id="copy" type="number" min="0" value="0"></label><button id="duplicate">Duplicate</button></div>
 <div id="note"></div>
 <h3>Onion skins</h3>` +
    overlay('previous', '#48e8dd') +
    overlay('next', '#ff815c') +
    `
 <label>Registration<select id="registration"></select></label>
 <small>Preview only · Offsets in frames</small></aside>
 <article><div class="row"><h3>Exposure sheet</h3><small id="active"></small><span></span><small>Click a cell to select its range</small></div><div id="timeline"></div></article>
 </main><div role="alert" id="error"></div></dialog>`
  const dialog = root.querySelector('dialog')!
  const get = <T extends HTMLElement = HTMLElement>(id: string) => root.getElementById(id) as T
  const inp = (id: string) => get<HTMLInputElement>(id)
  const select = (id: string) => get<HTMLSelectElement>(id)
  const disable = (id: string, v: boolean) => (get<HTMLButtonElement>(id).disabled = v)
  let history: History<ExposureBook>, data: ReturnType<typeof compileExposures> | undefined
  let base: StudioProject | undefined,
    frame = 0,
    playing = false,
    token = 0
  let art: ReturnType<typeof mount> | undefined,
    ghosts = new Map<Side, ReturnType<typeof mount>>()
  let clock: ReturnType<typeof compileMotion>
  function fail(e: unknown) {
    get('error').textContent = e instanceof Error ? e.message : String(e)
  }
  function on(id: string, fn: () => unknown, event = 'click') {
    get(id).addEventListener(event, () => {
      get('error').textContent = ''
      Promise.resolve().then(fn).catch(fail)
    })
  }
  function destroy() {
    art?.renderer.destroy()
    art = undefined
    for (const g of ghosts.values()) g.renderer.destroy()
    ghosts.clear()
  }
  function pause() {
    playing = false
    cancelAnimationFrame(token)
    get('play').textContent = 'Play'
  }
  function draw() {
    if (!data || !art) return
    const { sheet } = data.book
    const layer = select('layer').value
    const anchor = sheet.anchors.find((a) => a.id === select('registration').value)
    art.renderer.render(clock.sample(frame / sheet.fps))
    for (const side of sides) {
      const canvas = get(side + '-art')
      const offset = inp(side + '-offset').valueAsNumber
      const index = frame + (side === 'previous' ? -offset : offset)
      canvas.style.transform = ''
      const enabled =
        inp(side).checked &&
        Number.isInteger(offset) &&
        offset > 0 &&
        index >= 0 &&
        index < sheet.frames &&
        !sheet.cuts.some((c) => Math.min(index, frame) < c && c <= Math.max(index, frame))
      canvas.hidden = !enabled
      if (!enabled) {
        ghosts.get(side)?.renderer.destroy()
        ghosts.delete(side)
        continue
      }
      let ghost = ghosts.get(side)
      if (!ghost) {
        ghost = mount(canvas, data.project, true)
        ghosts.set(side, ghost)
      }
      ghost.renderer.render(clock.sample(index / sheet.fps))
      ghost.isolate(layer, inp(side + '-tint').value)
      canvas.style.opacity = inp(side + '-opacity').value
      if (anchor) {
        const current = art.anchor(anchor.target, anchor.x, anchor.y)
        const other = ghost.anchor(anchor.target, anchor.x, anchor.y)
        canvas.style.transform = 'translate(' + (current.x - other.x) + 'px,' + (current.y - other.y) + 'px)'
      }
    }
    inp('scrub').value = String(frame)
    get('count').textContent = String(frame).padStart(2, '0') + ' / ' + (sheet.frames - 1)
    const cell = data.rows.get(layer)![frame]!
    get('active').textContent = layer + ' · ' + (cell.drawing ?? 'blank')
    get('note').textContent = cell.correction
      ? 'Correction for ' + cell.correction.rest + ' at frame ' + cell.correction.at
      : ''
    get('timeline').style.setProperty('--cursor', ((frame + 0.5) / sheet.frames) * 100 + '%')
  }
  function range() {
    const row = data!.resolved.find((r) => r.id === select('layer').value)!
    const span = row.ranges.find((r) => r.start <= frame && frame < r.end)!
    inp('from').value = String(span.start)
    inp('to').value = String(span.end)
    select('drawing').value = span.drawing ?? ''
    for (const row of Array.from(get('timeline').children))
      row.classList.toggle('selected', row.getAttribute('data-layer') === select('layer').value)
  }
  function seek(f: number) {
    pause()
    const n = data!.book.sheet.frames
    frame = (f + n) % n
    range()
    draw()
  }
  function changeLayer() {
    const layer = data!.book.sheet.layers.find((l) => l.id === select('layer').value)!
    select('drawing').replaceChildren(
      new Option('Blank', ''),
      ...layer.drawings.map((id) => new Option(id, id)),
    )
    seek(frame)
  }
  function timeline() {
    const { sheet } = data!.book
    const wrap = get('timeline')
    wrap.replaceChildren()
    for (const row of data!.resolved) {
      const track = document.createElement('div'),
        label = document.createElement('button'),
        strip = document.createElement('div')
      track.dataset.layer = row.id
      label.textContent = row.id
      label.onclick = () => {
        select('layer').value = row.id
        changeLayer()
      }
      track.append(label, strip)
      const drawings = sheet.layers.find((l) => l.id === row.id)!.drawings
      for (const span of row.ranges) {
        const button = document.createElement('button')
        const width = (span.end - span.start) / sheet.frames
        button.style.flex = String(span.end - span.start) + ' 0 0'
        button.title = (span.drawing ?? 'Blank') + ' [' + span.start + ', ' + span.end + ')'
        button.setAttribute('aria-label', button.title)
        if (width > 0.064) button.textContent = span.drawing ?? ''
        if (span.drawing)
          button.style.background = 'hsl(' + ((175 + drawings.indexOf(span.drawing) * 31) % 360) + ' 47% 31%)'
        if (span.correction) button.className = 'correction'
        if (sheet.cuts.includes(span.start)) button.style.borderLeft = '2px solid #ffdc83'
        button.onclick = () => {
          frame = span.start
          select('layer').value = row.id
          changeLayer()
        }
        strip.append(button)
      }
      wrap.append(track)
    }
  }
  function rebuild(next: ExposureBook) {
    const compiled = compileExposures(next)
    const { sheet } = compiled.book
    const layer = select('layer').value,
      registration = select('registration').value
    pause()
    destroy()
    data = compiled
    get('setup').hidden = true
    root.querySelector('main')!.hidden = false
    for (const id of ['save', 'export', 'apply']) disable(id, false)
    get('rate').textContent = sheet.frames + ' frames · ' + sheet.fps + ' fps'
    inp('scrub').max = String(sheet.frames - 1)
    select('layer').replaceChildren(...sheet.layers.map((l) => new Option(l.id, l.id)))
    if (sheet.layers.some((l) => l.id === layer)) select('layer').value = layer
    select('registration').replaceChildren(
      new Option('World', ''),
      ...sheet.anchors.map((a) => new Option(a.id, a.id)),
    )
    if (sheet.anchors.some((a) => a.id === registration)) select('registration').value = registration
    frame = Math.min(frame, sheet.frames - 1)
    clock = compileMotion(data.project.motion)
    art = mount(get('art'), data.project, false)
    disable('undo', !history.canUndo)
    disable('redo', !history.canRedo)
    timeline()
    changeLayer()
  }
  function begin(next: ExposureBook, at = 0) {
    const { book } = compileExposures(next)
    history = new History(book, 40)
    frame = Math.min(book.sheet.frames - 1, Math.max(0, Math.floor(at * book.sheet.fps + 1e-8)))
    rebuild(book)
  }
  for (const action of ['replace', 'correct', 'extend', 'duplicate', 'twos'])
    on(action, () => {
      pause()
      const next = editExposures(data!.book, {
        kind: action,
        layer: select('layer').value,
        start: inp('from').valueAsNumber,
        end: inp('to').valueAsNumber,
        ...(action === 'replace' || action === 'correct' ? { drawing: select('drawing').value || null } : {}),
        ...(action === 'duplicate' ? { from: inp('copy').valueAsNumber } : {}),
      })
      frame = inp('from').valueAsNumber
      history.commit(next)
      rebuild(next)
    })
  for (const action of ['undo', 'redo'] as const)
    on(action, () => {
      const next = history[action]()
      if (next) rebuild(next)
    })
  get('setup').onsubmit = (e) => e.preventDefault()
  on('scrub', () => seek(inp('scrub').valueAsNumber), 'input')
  on('layer', changeLayer, 'change')
  for (const side of sides)
    for (const key of ['', '-opacity', '-offset', '-tint']) on(side + key, draw, 'input')
  on('registration', draw, 'change')
  on('back', () => seek(frame - 1))
  on('step', () => seek(frame + 1))
  on('play', () => {
    if (playing) {
      pause()
      range()
      return
    }
    playing = true
    get('play').textContent = 'Pause'
    const epoch = performance.now(),
      start = frame
    const { fps, frames } = data!.book.sheet
    function tick(now: number) {
      const next = (start + Math.floor((Math.max(0, now - epoch) * fps) / 1000)) % frames
      if (next !== frame) {
        frame = next
        draw()
      }
      token = requestAnimationFrame(tick)
    }
    token = requestAnimationFrame(tick)
  })
  on('save', () => opts.save('drawing.exposures.json', data!.book))
  on('export', () => opts.save('exposure.project.json', data!.project))
  on('apply', async () => {
    await opts.apply?.(data!.project, data!.book, frame / data!.book.sheet.fps)
    dialog.close()
  })
  on('open', () => inp('load').click())
  on(
    'load',
    async () => {
      const f = inp('load').files?.[0]
      inp('load').value = ''
      if (f) begin(JSON.parse(await f.text()))
    },
    'change',
  )
  on('start', () =>
    begin(
      startExposures(
        base,
        inp('ids')
          .value.split(',')
          .map((s) => s.trim()),
        inp('fps').valueAsNumber,
        inp('length').valueAsNumber,
      ),
    ),
  )
  get('apply').hidden = get('close').hidden = !opts.apply
  on('close', () => dialog.close())
  dialog.oncancel = (e) => {
    if (!opts.apply) e.preventDefault()
  }
  dialog.onclose = () => {
    pause()
    destroy()
  }
  dialog.onkeydown = (e) => {
    if (!data || ['INPUT', 'SELECT'].includes((e.target as HTMLElement).tagName)) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      seek(frame + (e.key === 'ArrowLeft' ? -1 : 1))
    }
  }
  const resize = new ResizeObserver(() => {
    if (!dialog.open || !art) return
    for (const view of [art, ...ghosts.values()]) {
      view.renderer.restore()
      view.renderer.resize?.()
    }
    draw()
  })
  resize.observe(get('exposure-stage'))
  return (project?: StudioProject, book?: ExposureBook, at = 0) => {
    base = project
    data = undefined
    get('error').textContent = ''
    if (!dialog.open) dialog.showModal()
    if (book) {
      begin(book, at)
      return
    }
    get('setup').hidden = false
    root.querySelector('main')!.hidden = true
    for (const id of ['save', 'export', 'apply']) disable(id, true)
    disable('start', !base)
    get('rate').textContent = base ? 'Create or open a sheet' : 'Open a saved sheet'
    inp('length').value = String(Math.ceil((project?.motion.previewDuration ?? 4) * 24))
  }
}
