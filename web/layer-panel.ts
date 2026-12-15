import { LayerSession, type LayerOp } from '../src/illustration/layers'
import type { StudioProject, MotionController } from '../src/motion/core'
import { createSvgMotion } from '../src/motion/svg-player'
import { sanitizeSvg } from '../src/motion/svg-import'
import styles from './layer-panel.css?inline'

type Candidate = ReturnType<LayerSession['stage']>
type Options = {
  save: (file: string, data: unknown) => void
  apply?: (project: StudioProject, history: unknown) => Promise<void>
}
export function layerPanel(options: Options) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = host.attachShadow({ mode: 'open' })
  root.innerHTML =
    `<style>` +
    styles +
    `</style>
 <dialog aria-label="Layer revisions">
 <header><strong>Layer revisions</strong><small id="rev"></small><span></span>
 <button id="undo">Undo</button><button id="redo">Redo</button>
 <button id="load">Open history</button><input hidden type="file" id="book" accept=".json">
 <button id="save">Save history</button><button id="export">Export</button>
 <button id="apply" class="primary">Use in Studio</button><button id="close" aria-label="Close">×</button></header>
 <main><section>
 <nav><button id="before">Before</button><button id="after">Preview</button><span></span><button id="fit">Full</button><button id="thumb">Thumbnail</button><button id="detail">Detail</button></nav>
 <div id="canvas"></div>
 <nav><button id="play">Play</button><button id="back" aria-label="Previous frame">‹</button><button id="step" aria-label="Next frame">›</button><input type="range" min="0" step="1" value="0" id="frame" aria-label="Frame"><output id="count"></output></nav>
 <footer><div id="impact"></div><button id="discard">Discard</button><button id="accept" class="primary">Accept</button></footer>
 <div id="error" role="alert"></div>
 </section>
 <aside><h3>Source layers</h3><select id="groups" aria-label="Named selections"></select>
 <select multiple id="layers" size="7" aria-label="Source layers"></select>
 <div class="row"><input id="name" placeholder="Name this selection" aria-label="Selection name"><button id="store">Save set</button></div>
 <div class="row"><button id="lock">Lock</button><button id="hide">Hide</button><button id="solo">Solo</button></div>
 <small>Hide and solo affect the preview only.</small>
 <div id="links"></div>
 <h3>Paint</h3>
 <div class="row"><input type="color" id="color" value="#16f4db" aria-label="Paint color"><select id="stop" aria-label="Gradient stop"></select><button id="paint">Preview fill</button></div>
 <div class="row"><button id="local" class="primary">Local copy</button><button id="shared">Edit shared</button></div>
 <button id="exchange">Check external fill</button><input hidden id="edited" type="file" accept=".svg"><h3>Layer settings</h3>
 <div class="row"><input id="opacity" aria-label="Opacity" type="number" min="0" max="1" step=".05" value=".65"><button id="fade">Set opacity</button></div>
 <div class="row"><select id="sibling" aria-label="Move before"></select><button id="move">Reorder</button></div>
 </aside></main></dialog>`
  const get = <T extends HTMLElement = HTMLElement>(id: string) => root.getElementById(id) as T
  const input = (id: string) => get<HTMLInputElement>(id)
  const select = (id: string) => get<HTMLSelectElement>(id)
  const dialog = root.querySelector('dialog')!
  const canvas = get('canvas').attachShadow({ mode: 'open' })
  const list = select('layers')
  const selected = () => Array.from(list.selectedOptions, (o) => o.value)
  let session: LayerSession, candidate: Candidate | undefined, player: MotionController | undefined
  let frame = 0,
    playing = false,
    version = 0
  let info: ReturnType<LayerSession['inspect']>
  function fail(e: unknown) {
    get('error').textContent = e instanceof Error ? e.message : String(e)
  }
  function on(id: string, fn: () => unknown, event = 'click') {
    get(id).addEventListener(event, () => {
      get('error').textContent = ''
      Promise.resolve().then(fn).catch(fail)
    })
  }
  const active = (id: string, value: boolean) => get(id).setAttribute('aria-pressed', String(value))
  function controls() {
    const keys = selected(),
      row = info.layers.find((r) => r.id === keys[0])
    for (const [id, enabled] of Object.entries({
      undo: !candidate && info.canUndo,
      redo: !candidate && info.canRedo,
      load: !candidate,
      before: !!candidate,
      after: !!candidate,
      accept: !!candidate,
      discard: !!candidate,
      apply: !candidate,
      save: !candidate,
      export: !candidate,
    })) {
      get<HTMLButtonElement>(id).disabled = !enabled
    }
    for (const el of Array.from(
      root.querySelectorAll<HTMLInputElement>('aside input,aside button,aside select'),
    ))
      el.disabled = !!candidate
    if (candidate) return
    const locked = keys.every((k) => info.locked.includes(k)),
      hidden = keys.every((k) => info.hidden.includes(k))
    get('lock').textContent = locked ? 'Unlock' : 'Lock'
    get('hide').textContent = hidden ? 'Show' : 'Hide'
    get('solo').textContent = info.solo.length ? 'Clear solo' : 'Solo'
    const gradient = !!row?.stops.length
    for (const id of ['local', 'shared', 'stop']) get(id).hidden = !gradient
    get('paint').hidden = gradient
    get('exchange').hidden = gradient
    select('stop').replaceChildren(
      ...(row?.stops ?? []).map((s, i) => new Option('Stop ' + (i + 1) + ' · ' + s, String(i))),
    )
    select('stop').selectedIndex = gradient ? Math.min(1, row!.stops.length - 1) : -1
    select('sibling').replaceChildren(
      new Option('Bring to front', ''),
      ...info.layers
        .filter((r) => r.editable && r.parent === row?.parent && r !== row)
        .map((r) => new Option('Before ' + r.id, r.id)),
    )
    const refs = row?.refs.map((k) => k + ' → ' + info.layers.find((r) => r.id === k)?.users.join(', ')) ?? []
    get('links').textContent =
      [...refs, ...(row?.bindings ?? []), ...(row?.tracks ?? [])].join(' · ') || row?.kind || 'Select a layer'
  }
  function refresh(keep = selected()) {
    info = session.inspect()
    get('rev').textContent = info.asset + ' / ' + info.revision.slice(0, 9)
    select('groups').replaceChildren(
      new Option('Named selections', ''),
      ...info.selections.map((s) => new Option(s.name, s.name)),
    )
    list.replaceChildren(
      ...info.layers
        .filter((r) => r.editable)
        .map((r) => {
          const label =
            (r.parent ? '　' : '') +
            r.id +
            (info.locked.includes(r.id) ? ' · locked' : '') +
            (info.hidden.includes(r.id) ? ' · hidden' : '')
          return new Option(label, r.id, false, keep.includes(r.id))
        }),
    )
    if (!selected().length) list.selectedIndex = 0
    list.selectedOptions[0]?.scrollIntoView({ block: 'nearest' })
    controls()
  }
  function seek(n: number) {
    frame = (n + info.frames) % info.frames
    input('frame').value = String(frame)
    get('count').textContent = frame + 1 + ' / ' + info.frames
    player?.seek(frame / info.fps)
  }
  let clock = 0
  function pause() {
    playing = false
    cancelAnimationFrame(clock)
    get('play').textContent = 'Play'
  }
  function play() {
    if (playing) return pause()
    playing = true
    get('play').textContent = 'Pause'
    const start = performance.now(),
      initial = frame
    function tick(now: number) {
      seek(initial + Math.floor(((now - start) * info.fps) / 1000))
      clock = requestAnimationFrame(tick)
    }
    clock = requestAnimationFrame(tick)
  }
  async function draw(before = false) {
    const job = ++version
    player?.destroy()
    player = undefined
    const p = candidate && !before ? candidate.preview : session.project(true)
    if (p.asset.kind !== 'svg') throw Error('Choose a drawing')
    const source = sanitizeSvg(p.asset.source).source
    canvas.innerHTML = source
    const svg = canvas.querySelector('svg')!
    svg.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain'
    const next = await createSvgMotion(svg, p.asset, p.motion, {
      observeVisibility: false,
      respectReducedMotion: false,
    })
    if (version !== job) {
      next.destroy()
      return
    }
    player = next
    input('frame').max = String(info.frames - 1)
    seek(frame)
    active('before', before)
    active('after', !!candidate && !before)
    const impact = candidate?.impact
    get('impact').textContent = impact
      ? [
          impact.affected.join(' + ') || candidate!.operations[0]!.kind + ' · layer state only',
          ...impact.shots.map((s) => s.id + ' · frames ' + (s.start + 1) + '–' + s.end),
          ...impact.tracks,
          ...impact.bindings,
          ...impact.definitions,
        ].join('   /   ')
      : 'Choose a layer and preview an edit. Accept it to add a revision.'
    get('error').textContent = next.diagnostics.map((d) => d.message).join(' · ')
  }
  async function stage(op: LayerOp, external?: string) {
    candidate = session.stage(info.revision, [op], external)
    controls()
    try {
      await draw()
    } catch (e) {
      await discard()
      throw e
    }
  }
  async function discard() {
    candidate = undefined
    refresh()
    await draw()
  }
  function target() {
    if (selected().length !== 1) throw Error('Choose one layer for this operation')
    return selected()[0]!
  }
  for (const kind of ['lock', 'hide'] as const)
    on(kind, () => {
      const keys = selected()
      return stage({
        kind,
        targets: keys,
        on: !keys.every((k) => (kind === 'lock' ? info.locked : info.hidden).includes(k)),
      })
    })
  on('solo', () => stage({ kind: 'solo', targets: info.solo.length ? [] : selected() }))
  on('store', () => stage({ kind: 'select', name: input('name').value.trim(), targets: selected() }))
  on('exchange', () => input('edited').click())
  on(
    'edited',
    async () => {
      const file = input('edited').files?.[0]
      input('edited').value = ''
      if (file) await stage({ kind: 'fill', target: target(), fill: input('color').value }, await file.text())
    },
    'change',
  )
  on('paint', () => stage({ kind: 'fill', target: target(), fill: input('color').value }))
  for (const scope of ['local', 'shared'] as const)
    on(scope, () =>
      stage({
        kind: 'gradient',
        target: target(),
        scope,
        index: Number(select('stop').value),
        fill: input('color').value,
      }),
    )
  on('fade', () => stage({ kind: 'opacity', target: target(), value: input('opacity').valueAsNumber }))
  on('move', () => stage({ kind: 'reorder', target: target(), before: select('sibling').value || null }))
  on(
    'groups',
    () => {
      const s = info.selections.find((s) => s.name === select('groups').value)
      if (s) refresh(s.targets)
    },
    'change',
  )
  on('layers', controls, 'change')
  on('before', () => draw(true))
  on('after', () => draw())
  on('discard', discard)
  on('accept', () => {
    if (candidate) session.accept(candidate.parent, candidate.operations, candidate.revision)
    return discard()
  })
  for (const action of ['undo', 'redo'] as const)
    on(action, () => {
      session.move(info.revision, action)
      return discard()
    })
  on(
    'frame',
    () => {
      pause()
      seek(+input('frame').value)
    },
    'input',
  )
  on('play', play)
  for (const id of ['back', 'step'])
    on(id, () => {
      pause()
      seek(frame + (id === 'step' ? 1 : -1))
    })
  for (const id of ['fit', 'thumb', 'detail'])
    on(id, () => {
      const svg = canvas.querySelector('svg')!
      const bounds = get('canvas').getBoundingClientRect()
      const part = Array.from(svg.querySelectorAll('[id]'))
        .find((n) => n.id === selected()[0])
        ?.getBoundingClientRect()
      const center = part
        ? [
            (part.x + part.width / 2 - bounds.x) / bounds.width,
            (part.y + part.height / 2 - bounds.y) / bounds.height,
          ]
        : [0.5, 0.5]
      svg.style.transform =
        id === 'detail'
          ? 'translate(' +
            (50 - center[0]! * 100 * 2.4) +
            '%, ' +
            (50 - center[1]! * 100 * 2.4) +
            '%) scale(2.4)'
          : id === 'thumb'
            ? 'scale(.35)'
            : 'none'
      svg.style.transformOrigin = id === 'detail' ? '0 0' : 'center'
    })
  on('save', () => options.save('drawing.layers.json', session.save()))
  on('export', () => options.save('drawing.json', session.export()))
  on('load', () => input('book').click())
  on(
    'book',
    async () => {
      const file = input('book').files?.[0]
      input('book').value = ''
      if (file) await open(LayerSession.reopen(JSON.parse(await file.text())))
    },
    'change',
  )
  on('apply', async () => {
    await options.apply?.(session.project(), session.save())
    dialog.close()
  })
  get('apply').hidden = !options.apply
  get('close').hidden = !options.apply
  on('close', () => dialog.close())
  dialog.oncancel = (e) => {
    if (!options.apply) e.preventDefault()
  }
  dialog.onclose = () => {
    version++
    pause()
    player?.destroy()
    player = undefined
  }
  async function open(input: LayerSession, selection?: string[]) {
    pause()
    session = input
    candidate = undefined
    frame = 0
    if (!dialog.open) dialog.showModal()
    refresh(selection ?? session.inspect().selections[0]?.targets ?? [])
    try {
      await draw()
    } catch (e) {
      fail(e)
    }
  }
  return open
}
