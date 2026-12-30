/** Commands shared by the animate and direct skills. All paths belong to the caller. */
import { readFileSync, writeFileSync } from 'node:fs'
import { lesson, lessons, performanceClock } from '../src/motion/acting/performance.ts'

const help = [
  'twelve guide [number]          Read the selected rules and review cues',
  'twelve plan BEATS.json NEW.json  Protect the cues and export one actor clock',
  'Each beat sheet has fps, frames, keys, fast and waits. Use zero-based frames.',
  'OpenToonz reads the one-based rows from NEW.json.',
].join('\n')

const [command, a, b, ...extra] = process.argv.slice(2)
const show = (data: unknown) => console.log(JSON.stringify(data, null, 2))
if (!command || command === '--help') {
  console.log(help)
} else if (command === 'guide' && b === undefined) {
  show(a === undefined ? lessons.map(item => lesson(item.id)) : lesson(Number(a)))
} else if (command === 'plan' && a && b && !extra.length) {
  const clock = performanceClock(JSON.parse(readFileSync(a, 'utf8')))
  writeFileSync(b, JSON.stringify(clock, null, 2) + '\n', { flag: 'wx' })
  show({ file: b, frames: clock.frames, keys: clock.keys.length, held: clock.holds.length })
} else {
  throw Error(help)
}
