import { BENCH_ART_REGISTERS, getBenchArtRegister } from './art-families'

export const BENCH_ENGINE_CAPABILITY_SCHEMA_VERSION = 1 as const

export const BENCH_ENGINE_CAPABILITY_IDS = [
  'vector-geometry',
  'semantic-groups',
  'structured-paths',
  'symmetry-patterns',
  'boolean-offset',
  'isometric-extrusion',
  'vector-gradients',
  'material-lighting',
  'shadows-relief',
  'masks-clips',
  'seeded-jitter',
  'paper-texture',
  'outline-typography',
  'text-path-warp',
  'constraint-grids',
  'animation',
  'raster-vectorization',
  'layered-ink-plates',
  'registration-offset',
  'technical-callouts',
  'contour-hierarchy',
  'character-silhouette',
  'ornamental-frames',
  'botanical-curves',
  'sensor-overlays',
  'halftone-field',
  'density-stipple',
  'pixel-grid',
  'governed-raster-fragments',
  'torn-paper-edge',
  'crop-safe-region',
  'non-square-canvas',
] as const

export type BenchEngineCapabilityId = (typeof BENCH_ENGINE_CAPABILITY_IDS)[number]
export type BenchEngineCapabilityStatus = 'native' | 'composable' | 'missing'

export interface BenchEngineCapability {
  id: BenchEngineCapabilityId
  version: string
  status: BenchEngineCapabilityStatus
  description: string
  evidence: readonly string[]
}

export interface BenchRegisterCapabilityRequirement {
  registerId: string
  required: readonly BenchEngineCapabilityId[]
  fallback?: string
}

export interface BenchRegisterReadiness {
  schemaVersion: typeof BENCH_ENGINE_CAPABILITY_SCHEMA_VERSION
  registerId: string
  ready: boolean
  native: readonly BenchEngineCapabilityId[]
  composable: readonly BenchEngineCapabilityId[]
  missing: readonly BenchEngineCapabilityId[]
  fallback?: string
}

function capability(
  id: BenchEngineCapabilityId,
  status: BenchEngineCapabilityStatus,
  description: string,
  evidence: readonly string[],
): BenchEngineCapability {
  return Object.freeze({ id, version: '1.0.0', status, description, evidence: Object.freeze([...evidence]) })
}

/**
 * Auditable facts about the current MoonXML/IR engine. `composable` means the capability can be
 * produced with governed existing primitives, not merely requested in prose. `missing` capabilities
 * fail closed before an illustration model receives authoring tools.
 */
