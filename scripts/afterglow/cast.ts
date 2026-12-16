// Every face is a complete drawing. The closed lid never sits on an open eye.
type Mood =
  | 'open'
  | 'rush'
  | 'sky'
  | 'shut'
  | 'soft'
  | 'nose'
  | 'squint'
  | 'strain'
  | 'alarm'
export const faces = [
  [0, 'open'],
  [5, 'soft'],
  [6, 'shut'],
  [7, 'soft'],
  [8, 'sky'],
  [15, 'open'],
  [24, 'rush'],
  [64, 'open'],
  [70, 'rush'],
  [84, 'open'],
  [86, 'shut'],
  [88, 'rush'],
  [106, 'sky'],
  [126, 'open'],
  [128, 'alarm'],
  [133, 'strain'],
  [137, 'shut'],
  [139, 'rush'],
  [174, 'open'],
  [179, 'sky'],
  [185, 'open'],
  [191, 'rush'],
  [194, 'squint'],
  [195, 'shut'],
  [197, 'soft'],
  [198, 'open'],
  [205, 'sky'],
  [216, 'open'],
  [221, 'nose'],
  [230, 'squint'],
  [231, 'shut'],
  [235, 'soft'],
  [237, 'nose'],
  [240, 'sky'],
  [255, 'open'],
  [258, 'soft'],
  [259, 'shut'],
  [261, 'soft'],
  [262, 'sky'],
].map(([frame, mood]) => ({
  frame: frame as number,
  head: mood === 'open' ? 'head' : 'face-' + mood,
}))

function eye(m: Mood) {
  if (m === 'alarm')
    return `<path d="M-3 -14Q3 -21 11 -17Q3 -17 -3 -12Z" fill="#24142b"/>
  <path d="M-2 -7Q4 -17 13 -13Q19 -11 17 -2Q15 4 6 2Q-1 0 -2 -7Z" fill="#fff8cd" stroke="#170f2c" stroke-width="2.3"/>
  <circle cx="11" cy="-5" r="6.3" fill="url(#iris)"/>
  <ellipse cx="12" cy="-4" rx="2.4" ry="5" fill="#1b1435"/><circle cx="9.6" cy="-7" r="1.8" fill="#fff"/>`
  if (m === 'strain')
    return `<path d="M-5 -10L16 -4L4 0L14 -4Z" fill="#150f2f" stroke="#150f2f" stroke-width="2" stroke-linejoin="round"/>
  <path d="M3 -11Q12 -8 17 -9L15 -7Q7 -8 3 -11Z" fill="#ff9954"/>`
  const closed = m === 'shut',
    narrow = m === 'squint' || m === 'rush'
  const upper = m === 'soft' || m === 'squint'
  if (closed)
    return `<path d="M-2 -5Q10 2 18 -6Q15 2 4 0Z" fill="#110e2c"/>
 <path d="M1 -6Q9 -3 16 -7" fill="none" stroke="#ed9161" stroke-width="1.3" stroke-linecap="round"/>`
  const r = m === 'rush' ? 3 : 4.4,
    x = m === 'nose' ? 14.3 : m === 'sky' ? 12.4 : 12,
    y = m === 'sky' ? -7 : m === 'nose' ? -3 : -5
  const d = upper
    ? 'M1 -4Q10 -6 17 -5C16 0 8 2 1 -4Z'
    : narrow
      ? 'M-.5 -9Q7 -5 17 -8C17 1 5 3 -.5 -9Z'
      : 'M-1 -8C5 -14 14 -15 17 -10C19 3 7 5 -1 -8Z'
  return `<clipPath id="eye-${m}"><path d="${d}"/></clipPath>
 <path d="${d}" stroke="#141333" stroke-width="2.6"/>
 <g clip-path="url(#eye-${m})">
 <path fill="#fff7cc" d="M-4 -16H22V5H-4Z"/>
 <circle cx="11" cy="-6" r="8.6" fill="url(#iris)"/>
 <path d="M5 -7Q5 -1 13 0Q4 2 5 -7" fill="#d9ffc4"/>
 <ellipse cx="${x}" cy="${y}" rx="${r}" ry="6.6" fill="#161636"/>
 <circle cx="${x - 2.8}" cy="${y - 2.5}" r="1.9" fill="#fffef2"/>
 <circle cx="${x + 1.6}" cy="${y + 0.2}" r=".75" fill="#ffe090"/>
 <path fill="#fff6d4" opacity=".58" d="M1 -12L3 -4L5 -6L8 -14Z"/>
 </g>
 <path d="${narrow ? 'M-5 -11Q6 -7 17 -10L16 -8Q6 -5 -5 -11' : 'M-5 -11Q-1 -8 2 -11Q9 -15 16 -12Q8 -13 0 -7Z'}" fill="#12132d"/>`
}

