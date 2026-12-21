import {gapSet,type GapResult} from './air'
import {surfaceSet,drawSurfaceInk,type MeshRecord} from './surface-ink'
import { spotSchema,scaffolds } from './ink-policy'
import type { ArcChart } from './arc-chart'
import { z } from 'zod'
import { pinName } from './keys'
import {
  type P,
  type V,
  type Pixel,
  type Frame,
  type Camera,
  type mountSchema,
  perpendicular,
  sub,
  frame,
  viewSchema,
  camera,
  add,
  mul,
  length,
  cross,
  dot,
  mean,
  norm,
  mix,
  distance2,
  positive,
  vec,
  num,
  range,
  X,
  Y,
  Z,
  rad,
} from './space'
import { face, viewport, type Face, type Tri } from './visibility'
import { hex } from '../illustration/art'

export const layers = ['gesture', 'landmarks', 'forms', 'anatomy', 'values', 'ink'] as const
export type Layer = (typeof layers)[number]
export const media = [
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
] as const
export const guideFilter = z
  .object({
    item: z.string().regex(/^[a-z][a-z0-9-]{0,31}$/),
    layers: z
      .array(z.enum(['gesture', 'forms', 'landmarks']))
      .min(1)
      .max(3)
      .optional(),
    marks: z
      .array(z.string().regex(/^[a-zA-Z][a-zA-Z0-9-]{0,95}$/))
      .min(1)
      .max(64)
      .optional(),
    repeat: z.number().int().min(1).max(128).optional(),
  })
  .strict()
const sheetId = z.string().regex(/^[a-z][a-z0-9-]{0,31}$/)
const variation = z
  .object({
    name: sheetId,
    items: z.record(sheetId, z.record(z.unknown())).optional(),
    turn: num.min(-360).max(360).optional(),
    medium: z.enum(media).optional(),
    layers: z.array(z.enum(layers)).min(1).max(6).optional(),
    mode: z.enum(['flat', 'model', 'planes']).optional(),
    weight: num.min(0.2).max(5).optional(),
  })
  .strict()
export type Variation = z.input<typeof variation>
const sharedSheet = {
  pins: z.array(pinName).max(24).default([]),
  margin: num.min(0.03).max(0.35).default(0.1),
  lines: z.boolean().default(true),
}
export const sheetSchema = z.discriminatedUnion('kind', [
  z.object({ ...sharedSheet, kind: z.enum(['draft', 'turn']) }).strict(),
  z
    .object({
      ...sharedSheet,
      kind: z.literal('compare'),
      choices: z.tuple([variation, variation, variation]),
    })
    .strict(),
])
export const setup = {
  sheet: sheetSchema.optional(),
  spot: spotSchema.optional(),
  scaffold: z.enum(scaffolds).optional(),
  details:surfaceSet.optional(),
  gaps:gapSet.optional(),
  guides: z.array(guideFilter).min(1).max(256).optional(),
  version: z.literal(1).default(1),
  size: z.number().int().min(64).max(4096).default(1200),
  camera: viewSchema.default({}),
  layers: z.array(z.enum(layers)).min(1).max(6).default(['ink']),
  medium: z.enum(media).default('digital'),
  paper: z.union([hex, z.literal('none')]).optional(),
  ink: hex.optional(),
  accent: hex.optional(),
  weight: num.min(0.2).max(5).default(1),
  light: z
    .object({
      direction: vec.default([-0.55, 1, 0.6]),
      floor: num.optional(),
      mode: z.enum(['flat', 'planes', 'model']).default('model'),
      contrast: num.min(0).max(1).default(0.68),
    })
    .strict()
    .default({}),
}
const boardSchema = z.object(setup)
export type Settings = z.infer<typeof boardSchema>
export type Pen =
  | 'line'
  | 'thin'
  | 'rim'
  | 'crease'
  | 'accent'
  | 'light'
  | 'axis'
  | 'bone'
  | 'muscle'
  | 'under'
  | 'ghost'
  | 'dark'
  | 'shine'
