// A parameter sweep for the profile rig. Use a wide lens here to isolate leg
// geometry. Rendered contact and camera tests live in e2e/course.spec.ts.
import { parseCourse, type CourseInput } from '../../src/film/course/plan'
import { poseCourse } from '../../src/film/course/pose'
import { direct } from '../../src/film/course/stage'

const extended = process.argv.includes('--extended')
const planes = extended
  ? ([
      [1, 1],
      [-1, 0.7],
      [1, 1.85],
    ] as const)
  : ([[1, 1]] as const)
const margins = extended ? [60, 61, 72, 84, 96, 106, 108] : [61, 84, 106]
const loads = extended
  ? Array.from({ length: 14 }, (_, i) => 5 + i)
  : [5, 6, 7, 10, 13, 16, 18]
const flights = [6, 7, 8, 12, 16, 20, 24, 32, 48]
const budgets = {
  run: [5, 6, 7, 8, 9, 10],
  stop: [11, 12, 14, 18, 19, 24, 30],
  climb: [14, 15, 17, 21, 30],
}
let checked = 0,
  failures = 0,
  maxPin = 0,
  maxSlip = 0
for (const [direction, scale] of planes)
  for (const exit of ['run', 'stop', 'climb'] as const)
    for (const recovery of budgets[exit])
      for (const margin of margins)
        for (const air of flights)
          for (const load of loads) {
            const x = (n: number) => direction * scale * n
            const edge = (id: string, a: number, b: number, y: number) => ({
              id,
              left: Math.min(x(a), x(b)),
              right: Math.max(x(a), x(b)),
              y: y * scale,
            })
            const wall = exit === 'climb',
              off = 24 + load,
              land = off + air,
              until = land + recovery
            const jump = {
              id: 'spring',
              on: 'steps',
              paw: x(wall ? 1023 : 1030),
              rise: 88 * scale,
              off,
              land,
              until,
            }
            const plan: CourseInput = {
              version: 1,
              id: 'exercise',
              title: 'Sweep',
              direction,
              body: { scale },
              start: { on: 'beam', x: x(200) },
              surfaces: [
                edge('beam', -400, 610 + margin, 340),
                edge('steps', 1007, 1840, wall ? 184 : 305),
              ],
              beats: [
                {
                  id: 'approach',
                  kind: 'run',
                  strides: 2,
                  x: x(610),
                  until: 24,
                },
                exit === 'climb'
                  ? { ...jump, kind: 'climb' }
                  : { ...jump, kind: 'leap', exit },
              ],
              shots: [{ id: 'wide', frame: 0, width: 1380 * scale }],
            }
            if (exit === 'run')
              plan.beats.push({
                id: 'carry',
                kind: 'run',
                strides: 2,
                x: x(1447),
                until: until + 24,
              })
            try {
              const p = parseCourse(plan),
                rows = poseCourse(p)
              const { report } = direct(p, rows)
              maxSlip = Math.max(maxSlip, report.peakSlip)
              maxPin = Math.max(maxPin, report.peakPinError)
            } catch (error) {
              if (failures++ < 8)
                console.error({
                  direction,
                  scale,
                  exit,
                  recovery,
                  margin,
                  air,
                  load,
                  error: String(error),
                })
            }
            checked++
          }
console.log(JSON.stringify({ checked, failures, maxPin, maxSlip }))
if (failures) process.exitCode = 1
