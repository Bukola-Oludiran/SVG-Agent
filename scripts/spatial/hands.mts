import {
  compile,
  g,
  oval,
  join,
  line,
  arc,
  curve,
  path,
  stroke,
  close,
  ink,
  navy,
  pearl,
  wine,
  pink,
  glove,
} from '../body/actors.mts'

export type HandPose = 'relax' | 'open' | 'turn' | 'grip' | 'release'
type Art = { front: string; behind: string }

// Bind both halves to the same wrist. Paint the far thumb, the prop, then
// the near knuckles. Facing and the actor's scale belong to the rig.
export function handArt(actor: 'mira' | 'sol', pose: HandPose): Art {
  const sol = actor === 'sol'
  if (pose === 'relax') return { front: glove(sol, pose), behind: '' }
  if (pose === 'grip') return clenched(sol)
  return spread(sol, pose)
}

function palette(sol: boolean) {
  const base = sol ? '#BD5E88' : pearl,
    light = sol ? pink : '#FFFDF5'
  const soft = sol ? '#DC7794' : '#FFE8B5',
    dark = sol ? wine : '#DC965D',
    lineShade = sol ? '#67224B' : '#AD6954'
  const outline = (d: string, c = base) => path(d + close, c, 2.4)
  return { base, light, soft, dark, lineShade, outline }
}

// The grip rolls away from the lens. The thumb and curled tips are on
// the other side of the grab rail. Its center stays at (18, 0).
function clenched(sol: boolean): Art {
  const { base, light, soft, dark, lineShade, outline } = palette(sol)
  // Thumb on the far side. It rises above the wrist and goes behind the bar.
  const hidden =
    outline(
      join(-3, -4) +
        curve(-1, -13, 2, -18.3, 8.6, -18.4) +
        curve(15.4, -18.8, 21, -15.8, 21.8, -11.8) +
        arc(23, -7, 16, -5) +
        line(12, 4) +
        line(-1, 6),
      dark,
    ) +
    path(
      join(0, -8) +
        arc(1, -16, 8.2, -17.1) +
        arc(14, -17.7, 18, -13.8) +
        line(9, -12) +
        line(6, -6) +
        close,
      base,
    ) +
    stroke(join(3.3, -13) + arc(5, -15.2, 7.9, -15.3), light, 1.5)
  const rim =
    join(-4.8, -5.7) +
    curve(-2.5, -9.8, 2.3, -11.3, 7.9, -12.1) +
    curve(13.3, -12.9, 18.7, -14.6, 22.2, -13.2) +
    curve(25.6, -12, 26.2, -8.4, 24.2, -6.15) +
    curve(28.2, -5.4, 28.8, -0.6, 25.9, 1.45) +
    curve(28.4, 4.6, 26.2, 7.9, 23.9, 8.45) +
    curve(24, 12.1, 21.8, 14.8, 17.8, 15) +
    curve(8.7, 15.8, 1, 13.2, -4.6, 7.15) +
    curve(-6.1, 4.7, -6.6, -1.9, -4.8, -5.7)
  const face =
    path(rim + close, base) +
    path(
      join(-4.6, 1.8) +
        curve(0.5, 9.6, 9.8, 10.8, 16.3, 10.1) +
        arc(19.4, 9.7, 20.7, 7.1) +
        arc(23.9, 5.3, 22.3, 1.1) +
        arc(24.4, -2.2, 21.4, -6.4) +
        arc(23.5, -9.6, 21.3, -12.2) +
        line(22.7, -13) +
        curve(25.6, -12, 26.2, -8.4, 24.2, -6.15) +
        curve(28.2, -5.4, 28.8, -0.6, 25.9, 1.45) +
        curve(28.4, 4.6, 26.2, 7.9, 23.9, 8.45) +
        curve(24, 12.1, 21.8, 14.8, 17.8, 15) +
        curve(8.7, 15.8, 1, 13.2, -4.6, 7.15) +
        line(-5.95, 0.85) +
        close,
      dark,
    ) +
    path(
      join(-2.6, -6.3) +
        arc(2, -10.6, 9.6, -11.15) +
        curve(14.3, -11.7, 18.5, -13.6, 21.1, -11.9) +
        arc(19.7, -8.4, 14.3, -7.9) +
        line(8.4, -6) +
        arc(1.9, -4.5, -2.6, -6.3) +
        close,
      soft,
    ) +
    stroke(rim + close, ink, 2.4) +
    stroke(join(24.4, -6.2) + arc(21.7, -7, 16.1, -5.35), ink, 1.85) +
    stroke(join(26.3, 1.3) + arc(22.6, -0.55, 16.85, 0.85), ink, 1.85) +
    stroke(join(24, 8.4) + arc(21.6, 6.25, 15.85, 7.55), ink, 1.8) +
    stroke(join(6, -8.6) + arc(10, -9.45, 15.4, -10.5), light, 1.95) +
    stroke(join(18.65, -3.55) + arc(20.4, -4.1, 22, -3.8), light, 1.75) +
    stroke(join(18.7, 3.15) + line(21.6, 3.35), light, 1.3) +
    stroke(join(10.9, -5.55) + arc(8.6, -4.4, 8.25, -2.35), lineShade, 1.25) +
    stroke(join(10.85, 1) + arc(8.45, 1.85, 8.1, 4), lineShade, 1.25)
  return {
    behind: compile(hidden),
    front: compile(
      oval(-1, 0, 8.5, 10, navy, 2.6) +
        g(face, sol ? 'scale="1.05 1"' : 'scale="1.03 1"'),
    ),
  }
}

