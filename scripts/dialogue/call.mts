import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { emptyMotion } from '../../src/motion/core'
import { parseDialogue } from '../../src/film/dialogue'
import { importTake } from '../../src/film/voice'
import { bridgeSound } from './bridge.mts'
import { parseRehearsal } from './rehearsal'

const read = (name: string) =>
  readFileSync(
    fileURLToPath(
      new URL(
        '../../examples/performance/phase-7/call/' + name,
        import.meta.url,
      ),
    ),
  )
export const defaultCall = () =>
  parseRehearsal(JSON.parse(read('acting.json').toString()))
function take(id: string, words: string) {
  const reply = id === 'answer'
  return importTake(
    {
      id,
      speaker: reply ? 'Hawker' : 'Junior',
      words,
      language: 'en-US',
      source: 'Kokoro v1 int8 / ' + (reply ? 'am_fenrir' : 'am_puck'),
      terms:
        'Original synthetic demonstration. Kokoro-82M model under Apache-2.0. See docs/M90-DIALOGUE.md.',
    },
    read(id + '.wav'),
    24,
    { kind: 'kokoro', tokens: JSON.parse(read(id + '.json').toString()) },
  )
}
const bank = (p: string) => ({
  rest: p + 'closed',
  seal: p + 'small',
  teeth: p + 'teeth',
  open: p + 'wide',
  round: p + 'oh',
})
const cam = (frame: number, x: number, y: number, scale: number) => ({
  frame,
  x,
  y,
  scale,
  ease: 'sine.inOut',
})
export function bridge() {
  const svg = read('bridge.svg').toString()
  const project = {
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg },
    motion: { ...emptyMotion(), previewDuration: 3 },
  }
  return parseDialogue({
    version: 1,
    film: {
      version: 1,
      id: 'bridge',
      title: 'Waterfront Property · The call',
      width: 1920,
      height: 1080,
      fps: 24,
      background: '#87ccca',
      projects: { bus: project },
      audio: bridgeSound(),
      shots: [
        {
          id: 'question',
          project: 'bus',
          durationFrames: 63,
          camera: [
            cam(0, 1242, 446, 1.56),
            cam(49, 1243, 439, 1.59),
            cam(61, 1245, 435, 1.62),
          ],
        },
        {
          id: 'response',
          project: 'bus',
          durationFrames: 65,
          camera: [
            cam(0, 1242, 516, 1.58),
            cam(43, 1246, 501, 1.65),
            cam(60, 1216, 496, 1.66),
          ],
        },
      ],
    },
    takes: [
      take('short', 'Hey! Do you sell houses?'),
      take(
        'long',
        "Hey! We've been on this bridge for three hours. Do you sell houses?",
      ),
      take('answer', "Of course. What's your budget?"),
    ],
    lines: [
      {
        id: 'call',
        shot: 'question',
        speaker: 'Junior',
        take: 'short',
        anchor: 49,
        lead: 16,
        pause: 14,
        gain: 0.86,
        cameraFrom: 49,
        mouth: bank('j'),
      },
      {
        id: 'reply',
        shot: 'response',
        speaker: 'Hawker',
        take: 'answer',
        anchor: 43,
        lead: 7,
        pause: 22,
        gain: 0.86,
        cameraFrom: 43,
        mouth: bank('agent'),
      },
    ],
  })
}
