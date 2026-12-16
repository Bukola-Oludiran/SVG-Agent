import {
  floor,
  smooth,
  type LiftActor,
  type LiftFrame,
} from '../../src/characters/weight'
const ink = '#231b37',
  cream = '#ffebbb',
  gold = '#ffbc45'
const path = (d: string, c: string, w = 0, s = ink) =>
  `<path d="${d}" fill="${c}" stroke="${w ? s : 'none'}" stroke-width="${w}"/>`
const line = (d: string, c: string, w: number) => path(d, 'none', w, c)
const dot = (x: number, y: number, r: number, c: string, ry = r) =>
  `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${c}"/>`
const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  r = 0,
  b = 0,
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${b ? ink : 'none'}" stroke-width="${b}"/>`
const at = (x: number, y: number, art: string, angle = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${angle})">${art}</g>`
const many = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join('')
const grad = (id: string, ...c: string[]) =>
  `<linearGradient id="${id}" x2="0" y2="1">${c.map((col, i) => `<stop offset="${i / (c.length - 1)}" stop-color="${col}"/>`).join('')}</linearGradient>`
const wing = path('M-14 -5H13L8 0H-2L-5 3H5L0 8H-11Z', cream)
export const sky =
  `<defs>${grad('sky', '#312856', '#98416e', '#ff9173', '#ffcb82')}${grad('deck', '#614364', '#322746')}${grad('post', '#ffad48', '#ee533e', '#a02243')}${grad('sun', '#fffad6', '#ffab64')}</defs>` +
  rect(0, 0, 840, 401, 'url(#sky)') +
  many(58, (i) =>
    dot((i * 297.1) % 840, (i * 71.36) % 170, 0.5 + (i % 3) * 0.32, '#ffd8c5'),
  ) +
  dot(425, 205, 104, '#ff97732b') +
  dot(425, 205, 85, '#ffa6774d') +
  dot(425, 205, 69, 'url(#sun)') +
  many(13, (i) =>
    at(
      ((i * 231) % 900) - 68,
      ((i * 27) % 122) + 118,
      path('M0 0L44 -3Q74 -18 112 -4L203 0Z', '#ffb28766'),
    ),
  ) +
  many(22, (i) => {
    const h = ((i * 47) % 89) + 35
    return at(
      i * 42,
      307 - h,
      rect(0, 0, 43, h + 15, '#a7536b') +
        rect(7, -6, 29, 10, '#a7536b') +
        many(3, (j) =>
          rect(7 + j * 10, 9, 5, 6, i % 3 ? '#f59b72' : '#734366'),
        ),
    )
  }) +
  path(
    'M0 298L110 263L187 287L281 267L409 300L580 274L708 287L840 238V344H0Z',
    '#673d62',
  ) +
  rect(0, 308, 840, 94, '#935470') +
  many(48, (i) =>
    rect(
      425 + Math.sin(i * 4.3) * 90,
      309 + i * 1.88,
      i * 1.9 + 9,
      2.6,
      '#ffc38394',
      1,
    ),
  ) +
  many(31, (i) =>
    rect((i * 107) % 830, 311 + ((i * 13) % 78), 56, 2, '#482d584f'),
  ) +
  at(
    454,
    280,
    path('M-68 4H91L74 24H-47Z M-45 0V-14H-10V-29H24V0Z', '#4b3557') +
      line('M-53 4V-43L34 -12M31 3V-53L83 4', '#4b3557', 3) +
      rect(-5, -22, 24, 5, cream),
  ) +
  many(
    2,
    (i) =>
      `<g transform="translate(${i ? 840 : 0} 0) scale(${i ? -1 : 1} 1)">` +
      path('M0 0H74L95 413H0Z M65 0H332L80 72Z', '#2c2446') +
      line('M62 122L188 0M79 216L147 17', '#362547', 10) +
      line('M12 41H48L61 363M15 156H58', '#503358', 5) +
      line('M128 46V110', '#281e3c', 4) +
      dot(128, 112, 26, '#ffae4744') +
      rect(119, 105, 18, 23, cream, 8, 3) +
      path('M112 108L121 96H135L144 108Z', ink) +
      '</g>',
  ) +
  line('M53 -9Q398 140 791 -9', ink, 3) +
  many(13, (i) => {
    const t = (i + 1) / 14,
      x = 53 + 690 * t + 48 * t * t,
      y = -9 + 298 * t * (1 - t)
    return (
      dot(x, y + 8, 11, '#ffcf7833') +
      rect(x - 2, y, 4, 6, ink) +
      dot(x, y + 8, 3.5, cream)
    )
  }) +
  rect(0, 355, 840, 8, '#322342', 2) +
  many(7, (i) => rect(10 + i * 136, 350, 10, 56, '#322342', 2)) +
  rect(0, 398, 840, 142, 'url(#deck)') +
  many(13, (i) =>
    line(`M${120 + i * 51} 398L${i * 134 - 376} 540`, '#382944', 2),
  ) +
  many(5, (i) => rect(0, 400 + i * i * 8, 840, 2, '#312338')) +
  rect(0, 510, 840, 4, '#ca7455') +
  many(2, (i) =>
    at(
      i ? 751 : -22,
      322,
      rect(0, 0, 118, 104, '#58334a', 4, 5) +
        rect(8, 9, 100, 86, '#432d49', 3, 4) +
        line('M9 10L106 94M10 94L106 10', '#704055', 12) +
        rect(20, -52, 77, 51, '#58334a', 4, 4) +
        rect(34, -52, 8, 52, ink) +
        rect(77, -52, 8, 52, ink),
    ),
  )

