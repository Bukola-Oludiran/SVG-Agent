/** Independent dense sampling of the visible upper lid. Run before releasing a retake. */
import { direct } from './direct.mts'
import { O } from './block.mts'
import { faceDrawing } from './portrait.mts'
import { span, turn, type Pt } from './pen.mts'
import { performanceClock } from '../../src/motion/acting/performance.ts'
import { cues } from './passes/09.mts'

const numbers = process.argv[2] === 'all' ? Array.from({length: 13}, (_,i) => i) : [Number(process.argv[2] ?? 12)]
const summary = []
for (const pass of numbers) {
  const { poses } = await direct(pass)
  const chart = performanceClock(cues)
  let worst = 0, inner = 1, drift = 0, contact = 0
  for (const { f, time, e, camera, legs, distance } of poses) {
    const { bridge, eyes } = faceDrawing(e, 'audit')
    const far = eyes[1]
    const y = (p: Pt) => turn(p, e.roll)[1] * O * camera[2]
    const level = Math.min(...span(256, far.upperAt).map(y))
    const delta = Math.abs(y(bridge[0]) - level)
    worst = Math.max(worst, delta)
    inner = Math.min(inner, far.u0, far.v0)
    if (!(delta < .05 && far.u0 > 0 && far.v0 > 0 && far.width > 0))
      throw Error('Check upper lid and far eye at frame '+f+' of pass '+pass)
    if (bridge.slice(1).some(([x,v],i) => x < bridge[i][0] || v <= bridge[i][1]))
      throw Error('Bridge reverses at frame '+f+' of pass '+pass)
    if (f >= 24) drift = Math.max(drift, ...legs.map(leg => leg.drift))
    if (f >= 74 && f <= 82) contact = Math.max(contact, distance)
    if (pass >= 9 && chart.source[f] !== time) throw Error('Clock changed at frame '+f)
  }
  if (poses.length !== 105 || drift > .001 || contact > .001) throw Error('Check contacts for pass '+pass)
  summary.push({ pass, frames: poses.length, maxLidErrorPx: worst,
    minHiddenLidParameter: inner, maxFootSlipPx: drift, maxContactGapPx: contact })
}
console.log(JSON.stringify(summary, null, 2))
