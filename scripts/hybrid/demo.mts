import { speakingTurn } from '../turn/demo.mts'
import { terminal } from './terminal.mts'
import { parseFilm } from '../../src/film/core'
import { compose } from './compose'

export function courier() {
  const { base, rig, plan, stage, turn, film } = speakingTurn()
  const key = (
    frame: number,
    x: number,
    y: number,
    z: number,
    focal: number,
    cx: number,
    cy: number,
  ): (typeof stage.camera)[number] => ({
    frame,
    position: [x, y, z],
    principal: [cx, cy],
    focal,
    near: 2,
    yaw: 0,
    pitch: 0,
    roll: 0,
    ease: 'sine.inOut',
  })
  stage.camera = [
    key(0, 361, 209, -69, 886, 407, 223),
    key(62, 425, 203, -14, 899, 451, 221),
    key(111, 481, 188, 94, 911, 506, 213),
    key(149, 531, 173, 131, 940, 491, 194),
    key(163, 537, 166, 145, 945, 486, 202),
    key(175, 545, 212, 265, 1970, 465, 22),
    key(199, 544, 212, 266, 1998, 465, 22),
    key(215, 537, 169, 138, 936, 501, 199),
  ]
  const shot = film.shots[0]!
  shot.camera = [{ ...shot.camera[0]!, frame: 0, x: 960, y: 540, scale: 1 }]
  const { projects: _, ...timing } = film
  return { base, rig, plan, stage, turn, set: terminal(), timing }
}
export function production(source: ReturnType<typeof courier>) {
  const result = compose(source)
  const film = parseFilm({
    ...source.timing,
    projects: { stage: result.project },
  })
  return { ...source, ...result, film }
}
