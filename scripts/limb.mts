// JSON in, JSON out. An unreachable target or a failed audit exits nonzero.
import { readFileSync } from 'node:fs'
import { inspectLimb, solveLimb } from '../src/characters/limb'

const [, , mode, file] = process.argv
if ((mode !== 'solve' && mode !== 'check') || !file) {
  console.error('Usage: node --import tsx scripts/limb.mts solve|check FILE.json')
  process.exitCode = 2
} else {
  try {
    const { rig, frames } = JSON.parse(readFileSync(file === '-' ? 0 : file, 'utf8'))
    if (!Array.isArray(frames) || !frames.length) throw Error('Supply an array of frames')
    if (mode === 'solve') {
      const poses = frames.map(q => ({ frame: q.frame, ...solveLimb(rig, q) }))
      const ok = poses.every(p => p.reachable)
      console.log(JSON.stringify({ ok, poses }))
      if (!ok) process.exitCode = 1
    } else {
      const result = inspectLimb(rig, frames)
      console.log(JSON.stringify(result))
      if (!result.ok) process.exitCode = 1
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 2
  }
}