function box({ center: [x, y], width: w, height: h }: LiftFrame['parcel']) {
  return (
    `<g transform="translate(${x} ${y}) scale(${w / 144} ${h / 122})">` +
    rect(-72, -61, 144, 122, 'url(#post)', 10, 5) +
    rect(-68, 41, 136, 17, '#922741', 6) +
    rect(-72, -61, 144, 27, '#ff9142', 9, 4) +
    line('M-63 -57H63', '#ffdf83', 4) +
    many(2, (i) =>
      at(
        i ? 43 : -55,
        -61,
        rect(0, 0, 12, 121, '#58233c', 1, 2) +
          rect(1, 2, 3, 115, '#933246') +
          rect(-3, 23, 18, 15, gold, 3, 2) +
          rect(2, 27, 8, 6, ink) +
          dot(6, 109, 3, gold),
      ),
    ) +
    at(
      0,
      5,
      dot(0, 0, 29, ink) +
        dot(0, 0, 25, '#114353') +
        dot(0, 0, 23, gold) +
        dot(0, 0, 21, '#173148') +
        at(1, -1, wing, -18) +
        dot(0, 14, 2, cream),
    ) +
    many(2, (i) =>
      at(
        i ? 52 : -72,
        -24,
        rect(0, 0, 20, 49, '#912c40', 5, 2) + rect(4, 5, 12, 39, ink, 5),
      ),
    ) +
    '</g>'
  )
}

