import { inspectSvg } from '../src/project/artwork'
import { parseFilm } from '../src/film/core'

// Keep the paths and paint order. Name previously anonymous runs of shapes.
export function cameraArt(input: unknown) {
  const film = parseFilm(input)
  const project = film.projects.valley!
  const asset = project.asset
  if (asset.kind !== 'svg') throw Error('Expected valley SVG')
  const art = inspectSvg(asset.source)
  const whale = art.byId.get('leviathan')!
  const children = Array.from(whale.childNodes).filter(
    (n) => n.nodeType === 1,
  ) as (typeof whale)[]
  const start = children.findIndex((n) =>
    n.getAttribute('d')?.startsWith('M -0.253 0.053 C -0.082'),
  )
  const wing = children.indexOf(art.byId.get('wing')!)
  if (start < 0 || wing < start || wing === children.length - 1)
    throw Error('Unexpected Wandering Bell artwork')
  for (const [id, nodes] of [
    ['saddle', children.slice(start, wing)],
    ['temple', children.slice(wing + 1)],
  ] as const) {
    const group = whale.ownerDocument!.createElementNS(whale.namespaceURI, 'g')
    group.setAttribute('id', id)
    whale.insertBefore(group, nodes[0]!)
    for (const node of nodes) group.appendChild(node)
  }
  // Leave room for the camera to follow the fins at both stroke extremes.
  const plane = art.byId.get('plane-carrier')!
  const framing = whale.ownerDocument!.createElementNS(whale.namespaceURI, 'g')
  framing.setAttribute('id', 'flightPath')
  plane.parentNode!.insertBefore(framing, plane)
  framing.appendChild(plane)
  for (const property of ['scaleX', 'scaleY'] as const) {
    project.motion.tracks.push({
      id: 'framing-' + property,
      target: 'flightPath',
      property,
      pivot: { kind: 'point', space: 'document', x: 960, y: 960 },
      keys: [{ time: 0, value: 0.9 }],
    })
  }
  asset.source = art.serialize()
  project.source = { kind: 'svg', text: asset.source }
  film.title = 'The Chime Above the Clouds'
  film.id = 'chime'
  film.shots[0]!.notes =
    'One shot. Hold the bell above the eaves, descend to the blink, then pull back as the temple rises. Follow the carrier past the pines as the cranes overtake it.'
  film.notes =
    'The camera follows the original 16-second performance on the projected valley planes.'
  return film
}

export function changeFlight(input: unknown) {
  const film = parseFilm(input)
  const motion = film.projects.valley!.motion
  for (const [property, amount] of [
    ['x', 90],
    ['y', 23],
  ] as const)
    motion.tracks.push({
      id: 'detour-' + property,
      target: 'flightPath',
      property,
      keys: [
        { time: 0, value: 0 },
        { time: 6, value: 0, ease: 'sine.inOut' },
        { time: 10, value: amount, ease: 'sine.inOut' },
        { time: 15.9, value: amount / 3 },
      ],
    })
  return film
}