// The thumb leads on approach. The index opens before the little finger on
// release. Only the finger arcs change length as they curl out of sight.
function spread(sol: boolean, pose: 'open' | 'turn' | 'release'): Art {
  const { base, light, soft, dark, lineShade, outline } = palette(sol)
  const open = pose === 'open',
    half = pose === 'turn'
  const thumb =
    outline(
      join(-2, -3) +
        curve(0, -10, 4, -15, 9, -17) +
        (open
          ? curve(14, -21, 20, -23, 23, -20) +
            arc(26, -17, 23, -14) +
            line(16, -8)
          : half
            ? curve(18, -21, 24, -17, 24, -12) +
              arc(24, -8, 19, -9) +
              line(16, -10)
            : curve(15, -21, 23, -22, 24, -18) +
              arc(25, -14, 21, -13) +
              line(16, -9)) +
        line(12, 4) +
        line(0, 6),
      dark,
    ) +
    path(
      join(0, -8) + arc(4, -16, 13, -17.2) + arc(9, -14, 7, -7) + close,
      base,
    ) +
    stroke(join(5, -12.7) + arc(7, -15, 10.7, -15.9), light, 1.5)

  // Each view has a separate contour so the separations shorten with the
  // fingers. The first joint of the index remains above the rail.
  const fingers = open
    ? line(33, -15.5) +
      curve(40, -16.8, 42, -10.5, 36, -8.6) +
      line(24, -5.7) +
      line(39, -6.3) +
      curve(46, -6.4, 46, 1.4, 39, 1.8) +
      line(24, 1.9) +
      line(35, 4.5) +
      curve(41, 6, 39.2, 13, 33, 12.1) +
      line(21, 9.4) +
      line(26.6, 13) +
      curve(32, 17.5, 26.8, 22.3, 22.2, 19.8) +
      line(12, 14.6)
    : half
      ? curve(20, -14, 28, -15, 31.6, -10.9) +
        curve(34.8, -7.1, 31.9, -4.7, 28, -5.4) +
        curve(38, -4.4, 37.7, 3, 29, 2.3) +
        curve(35.4, 4.7, 34.2, 11.1, 26, 9.4) +
        curve(27.6, 14.3, 23.9, 16.8, 19.5, 15.8) +
        line(11, 14.6)
      : line(30, -15) +
        curve(37.8, -16.1, 38.6, -9.1, 33.4, -8.2) +
        line(22.5, -5.6) +
        line(35.6, -5.5) +
        curve(42, -4.9, 41.4, 2.8, 34.6, 2.7) +
        line(23, 1.9) +
        line(29, 3.3) +
        curve(35.6, 5.9, 34.4, 11.6, 27.1, 10.3) +
        line(22, 9.2) +
        curve(26.6, 12.8, 23.6, 17.4, 19.2, 16.5) +
        line(10, 14.3)
  const rim =
    join(-4.8, -5.7) +
    arc(-1, -11, 12, -12) +
    fingers +
    arc(2, 13.7, -4.6, 7.15) +
    curve(-6.1, 4.7, -6.6, -1.9, -4.8, -5.7) +
    close
  const front =
    oval(-1, 0, 8.5, 10, navy, 2.6) +
    path(rim, base) +
    path(
      join(-4.8, 1.9) +
        arc(1, 10.1, 13, 9.1) +
        (open
          ? line(24.8, 17.5) + arc(23.8, 20.2, 22, 19.1) + line(12, 14.5)
          : half
            ? line(23.5, 10.8) + arc(24.6, 16, 20, 15) + line(11, 14.4)
            : line(22.2, 12.6) + arc(23, 16.2, 19.3, 16) + line(10, 14.1)) +
        arc(2, 13.5, -4.6, 7) +
        close,
      dark,
    ) +
    path(
      join(-3, -6.4) +
        arc(1, -10, 11, -11.5) +
        line(21, -12.1) +
        arc(9, -5, -3, -6.4) +
        close,
      soft,
    ) +
    stroke(rim, ink, 2.4) +
    stroke(
      join(half ? 28 : open ? 24 : 22.5, half ? -5.4 : -5.6) +
        arc(21, -6, 16, -4.3) +
        join(half ? 29 : 24, half ? 2.3 : 1.9) +
        arc(20, 1.2, 16, 2.4) +
        join(half ? 26 : open ? 21 : 22, 9.4) +
        arc(18, 7.5, 14.9, 8.1),
      ink,
      1.85,
    ) +
    stroke(
      join(10.4, -5.1) +
        arc(8.8, -4.6, 8.2, -2.6) +
        join(10.5, 1) +
        arc(8.7, 1.8, 8.2, 4),
      lineShade,
      1.25,
    ) +
    stroke(
      join(6, -8.4) +
        line(14, -10) +
        join(20, -9.6) +
        line(half ? 26 : 32, half ? -10.3 : -11.9) +
        join(21, -2.3) +
        line(half ? 30 : 36, -2.5),
      light,
      1.65,
    )
  return { behind: compile(thumb), front: compile(front) }
}