function face(a: LiftActor, f: number, other: boolean) {
  const { effort: e } = a,
    skin = other ? '#aa5042' : '#d4784c',
    lit = other ? '#ce6d4c' : '#f79e63',
    shade = other ? '#7d3541' : '#a4473c'
  const cap = other ? '#ec5777' : gold
  const blink = [other ? 31 : 14, other ? 111 : 83, 136].some(
    (b) => Math.abs(b - f) <= 1,
  )
  const gaze = other ? 1 - smooth(f, 82, 105) : 1 - 0.45 * smooth(f, 64, 92)
  const eye = (x: number, y: number, w: number) =>
    at(
      x,
      y,
      blink
        ? line(`M${-w} 2Q0 -3 ${w} 1`, ink, 4)
        : dot(0, 0, w + 2, ink, 15) +
            dot(0, 0, w, '#fff2cc', 13) +
            dot(w * 0.43, 4 * gaze, w * 0.46, ink, 8) +
            dot(w * 0.43 - 1, 4 * gaze - 3, 1.8, 'white'),
    )
  return (
    (other
      ? dot(-44, -19, 30, ink) +
        dot(-59, -32, 19, '#35203a') +
        dot(-44, -9, 24, '#432444')
      : '') +
    path(
      'M-42 -12Q-37 -58 17 -45Q43 -39 43 -6L45 19Q44 45 14 47L-19 41Q-50 35 -42 -12Z',
      skin,
      5,
    ) +
    path(
      'M-7 -25Q9 -38 33 -28Q41 -22 41 -5L42 20Q42 36 22 39Q-5 46 -10 22Z',
      lit,
    ) +
    path(
      'M-43 16Q-66 -9 -46 -39L24 -41Q14 -19 -4 -19Q-9 2 -20 5L-25 25Z',
      ink,
    ) +
    dot(-26, 12, 13, ink) +
    dot(-26, 12, 10, lit) +
    line('M-31 11Q-25 5 -21 14', shade, 3) +
    dot(-28, 21, 4, gold) +
    eye(34, 0, 8) +
    eye(9, 3, 13) +
    path('M28 4Q30 8 42 10Q51 16 43 20L31 21', lit, 3) +
    line(
      `M-4 ${-16 - 4 * e}Q7 ${-23 + 3 * e} 18 ${-17 + 6 * e}M30 ${-17 + 4 * e}Q37 -22 42 -21`,
      ink,
      4.7,
    ) +
    dot(2, 22, 8, shade, 3) +
    (e > 0.45
      ? path('M13 34Q14 25 27 27L34 30Q29 35 13 34Z', cream, 2.6)
      : line(
          other && f < 94 ? 'M16 30Q22 27 27 30' : 'M12 29Q20 35 28 28',
          ink,
          3,
        )) +
    path(
      'M-51 -15Q-62 -51 -21 -64Q21 -77 40 -38L41 -27Q3 -32 -34 -11Z',
      cap,
      5,
    ) +
    path(
      'M-47 -18Q-48 -52 -15 -61Q-36 -45 -31 -23Z',
      other ? '#a82b55' : '#ee7031',
    ) +
    path('M-23 -18Q2 -39 48 -37Q75 -36 60 -27Q24 -32 -12 -14Z', ink, 3) +
    line('M-10 -23Q21 -39 59 -32', cap, 4) +
    at(-17, -42, dot(0, 0, 14, ink) + wing, -17) +
    (e > 0.72
      ? at(-50, 10 + 12 * e, path('M0 -11Q-11 7 0 6Q10 6 0 -11', '#9ef4ec', 2))
      : '')
  )
}