export interface Mark {
  id: string
  owner: string
  layer: Layer
  pen: Pen
  weight: number
  load?: number[]
  bias: number
  ignore?: string
  inside?: { host: string | ReadonlySet<string>; weight: number; envelope?: boolean }
  space?: Pixel[]
  page?: P[]
  fill?: string
  pigment?: string
}
export interface Surface {
  chart?: ArcChart
  color?: string
  band?: (i: number, j: number) => string | undefined
  smooth?: boolean
  contact?: boolean
  inkFill?: string
  /** Boundary and silhouette treatment. Pass false to use only hand-selected edges. */
  pen?: Pen | false
  weight?: number
  /** Line weight on folds with more of the same surface behind them. */
  insideWeight?: number
  /** Use the underlying mass to distinguish a visible overlap from a silhouette. */
  underlying?: string | readonly string[]
  /** Include other surfaces belonging to the same figure across child frames. */
  related?: readonly string[]
  /** Treat coincident folds as an outer rim if one side is empty. */
  envelope?:boolean
  /** Draw seams where the angle between adjacent facets exceeds this threshold. */
  crease?: number
  seams?: boolean
  cap?: boolean
  loop?: boolean
  wrap?: boolean
  omit?: (i: number, j: number) => boolean
}
export interface Stroke {
  load?: number[]
  pen?: Pen
  layer?: Layer
  weight?: number
  /** Lift in local units prevents a mark drawn on a skin from disappearing in it. */
  lift?: number
  through?: boolean
  pigment?: string
  ignore?: string
}
export interface ItemPose {
  id: string
  at: V
  rotate: V
  scale: number
  mount?: z.infer<typeof mountSchema>
}
export type StudyReport = {
  sheet?: import('./sheets').SheetInfo
  /** Visible group ids by item and pass. A fully hidden part has no groups. */
  groups: Record<string, Partial<Record<Layer, string>>>
  checks: import('./checks').CheckResult[]
  gaps?: GapResult[]
  evidence: import('./review').Evidence[]
  unrepresented: string[]
  camera: Settings['camera']
  controls: Record<string, Record<string, unknown>>
  warnings: string[]
  counts: { faces: number; strokes: number; paths: number; hidden: number; clipped: number }
}
export type LimbSection = { v: number; center: V; radius: number; across?: V }
export class Board {
  /** Cross sections of limbs available to later bound drapery. */
  readonly limbs = new Map<string, LimbSection[]>()
  /** Fitted sleeves that continue a shirt across the armpit. */
  readonly sleeves = new Map<string, string>()
  readonly cam: Camera
  readonly faces: Face[] = []
  /** Visible area of selected paint after clipping, before strokes. */
  readonly areaMeters=new Map<string,{owner:string;key:string;px2:number;lo:P;hi:P}>()
  readonly meters: { owner: string; key: string; px2: number }[] = []
  readonly marks: Mark[] = []
  readonly attachments = new Map<string, Map<string, Frame>>()
  readonly report: StudyReport
  readonly meshes=new Map<string,number>()
  private cost = 0
  constructor(
    readonly options: Settings,
    readonly capture?: V[],
    readonly wire?: V[][],
    readonly onMesh?:(m:MeshRecord)=>void,
    // Reserve one tier for an articulated portrait and another for a
    // layered costume or an attached cast. The total work cap still applies.
    readonly faceLimit:85000|128000|160000=85000,
  ) {
    this.cam = camera(options.camera)
    this.report = {
      groups: Object.create(null),
      checks: [],
      evidence: [],
      unrepresented: [],
      camera: options.camera,
      controls: Object.create(null),
      warnings: [],
      counts: { faces: 0, strokes: 0, paths: 0, hidden: 0, clipped: 0 },
    }
    if (new Set(options.layers).size !== options.layers.length) throw Error('Choose each drawing layer once')
    norm(options.light.direction)
    if (this.cam.curved)
      this.warn(
        'Curvilinear view uses sampled arcs and faceted visibility. Use a rectilinear view to measure conics.',
      )
  }
  want(layer: Layer) {
    return this.options.layers.includes(layer)
  }
  warn(message: string) {
    if (!this.report.warnings.includes(message) && this.report.warnings.length < 64)
      this.report.warnings.push(message)
  }
  spend(amount: number) {
    this.cost += amount
    if (this.cost > 550000 || this.marks.length > 50000 || this.faces.length > this.faceLimit)
      throw Error('Construction too complex. Reduce sections or split the studies.')
  }
  part(item: ItemPose) {
    if (Object.hasOwn(this.report.controls, item.id)) throw Error('Repeated construction id ' + item.id)
    this.report.controls[item.id] = Object.create(null)
    this.attachments.set(item.id, new Map())
    const root = frame(item.at, item.rotate, item.scale)
    let placement: Frame = root
    if (item.mount) {
      const { item: owner, pin, toward, reference } = item.mount
      const family = this.attachments.get(owner),
        base = family?.get(pin)
      if (!base) throw Error('Place the parent before its attachment. Missing pin ' + owner + '/' + pin)
      let axis = base
      if (toward) {
        const second = family?.get(toward)
        if (!second) throw Error('Unknown direction pin ' + owner + '/' + toward)
        const y = norm(sub(second.at, base.at)),
          z = perpendicular(y, base.vector(reference)),
          x = cross(y, z)
        axis = { ...base, ...basis(base.at, mul(x, base.scale), mul(y, base.scale), mul(z, base.scale)) }
      }
      if (root.scale * axis.scale < 0.00001 || root.scale * axis.scale > 1000)
        throw Error('Combined attachment scale outside the drawing range')
      placement = {
        at: axis.point(root.at),
        scale: root.scale * axis.scale,
        point: (q) => axis.point(root.point(q)),
        vector: (q) => axis.vector(root.vector(q)),
      }
      this.report.controls[item.id]!.mount = {
        item: owner,
        pin,
        toward,
        at: placement.at,
        scale: placement.scale,
      }
    }
    const p = new Part(this, item.id, placement)
    this.attachments.get(item.id)!.set('origin', placement)
    return p
  }
}
export class Part {
  readonly cam: Camera
  readonly world: Frame['point']
  readonly vector: Frame['vector']
  readonly size: number
  readonly plot: (p: V) => P
  readonly project: (p: V) => Pixel
  constructor(
    readonly board: Board,
    readonly owner: string,
    readonly frame: Frame,
    readonly prefix = '',
  ) {
    this.cam = board.cam
    this.size = frame.scale
    this.world = frame.point
    this.vector = frame.vector
    this.project = (p: V) => this.cam.project(this.world(p))
    this.plot = (p: V) => this.project(p).p
  }
  child(id: string, at: V, rotate: V = [0, 0, 0], scale = 1) {
    const local = frame(at, rotate, scale)
    return this.derived(id, local.point, local.vector, scale)
  }
  derived(id: string, point: (p: V) => V, vector: (p: V) => V, scale = 1) {
    return new Part(
      this.board,
      this.owner,
      {
        at: this.world(point([0, 0, 0])),
        point: (p) => this.world(point(p)),
        vector: (p) => this.vector(vector(p)),
        scale: this.size * scale,
      },
      this.prefix + id + '-',
    )
  }
  /** Convert a point expressed at an earlier pin into this part's local
   * coordinates. Both frames can include a uniform scale and a rotation. */
  resolvePin(pin: string, offset: V, purpose: string): V {
    const [owner, key] = pin.split('/')
    const target = this.board.attachments.get(owner!)?.get(key!)
    if (!target || owner === this.owner)
      throw Error(purpose + ' needs a pin on an earlier item. Missing ' + pin)
    const delta = sub(target.point(offset), this.frame.at)
    return [X, Y, Z].map((axis) => dot(delta, this.vector(axis)) / (this.size * this.size)) as V
  }
  want(layer: Layer) {
    return this.board.want(layer)
  }
  warn(s: string) {
    this.board.warn(this.owner + ': ' + s)
  }
  trackVisible(id:string){
    const key=this.prefix+id
    this.board.areaMeters.set(this.owner+'-'+key,{owner:this.owner,key:key+'-visible',px2:0,lo:[1,1],hi:[-1,-1]})
  }
  measure(key: string, value: unknown) {
    this.board.report.controls[this.owner]![this.prefix + key] = value
  }
  pin(key: string, p: V) {
    const at = this.world(p),
      projected = this.cam.project(at),
      v = this.vector
    this.board.attachments
      .get(this.owner)!
      .set(this.prefix + key, { at, scale: this.size, point: (q) => add(at, v(q)), vector: v })
    this.measure(key, { world: at, page: projected.p, depth: projected.depth })
  }
  /** Name a right-handed frame on a curved object. A mounted item uses +Z
   * as the surface normal and +X as its longitudinal tangent. */
  socket(key: string, point: V, tangent: V, normal: V) {
    if (this.board.attachments.get(this.owner)!.has(this.prefix + key)) throw Error('Repeated pin ' + key)
    const z = norm(normal),
      x = perpendicular(z, tangent),
      y = cross(z, x)
    const at = this.world(point),
      X = this.vector(x),
      Y = this.vector(y),
      Z = this.vector(z)
    this.board.attachments
      .get(this.owner)!
      .set(this.prefix + key, { ...basis(at, X, Y, Z), at, scale: this.size })
    this.measure(key, {
      world: at,
      page: this.plot(point),
      depth: this.project(point).depth,
      normal: norm(Z),
      tangent: norm(X),
    })
  }
  private mark(id: string, o: Stroke): Mark {
    return {
      id: this.prefix + id,
      owner: this.owner,
      pigment: o.pigment,
      load: o.load,
      pen: o.pen ?? 'line',
      layer: o.layer ?? 'ink',
      weight: o.weight ?? 1,
      bias: Math.max(0.00002, (o.lift ?? 0.0002) * this.size),
      ignore: o.ignore ? this.owner + '-' + this.prefix + o.ignore : undefined,
    }
  }
  page(id: string, ps: P[], o: Stroke = {}, fill?: string) {
    if (!this.want(o.layer ?? 'ink') || ps.length < 2) return
    this.board.spend(ps.length)
    this.board.marks.push({ ...this.mark(id, o), page: ps, fill })
  }
  ray(id: string, a: P, b: P, layer: Layer = 'landmarks', pen: Pen = 'under') {
    this.page(id, viewport(a, b, true), { layer, pen })
  }
  dot(id: string, p: P, layer: Layer = 'landmarks', pen: Pen = 'bone', r = 0.006) {
    this.page(
      id,
      range(13, (i) => [p[0] + r * Math.cos((i * Math.PI) / 6), p[1] + r * Math.sin((i * Math.PI) / 6)]),
      { layer, pen },
      'pen',
    )
  }
  line(id: string, ps: V[], o: Stroke = {}) {
    const layer = o.layer ?? 'ink'
    if (!this.want(layer) || ps.length < 2) return
    this.board.spend(ps.length)
    const vs = ps.map(this.world)
    this.board.wire?.push(vs)
    if (this.board.capture) for (const v of vs) this.board.capture.push(v)
    const pixels: Pixel[] = []
    for (let i = 0; i < vs.length; i++) {
      const end = vs[i]!,
        q = this.cam.project(end)
      if (i && this.cam.curved) {
        const a = vs[i - 1]!,
          p = pixels[pixels.length - 1]!
        const n = Math.min(48, Math.ceil(distance2(p.p, q.p) * 18))
        this.board.spend(n)
        for (let j = 1; j < n; j++) pixels.push(this.cam.project(mix(a, end, j / n)))
      }
      pixels.push(q)
    }
    const mark = this.mark(id, o)
    if (o.through ?? (layer !== 'ink' && layer !== 'values')) mark.page = pixels.map((a) => a.p)
    else mark.space = pixels
    this.board.marks.push(mark)
  }
  guide(id: string, ps: V[], layer: Layer = 'forms', pen: Pen = 'under', weight = 1) {
    this.line(id, ps, { layer, pen, weight, through: true })
  }
  /** Triangles indexed into a shared list. Every silhouette edge comes from two
   * oppositely facing facets or the boundary of an open skin. Join before inking. */
  mesh(id: string, vs: V[], indices: number[][], o: Surface = {}, cols = 0) {
    if (!this.want('values') && !this.want('ink') && !this.want('anatomy')) return
    this.board.spend(vs.length + indices.length)
    const world = vs.map(this.world),
      pixels = world.map(this.cam.project)
    if (this.board.capture) {
      for (const v of world) this.board.capture.push(v)
      return
    }
    const stem = this.owner + '-' + this.prefix
    const key = stem + id
    const host = o.related?new Set([key,...o.related.map(q=>this.owner+'-'+q)]):!o.underlying ? key : typeof o.underlying==='string' ? stem+o.underlying
       : new Set(o.underlying.map(name=>stem+name))
    type Edge = {
      i: number
      j: number
      front: boolean
      normal: V
      count: number
      fold: boolean
      seam: boolean
    }
    const edges = new Map<number, Edge>()
    const threshold = Math.cos((o.crease ?? 180) * rad)
    const curved = this.cam.curved
    const smooth = o.smooth !== false && ((this.want('values') && this.board.options.light.mode === 'model') ||
        (!!this.board.options.spot && this.want('ink')))
    const normals: V[][] = vs.map(() => [])
    const normalsFor: { face: Face; index: number[] }[] = []
    // An equidistant lens bows the edges of a planar face. Split long
    // projected edges on both neighbors until their depth and shape agree
    // to drawing precision. One midpoint per shared model-space edge.
    let triangles = indices.flatMap((poly) =>
      poly.length === 3 ? [poly] : range(poly.length - 2, (k) => [poly[0]!, poly[k + 1]!, poly[k + 2]!]),
    )
    if(this.board.onMesh||this.board.options.details?.length){
      const index=this.board.meshes.get(key)??0
      this.board.meshes.set(key,index+1)
      const record={part:this,key,index,vertices:vs,triangles}
      this.board.onMesh?.(record)
      if(this.board.options.details?.length)drawSurfaceInk(record,this.board.options.details)
    }
    const bands = new Map<number[], string>()
    if (cols && o.band)
      for (const f of triangles) {
        const index = f[0]!,
          color = o.band(Math.floor(index / cols), index % cols)
        if (color) bands.set(f, color)
      }
    if (curved) {
      const output: number[][] = [],
        midpoints = new Map<number, number>()
      const split = (a: number, b: number, c: number, level: number, paint?: string) => {
        const pa = pixels[a]!.p,
          pb = pixels[b]!.p,
          pc = pixels[c]!.p
        const u = distance2(pa, pb),
          v = distance2(pb, pc),
          w = distance2(pc, pa)
        if (level >= 12 || Math.max(u, v, w) < 0.095) {
          const face = [a, b, c]
          if (paint) bands.set(face, paint)
          output.push(face)
          return
        }
        if (v > u && v >= w) {
          ;[a, b, c] = [b, c, a]
        } else if (w > u && w > v) {
          ;[a, b, c] = [c, a, b]
        }
        const key = Math.min(a, b) * 1000000 + Math.max(a, b)
        let m = midpoints.get(key)
        if (m == null) {
          this.board.spend(3)
          m = world.length
          midpoints.set(key, m)
          o.chart?.split(m, a, b, 0.5)
          const q = mix(world[a]!, world[b]!)
          world.push(q)
          pixels.push(this.cam.project(q))
          normals.push([])
        }
        if (output.length + this.board.faces.length > this.board.faceLimit) throw Error('Reduce the detail in the wide view')
        split(a, m, c, level + 1, paint)
        split(m, b, c, level + 1, paint)
      }
      for (const f of triangles) split(f[0]!, f[1]!, f[2]!, 0, bands.get(f))
      triangles = output
    }
    // A warped quad can turn past the silhouette between opposite corners.
    // Count its internal diagonal as a candidate when the two facets change facing.
    for (const poly of triangles) {
      if (poly.length < 3) continue
      const a = poly[0]!
      let normal: V | undefined,
        front = false
      for (let k = 2; k < poly.length; k++) {
        const b = poly[k - 1]!,
          c = poly[k]!,
          tri: Tri = [pixels[a]!, pixels[b]!, pixels[c]!]
        const f = face(
          this.cam,
          world[a]!,
          world[b]!,
          world[c]!,
          tri,
          this.owner,
          key,
          bands.get(poly) ?? o.color ?? '#c9c7bc',
        )
        if (!f) continue
        o.chart?.facet(f, a, b, c)
        f.contact = o.contact
        f.inkFill = o.inkFill
        if (this.board.faces.length >= this.board.faceLimit)
          throw Error('Too many projected faces. Reduce the section counts.')
        this.board.faces.push(f)
        if (smooth) {
          const index = [a, b, c]
          for (const vertex of index) normals[vertex]!.push(f.normal)
          normalsFor.push({ face: f, index })
        }
        if (!normal) {
          normal = f.normal
          front = f.area > 0
        }
      }
      if (!normal || o.pen === false || !this.want('ink')) continue
      for (let k = 0; k < poly.length; k++) {
        const i = poly[k]!,
          j = poly[(k + 1) % poly.length]!
        const hash = Math.min(i, j) * world.length + Math.max(i, j)
        const edge = edges.get(hash)
        if (!edge) edges.set(hash, { i, j, front, normal, count: 1, fold: false, seam: false })
        else {
          edge.count++
          edge.fold = front !== edge.front
          edge.seam = !!o.seams || dot(normal, edge.normal) < threshold
        }
      }
    }
    // Keep corners sharp. Only adjacent normals on this side of a crease
    // contribute to the shared vertex, including at the contour.
    for (const { face: f, index } of normalsFor) {
      f.normals = index.map((i) =>
        norm(mean(normals[i]!.filter((n) => dot(f.normal, n) > Math.max(0.58, threshold - 1e-9)))),
      )
    }
    for (const rim of [true, false]) {
      const adjacency = new Map<number, Set<number>>()
      function insert(i: number, j: number) {
        if (!adjacency.has(i)) adjacency.set(i, new Set())
        adjacency.get(i)!.add(j)
      }
      for (const { i, j, count, fold, seam } of edges.values()) {
        if (!(rim ? count === 1 || fold : !fold && count > 1 && seam)) continue
        insert(i, j)
        insert(j, i)
      }
      function walk(i: number) {
        const chain: number[] = [i]
        for (;;) {
          const next = adjacency.get(i)!
          if (!next.size || (chain.length > 1 && next.size > 1)) break
          const j = next.values().next().value!
          next.delete(j)
          adjacency.get(j)!.delete(i)
          chain.push(j)
          i = j
        }
        return chain
      }
      const send = (chain: number[]) => {
        if (chain.length < 2) return
        const opts: Stroke = {
          pen: rim ? o.pen || 'rim' : 'crease',
          weight: o.weight,
          lift: curved ? 0.008 : 0.00015,
        }
        this.board.spend(chain.length)
        this.board.wire?.push(chain.map((i) => world[i]!))
        this.board.marks.push({
          ...this.mark(id + (rim ? '-edge' : '-fold'), opts),
          inside: rim && o.insideWeight !== undefined ? { host, weight: o.insideWeight, envelope:o.envelope } : undefined,
          space: chain.map((i) => pixels[i]!),
        })
      }
      for (const [i, ns] of adjacency) if (ns.size !== 2) while (ns.size) send(walk(i))
      for (const [i, ns] of adjacency) if (ns.size) send(walk(i))
    }
  }
  /** skin[i][j] is station i, point j. wrap closes around a section.
   * loop closes the run of stations, e.g. the tire of a wheel. */
  skin(id: string, skin: V[][], o: Surface = {}) {
    const m = skin.length,
      n = skin[0]?.length ?? 0,
      wrap = o.wrap ?? true
    if (m < 2 || n < 2 || skin.some((row) => row.length !== n)) throw Error('Skin needs equal section sizes')
    const vs = skin.flat(),
      ix = (i: number, j: number) => (i % m) * n + (j % n),
      indices: number[][] = []
    for (let i = 0; i < (o.loop ? m : m - 1); i++)
      for (let j = 0; j < (wrap ? n : n - 1); j++) {
        if (!o.omit?.(i, j)) indices.push([ix(i, j), ix(i, j + 1), ix(i + 1, j + 1), ix(i + 1, j)])
      }
    if (wrap && !o.loop && (o.cap ?? true)) {
      for (const i of [0, m - 1]) {
        const mid = vs.push(mean(skin[i]!)) - 1
        for (let j = 0; j < n; j++) {
          const tri = [mid, ix(i, j), ix(i, j + 1)]
          indices.push(i ? tri : tri.reverse())
        }
      }
    }
    this.mesh(id, vs, indices, o, n)
  }
}
export function basis(origin: V, x: V, y: V, z: V) {
  return {
    point: ([a, b, c]: V) => add(add(add(origin, x, a), y, b), z, c),
    vector: ([a, b, c]: V) => add(add(mul(x, a), y, b), z, c),
  }
}
export function align(p: Part, id: string, origin: V, axis: V, hint: V = Y, scale = 1) {
  const y = norm(axis)
  const a = cross(y, hint)
  const x = norm(length(a) > 1e-7 ? a : cross(y, Math.abs(y[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0]))
  const b = basis(origin, mul(x, scale), mul(y, scale), mul(cross(x, y), scale))
  return p.derived(id, b.point, b.vector, scale)
}
export function pageTrail(ps: P[]) {
  const runs: P[][] = []
  for (let i = 1; i < ps.length; i++) {
    const [a, b] = viewport(ps[i - 1]!, ps[i]!)
    if (!a || !b || distance2(a, b) < 1e-9) continue
    const last = runs[runs.length - 1]
    if (last && distance2(last[last.length - 1]!, a) < 1e-7) last.push(b)
    else runs.push([a, b])
  }
  return runs
}
export const radiusSchema = positive.max(100)
