import type { CourseInput } from './plan'
// A single exercise in blocking. Replace its cast and stage before delivery.
export const study: CourseInput = {
  version: 1,
  id: 'balance',
  title: 'Balance study',
  width: 960,
  height: 540,
  fps: 24,
  direction: 1,
  background: '#f4e3ca',
  start: { on: 'beam', x: 200 },
  surfaces: [
    {
      id: 'beam',
      left: -400,
      right: 1410,
      y: 340,
      fill: '#997362',
      cap: '#d59154',
    },
  ],
  beats: [
    { kind: 'hold', id: 'spot', until: 8 },
    {
      kind: 'leap',
      id: 'bound',
      off: 15,
      land: 27,
      until: 42,
      on: 'beam',
      paw: 530,
      rise: 72,
    },
    { kind: 'run', id: 'dash', until: 66, x: 940, strides: 2 },
    { kind: 'hold', id: 'listen', until: 83 },
  ],
  shots: [{ id: 'profile', frame: 0, width: 620, lead: 0.09, lift: 0.095 }],
  gaze: [
    [0, -12],
    [8, 2],
    [27, 0],
    [69, 0],
    [75, -18],
  ],
  body: {
    scale: 1,
    build: 1,
    head: 1,
    tail: 1,
    coat: '#28415a',
    light: '#416788',
    shade: '#152a42',
    tip: '#da7044',
  },
}
export const studyArt = `<svg xmlns="http://www.w3.org/2000/svg">
 <g id="head">
  <circle r="22" fill="#28415a"/>
  <path fill="#f8edde" d="M0 -10Q15 -15 21 -4Q11 12 0 -10"/>
  <circle cx="13" cy="-6" r="4" fill="#152a42"/>
 </g>
 <g id="back"><path fill="#dac5af" d="M-400 150L130 280L540 143L850 283L1600 212V600H-400Z"/></g>
</svg>`
