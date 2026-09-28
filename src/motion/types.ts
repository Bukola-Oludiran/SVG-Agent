/** Serializable authoring contracts. Seconds, degrees, and upward-positive screen pixels. */
export type Property =
  | 'x'
  | 'y'
  | 'rotation'
  | 'scaleX'
  | 'scaleY'
  | 'opacity'
  | 'angle'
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
  id: string
  target: string
  property: Property
  keys: Keyframe[]
  pivot?: Pivot
  delay?: number
  repeat?: boolean
  repeatDelay?: number
  timeEase?: string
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
}
export interface MotionSpec {
  version: 1
  seed: number
  previewDuration: number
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