function face(m: Mood) {
  const flat = m === 'rush' || m === 'squint' || m === 'strain',
    up = m === 'sky'
  return `<g id="${m === 'open' ? 'head' : 'face-' + m}" fill="#252040">
 <path d="${flat ? 'M-3 -12L-4 -28Q6 -27 16 -10Z' : 'M-3 -12Q6 -34 11 -35Q16 -28 15 -10Z'}" fill="#151731"/>
 ${flat ? '' : '<path d="M9 -32 Q13 -23 12 -16 L15 -12 Q16 -26 11 -35Z" fill="#f7ac6d"/>'}
 <path d="M-18 -11Q-10 -20 3 -19L0 -22Q7 -21 11 -17C18 -15 19 -11 20 -5L25 0L29 2Q29 8 23 10Q19 16 8 17L-4 19L-16 13L-26 12L-21 8Q-28 8 -33 3L-24 2L-30 -3L-22 -2Z"/>
 <path d="M-21 -7Q-13 -13 -5 -10Q-13 -5 -9 -2Q-20 -4 -25 -1ZM-11 1Q-6 -3 -3 -2Q-10 2 -4 5L-17 6Z" fill="#493766"/>
 <path d="M-9 -16Q1 -21 10 -17L7 -20Q14 -18 18 -12L21 -4L18 -5Q15 -12 8 -14L-4 -11Z" fill="#f5934c"/>
 <path d="M-2 -14L4 -17L1 -12L7 -13L-2 -9L.2 -12Z" fill="#ffe0a0"/>
 <path d="M-14 6C-2 13 2 5 8 5C14 5 17 0 19 -5L23 -1L29 2L26 8L21 11L20 14Q10 19 3 17L0 19L-8 13L1 14Q-7 12 -14 6Z" fill="#ffedc4"/>
 <path d="M-9 11Q2 18 11 15L8 17L18 15Q9 21 1 18Z" fill="#f8b979"/>
 <path d="M-23 -5Q-30 -12 -29 -28Q-17 -27 -6 -14L-4 -8Z" transform="rotate(${flat ? -35 : up ? 10 : -3} -14 -9)"/>
 <g transform="rotate(${flat ? -35 : up ? 10 : -3} -14 -9)">
 <path d="M-29 -28Q-17 -26 -6 -14Q-16 -22 -26 -24Q-26 -14 -21 -8Q-29 -13 -29 -28" fill="#f5aa68"/>
 <path d="M-24 -22L-11 -14L-19 -9Q-23 -13 -24 -22" fill="#b95457"/>
 <path d="M-21 -16L-17 -14L-15 -17L-14 -12L-18 -9Z" fill="#fc9968"/>
 <path d="M-24 -7L-22 -10L-20 -5L-14 -8L-18 -2Z" fill="#6a4670"/>
 <circle cx="-22" cy="-11" r="2.3" fill="#f7ab51"/><circle cx="-22.8" cy="-11.6" r=".9" fill="#fff3bd"/>
 </g>
 <path d="M-12 1L-6 -6L-2 -4L-5 -3L-4 0Z" fill="#e67542"/>
 ${eye(m)}
 <path d="M21 2Q25 0 30 1L29 4L26 6L22 4Z" fill="#271633"/>
 <path fill="#eb965c" d="M23 2Q26 0 30 1L29 2Z"/>
 ${m === 'alarm' ? '<path d="M25 6Q23 9 21 8Q18 5 12 8Q9 13 17 15Q24 14 24 9" fill="#43192a"/><path d="M12 11Q16 10 19 14Q15 15 12 11" fill="#f37b6c"/><path d="M14 8L16 11L17 8" fill="#fff"/>' : m === 'strain' ? '<path d="M9 10Q15 5 22 9L20 13Q15 12 11 14Z" stroke="#501b30" stroke-width="1.4" fill="#fff"/><path d="M10 11L21 10" stroke="#963340" stroke-width=".7"/>' : '<path d="M26 5Q24 11 15 9M23 8Q23 10 20 12" stroke="#6f3a48" stroke-width=".9" fill="none" stroke-linecap="round"/>'}
 <path d="M12 7Q-4 3 -19 5M11 8Q-5 7 -21 12M10 9Q2 10 -11 16" fill="none" stroke="#fff0c7" stroke-width=".65" stroke-linecap="round"/>
 <circle cx="14" cy="6" r=".7" fill="#b16859"/><circle cx="11" cy="7.5" r=".5" fill="#b16859"/>
 </g>`
}

