import { compileDelivery, type Delivery } from '../../src/film/delivery/plan'

// Isolate a camera cut without losing its pinned art or changing shot-local time.
export function isolate(d: Delivery, i: number) {
  const { manifest: m } = d
  const shot = m.reels.flatMap((r) => r.shots)[i]
  if (
    !shot ||
    m.transitions ||
    m.history ||
    m.width !== 1920 ||
    m.height !== 1080 ||
    m.fps !== 24
  )
    throw Error('Expected a short film cut')
  const scene = m.scenes.find((s) => s.id === shot.scene)
  if (!scene) throw Error('Missing pinned scene')
  return compileDelivery(
    {
      version: 1,
      id: shot.id,
      title: shot.id,
      width: m.width,
      height: m.height,
      fps: m.fps,
      background: m.background,
      chunkFrames: Math.ceil(shot.durationFrames / 4),
      history: 0,
      scenes: [scene],
      reels: [{ id: 'shot', shots: [shot] }],
      stems: [],
    },
    d.assets,
  )
}
