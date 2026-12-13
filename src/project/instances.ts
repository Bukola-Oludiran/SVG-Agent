import type { Element } from '@xmldom/xmldom'
import { parseMotion } from '../motion/core'
import { inspectSvg, digest } from './exchange'
import {
  catalogLink,
  projects,
  type Project,
  type CatalogAction,
  type CatalogLink,
  type CatalogEntry,
  type Reference,
} from './schema'
import type { Artwork } from './catalog'

export function dependencies(link: CatalogLink) {
  return [link.art, link.material, link.motion].filter(
    (v): v is Reference => !!v,
  )
}

function createLink(
  project: Project,
  action: Extract<CatalogAction, { action: 'place' }>,
) {
  let asset = 'main'
  if ('shots' in project) {
    const shot = project.shots.find((s) => s.id === action.shot)
    if (!shot) throw Error('Choose a film shot')
    asset = shot.project
    if (project.shots.some((s) => s !== shot && s.project === asset)) {
      const copy = action.instance + '--shot'
      if (Object.hasOwn(project.projects, copy))
        throw Error('Shot project already exists')
      project.projects[copy] = structuredClone(project.projects[asset]!)
      asset = shot.project = copy
    }
  } else if (action.shot) throw Error('Studio projects have no shots')
  const { revision: _, requestId: _request, action: _kind, ...params } = action
  return catalogLink.parse({ ...params, asset, overrides: [] })
}

function checkUpgrade(before: Artwork, after: Artwork) {
  if (before.id !== after.id || after.version <= before.version)
    throw Error('Select a newer version of the same asset')
  for (const a of before.anchors)
    if (!after.anchors.some((b) => a.target === b.target))
      throw Error('Missing anchor ' + a.target)
  for (const id of before.rig)
    if (!after.rig.includes(id)) throw Error('Missing rig requirement ' + id)
  for (const slot of before.palette)
    if (!after.palette.some((b) => b.slot === slot.slot))
      throw Error('Missing palette slot ' + slot.slot)
}