export const ink = `<linearGradient id="iris" x1=".2" y1="0" x2=".2" y2="1">
 <stop stop-color="#127781"/><stop offset=".63" stop-color="#34c6b0"/><stop offset="1" stop-color="#ffeb82"/></linearGradient>
 <linearGradient id="redSilk" x1="0" y1="0" x2="1" y2=".3">
 <stop stop-color="#9c1c41"/><stop offset=".73" stop-color="#ff4c38"/><stop offset="1" stop-color="#ffb341"/></linearGradient>`

export const cat =
  (
    [
      'open',
      'rush',
      'sky',
      'shut',
      'soft',
      'nose',
      'squint',
      'strain',
      'alarm',
    ] as const
  )
    .map(face)
    .join('') +
  `
 <g id="flank">
 <path fill="#493766" d="M-28 -4L-13 -11L-18 1L-6 -7L-12 4L-1 1L-8 9L-18 8Z"/>
 <path fill="#c25845" d="M-24 -6L-15 -13L-18 -5L-12 -7L-16 2Z"/>
 <path fill="#f78f4f" d="M-20 -10L-14 -14L-18 -6Z"/>
 <path fill="#392552" d="M-3 -10L8 -8L4 -.5Z M9 -8L17 -6L13 -1Z"/>
 </g>
 <g id="hip"><path fill="#574472" d="M-11 -10C-2 -18 12 -9 10 1Q7 -4 -1 -7L1 -3Z"/><path fill="#ffb267" d="M-12 -10Q-6 -16 -1 -13Z"/></g>
 <g id="shoulder"><path fill="#473368" d="M-8 12Q-12 4 -7 -3L-4 0L-7 4L-2 3Z"/></g>
 <g id="collar">
 <path d="M-11 -18Q-13 4 -5 18L7 17Q0 2 1 -18Z" fill="url(#redSilk)"/>
 <path d="M-8 -17Q-8 -2 -2 17L0 17Q-5 -3 -6 -18Z" fill="#ffb148"/>
 <path fill="#b52945" d="M-11 -18L-16 -11L-8 -7L-3 -15Z"/>
 <path fill="#ffa137" d="M-2 16Q4 17 6 14L6 19L2 21Z"/>
 <circle cx="4" cy="21" r="5.5" fill="#d06134"/>
 <circle cx="5" cy="20.3" r="4.9" fill="#ffc74c"/>
 <path d="M0 21Q5 23 10 19M5 22L6 24" stroke="#8f3d3e" stroke-width="1.4" fill="none"/>
 <ellipse cx="4" cy="17.6" rx="1.7" ry="1.2" fill="#fff6b7"/>
 </g>
 <g id="tail">
 <path fill="#252040" d="M-3 -6Q17 -9 42 -6Q67 -5 85 -8Q97 -8 104 0Q97 9 84 7Q69 6 50 7Q25 9 2 7Z"/>
 <path fill="#544175" d="M2 5Q18 6 43 4L35 6Q15 9 3 6Z"/>
 <path fill="#de6341" d="M56 -6L65 -6L63 1L68 0L66 6L56 6Z"/>
 <path fill="#ef743f" d="M70 -6Q83 -11 99 -5L94 -5L103 -1L95 2Q92 6 79 7L72 6L74 1L70 2Z"/>
 <path fill="#ffc470" d="M82 -6Q94 -9 104 -1L101 -1L106 1L100 2L101 4Q94 10 78 7L84 4L81 2L86 .5Z"/>
 <path fill="#fff0bd" d="M84 7L92 4L90 1L104 1L100 2L101 4Z"/>
 </g>
 <g id="ribbon">
 <path fill="#972138" d="M0 -3Q34 -12 59 -4Q76 2 97 -7L85 1L96 3Q70 12 49 3L0 2Z"/>
 <path fill="#ee4135" d="M0 -5C23 -14 45 -1 65 -3L100 -10L90 -3L103 0Q86 7 64 6C31 6 15 -2 0 7Z"/>
 <path fill="#ff9753" d="M0 5C26 -7 49 6 86 1Q67 10 36 3Q18 -2 0 7Z"/>
 <path fill="#fff5ad" d="M71 -5L75 -5L71 6L68 6Z M77 -6L79 -6L75 5L73 6Z"/>
 </g>
 <g id="paw"><path fill="#ffe9b1" d="M-4 -3Q4 -10 9 -5L8 -2Q4 0 -2 -1Z"/><path d="M2 -4Q4 -3 4 -1M6 -5Q7 -3 7 -2" fill="none" stroke="#ca815c" stroke-width=".8" stroke-linecap="round"/></g>
 <g id="farPaw"><path fill="#f88049" d="M-4 -3Q4 -10 9 -5L8 -2Q4 0 -2 -1Z"/></g>`
