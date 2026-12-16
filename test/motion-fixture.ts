import { emptyMotion } from '../src/motion/core'
import { parseFilm } from '../src/film/core'

// Deliberately flat, independent fixture. No production drawing or recording.
export function fixture() {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><g id="neck"><rect x="53" y="97" width="20" height="29"/></g><g id="collar"><rect x="24" y="112" width="80" height="54" fill="#3bb"/></g><g id="head"><circle id="jaw" cx="63" cy="57" r="42" fill="#d87242"/><g id="open"><circle cx="67" cy="48" r="15" fill="white"/></g><g id="closed" opacity="0"><path d="M54 48H80" stroke="#222"/></g><g id="nose"><path d="M65 49L76 59H67" stroke="#222" fill="none"/></g></g><rect id="prop" x="166" y="56" width="75" height="55" fill="#fd6"/><circle id="giver" cx="178" cy="80" r="9" fill="#92c"/><circle id="receiver" cx="230" cy="80" r="10" fill="#2bc"/></svg>'
  const tracks = [
    ['giver', [0, 0, 0, 0, -25, -43]],
    ['receiver', [40, 28, 0, 0, 0, 0]],
  ].map(([target, values]) => ({
    id: target,
    target,
    property: 'x',
    keys: (values as number[]).map((value, i) => ({ time: i / 24, value })),
  }))
  const source = parseFilm({
    version: 1,
    id: 'case',
    title: 'Test',
    width: 320,
    height: 180,
    background: '#131933',
    fps: 24,
    projects: {
      one: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: { ...emptyMotion(), tracks },
      },
    },
    shots: [
      {
        id: 'Case',
        project: 'one',
        durationFrames: 6,
        camera: [{ frame: 0, x: 160, y: 90, scale: 1 }],
      },
    ],
  })
  const patch = {
    id: 'test',
    shots: ['Case'],
    head: 'head',
    open: 'open',
    closed: 'closed',
    feature: 'nose',
    backing: {
      start: [59, 44],
      segments: [
        ['L', 77, 44],
        ['L', 77, 63],
        ['L', 59, 63],
      ],
      color: '#d87242',
    },
    bounds: [55, 40, 80, 68],
    skin: [61, 48, 69, 53],
    crop: 90,
  }
  const job = {
    shot: 'Case',
    neck: {
      target: 'neck',
      jaw: 'head',
      collar: 'collar',
      top: [
        [46, 70],
        [79, 70],
      ],
      base: [
        [43, 119],
        [82, 119],
      ],
      tip: [61, 130],
      skin: '#d87242',
      shadow: '#ad6341',
      ink: '#111111',
      width: 2,
      pinch: 4,
      shade: 0.42,
      drop: 10,
    },
    strips: [
      {
        name: 'Jaw',
        front: 'jaw',
        under: 'neck',
        from: [54, 87],
        to: [73, 87],
        count: 7,
        minimum: 7,
      },
    ],
  }
  const handoff = {
    shot: 'Case',
    prop: 'prop',
    sender: { target: 'giver', point: [178, 80], onProp: [178, 80] },
    receiver: { target: 'receiver', point: [230, 80], onProp: [230, 80] },
    catch: 2,
    release: 4,
    tolerance: 0.01,
  }
  return {
    source,
    recipe: {
      version: 1,
      faces: { version: 1, patches: [patch] },
      joints: { version: 1, jobs: [job] },
      handoff,
    },
    job,
    patch,
    handoff,
  }
}
