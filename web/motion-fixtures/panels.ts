import { emptyMotion } from '../../src/motion/types'
import type {
  MotionSpec,
  Pivot,
  Preset,
  PropertyTrack,
} from '../../src/motion/types'
/** Homesteader authoring fixtures; the portfolio itself continues to use its existing player. */
export function panelMotion(n: number, wavingArm = 'arm-left'): MotionSpec {
  const spec = emptyMotion()
  let id = 0
  const box = (x: number, y: number): Pivot => ({ kind: 'box', x, y })
  const preset = (
    target: string,
    verb: Preset['verb'],
    amount: number,
    period: number,
    pivot?: Pivot,
    delay = 0,
  ) =>
    spec.presets.push({
      id: `panel${n}-${id++}`,
      target,
      verb,
      amount,
      period,
      pivot,
      delay,
    })
  const swing = (
    target: string,
    amount: number,
    period: number,
    pivot: Pivot,
    delay = 0,
  ) => preset(target, 'swing', amount, period, pivot, delay)
  const limb = (target: string, amount: number, period: number, delay = 0) =>
    preset(
      target,
      'limb',
      amount,
      period,
      { kind: 'joint', target: 'torso' },
      delay,
    )
  const blink = () =>
    spec.presets.push({
      id: `panel${n}-blink`,
      target: 'eyes',
      verb: 'blink',
      period: 3,
      gap: [2.2, 4.8],
    })
  const wag = (amount: number, period: number) =>
    preset('fox-tail', 'wag', amount, period)
  const track = (
    target: string,
    property: PropertyTrack['property'],
    values: number[],
    times: number[],
    ease = 'sine.inOut',
    repeatDelay = 0,
    pivot?: Pivot,
  ) =>
    spec.tracks.push({
      id: `panel${n}-${id++}`,
      target,
      property,
      keys: values.map((value, i) => ({ value, time: times[i]!, ease })),
      repeat: true,
      repeatDelay,
      pivot,
    })
  if (n === 1) {
    preset('homesteader', 'bob', 3, 0.6)
    limb('leg-front', 5, 1.2)
    limb('leg-back', 5, 1.2, -0.6)
    limb('arm-back', 7, 1.2, -0.6)
    swing('lantern', 5, 1.2, box(0.5, 0))
    swing('head', 1.5, 2.4, box(0.5, 0.95))
    preset('fox-placement', 'bob', 2, 0.3)
    blink()
    wag(5, 0.5)
  }
  if (n === 2) {
    const pivot: Pivot = { kind: 'box', x: 0.5, y: 1, target: 'arm-raised' }
    spec.sequences.push({
      id: 'chop',
      repeat: true,
      repeatDelay: 0.4,
      steps: [
        {
          targets: ['arm-raised', 'mallet'],
          values: { rotation: 12 },
          duration: 0.45,
          ease: 'power2.out',
          pivot,
        },
        {
          targets: ['arm-raised', 'mallet'],
          values: { rotation: -10 },
          duration: 0.12,
          ease: 'power3.in',
          label: 'impact',
          pivot,
        },
        {
          targets: ['homesteader'],
          values: { y: -2 },
          duration: 0.06,
          at: 'impact',
          ease: 'power2.out',
        },
        {
          targets: ['homesteader'],
          values: { y: 0 },
          duration: 0.06,
          at: 0.63,
          ease: 'power2.in',
        },
        {
          targets: ['arm-raised', 'mallet'],
          values: { rotation: 0 },
          duration: 0.5,
          at: 'impact+=0.15',
          ease: 'power2.inOut',
          pivot,
        },
      ],
    })
    track(
      'motion',
      'opacity',
      [1, 1, 0.25, 0.25],
      [0, 0.57, 1.07, 1.22],
      'power2.out',
      0.4,
    )
    track(
      'peg',
      'x',
      [0, 0, 1.5, 0, 1.5, 0, 0],
      [0, 0.57, 0.61, 0.65, 0.69, 0.73, 1.22],
      'power2.out',
      0.4,
    )
    track(
      'sweat',
      'y',
      [0, 0, 4, 0, 0],
      [0, 0.57, 0.69, 0.81, 1.22],
      'power2.out',
      0.4,
    )
    preset('torso', 'breathe', 0.02, 1.4)
    blink()
    wag(4, 1.2)
  }
  if (n === 3) {
    spec.tracks.push({
      id: 'nod',
      target: 'head',
      property: 'rotation',
      pivot: box(0.5, 0.95),
      repeat: true,
      repeatDelay: 1.2,
      keys: [
        { time: 0, value: 0, ease: 'sine.in' },
        { time: 2.6, value: -5, ease: 'back.out(2)' },
        { time: 2.95, value: 0 },
      ],
    })
    preset('zzz', 'float', 12, 2.6, undefined)
    spec.presets[0]!.ease = 'sine.out'
    preset('fox-body', 'breathe', 0.04, 3.2)
    preset('torso', 'breathe', 0.02, 3.6)
    preset('smoke', 'bob', 5, 4.4)
    spec.presets.push({
      id: 'smoke-fade',
      target: 'smoke',
      verb: 'fade',
      period: 4.4,
      from: 1,
      to: 0.55,
    })
    wag(3, 3)
  }
  if (n === 4) {
    limb(wavingArm, 10, 0.64)
    spec.presets.push({
      id: 'wave-arcs',
      target: 'wave-arcs',
      verb: 'fade',
      period: 0.64,
      from: 0.3,
      to: 1,
    })
    preset('letter-bird', 'bob', 5, 2.2)
    swing('letter-bird', 4, 3.4, box(0.5, 0.5))
    swing('head', 2, 2.6, box(0.5, 0.95))
    preset('torso', 'breathe', 0.02, 1.6)
    blink()
    wag(5, 0.36)
  }
  return spec
}
