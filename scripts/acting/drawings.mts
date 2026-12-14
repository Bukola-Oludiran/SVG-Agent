// Original layered SVG drawings. Profile pivots are in the document viewBox.
const ink = '#281f3e',
  cream = '#fff0ce',
  gold = '#ffd37e'
const path = (d: string, fill: string, extra = '') =>
  `<path d="${d}" fill="${fill}" ${extra}/>`
const oval = (
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  extra = '',
) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" ${extra}/>`
const line = (d: string, color: string, w: number) =>
  path(
    d,
    'none',
    `stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`,
  )
const group = (id: string, body: string, attr = '') =>
  `<g id="${id}" data-motion-units="document" ${attr}>${body}</g>`
const repeat = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join('')
const pair = (f: (s: number, i: number) => string) => [-1, 1].map(f).join('')
const mirror = (sign: number, body: string) =>
  `<g transform="scale(${sign} 1)">${body}</g>`
function valley() {
  const ridge = (y: number, step: number, color: string) =>
    path(
      'M-2 540' +
        repeat(
          26,
          (i) =>
            'L' +
            (i * 40 - 2) +
            ' ' +
            Math.round(y + Math.sin(i * 0.63) * step - ((i * 137) % 17)),
        ) +
        'V540Z',
      color,
    )
  const pine = (x: number, y: number, h: number, color: string) =>
    `<g transform="translate(${x} ${y}) scale(${h / 100})">${path('M0-100L-13-69L-7-71L-22-41L-13-44L-30-9L-3-16L-3 0H3V-16L30-9L13-44L22-41L7-71L13-69Z', color)}</g>`
  return (
    `<defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#151b46"/><stop offset=".45" stop-color="#814971"/><stop offset=".8" stop-color="#ed8774"/><stop offset="1" stop-color="#ffa976"/></linearGradient>
 <linearGradient id="brass" x2="1" y2=".15"><stop stop-color="#b7592f"/><stop offset=".38" stop-color="#ffce63"/><stop offset=".55" stop-color="#fff5a8"/><stop offset=".76" stop-color="#ffc451"/><stop offset="1" stop-color="#b95b37"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#ffb34a" stop-opacity=".65"/><stop offset="1" stop-color="#ffb34a" stop-opacity="0"/></radialGradient>
 </defs><rect width="960" height="540" fill="url(#sky)"/>` +
    repeat(126, (i) =>
      oval(
        3 + ((i * 313) % 957),
        7 + ((i * i * 53) % 312),
        i % 8 === 0 ? 1.6 : 0.83,
        i % 8 === 0 ? 1.6 : 0.83,
        cream,
        `opacity="${0.25 + (i % 7) * 0.1}"`,
      ),
    ) +
    oval(756, 275, 252, 252, 'url(#halo)') +
    oval(756, 275, 100, 100, 'none', 'stroke="#ffdb98" stroke-opacity=".32"') +
    oval(756, 275, 88, 88, '#ffd79a') +
    oval(756, 275, 82, 82, '#ffe5ae') +
    repeat(14, (i) =>
      oval(
        (i * 167) % 960,
        207 + ((i * 57) % 156),
        34 + ((i * 23) % 97),
        2 + (i % 4),
        '#fdb3a3',
        'opacity=".23"',
      ),
    ) +
    ridge(332, 47, '#a4556b') +
    ridge(389, 49, '#703d65') +
    repeat(73, (i) =>
      pine(
        i * 14,
        424 + Math.sin(i * 0.4) * 12,
        25 + ((i * 43) % 54),
        '#57335b',
      ),
    ) +
    ridge(442, 22, '#432951') +
    repeat(52, (i) => pine(i * 19, 510, 64 + ((i * 37) % 81), '#2e2549')) +
    ridge(489, 26, '#211d40') +
    repeat(88, (i) =>
      oval(
        (i * 91) % 960,
        419 + ((i * i * 19) % 115),
        (i % 3) + 1,
        1.5,
        gold,
        'opacity=".66"',
      ),
    ) +
    pair(
      (s) =>
        `<g transform="translate(${s === 1 ? 0 : 960} 0) scale(${s} 1)">${path('M0 0H235Q135 41 94 33L0 149Z', '#141932')}${line('M0 155Q37 61 152 38L221 16', '#141932', 13)}${repeat(27, (i) => oval((i * 53) % 224, Math.round(13 + ((i * 37) % 58) - (i % 4) * 8), 22 + (i % 9), 11 + (i % 13), '#151932'))}${repeat(11, (i) => oval(27 + i * 17, 48 + ((i * 11) % 37), 4, 7, '#5b3459'))}</g>`,
    )
  )
}
function bell() {
  return group(
    'bell',
    oval(0, 17, 119, 119, 'url(#halo)') +
      group(
        'ring',
        pair((s) =>
          mirror(
            s,
            line('M48-8Q63 9 51 31', gold, 4) +
              line('M61-18Q86 6 67 35', cream, 2),
          ),
        ),
      ) +
      group(
        'chime',
        line('M0-27Q-24-60 0-48Q21-66 7-35Q-3-22 0-27', '#cf3743', 7) +
          path('M-2 38Q7 56-9 83L1 74L7 84Q14 54 4 38Z', '#e5434a') +
          oval(0, 35, 9, 11, '#ffdf87') +
          path(
            'M-37 29Q-25 15-25 0Q-25-28 0-28Q25-28 25 0Q26 16 37 29Z',
            'url(#brass)',
            'stroke="#883633" stroke-width="2"',
          ) +
          oval(0, 30, 38, 7, '#7b3d39', 'stroke="#ffda7d" stroke-width="4"') +
          line('M-25 7Q0-1 25 7', '#ac5835', 3) +
          oval(0, -25, 9, 5, gold) +
          line('M-13-6Q-10-17-4-17', cream, 4) +
          path('M0 2L8 12L0 22L-8 12Z', '#b84237') +
          oval(0, 12, 3, 3, cream),
      ),
    'transform="translate(607 173)"',
  )
}
export const designs = ['fox', 'hare', 'owl'] as const
export function drawing(kind: (typeof designs)[number]) {
  const owl = kind === 'owl',
    hare = kind === 'hare'
  const fur = owl ? '#528cac' : hare ? '#e9bca9' : '#df683b'
  const dark = owl ? '#285477' : hare ? '#a76571' : '#9f3730'
  const cloth = owl ? '#9b3664' : hare ? '#287984' : '#284881'
  const x = 310,
    y = owl ? 257 : hare ? 264 : 245,
    w = owl ? 114 : hare ? 78 : 98,
    h = owl ? 79 : hare ? 75 : 82,
    gap = owl ? 44 : hare ? 31 : 39,
    eye = owl ? 31 : hare ? 20 : 25
  const armX = owl ? 66 : hare ? 42 : 51,
    armY = h + 21
  const caps = ['left', 'front', 'right']
  const shift = owl ? 14 : hare ? 10 : 15
  const views = caps.map((name, i) => ({
    name,
    target: 'mask-' + name,
    shift: (i - 1) * shift,
  }))
  const mouths = ['rest', 'open', 'smile', 'frown'].map((name) => ({
    name,
    target: 'lip-' + name,
  }))
  function mask(i: number) {
    const d = i - 1
    const ear = pair((s) =>
      mirror(
        s,
        hare
          ? path('M18-44C11-116 22-177 51-166Q84-160 48-38Z', fur) +
              path('M28-53Q24-153 47-151Q66-136 40-53Z', '#c7757d')
          : owl
            ? path('M29-54Q91-52 117-92L98-5Z', dark) +
              path('M61-51Q90-51 105-72L89-24Z', gold)
            : path(
                'M13-61Q51-107 83-115Q105-79 83-4Z',
                fur,
                'stroke="#662c42" stroke-width="4"',
              ) +
              path('M40-58L76-97Q85-73 74-33Z', '#a33a43') +
              path('M50-53L73-74L70-42Z', cream),
      ),
    )
    return (
      ear +
      oval(0, 0, w, h, fur, `stroke="${ink}" stroke-width="4"`) +
      pair((s) =>
        mirror(
          s,
          oval(w * 0.41 + s * d * 6, 16, w * 0.51, h * 0.67, cream) +
            oval(gap + s * d * shift, 33, 15, 6, '#f88975', 'opacity=".72"'),
        ),
      ) +
      path(`M${-18 + d * shift} -61l19 23 17-23-17 9Z`, dark) +
      pair((s) => mirror(s, line(`M${w * 0.74} -28l9 -6`, gold, 3))) +
      (d
        ? mirror(
            -d,
            path(
              `M${w * 0.66} -26Q${w * 0.83} 11 ${w * 0.58} 52Q${w * 0.94} 26 ${w * 0.95} 5Z`,
              fur,
            ),
          )
        : '')
    )
  }
  const eyes = pair((s, i) => {
    const cx = s * gap
    return (
      group(
        'lid' + i,
        oval(
          cx,
          0,
          eye,
          eye + 3,
          '#fffaf1',
          `stroke="${ink}" stroke-width="3"`,
        ) +
          group(
            'pupil' + i,
            oval(cx, 0, eye * 0.61, eye * 0.78, ink) +
              oval(cx - 4, -6, 5, 5, '#fff') +
              oval(cx + 5, 5, 2.4, 2.4, '#8ce6e8'),
          ),
      ) + group('brow' + i, line(`M${cx - 13} ${-eye - 10}q12 -9 26 0`, ink, 5))
    )
  })
  const lips = [
    line('M-8 42Q0 46 8 42', ink, 4),
    oval(0, 44, 9, 10, ink) + oval(0, 49, 5, 3, '#ff9d91'),
    path('M-16 39Q0 45 16 39Q0 67-16 39', ink) +
      path('M-7 48Q0 45 7 48Q0 54-7 48', '#fd8180'),
    line('M-10 46Q0 36 10 46', ink, 4),
  ]
  const face = group(
    'features',
    eyes +
      path('M-10 18Q0 12 10 18L0 28Z', owl ? '#e77d21' : ink) +
      group(
        'jaw',
        mouths
          .map((m, i) => group(m.target, lips[i]!, i ? 'opacity="0"' : ''))
          .join(''),
      ),
  )
  const head = group(
    'head',
    views
      .map((v, i) => group(v.target, mask(i), i === 1 ? '' : 'opacity="0"'))
      .join('') + face,
  )
  const arms = pair((s, i) =>
    group(
      'hand' + i,
      mirror(
        s,
        `<g transform="translate(${armX} ${armY})">${path('M-14 6Q-6-29 15-10Q41 6 77 64L39 89Z', cloth, `stroke="${ink}" stroke-width="4"`)}${line('M37 82L72 59', gold, 5)}${oval(64, 78, 18, 18, cream, `stroke="${ink}" stroke-width="3"`)}${oval(52, 73, 9, 9, cream)}</g>`,
      ),
    ),
  )
  const robe =
    `<g transform="translate(0 ${h}) scale(${armX / 51} ${owl ? 0.81 : hare ? 1.14 : 1})">` +
    path(
      'M-32-34Q-62 7-73 84Q-24 118 0 104Q34 115 72 84Q63 0 32-34Z',
      cloth,
      `stroke="${ink}" stroke-width="5"`,
    ) +
    path('M-35-14L-52 83Q-4 99 54 83L32-10Z', dark, 'opacity=".36"') +
    line('M-70 79Q0 120 70 79', gold, 4) +
    line('M-56 77Q0 104 56 77', gold, 2) +
    path('M0 24L16 47L0 70L-16 47Z', gold) +
    path('M0 34L8 47L0 60L-8 47Z', cloth) +
    pair((s) =>
      mirror(
        s,
        path('M20 94Q30 148 47 125L43 92Z', ink) + oval(36, 120, 9, 4, gold),
      ),
    ) +
    '</g>'
  const body = group(
    'traveler',
    group('shoulders', robe + arms) +
      path('M-62 61Q-54 103 0 101Q65 100 65 57Z', '#f46142') +
      line('M-41 89Q0 105 47 87', gold, 3) +
      head,
    `transform="translate(${x} ${y})"`,
  )
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540">${valley()}${bell()}${body}</svg>`
  const joint = (target: string, dx: number, dy: number, degrees: number) => ({
    target,
    pivot: [x + dx, y + dy],
    degrees,
  })
  const controls = {
    body: { ...joint('traveler', 0, h + 34, 17), travel: 390, lift: 37 },
    shoulders: joint('shoulders', 0, h + 12, 16),
    hands: [joint('hand0', -armX, armY, 141), joint('hand1', armX, armY, 141)],
    head: joint('head', 0, h * 0.68, 25),
    face: 'features',
    pupils: ['pupil0', 'pupil1'],
    gazeRadius: [eye * 0.29, eye * 0.22],
    lids: ['lid0', 'lid1'],
    brows: ['brow0', 'brow1'],
    browLift: 9,
    jaw: 'jaw',
    jawDrop: 6,
    mouths,
    views,
  }
  return {
    svg,
    profile: {
      version: 1,
      id: kind,
      project: 'scene',
      costume: kind + '-coat',
      controls,
    },
  }
}
