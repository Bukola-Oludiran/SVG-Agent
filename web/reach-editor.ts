import {
  analyzeReference,
  importReference,
  type MotionReference,
} from '../src/characters/reference'
import {
  characterSchema,
  learnAction,
  retargetAction,
} from '../src/characters/actions'
import {
  actionSchema,
  bakeReach,
  inspectReach,
  type ReachAction,
  type ReachPose,
} from '../src/motion/ik'
import type { StudioProject, MotionSpec } from '../src/motion/core'
import type { Point } from '../src/motion/spaces'

type EditorHost = {
  project: () => StudioProject | undefined
  time: () => number
  seek: (seconds: number) => void
  preview: (motion?: MotionSpec) => void
  bake: (motion: MotionSpec) => Promise<void>
  save: (name: string, data: unknown) => void
  status: (message: string) => void
}
type Check = ReturnType<typeof inspectReach>

export function createReachEditor(host: EditorHost) {
  const el = (id: string) => document.getElementById(id)!
  const input = (id: string) => el(id) as HTMLInputElement
  const panel = el('reach-panel') as HTMLDetailsElement
  const layer = el('reach-overlay')
  const jump = el('reach-jump'),
    report = el('reach-report')
  let action: ReachAction | undefined,
    check: Check | undefined,
    frame = 0,
    loadToken = 0
  let bakedMotion: string | undefined
  const history: ReachAction[] = []
  const last = () => action?.keys.at(-1)?.frame ?? 0
  const plant = () =>
    action?.plants?.find((p) => frame >= p.start && frame < p.end)
  const fmt = (v: number) => String(+v.toFixed(3))
  const message = (e: unknown) => {
    report.textContent = e instanceof Error ? e.message : String(e)
    report.toggleAttribute('data-error', true)
  }
  const active = () =>
    !!action && panel.open && !!check && !input('rest-mode').checked

  // Map document pixels with the live viewport. This includes letterboxing and
  // nonzero viewBox offsets. Mesh overlay positions use the fitted canvas.
  function matrix() {
    const asset = host.project()?.asset
    if (!asset) return
    if (asset.kind === 'svg')
      return el('stage').querySelector('svg')?.getScreenCTM()
    const rect = el('stage').getBoundingClientRect(),
      scale = Math.min(rect.width / asset.width, rect.height / asset.height)
    return new DOMMatrix()
      .translate(
        rect.left + (rect.width - asset.width * scale) / 2,
        rect.top + (rect.height - asset.height * scale) / 2,
      )
      .scale(scale)
  }
  function draw() {
    layer.replaceChildren()
    if (!active() || !action || !check) return
    const screen = matrix()
    const pose = check.poses[frame]
    if (!screen || !pose) return
    const bounds = layer.getBoundingClientRect()
    const map = ([x, y]: Point): Point => {
      const p = new DOMPoint(x, y).matrixTransform(screen)
      return [p.x - bounds.left, p.y - bounds.top]
    }
    const add = (tag: string, attrs: Record<string, string | number>) => {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
      for (const [key, value] of Object.entries(attrs))
        node.setAttribute(key, String(value))
      layer.append(node)
      return node
    }
    const chain = (
      p: Pick<ReachPose, 'root' | 'joint' | 'tip'>,
      color: string,
      width: number,
      dash: string,
    ) => {
      add('polyline', {
        points: [p.root, p.joint, p.tip].map((v) => map(v).join(',')).join(' '),
        fill: 'none',
        stroke: color,
        'stroke-width': width,
        'stroke-dasharray': dash,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      })
    }
    if (input('reach-ghosts').checked) {
      chain(action.chain, '#97adce', 2, '4 5')
      const step = Math.max(1, Math.round(action.fps / 8))
      for (const i of [frame - step, frame + step]) {
        const p = check.poses[i]
        if (p) chain(p, '#cbdafa99', 2, '2 4')
      }
    }
    chain(pose, '#102535', 5, 'none')
    chain(pose, '#6ef1c7', 2, 'none')
    for (const point of [pose.root, pose.joint, pose.tip]) {
      const [cx, cy] = map(point)
      add('circle', {
        cx,
        cy,
        r: 4,
        fill: '#7ff6d5',
        stroke: '#102535',
        'stroke-width': 1.5,
      })
    }
    const [cx, cy] = map(pose.goal)
    if (pose.error > (action.tolerance ?? 0.5)) {
      const [x1, y1] = map(pose.tip)
      add('line', {
        x1,
        y1,
        x2: cx,
        y2: cy,
        stroke: '#fe825f',
        'stroke-width': 2,
        'stroke-dasharray': '4 3',
      })
    }
    add('circle', {
      cx,
      cy,
      r: 11,
      fill: '#ffcc7522',
      stroke: '#152331',
      'stroke-width': 6,
    })
    add('circle', {
      cx,
      cy,
      r: 11,
      fill: 'transparent',
      stroke: '#ffce75',
      'stroke-width': 3,
      'data-target': 'reach',
    })
  }
  function syncFrame() {
    if (!action) return
    input('reach-time').value = input('reach-frame').value = String(frame)
    const p = check?.poses[frame],
      pin = plant(),
      grip = action.grip
    const label = pin ? 'Plant' : p?.contact === 'grip' ? 'Grip' : 'Free'
    const interval = pin ?? (p?.contact === 'grip' ? grip : undefined)
    el('reach-contact').textContent =
      label +
      (interval ? ' · ' + interval.start + '–' + (interval.end - 1) : '') +
      ' / ' +
      action.fps +
      ' fps' +
      (applied?.gaps.some((g) => frame >= g.start && frame < g.end)
        ? ' · Source gap'
        : '')
    if (p) {
      input('reach-x').value = fmt(p.goal[0])
      input('reach-y').value = fmt(p.goal[1])
    }
    draw()
  }
  function seek(f: number) {
    if (!action || !Number.isFinite(f)) return
    frame = Math.min(last(), Math.max(0, Math.round(f)))
    host.seek(frame / action.fps)
    syncFrame()
  }
  function audition() {
    host.preview(
      panel.open && input('reach-preview').checked
        ? check?.previewMotion
        : undefined,
    )
    draw()
  }
  const regions = () => [
    ...(action?.plants ?? []),
    ...(action?.grip ? [action.grip] : []),
  ]
  const intervalSelect = el('reach-interval') as HTMLSelectElement
  const updateInterval = () => {
    const region = regions()[Number(intervalSelect.value)]
    if (!region) return
    input('reach-start').value = String(region.start)
    input('reach-end').value = String(region.end - 1)
  }
  function drawBands() {
    const index = intervalSelect.selectedIndex
    const items = regions()
    el('reach-intervals').hidden = items.length === 0
    intervalSelect.replaceChildren()
    const bands = el('reach-bands')
    bands.replaceChildren()
    items.forEach((region, i) => {
      const node = document.createElement('i')
      const grip = region === action?.grip
      node.className = grip ? 'grip' : 'plant'
      node.style.left = (region.start / (last() + 1)) * 100 + '%'
      node.style.width =
        ((region.end - region.start) / (last() + 1)) * 100 + '%'
      bands.append(node)
      intervalSelect.add(
        new Option(grip ? 'Grip' : 'Plant ' + (i + 1), String(i)),
      )
    })
    intervalSelect.selectedIndex =
      index >= 0 && index < items.length ? index : 0
    updateInterval()
  }
  intervalSelect.onchange = updateInterval
  el('reach-apply-time').onclick = () =>
    change((a) => {
      const start = input('reach-start').valueAsNumber,
        end = input('reach-end').valueAsNumber + 1
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end <= start ||
        end > last() + 1
      )
        throw Error('Use ordered frame numbers between 0 and ' + last() + '.')
      const items = [...(a.plants ?? []), ...(a.grip ? [a.grip] : [])]
      const region = items[Number(intervalSelect.value)]
      if (!region) throw Error('Select a contact first.')
      if (items.some((p) => p !== region && p.start < end && start < p.end))
        throw Error('Contact intervals must not overlap.')
      region.start = start
      region.end = end
    })
  function refresh() {
    layer.replaceChildren()
    check = undefined
    jump.hidden = true
    input('reach-bake').disabled = true
    input('reach-back').disabled = !history.length
    el('reach-save-baked').hidden = true
    if (!action) return
    const project = host.project()
    if (!project) return
    if (bakedMotion === JSON.stringify(project.motion)) {
      el('reach-tools').hidden = true
      el('reach-save-baked').hidden = false
      report.removeAttribute('data-error')
      report.textContent =
        'Baked to the timeline. Use Undo to return to the editable action.'
      return
    }
    el('reach-tools').hidden = false
    drawBands()
    input('reach-bend').value = String(action.chain.bend)
    el('reach-rotate-row').hidden = !action.grip
    input('reach-rotate').checked = !!action.grip?.rotateWithWrist
    for (const key of ['upper', 'lower'] as const) {
      const limits =
        action.chain[key === 'upper' ? 'upperLimits' : 'lowerLimits']
      input(key + '-min').value = String(limits?.[0] ?? '')
      input(key + '-max').value = String(limits?.[1] ?? '')
    }
    try {
      check = inspectReach(project, action)
      audition()
      const { frames, failures, canBake, maxError, pickupError } = check.report
      const first = failures[0]
      report.textContent =
        action.upper +
        ' → ' +
        action.lower +
        ' · ' +
        frames +
        ' frames · peak error ' +
        Math.max(maxError, pickupError ?? 0).toFixed(3) +
        ' px' +
        (first ? ' · ' + first.suggestion : '')
      report.toggleAttribute('data-error', !!first)
      input('reach-bake').disabled = !canBake
      if (first) {
        jump.textContent = 'Go to ' + first.reason + ' miss · ' + first.frame
        jump.hidden = false
      }
      syncFrame()
    } catch (e) {
      host.preview()
      message(e)
    }
  }
  function change(fn: (a: ReachAction) => void) {
    if (!action) return
    const next = structuredClone(action)
    try {
      fn(next)
      const valid = actionSchema.parse(next)
      history.push(action)
      if (history.length > 64) history.shift()
      action = valid
      refresh()
    } catch (e) {
      message(e)
      input('reach-bake').disabled = true
    }
  }
  function target(point: Point) {
    change((a) => {
      // During a plant, the target belongs to the entire interval.
      const pin = a.plants?.find((p) => frame >= p.start && frame < p.end)
      if (pin) {
        pin.point = point
        return
      }
      const key = a.keys.find((k) => k.frame === frame)
      if (key) key.point = point
      else {
        a.keys.push({ frame, point })
        a.keys.sort((a, b) => a.frame - b.frame)
      }
    })
  }
  let profile: unknown
  let pending: ReturnType<typeof analyzeReference> | undefined
  let applied:
    | { take: MotionReference; gaps: { start: number; end: number }[] }
    | undefined
  const transfer = el('transfer-result')
  const gripChoice = el('reference-grip') as HTMLSelectElement
  const range = (g: { start: number; end: number }) =>
    g.start + '–' + (g.end - 1)
  function resetReference() {
    pending = applied = undefined
    el('reference-panel').hidden = el('reference-tools').hidden = true
  }
  function showReference(data: unknown) {
    const draft = analyzeReference(data)
    pending = draft
    const { occlusions, missingHandle, candidates, frames, source } =
      draft.review
    const ranges = (items: typeof candidates) =>
      items.map(range).join(', ') || 'none'
    el('reference-review').textContent =
      source.label +
      ' · ' +
      frames +
      ' frames. Wrist gaps · ' +
      ranges(occlusions) +
      (draft.take.prop
        ? '. Handle gaps · ' +
          ranges(missingHandle) +
          '. Suggested grips · ' +
          ranges(candidates)
        : '')
    input('reference-smooth').value = '2'
    gripChoice.replaceChildren(
      new Option('No grip', ''),
      ...candidates.map((g, i) => new Option(range(g), String(i))),
      new Option('Manual', 'manual'),
    )
    el('reference-grip-row').hidden = !draft.take.prop
    el('reference-range').hidden = true
    el('reference-panel').hidden = false
    transfer.textContent =
      'Review the landmarks before replacing the current action.'
  }
  gripChoice.onchange = () => {
    if (!pending) return
    el('reference-range').hidden = !gripChoice.value
    const grip = pending.review.candidates[Number(gripChoice.value)]
    input('reference-first').value = String(grip?.start ?? 0)
    input('reference-last').value = String(
      (grip?.end ?? pending.review.frames) - 1,
    )
  }
  function loadAction(next: unknown) {
    const loaded = actionSchema.parse(next)
    resetReference()
    bakedMotion = undefined
    check = undefined
    action = loaded
    history.length = 0
    el('reach-tools').hidden = false
    input('reach-time').max = input('reach-frame').max = String(last())
    input('reach-interval').value = '0'
    seek(host.time() * loaded.fps)
    refresh()
  }
  el('reference-apply').onclick = () => {
    const project = host.project()
    if (!project || !profile || !pending) return
    try {
      const { take, review } = pending
      const grip = gripChoice.value
        ? {
            start: input('reference-first').valueAsNumber,
            end: input('reference-last').valueAsNumber + 1,
          }
        : undefined
      const result = importReference(project, profile, take, {
        smoothing: input('reference-smooth').valueAsNumber,
        grip,
      })
      loadAction(result.action)
      const gaps = [...review.occlusions, ...review.missingHandle].sort(
        (a, b) => a.start - b.start,
      )
      applied = { take, gaps }
      el('reference-tools').hidden = false
      el('reference-gap').hidden = !gaps.length
      transfer.textContent =
        take.id +
        ' · ' +
        review.frames +
        ' frames · ' +
        (grip ? 'Grip ' + range(grip) : 'No grip') +
        (gaps.length ? ' · Review source gaps' : '')
      seek(gaps[0]?.start ?? 0)
    } catch (e) {
      transfer.textContent = e instanceof Error ? e.message : String(e)
    }
  }
  el('reference-gap').onclick = () => {
    const gaps = applied?.gaps
    if (gaps?.length)
      seek((gaps.find((g) => g.start > frame) ?? gaps[0]!).start)
  }
  el('reference-save').onclick = () => {
    const project = host.project()
    if (!action || !applied || !project || !profile) return
    try {
      if (!check?.report.canBake)
        throw Error('Resolve the reach errors before saving a recipe.')
      const recipe = learnAction(action, profile, applied.take)
      retargetAction(project, profile, recipe)
      host.save('reference.recipe.json', recipe)
    } catch (e) {
      message(e)
    }
  }
  function clear() {
    resetReference()
    profile = undefined
    el('transfer-result').textContent = ''
    if (action) host.preview()
    loadToken++
    bakedMotion = undefined
    action = undefined
    check = undefined
    history.length = 0
    layer.replaceChildren()
    el('reach-tools').hidden = true
    el('reach-save-baked').hidden = true
    report.textContent = ''
  }
  for (const name of [
    'reach-input',
    'character-input',
    'recipe-input',
    'reference-input',
  ]) {
    input(name).onchange = async () => {
      const file = input(name).files?.[0]
      input(name).value = ''
      if (!file) return
      const token = ++loadToken
      try {
        const data = JSON.parse(await file.text())
        if (token !== loadToken) return
        const project = host.project()
        if (!project) throw Error('Open a project before loading an action.')
        let next: unknown = data
        if (name !== 'reach-input') {
          if (name === 'character-input') {
            const parsed = characterSchema.parse(data)
            resetReference()
            profile = parsed
            transfer.textContent = 'Profile · ' + parsed.id
            return
          }
          if (!profile) throw Error('Load a character profile first.')
          if (name === 'reference-input') return showReference(data)
          const result = retargetAction(project, profile, data)
          next = result.action
          transfer.textContent =
            characterSchema.parse(profile).id +
            ' · ' +
            result.action.id +
            ' · ' +
            result.report.frames +
            ' frames'
        } else transfer.textContent = ''
        loadAction(next)
      } catch (e) {
        if (token !== loadToken) return
        if (name === 'reference-input') {
          pending = undefined
          el('reference-panel').hidden = true
        }
        if (name === 'reach-input') message(e)
        else transfer.textContent = e instanceof Error ? e.message : String(e)
      }
    }
  }
  input('reach-time').oninput = () => seek(input('reach-time').valueAsNumber)
  input('reach-frame').onchange = () => seek(input('reach-frame').valueAsNumber)
  el('reach-prev').onclick = () =>
    seek(
      action?.keys
        .slice()
        .reverse()
        .find((k) => k.frame < frame)?.frame ?? 0,
    )
  el('reach-next').onclick = () =>
    seek(action?.keys.find((k) => k.frame > frame)?.frame ?? last())
  for (const axis of ['x', 'y']) {
    input('reach-' + axis).onchange = () => {
      const point = check?.poses[frame]?.goal
      const v = input('reach-' + axis).valueAsNumber
      if (!point || !Number.isFinite(v)) {
        syncFrame()
        return
      }
      target(axis === 'x' ? [v, point[1]] : [point[0], v])
    }
  }
  input('reach-bend').onchange = () =>
    change((a) => {
      a.chain.bend = input('reach-bend').value === '1' ? 1 : -1
    })
  input('reach-rotate').onchange = () =>
    change((a) => {
      if (a.grip) a.grip.rotateWithWrist = input('reach-rotate').checked
    })
  input('reach-ghosts').onchange = draw
  el('reach-apply').onclick = () =>
    change((a) => {
      for (const name of ['upper', 'lower'] as const) {
        const min = input(name + '-min'),
          max = input(name + '-max')
        const key = name === 'upper' ? 'upperLimits' : 'lowerLimits'
        if (!min.value && !max.value) delete a.chain[key]
        else {
          const lo = min.valueAsNumber,
            hi = max.valueAsNumber
          if (!Number.isFinite(lo + hi) || lo > hi)
            throw Error(
              'Enter a minimum and maximum in order for ' + name + '.',
            )
          a.chain[key] = [lo, hi]
        }
      }
    })
  el('reach-back').onclick = () => {
    const old = history.pop()
    if (old) {
      action = old
      refresh()
    }
  }
  el('reach-save-baked').onclick = el('reach-save').onclick = () => {
    if (action) host.save('action.json', action)
  }
  el('reach-check').onclick = refresh
  jump.onclick = () => seek(check?.report.failures[0]?.frame ?? 0)
  el('reach-bake').onclick = async () => {
    if (!action || !check?.report.canBake || input('reach-bake').disabled)
      return
    const current = host.project()
    if (!current) return
    try {
      const baked = bakeReach(current, action)
      bakedMotion = JSON.stringify(baked.project.motion)
      await host.bake(baked.project.motion)
      bakedMotion = JSON.stringify(host.project()?.motion)
      refresh()
      host.status('Reach baked. Undo to adjust and bake again.')
    } catch (e) {
      message(e)
    }
  }
  layer.addEventListener('pointerdown', (e) => {
    if (
      !(e.target as Element).hasAttribute('data-target') ||
      !active() ||
      e.button !== 0
    )
      return
    e.preventDefault()
    seek(frame)
    const screen = matrix()
    if (!screen) return
    const original = action,
      start = frame
    const move = (ev: PointerEvent) => {
      if (e.pointerId !== ev.pointerId) return
      const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(
        screen.inverse(),
      )
      return [Number(p.x.toFixed(2)), Number(p.y.toFixed(2))] as Point
    }
    const preview = (ev: PointerEvent) => {
      const p = move(ev)
      if (!p || frame !== start || original !== action || !check) return
      const old = check.poses[frame]!
      check.poses[frame] = {
        ...old,
        goal: p,
        error: Math.hypot(p[0] - old.tip[0], p[1] - old.tip[1]),
      }
      syncFrame()
      check.poses[frame] = old
    }
    const end = (ev: PointerEvent) => {
      const p = move(ev)
      if (!p) return
      window.removeEventListener('pointermove', preview)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      if (
        ev.type === 'pointerup' &&
        frame === start &&
        original === action &&
        active() &&
        Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 1
      )
        target(p)
      else syncFrame()
    }
    window.addEventListener('pointermove', preview)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  })
  panel.ontoggle = audition
  input('reach-preview').onchange = audition
  new ResizeObserver(draw).observe(el('stage'))
  return {
    clear,
    refresh,
    update(t: number) {
      if (!action) return
      const f = Math.min(last(), Math.round(t * action.fps))
      if (f !== frame) {
        frame = f
        syncFrame()
      } else if (!active()) layer.replaceChildren()
      else if (!layer.childElementCount) draw()
    },
  }
}
