import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { LayerSession, layerInput } from '../src/illustration/layers'
import { inspectSvg } from '../src/project/artwork'
import { emptyMotion } from '../src/motion/core'
const source = readFileSync('examples/illustration/phase-6/northstar.svg', 'utf8')
const base = () => new LayerSession(layerInput(source))
const paint = { kind: 'gradient', target: 'left-stripe', index: 1, fill: '#14d8aa', scope: 'local' }
const badge = { kind: 'fill', target: 'badge', fill: '#18dddd' }
const commit = (s: LayerSession, ...ops: unknown[]) => {
  const p = s.stage(s.inspect().revision, ops)
  s.accept(p.parent, p.operations, p.revision)
  return p
}
function preview(s: LayerSession) {
  const a = s.project(true).asset
  if (a.kind !== 'svg') throw Error('Expected SVG')
  return inspectSvg(a.source)
}
it('isolates local paint, checks all shared users and preserves named sets', () => {
  const s = base()
  commit(
    s,
    { kind: 'select', targets: ['left-stripe', 'right-stripe'], name: 'Trim' },
    { kind: 'lock', targets: ['face', 'right-arm'], on: true },
  )
  const { revision } = s.inspect()
  expect(s.inspect().layers.find((r) => r.id === 'trim')?.users).toEqual(['left-stripe', 'right-stripe'])
  expect(s.inspect().layers.find((r) => r.id === 'window')?.users).toEqual(['night'])
  expect(() => s.stage(revision, [badge])).toThrow(/Locked/)
  expect(() => s.stage(revision, [{ ...paint, scope: 'shared' }])).toThrow(/Locked/)
  expect(() => s.stage(revision, [paint, badge])).toThrow(/Locked/)
  expect(s.project().source.text).toBe(source)
  const p = commit(s, paint)
  expect(p.impact.affected).toEqual(['left-stripe'])
  expect(p.snapshots.map((r) => r.id)).toEqual(['left-stripe', 'trim'])
  expect(preview(s).byId.get('right-stripe')?.getAttribute('fill')).toBe('url(#trim)')
  const reopened = LayerSession.reopen(JSON.parse(JSON.stringify(s.save())))
  expect(reopened.move(p.revision, 'undo').sourceHash).toBe(base().inspect().sourceHash)
  expect(reopened.project().source.text).toBe(source)
  const again = LayerSession.reopen(reopened.save())
  expect(again.inspect().selections[0]?.targets).toHaveLength(2)
  expect(again.move(again.inspect().revision, 'redo').sourceHash).toBe(p.sourceHash)
})
it('stages without mutating and rejects replay, stale parents and forged receipts', () => {
  const s = base(),
    head = s.inspect().revision
  const p = s.stage(head, [paint])
  expect(s.inspect().revision).toBe(head)
  expect(() => s.accept(head, [badge], p.revision)).toThrow(/mismatch/)
  commit(s, paint)
  expect(() => s.accept(head, [paint], p.revision)).toThrow(/Stale/)
  const f = s.save()
  f.events[0]!.affected = ['face']
  expect(() => LayerSession.reopen(f)).toThrow(/integrity/)
  s.move(p.revision, 'undo')
  commit(s, badge)
  expect(s.inspect().canRedo).toBe(false)
})
it('keeps solo and hide out of exported SVG including anonymous siblings', () => {
  const s = base()
  commit(s, { kind: 'solo', targets: ['left-arm'] }, { kind: 'hide', targets: ['left-hand'], on: true })
  const view = preview(s)
  expect(view.byId.get('left-hand')?.getAttribute('display')).toBe('none')
  expect(view.byId.get('left-arm')?.hasAttribute('display')).toBe(false)
  expect(view.root.getElementsByTagName('rect')[0]?.getAttribute('display')).toBe('none')
  expect(view.byId.get('trim')?.hasAttribute('display')).toBe(false)
  expect(s.export()).toEqual(base().export())
  commit(s, { kind: 'solo', targets: [] })
  expect(s.inspect().solo).toEqual([])
})
it('reorders named siblings only and guards locked subtrees', () => {
  const s = base()
  const move = { kind: 'reorder', target: 'face', before: 'uniform' }
  expect(() => commit(s, { ...move, before: 'needle' })).toThrow(/same parent/)
  const p = commit(s, move, { kind: 'opacity', target: 'face', value: 0.6 })
  expect(p.impact.affected).toEqual(['face', 'uniform'])
  expect(p.project.source.text.indexOf('id="face"')).toBeLessThan(
    p.project.source.text.indexOf('id="uniform"'),
  )
  commit(s, { kind: 'lock', targets: ['badge'], on: true })
  expect(() => commit(s, { kind: 'opacity', target: 'face', value: 0.3 })).toThrow(/Locked/)
})
it('rejects duplicate IDs, missing references and dependency cycles', () => {
  expect(() => new LayerSession(layerInput(source.replace('id="badge"', 'id="face"')))).toThrow(/Duplicate/)
  expect(() => new LayerSession(layerInput(source.replace('url(#sky)', 'url(#absent)')))).toThrow(/reference/)
  expect(
    () => new LayerSession(layerInput(source.replace('id="window"', 'id="window" clip-path="url(#window)"'))),
  ).toThrow(/cycle/)
})
it('checks external paint and refuses to carry bindings over changed geometry', () => {
  const s = base(),
    head = s.inspect().revision
  const checked = source.replace('#ffd373', badge.fill)
  expect(s.stage(head, [badge], checked).impact.affected).toEqual(['badge'])
  expect(() => s.stage(head, [badge], checked.replace('M480 155', 'M474 155'))).toThrow(/Rebind/)
  expect(s.inspect().revision).toBe(head)
})
it('edits native MoonXML gradients at the source', () => {
  const text =
    '<Document size="200"><Defs><LinearGradient id="trim" from="0 0" to="1 0"><Stop offset="0" color="#eeff00"/><Stop offset="1" color="#abcd12"/></LinearGradient></Defs><Root><Circle id="left-stripe" center="-.5 0" r=".2" fill="url(trim)"/><Circle id="right-stripe" center=".5 0" r=".2" fill="url(trim)"/></Root></Document>'
  const s = new LayerSession(layerInput(text))
  commit(s, paint)
  expect(s.project().source.text).toContain('url(trim-local)')
  expect(preview(s).byId.get('left-stripe')?.getAttribute('fill')).toBe('url(#trim-local)')
})
it('reports only the affected film shots, frame intervals and parent motion', () => {
  const motion = emptyMotion()
  motion.tracks.push({
    id: 'wave',
    target: 'left-arm',
    property: 'rotation',
    keys: [
      { time: 0, value: 0 },
      { time: 1, value: 2 },
    ],
  })
  const rig = {
    ...base().project(),
    motion,
    asset: {
      kind: 'svg',
      source,
      anchors: { 'left-arm': { kind: 'point', x: 400, y: 548, space: 'document' } },
    },
  }
  const shots = ['A', 'B', 'A'].map((project, i) => ({
    id: 's' + i,
    project,
    motionStartFrame: i * 8,
    durationFrames: 8,
    camera: [{ frame: 0, x: 0, y: 0, scale: 1 }],
  }))
  const s = new LayerSession(
    {
      version: 1,
      id: 'test',
      title: 'Trial',
      width: 960,
      height: 720,
      fps: 24,
      background: '#000000',
      projects: { A: rig, B: rig },
      shots,
    },
    'A',
  )
  const { impact } = commit(s, paint)
  expect(impact.shots).toEqual([
    { id: 's0', start: 0, end: 8 },
    { id: 's2', start: 16, end: 24 },
  ])
  expect(impact.tracks).toEqual(['wave'])
  expect(impact.bindings).toContain('anchor')
  const film = s.export()
  expect('shots' in film && film.projects.B!.source.text).toBe(source)
})

it('routes generated detail marks to the authored brush and preserves its recipe', () => {
  const text =
    '<Document size="512"><Root><DetailBrush id="cheek" preset="blush-hatching" count="3" size=".064" angle="-17" color="#e16e72"><M to="-.62 -.18"/><L to="-.22 -.18"/></DetailBrush></Root></Document>'
  const session = new LayerSession(layerInput(text))
  const marks = session.inspect().layers.filter((r) => r.owner === 'cheek')
  expect(marks).toHaveLength(3)
  expect(() => commit(session, { ...badge, target: marks[0]!.id })).toThrow(/authored layer: cheek/)
  commit(session, { ...badge, target: 'cheek' })
  expect(session.project().source.text).toBe(text.replace('#e16e72', badge.fill))
  const drawing = preview(session)
  for (const mark of marks) expect(drawing.byId.get(mark.id)?.getAttribute('fill')).toBe(badge.fill)
})
