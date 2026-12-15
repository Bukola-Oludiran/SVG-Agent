import { describe, it, expect } from 'vitest'
import { constructGrip, gripOverlay } from '../src/illustration/grip-study'
import { gripCommand, checkGrip } from '../src/tools/grip-review'
import guide from '../examples/illustration/phase-6/grip/guide.json'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const fresh = () => structuredClone(guide)
const hand = readFileSync('examples/illustration/phase-6/grip/hand.svg', 'utf8')
// The plate is a stand-in surface. The integration example tests the actual dial.
const art = hand.replace(
  '<g id="fingers">',
  '<rect id="compass" x="750" y="490" width="150" height="210" fill="#061044"/><g id="fingers">',
)
describe('hand construction', () => {
  it('exports guides before the hand is drawn and preserves existing output', () => {
    const folder = mkdtempSync(join(tmpdir(), 'grip-guide-'))
    try {
      const flags = { guide: 'examples/illustration/phase-6/grip/guide.json', out: join(folder, 'study') }
      gripCommand(undefined, flags)
      const record = JSON.parse(readFileSync(join(flags.out, 'report.json'), 'utf8'))
      expect(record.status).toBe('guide only')
      expect(record.contacts).toEqual([])
      expect(readFileSync(join(flags.out, 'guide.svg'), 'utf8')).toContain('viewBox="620 433 380 380"')
      expect(() => gripCommand(undefined, flags)).toThrow(/EEXIST/)
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  })
  it('shows an extruded palm and articulated joints from two angles', () => {
    const r = constructGrip(guide)
    expect(r.notes).toEqual([])
    expect(r.palm.area).toBe(7602)
    expect(r.palm.wristRatio).toBeCloseTo(0.809, 3)
    expect(r.palm.lower[1]![2] - r.palm.upper[1]![2]).toBeCloseTo(34)
    expect(r.fingers[2]!.bends[0]).toBeGreaterThan(r.fingers[0]!.bends[0]!)
    expect(r.fingers[3]!.shortening[2]).toBeLessThan(0.75)
    expect(r.fingers[0]!.pad?.compression).toBeCloseTo(5 / 13, 3)
    expect(gripOverlay(r)).not.toEqual(gripOverlay(r, 58))
    expect(gripOverlay(r)).not.toMatch(/NaN|Infinity/)
  })
  it('flags the earlier broad wrist only when the artist sets a limit', () => {
    const old = fresh()
    old.palm.wrist = [
      [982, 706, -4],
      [866, 753, -14],
    ]
    expect(constructGrip(old).notes.join()).toContain('Wrist exceeds')
    const unbounded = { ...old, palm: { ...old.palm, maxWristRatio: undefined } }
    const a = constructGrip(unbounded)
    expect(a.notes).toEqual([])
    expect(a.fingers).toEqual(constructGrip(guide).fingers)
  })
  it('detects matching projection even if the fingers are separated', () => {
    const x = fresh()
    x.digits[1]!.joints = x.digits[0]!.joints.map(([a, b, c]) => [a! + 2, b! + 36, c!])
    expect(constructGrip(x).notes.join()).toContain('repeats')
  })
  it('distinguishes a floating pad, excessive compression and a reversed thumb', () => {
    const x = fresh()
    x.digits[0]!.contact.depth = 22
    x.digits[1]!.contact.depth = -9
    x.digits[4]!.contact.side = 'front'
    const notes = constructGrip(x).notes.join()
    for (const term of ['floats', 'sinks', 'wrong side', 'No opposing']) expect(notes).toContain(term)
  })
  it('rejects coincident joints, duplicate bindings and points behind the lens', () => {
    const x = fresh()
    x.digits[0]!.joints[1] = x.digits[0]!.joints[0]!
    expect(() => constructGrip(x)).toThrow(/coincident/)
    expect(() => constructGrip({ ...guide, prop: 'thumb' })).toThrow(/distinct/)
    expect(() => constructGrip({ ...guide, focal: 8 })).toThrow(/near plane/)
    expect(() => constructGrip({ ...guide, crop: [0, 0, 12, 12] })).toThrow(/outside/)
  })
  it('measures actual ink and preserves the rear thumb', () => {
    const r = checkGrip(art, constructGrip(guide))
    expect(r.status).toBe('clear')
    expect(r.contacts.map((c) => c.front)).toEqual([true, true, true, true, false])
    expect(() => checkGrip(hand, constructGrip(guide))).toThrow(/Missing art/)
  })
  it('flags detached, hidden and misordered paint even with unchanged landmarks', () => {
    const broken = art
      .replace('width="150"', 'width="55"')
      .replace('id="middle"', 'id="middle" opacity="0"')
      .replace('id="index"', 'id="index" transform="translate(80 0)"')
    const x = fresh()
    x.digits[0]!.contact.side = 'back'
    const notes = checkGrip(broken, constructGrip(x)).notes.join()
    expect(notes).toContain('index: incorrect paint order')
    expect(notes).toContain('index: no finger ink')
    expect(notes).toContain('middle: no finger ink')
    expect(notes).toContain('little: no prop ink')
  })
})
