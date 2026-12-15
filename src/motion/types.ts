/** Serializable authoring contracts. Seconds, degrees, and upward-positive screen pixels. */
export type Property =
  | 'x'
  | 'y'
  | 'rotation'
  | 'scaleX'
  | 'scaleY'
  | 'opacity'
  | 'angle'
  /** Absolute on/off (>= 0.5 shows), stepped. Reveals parts authored hidden (opacity 0) at rest. */
  | 'visible'
  /** Stepped SVG root group order. Higher values paint in front. */
  | 'paintOrder'
  | 'projectionFrame'
export type Pivot =
  | { kind: 'box'; x: number; y: number; target?: string }
  | { kind: 'joint'; target: string }
  | { kind: 'root' }
  | { kind: 'point'; x: number; y: number; space: 'document' | 'normalized' }
export interface Keyframe {
  time: number
  value: number
  ease?: string
}
export interface PropertyTrack {
  /** Positive area ratios for an intentionally foreshortened surface. */
  projection?: {
    reason: 'wing-fold' | 'foreshortening'
    min: number
    max: number
  }
  angleLimit?: number
  id: string
  target: string
  property: Property
  keys: Keyframe[]
  pivot?: Pivot
  delay?: number
  repeat?: boolean
  repeatDelay?: number
  timeEase?: string
  /** Poses per second for this track (12 = "on twos" at 24 fps); 0 = smooth. Overrides the document. */
  steps?: number
  /** Drive the partner scale axis as 1/value so the part keeps its area (squash & stretch). */
  preserveVolume?: boolean
}
/** A channel a `follow` preset reacts to. Several sources are summed (a chain's inherited motion). */
export interface FollowSource {
  target: string
  property: Property
}
export interface Preset {
  id: string
  target: string
  verb:
    | 'bob'
    | 'swing'
    | 'limb'
    | 'breathe'
    | 'blink'
    | 'wag'
    | 'fade'
    | 'float'
    | 'squash'
    | 'follow'
    | 'jitter'
  amount?: number
  period: number
  delay?: number
  pivot?: Pivot
  anchor?: string
  gap?: [number, number]
  closed?: number
  from?: number
  to?: number
  ease?: string
  /** `follow`/`jitter`: the property driven (follow defaults to rotation, jitter to rotation). */
  property?: Property
  /** `follow`: the parent channel(s) whose motion this part drags behind. */
  source?: FollowSource[]
  /** `follow`: spring frequency in Hz (lower = heavier, more lag). Default 2.5. */
  frequency?: number
  /** `follow`: damping ratio (lower = more overshoot and settle). Default 0.35. */
  damping?: number
  /** `follow`: output units per source unit (degrees per degree, or degrees per pixel). Default 1. */
  gain?: number
  /** `follow`: 'drag' outputs the lag relative to the moving parent (for nested parts); 'lag' outputs the lagging copy itself. */
  mode?: 'drag' | 'lag'
  /** `jitter`: new random targets per second. Default 6. */
  rate?: number
}
export interface SequenceStep {
  targets: string[]
  values: Partial<Record<Property, number>>
  duration: number
  at?: number | string
  label?: string
  ease?: string
  pivot?: Pivot
}
export interface Sequence {
  id: string
  steps: SequenceStep[]
  repeat?: boolean
  repeatDelay?: number
  delay?: number
  /** Scale channels in this sequence drive their partner axis as 1/value (squash & stretch). */
  preserveVolume?: boolean
}
export interface MotionSpec {
  version: 1
  seed: number
  previewDuration: number
  /** Poses per second for the whole document (12 = "on twos" at 24 fps). Absent/0 = smooth. */
  steps?: number
  presets: Preset[]
  tracks: PropertyTrack[]
  sequences: Sequence[]
}
export interface Diagnostic {
  code: string
  message: string
  target?: string
}
export interface Bone {
  id: string
  parent?: string
  pivot: [number, number]
  tip: [number, number]
}
export interface MeshPart {
  id: string
  parent?: string
  drawOrder: number
  rest: number[]
  uv: number[]
  indices: number[]
  texture: {
    format: 'png' | 'rawRgba'
    width: number
    height: number
    data: string
    /** Optional source-document rectangle for a cropped texture's static preview. */
    rect?: [number, number, number, number]
  }
  bones: Bone[]
  /** Authored hidden (opacity 0) at rest; rasterized visible so a `visible` track can reveal it. */
  hidden?: boolean
  skin: { indices: number[]; weights: number[]; restWeights: number[] }
  oracle?: { angles: number[]; positions: number[] }
}
export interface MeshAsset {
  kind: 'mesh'
  width: number
  height: number
  parts: MeshPart[]
  groups?: {
    id: string
    parent?: string
    bounds: [number, number, number, number]
  }[]
}
export interface SvgAsset {
  projection?: import('../spatial/set').Projection
  pathRig?: import('./path-rig').PathRig
  kind: 'svg'
  source: string
  anchors?: Record<string, Pivot>
}
export type MotionAsset = SvgAsset | MeshAsset
export interface StudioProject {
  version: 1
  source: { kind: 'svg' | 'moonxml' | 'scopper'; text: string }
  asset: MotionAsset
  motion: MotionSpec
}
export interface Sample {
  target: string
  property: Property
  value: number
  pivot?: Pivot
}
export interface PoseRenderer {
  diagnostics: Diagnostic[]
  render(samples: Sample[]): void
  restore(): void
  destroy(): void
  resize?(): void
}
export interface MotionOptions {
  /** Resolve screen displacement in a fixed viewport before outer film camera/display transforms. */
  referenceViewport?: { width: number; height: number }
  idPrefix?: string
  observeVisibility?: boolean
  respectReducedMotion?: boolean
  onTime?: (time: number) => void
}
export interface MotionController {
  readonly diagnostics: Diagnostic[]
  readonly time: number
  play(): void
  pause(): void
  seek(seconds: number): void
  /** Temporarily audition other tracks. Omit the argument to restore the source. */
  preview?(motion?: MotionSpec): void
  revert(): void
  destroy(): void
}
export const emptyMotion = (): MotionSpec => ({
  version: 1,
  seed: 1,
  previewDuration: 6,
  presets: [],
  tracks: [],
  sequences: [],
})