export const BENCH_ENGINE_CAPABILITIES: readonly BenchEngineCapability[] = Object.freeze([
  capability('vector-geometry', 'native', 'Rect, circle, ellipse, line, polyline, polygon, and path primitives.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('semantic-groups', 'native', 'Named, nested, transformable groups preserve editable layer structure.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('structured-paths', 'native', 'Typed path commands compile deterministically to SVG path data.', ['src/ir/types.ts', 'src/compile/path.ts']),
  capability('symmetry-patterns', 'native', 'Rotational/reflection symmetry and wallpaper groups generate repeated geometry.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('boolean-offset', 'native', 'Boolean and offset nodes operate on flattened vector rings.', ['src/compile/booleans.ts', 'src/geometry/stroke.ts']),
  capability('isometric-extrusion', 'native', 'Extrusion nodes provide governed volumetric vector construction.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('vector-gradients', 'native', 'Linear, radial, and conic gradient definitions are supported.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('material-lighting', 'native', 'Material presets and global lighting produce coherent physical surfaces.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('shadows-relief', 'native', 'Drop/inner shadows, blur, bevel, and lighting definitions provide relief.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('masks-clips', 'native', 'Clip paths and masks bound effects and compositions.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('seeded-jitter', 'native', 'Authored jitter is deterministic for a declared seed.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('paper-texture', 'native', 'Pencil/paper texture is exposed as a governed definition.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('outline-typography', 'native', 'Vendored fonts lower text into editable deterministic path geometry.', ['src/type/glyphs.ts', 'src/type/fonts/manifest.ts']),
  capability('text-path-warp', 'native', 'Outlined type supports paths, vertical setting, and envelope warps.', ['src/type/glyphs.ts']),
  capability('constraint-grids', 'native', 'Alignment, distribution, snapping, concentric, and golden-ratio constraints are resolved.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('animation', 'native', 'Bounded SVG animation and reduced-motion output are supported.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('raster-vectorization', 'native', 'Raster sources can be traced into governed vector geometry.', ['src/vectorize/raster-trace.ts']),
  capability('layered-ink-plates', 'composable', 'Named groups, masks, and flat fills form independently printable ink plates.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('registration-offset', 'composable', 'A bounded transform on a named plate provides deliberate misregistration.', ['src/ir/types.ts']),
  capability('technical-callouts', 'composable', 'Lines, arrow geometry, outlined labels, and constraints form attached callouts.', ['src/ir/types.ts', 'src/type/glyphs.ts']),
  capability('contour-hierarchy', 'composable', 'Named paths with bounded stroke weights produce outer/detail contour hierarchy.', ['src/ir/types.ts']),
  capability('character-silhouette', 'composable', 'Structured paths and semantic groups support pose-first character masses.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('ornamental-frames', 'composable', 'Symmetry, offsets, paths, and clipping construct bounded ornamental frames.', ['src/ir/types.ts', 'src/compile/resolve.ts']),
  capability('botanical-curves', 'composable', 'Bezier paths, symmetry, and named groups construct botanical systems.', ['src/ir/types.ts', 'src/compile/path.ts']),
  capability('sensor-overlays', 'composable', 'Outlined labels, paths, grids, and masks construct semantic evidence overlays.', ['src/ir/types.ts', 'src/type/glyphs.ts']),
  capability('halftone-field', 'native', 'Bounded MoonXML halftone fields map authored or directional tone to dot area.', ['src/components/processFields.ts', 'src/ir/xml.ts']),
  capability('density-stipple', 'native', 'Bounded seeded stipple fields map authored or directional tone to dot density.', ['src/components/processFields.ts', 'src/ir/xml.ts']),
  capability('pixel-grid', 'native', 'Bounded MoonXML pixel grids lower explicit tone maps to aligned editable vector cells.', ['src/components/processFields.ts', 'src/ir/xml.ts']),
  capability('governed-raster-fragments', 'native', 'Caller-approved, digest-verified PNG slots support attributed deterministic crops with no URL fetching.', ['src/raster/governed-fragment.ts', 'src/ir/types.ts', 'src/ir/xml.ts', 'src/compile/resolve.ts']),
  capability('torn-paper-edge', 'native', 'A bounded seeded torn-paper silhouette lowers to editable polygon geometry and luminance masks.', ['src/components/tornPaper.ts', 'src/ir/xml.ts']),
  capability('crop-safe-region', 'missing', 'The document contract does not declare protected crop-safe regions.', []),
  capability('non-square-canvas', 'missing', 'The current Document canvas is square; arbitrary aspect-ratio output is not yet contractual.', []),
])

const C = {
  base: ['vector-geometry', 'semantic-groups', 'structured-paths'] as const,
  character: ['character-silhouette', 'contour-hierarchy'] as const,
  physical: ['vector-gradients', 'material-lighting', 'shadows-relief', 'masks-clips'] as const,
  technical: ['constraint-grids', 'outline-typography', 'technical-callouts'] as const,
  ornament: ['symmetry-patterns', 'boolean-offset', 'ornamental-frames'] as const,
}

function needs(...groups: readonly (readonly BenchEngineCapabilityId[])[]): readonly BenchEngineCapabilityId[] {
  return Object.freeze([...new Set(groups.flat())])
}

/** Explicit per-register construction requirements. Every catalog register must have one entry. */
export const BENCH_REGISTER_CAPABILITY_REQUIREMENTS: Readonly<Record<string, BenchRegisterCapabilityRequirement>> = Object.freeze({
  'rubber-hose': { registerId: 'rubber-hose', required: needs(C.base, C.character, ['seeded-jitter', 'paper-texture']) },
  'kawaii-mascot': { registerId: 'kawaii-mascot', required: needs(C.base, C.character, ['vector-gradients']) },
  'kidcore-toy': { registerId: 'kidcore-toy', required: needs(C.base, C.character, C.physical) },
  'lowbrow-grotesque': { registerId: 'lowbrow-grotesque', required: needs(C.base, C.character, ['paper-texture', 'seeded-jitter']) },
  risograph: { registerId: 'risograph', required: needs(C.base, ['layered-ink-plates', 'registration-offset', 'paper-texture']) },
  'pop-halftone': { registerId: 'pop-halftone', required: needs(C.base, ['contour-hierarchy', 'halftone-field']), fallback: 'Use risograph until the governed halftone field ships.' },
  monoline: { registerId: 'monoline', required: needs(C.base, ['contour-hierarchy']) },
  'pointillist-stipple': { registerId: 'pointillist-stipple', required: needs(C.base, ['density-stipple']), fallback: 'Use monoline until density-mapped stippling ships.' },
  blueprint: { registerId: 'blueprint', required: needs(C.base, C.technical, ['masks-clips']) },
  isometric: { registerId: 'isometric', required: needs(C.base, C.technical, ['isometric-extrusion']) },
  pictogram: { registerId: 'pictogram', required: needs(C.base, ['constraint-grids', 'contour-hierarchy']) },
  'surveillance-imaging': { registerId: 'surveillance-imaging', required: needs(C.base, C.technical, ['sensor-overlays', 'pixel-grid']), fallback: 'Use blueprint for evidence-led technical imagery until pixel-grid output ships.' },
  steampunk: { registerId: 'steampunk', required: needs(C.base, C.physical, ['boolean-offset', 'symmetry-patterns', 'outline-typography']) },
  dieselpunk: { registerId: 'dieselpunk', required: needs(C.base, C.physical, ['boolean-offset', 'contour-hierarchy']) },
  'rocketpunk-atomic': { registerId: 'rocketpunk-atomic', required: needs(C.base, C.physical, ['isometric-extrusion', 'symmetry-patterns']) },
  'cybernetic-apparatus': { registerId: 'cybernetic-apparatus', required: needs(C.base, C.physical, ['technical-callouts', 'animation']) },
  'neoclassical-restraint': { registerId: 'neoclassical-restraint', required: needs(C.base, C.ornament, ['outline-typography']) },
  'baroque-drama': { registerId: 'baroque-drama', required: needs(C.base, C.ornament, ['shadows-relief', 'vector-gradients']) },
  'regency-refinement': { registerId: 'regency-refinement', required: needs(C.base, C.ornament, ['outline-typography']) },
  'victorian-density': { registerId: 'victorian-density', required: needs(C.base, C.ornament, ['paper-texture', 'outline-typography']) },
  'art-nouveau': { registerId: 'art-nouveau', required: needs(C.base, C.ornament, ['botanical-curves', 'text-path-warp']) },
  biomorphic: { registerId: 'biomorphic', required: needs(C.base, ['botanical-curves', 'vector-gradients', 'masks-clips']) },
  'cottage-botanical': { registerId: 'cottage-botanical', required: needs(C.base, ['botanical-curves', 'paper-texture', 'seeded-jitter']) },
  'japandi-natural': { registerId: 'japandi-natural', required: needs(C.base, ['botanical-curves', 'paper-texture', 'constraint-grids']) },
  'pixel-art': { registerId: 'pixel-art', required: needs(C.base, ['pixel-grid']), fallback: 'Use Y2K until governed pixel construction and nearest-neighbour export ship.' },
  y2k: { registerId: 'y2k', required: needs(C.base, C.physical, ['outline-typography']) },
  synthwave: { registerId: 'synthwave', required: needs(C.base, ['vector-gradients', 'constraint-grids', 'animation']) },
  vaporwave: { registerId: 'vaporwave', required: needs(C.base, ['vector-gradients', 'masks-clips', 'outline-typography']) },
  scrapbook: { registerId: 'scrapbook', required: needs(C.base, ['governed-raster-fragments', 'torn-paper-edge']), fallback: 'Use anti-design for a vector-only counterculture composition.' },
  'mixed-media': { registerId: 'mixed-media', required: needs(C.base, ['governed-raster-fragments', 'masks-clips', 'paper-texture']), fallback: 'Use surreal assemblage for a vector-only layered composition.' },
  'anti-design': { registerId: 'anti-design', required: needs(C.base, ['outline-typography', 'constraint-grids', 'registration-offset']) },
  'surreal-assemblage': { registerId: 'surreal-assemblage', required: needs(C.base, C.physical, ['masks-clips']) },
})

const CAPABILITY_BY_ID = new Map(BENCH_ENGINE_CAPABILITIES.map((item) => [item.id, item]))

export function getBenchEngineCapability(id: BenchEngineCapabilityId): BenchEngineCapability {
  const item = CAPABILITY_BY_ID.get(id)
  if (!item) throw new Error(`Unknown Bench engine capability "${id}"`)
  return item
}

export function getBenchRegisterReadiness(registerId: string): BenchRegisterReadiness {
  getBenchArtRegister(registerId)
  const requirement = BENCH_REGISTER_CAPABILITY_REQUIREMENTS[registerId]
  if (!requirement) throw new Error(`Bench art register "${registerId}" has no engine capability contract`)
  const native: BenchEngineCapabilityId[] = []
  const composable: BenchEngineCapabilityId[] = []
  const missing: BenchEngineCapabilityId[] = []
  for (const id of requirement.required) {
    const status = getBenchEngineCapability(id).status
    if (status === 'native') native.push(id)
    else if (status === 'composable') composable.push(id)
    else missing.push(id)
  }
  return Object.freeze({
    schemaVersion: BENCH_ENGINE_CAPABILITY_SCHEMA_VERSION,
    registerId,
    ready: missing.length === 0,
    native: Object.freeze(native),
    composable: Object.freeze(composable),
    missing: Object.freeze(missing),
    ...(requirement.fallback ? { fallback: requirement.fallback } : {}),
  })
}

export function auditBenchRegisterReadiness(): readonly BenchRegisterReadiness[] {
  return Object.freeze(BENCH_ART_REGISTERS.map((item) => getBenchRegisterReadiness(item.id)))
}

export function validateBenchEngineCapabilityContract(): readonly string[] {
  const issues: string[] = []
  const catalogIds = new Set(BENCH_ART_REGISTERS.map((item) => item.id))
  for (const registerId of catalogIds) {
    const requirement = BENCH_REGISTER_CAPABILITY_REQUIREMENTS[registerId]
    if (!requirement) { issues.push(`Missing capability contract for register ${registerId}`); continue }
    if (requirement.registerId !== registerId) issues.push(`Capability contract key/register mismatch for ${registerId}`)
    if (requirement.required.length === 0) issues.push(`Register ${registerId} has no required capabilities`)
    for (const id of requirement.required) if (!CAPABILITY_BY_ID.has(id)) issues.push(`Register ${registerId} references unknown capability ${id}`)
  }
  for (const registerId of Object.keys(BENCH_REGISTER_CAPABILITY_REQUIREMENTS)) {
    if (!catalogIds.has(registerId)) issues.push(`Capability contract references unknown register ${registerId}`)
  }
  return Object.freeze(issues)
}

export function assertBenchArtRegisterReady(registerId: string): BenchRegisterReadiness {
  const readiness = getBenchRegisterReadiness(registerId)
  if (!readiness.ready) {
    const fallback = readiness.fallback ? ` ${readiness.fallback}` : ''
    throw new Error(`Bench art register "${registerId}" is not authoring-ready; missing: ${readiness.missing.join(', ')}.${fallback}`)
  }
  return readiness
}

export function compileBenchEngineCapabilityPrompt(registerId: string): string {
  const readiness = assertBenchArtRegisterReady(registerId)
  return [
    `## Engine capability commitment v${BENCH_ENGINE_CAPABILITY_SCHEMA_VERSION}`,
    `Native capabilities: ${readiness.native.join(', ')}.`,
    `Governed compositions: ${readiness.composable.join(', ') || 'none'}.`,
    'Use only these declared construction capabilities. Do not simulate or claim an unavailable process primitive.',
  ].join('\n')
}
