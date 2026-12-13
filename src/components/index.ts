export { expandScenery, type SceneryAction } from './scenery'
// Components — reusable parametric generators harvested from TREE3, the raw layer a Track-B
// design-intent vocabulary will compose over. Each returns Sanji IR (a Shape / Shape[]); deterministic,
// normalized y-up.

export { spiral } from './spiral'
export type { SpiralOpts } from './spiral'
export { fringe } from './fringe'
export type { FringeOpts } from './fringe'
export { sunburst } from './sunburst'
export type { SunburstOpts } from './sunburst'
export { dashedCircle } from './dashedCircle'
export type { DashedCircleOpts } from './dashedCircle'
export { processField, halftoneField, stippleField, pixelGrid } from './processFields'
export type { ProcessFieldKind, ProcessFieldOpts, ProcessFieldTone } from './processFields'
export { tornPaper } from './tornPaper'
export type { TornPaperOpts } from './tornPaper'