// Import only validated static SVG. Map ids and local references together,
// including references on unnamed children and definitions.
function mount(
  host: ReturnType<typeof inspectSvg>,
  source: ReturnType<typeof inspectSvg>,
  link: CatalogLink,
  art: Artwork,
  replace: boolean,
) {
  const { instance, x, y, scale } = link
  const prefix = instance + '--'
  const previous = host.byId.get(instance)
  if (replace && !previous) throw Error('Missing instance ' + instance)
  if (
    !replace &&
    (previous || host.bindings.some((b) => b.id.startsWith(prefix)))
  )
    throw Error('Instance namespace already used')
  const doc = host.root.ownerDocument!
  const group = doc.createElementNS('http://www.w3.org/2000/svg', 'g')
  group.setAttribute('id', instance)
  group.setAttribute(
    'transform',
    `translate(${x} ${y}) scale(${scale}) translate(${-art.bounds.x} ${-art.bounds.y})`,
  )
  const inner = doc.createElementNS('http://www.w3.org/2000/svg', 'g')
  group.appendChild(inner)
  for (let i = 0; i < source.root.attributes.length; i++) {
    const a = source.root.attributes.item(i)!
    if (
      !['xmlns', 'viewBox', 'width', 'height', 'preserveAspectRatio'].includes(
        a.name,
      )
    )
      inner.setAttribute(a.name, a.value)
  }
  for (let c = source.root.firstChild; c; c = c.nextSibling)
    inner.appendChild(doc.importNode(c, true))
  function rename(el: Element) {
    for (let i = 0; i < el.attributes.length; i++) {
      const a = el.attributes.item(i)!
      if (a.name === 'id') el.setAttribute(a.name, prefix + a.value)
      else if (a.value.includes('url('))
        el.setAttribute(
          a.name,
          a.value.replace(
            /url\(#([^()]+)\)/g,
            (_m, id) => 'url(#' + prefix + id + ')',
          ),
        )
      else if (['aria-labelledby', 'aria-describedby'].includes(a.name))
        el.setAttribute(
          a.name,
          a.value
            .trim()
            .split(/\s+/)
            .map((id) => prefix + id)
            .join(' '),
        )
    }
    for (let child = el.firstChild; child; child = child.nextSibling)
      if (child.nodeType === 1) rename(child as Element)
  }
  rename(inner)
  const parent = link.parentGroup ? host.byId.get(link.parentGroup) : host.root
  if (!parent || (link.parentGroup && parent.localName !== 'g'))
    throw Error('Missing placement group')
  for (
    let n: Element | null = parent;
    n && n !== host.root;
    n = n.parentNode as Element | null
  ) {
    if (n.localName !== 'g') throw Error('Expected a visible placement group')
  }
  if (previous) parent.replaceChild(group, previous)
  else parent.appendChild(group)
}

export function reviseInstance(
  data: Project,
  links: CatalogLink[],
  action: CatalogAction,
  load: (ref: Reference) => CatalogEntry,
  masters: { asset: string }[],
) {
  const { instance } = action
  const existing = links.find((l) => l.instance === instance)
  if (action.action === 'place' && existing)
    throw Error('Instance already linked')
  if (action.action !== 'place' && !existing)
    throw Error('No linked instance ' + instance)
  if (action.action === 'detach') {
    links.splice(links.indexOf(existing!), 1)
    return { instance, asset: existing!.asset, detached: true }
  }
  if (action.action === 'place' && 'shots' in data) {
    const shared = data.shots.find((s) => s.id === action.shot)?.project
    if (masters.some((m) => m.asset === shared))
      throw Error('Cannot fork a linked VectorCraft master')
  }
  const link = action.action === 'place' ? createLink(data, action) : existing!
  const { asset } = link
  if (masters.some((m) => m.asset === asset))
    throw Error('Cannot replace artwork in a linked VectorCraft master')
  if (
    link.parentGroup &&
    links.some(
      (l) =>
        l.asset === asset &&
        (link.parentGroup === l.instance ||
          link.parentGroup!.startsWith(l.instance + '--')),
    )
  )
    throw Error('Detach the parent instance before nesting artwork')
  const project = projects(data)[asset]
  if (project?.asset.kind !== 'svg') throw Error('Choose an SVG asset')
  const art = load(action.art)
  if (art.kind !== 'svg') throw Error('Expected SVG artwork')
  const before = existing ? load(existing.art) : undefined
  if (before && before.kind !== 'svg') throw Error('Invalid linked artwork')
  if (before) checkUpgrade(before, art)
  const previousMaterial = existing?.material
  const oldMotion = existing?.motion
  const from = existing?.art
  link.art = action.art
  if (action.material) link.material = action.material
  if (action.motion) link.motion = action.motion
  const source = inspectSvg(art.source)
  const prefix = instance + '--'
  const paints = new Map<string, string>()
  if (link.material) {
    const material = load(link.material)
    if (material.kind !== 'material') throw Error('Expected material')
    for (const { slot, fill } of material.source) {
      const entries = art.palette.filter((p) => p.slot === slot)
      if (!entries.length) throw Error('Unknown material slot ' + slot)
      for (const entry of entries) paints.set(entry.target, fill)
    }
  }
  for (const { target, fill } of link.overrides) paints.set(target, fill)
  const editable = new Set(
    source.bindings.filter((b) => b.editable).map((b) => b.id),
  )
  for (const [id, fill] of paints) {
    if (!editable.has(id)) throw Error('Cannot preserve local paint on ' + id)
    source.byId.get(id)!.setAttribute('fill', fill)
  }
  const host = inspectSvg(project.asset.source)
  const oldHash = digest(project.asset.source)
  mount(host, source, link, art, !!existing)
  const svg = host.serialize()
  project.asset.source = svg
  project.source = { kind: 'svg', text: svg }
  const anchors = (project.asset.anchors ??= {})
  for (const { target, x, y } of art.anchors)
    anchors[prefix + target] = { kind: 'box', x, y }
  if (link.motion) {
    const motion = load(link.motion)
    if (motion.kind !== 'motion') throw Error('Expected motion recipe')
    for (const id of motion.rig)
      if (!art.rig.includes(id)) throw Error('Missing motion binding ' + id)
    if (oldMotion && oldMotion.hash !== link.motion.hash)
      throw Error('Motion recipe is pinned. Detach to change it')
    if (!oldMotion) {
      const recipe = parseMotion(motion.source)
      project.motion.previewDuration = Math.max(
        project.motion.previewDuration,
        recipe.previewDuration,
      )
      for (const track of recipe.tracks) {
        track.id = prefix + track.id
        track.target = prefix + track.target
        if (track.pivot && 'target' in track.pivot && track.pivot.target)
          track.pivot.target = prefix + track.pivot.target
        project.motion.tracks.push(track)
      }
    }
  }
  if (!existing) links.push(link)
  const old = before
    ? inspectSvg(before.source).byId
    : new Map<string, Element>()
  const next = inspectSvg(art.source).byId
  return {
    instance,
    asset,
    from,
    to: link.art,
    material: link.material,
    motion: link.motion,
    previousMaterial,
    before: oldHash,
    after: digest(svg),
    added: [...next.keys()].filter((k) => !old.has(k)),
    removed: [...old.keys()].filter((k) => !next.has(k)),
    changed: [...next.keys()].filter(
      (k) => old.has(k) && old.get(k)!.toString() !== next.get(k)!.toString(),
    ),
    bounds: art.bounds,
    previousBounds: before?.bounds,
    anchors: art.anchors,
    previousAnchors: before?.anchors,
    preserved: link.overrides.map((o) => prefix + o.target),
  }
}