function worker(
  a: LiftActor,
  f: number,
  layer: 'back' | 'front',
  neutral: boolean,
) {
  const other = a.dir < 0,
    shirt = other ? '#e5698c' : '#3ab6ad',
    dark = other ? '#ab385e' : '#177581',
    light = other ? '#ffb299' : '#a6e9cd',
    pants = other ? '#472c54' : '#224068',
    skin = other ? '#cc6544' : '#ee905a',
    shade = other ? '#913742' : '#bd5036',
    scarf = other ? gold : '#fc5038'
  const [hx, hy] = a.hip,
    [sx, sy] = a.shoulder
  const tilt = (Math.atan2(sx - hx, hy - sy) * 180) / Math.PI
  const group = (s: string) =>
    `<g transform="translate(${a.base} ${floor}) scale(${a.dir * a.scale} ${a.scale})">${s}</g>`
  const limb = (
    b: LiftActor['arms'][number],
    w: number,
    c: string,
    hi: string,
  ) => {
    const { root: u, hinge: v, end: z } = b,
      d = `M${u}L${v}L${z}`
    return (
      line(d, ink, w + 9) +
      line(d, c, w) +
      line(
        `M${u[0]} ${u[1] - w * 0.27}L${v[0]} ${v[1] - w * 0.27}`,
        hi,
        w * 0.19,
      )
    )
  }
  const leg = (i: number) => {
    const { sole, angle } = a.feet[i]!,
      b = a.legs[i]!
    return (
      limb(b, i ? 39 : 43, i ? '#28213f' : pants, i ? '#342c52' : '#345780') +
      at(
        ...sole,
        path(
          'M-17 -2L-19 -32Q-3 -37 15 -32L17 -24L32 -17Q42 -14 37 -2Z',
          ink,
          4,
        ) +
          path(
            'M-15 -10L-15 -26H13L14 -18L31 -14L34 -9Z',
            i ? '#593149' : '#8b4140',
          ) +
          rect(-17, -8, 53, 6, i ? '#b26454' : '#f19455', 2) +
          line('M4 -20L14 -22M8 -15L18 -17', gold, 2.6),
        angle,
      )
    )
  }
  const arm = (i: number) => {
    const b = a.arms[i]!,
      { end: w, hinge: h } = b,
      ang = (Math.atan2(w[1] - h[1], w[0] - h[0]) * 180) / Math.PI
    const cuff = at(
      ...w,
      path('M-23 -18H-1V18H-23Z', i ? dark : light, 4) +
        line('M-16 -15V14', shirt, 3) +
        dot(-9, 7, 3, ink),
      ang,
    )
    return (
      limb(b, i ? 30 : 34, i ? dark : shirt, i ? shirt : light) +
      at(...h, line('M11 -12L5 -4L16 -6', dark, 3), ang) +
      cuff
    )
  }
  const { wrap, turn, wrist, spacing, span, shadow } = a.hand
  const near = a.arms[0]!.end
  const palm = (s: string) => at(...near, s, turn)
  const thumb = palm(
    path(
      `M-4 -6Q7 -19 ${17 + wrap * 11} ${-29 + wrap * 17}q11 -4 7 7L21 5H-2Z`,
      shade,
      3,
    ),
  )
  if (layer === 'back')
    return group(
      leg(1) +
        arm(1) +
        at(
          ...a.arms[1]!.end,
          path('M-6 -10Q7 -14 16 -12L19 12Q9 15 -6 10Z', shade, 3) +
            many(
              4,
              (j) =>
                line(
                  `M13 ${j * 7 - 10}l${[20, 23, 21, 15][j]} ${j + 1}`,
                  ink,
                  10,
                ) +
                line(
                  `M12 ${j * 7 - 10}l${[20, 23, 21, 15][j]} ${j + 1}`,
                  shade,
                  7,
                ),
            ),
          turn,
        ) +
        at(
          ...a.waist,
          path(
            'M-35 6L-32 -86Q-32 -110 -9 -114L17 -113Q37 -104 32 -66L35 7Q6 28 -35 6Z',
            shirt,
            5,
          ) +
            path('M-34 -67L-16 -58H14L31 -76L35 6Q14 30 -32 8Z', pants, 4) +
            rect(1, -103, 13, 60, pants, 3, 3) +
            dot(8, -55, 4, gold) +
            rect(-36, -16, 73, 18, ink, 5) +
            rect(15, -15, 16, 15, gold, 2) +
            rect(-30, -22, 26, 30, '#a34438', 4, 3) +
            rect(-28, -19, 22, 9, '#ee7544', 2) +
            dot(-17, -9, 2, gold),
          tilt,
        ) +
        leg(0) +
        at(
          sx,
          sy,
          path('M-22 3L-18 -40H16L20 2Z', shade, 4) +
            path(
              'M-12 -8Q-48 -5 -73 19L-53 17L-57 29Q-31 25 -12 -8Z',
              scarf,
              4,
            ) +
            at(
              9,
              -59,
              face(neutral ? { ...a, effort: 0 } : a, f, other),
              a.head,
            ) +
            path('M-29 -22Q2 -8 28 -20L31 -3Q5 11 -31 -5Z', scarf, 4) +
            line('M-17 -11Q7 -4 21 -11', other ? cream : '#ff9658', 3),
          tilt * 0.17,
        ) +
        thumb,
    )
  const digits = many(4, (k) => {
    const y = -14 + spacing.slice(0, k).reduce((x, v) => x + v, 0)
    const end = [50, 54, 50, 43][k]! - wrap * [10, 11, 10, 8][k]!
    const dy = (k - 1.5) * (1 - wrap) * 3 + wrap * 2
    const d = `M17 ${y}Q28 ${y - 3} ${end - 7} ${y + dy - 1}Q${end} ${y + dy - 1} ${end} ${y + dy + 1}`
    return (
      line(d, ink, 13) +
      line(d, k === 3 ? shade : skin, 9) +
      line(`M${end - 6} ${y + dy - 2}h4`, '#ffc198', 2)
    )
  })
  return group(
    arm(0) +
      palm(
        `<g opacity="${shadow}">${dot(31, 5, 22, ink, 24)}</g>` +
          path(
            `M-6 ${-wrist / 2}Q6 -13 12 ${-span / 2}L24 ${-span / 2}L25 ${span / 2}Q9 19 -6 ${wrist / 2}Z`,
            skin,
            3,
          ) +
          digits +
          path('M-4 -10Q10 -17 18 -17L24 -12L22 10L17 17Q10 17 -4 10Z', skin) +
          line('M4 9Q11 14 17 14', shade, 3) +
          line('M6 -9L14 -14', '#ffc198', 2),
      ),
  )
}
export function dockScene(
  p: LiftFrame,
  guides = false,
  close = false,
  neutral = false,
) {
  const [x, y] = p.parcel.center
  const shadow = dot(x, floor + 2, 74 + (400 - y) * 0.12, '#1c163986', 5)
  const focus =
    p.actors[0]!.hand.contact === 'released' ? p.actors[1]! : p.actors[0]!
  const view = close
    ? `${x - (focus.dir === 1 ? 158 : 27)} ${y - 60} 185 119`
    : '0 0 840 540'
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="840" height="540" stroke-linecap="round" stroke-linejoin="round">` +
    sky +
    shadow +
    p.actors
      .map(
        (a) =>
          dot(a.base, floor + 4, 119, '#1c163985', 9) +
          worker(a, p.frame, 'back', neutral),
      )
      .join('') +
    box(p.parcel) +
    p.actors.map((a) => worker(a, p.frame, 'front', neutral)).join('') +
    (guides ? guidance(p) : '') +
    '</svg>'
  )
}
function guidance(p: LiftFrame) {
  const c = '#b8ff58'
  return (
    p.actors
      .map((a) => {
        const [x, y] = a.mass
        return (
          (a.span
            ? line(`M${a.span[0]} ${floor + 9}H${a.span[1]}`, c, 6)
            : '') +
          line(`M${x} ${y}V${floor}`, c, 1.8) +
          dot(x, y, 6, c) +
          `<g transform="translate(${a.base} ${floor}) scale(${a.dir * a.scale} ${a.scale})">` +
          [...a.legs, ...a.arms]
            .map(
              (b) =>
                line(`M${b.root}L${b.hinge}L${b.end}`, '#9eeeff', 1.6) +
                dot(...b.hinge, 3, cream),
            )
            .join('') +
          a.feet
            .map((ft) =>
              dot(...ft.pivot, 4, ft.state === 'airborne' ? '#ff7091' : c),
            )
            .join('') +
          at(
            ...a.arms[0]!.end,
            line(
              `M0 ${-a.hand.wrist / 2}v${a.hand.wrist} M18 ${-a.hand.span / 2}v${a.hand.span}`,
              c,
              2,
            ),
            a.hand.turn,
          ) +
          '</g>' +
          dot(...a.hand.anchor, 4, a.hand.contact === 'planted' ? c : '#fd6789')
        )
      })
      .join('') +
    at(
      ...p.parcel.load,
      dot(0, 0, 10, ink) + line('M-12 0H12M0 -12V12', gold, 4),
    )
  )
}
