// Run from the selected SVG-Agent source snapshot with node --import tsx.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
const { inkOutline, inkRecipe } = await import(
  pathToFileURL(join(process.cwd(), 'src/illustration/brush.ts'))
)
const [mode, out, pass = '0'] = process.argv.slice(2)
if (!['m72', 'phase6'].includes(mode) || !out) throw Error('Use m72|phase6 OUTPUT_STEM [revision]')
const modern = mode === 'phase6',
  rev = Number(pass)
let marks = 0,
  defs = '',
  body = ''
const ink = '#241635',
  wine = '#5b173b',
  lip = '#a32244',
  peach = '#ffa886',
  gold = '#ffbf38',
  lemon = '#fff3aa',
  paper = '#fffaf0',
  sky = '#0cf2ed',
  aqua = '#0288a3',
  blue = '#193465',
  navy = '#141937',
  white = '#ffffff'
function grad(id, colors, attr = 'x2="0" y2="1"', radial = false) {
  const tag = radial ? 'radialGradient' : 'linearGradient'
  defs +=
    `<${tag} id="${id}" ${attr}>` +
    colors
      .split(' ')
      .map((v, i, a) => {
        const [c, o = 1] = v.split('/')
        return `<stop offset="${i / (a.length - 1)}" stop-color="#${c}" stop-opacity="${o}"/>`
      })
      .join('') +
    `</${tag}>`
}
const diag = 'x1="0" y1="1" x2=".85" y2=".05"'
grad('sun', 'ff9d37 ffd04e ffe783', diag)
grad('red', '401043 951039 ea2045 ff503d ff9957', diag)
grad('fire', 'ffdf84 ff7053 ee2943 9b103c 3a1442')
grad('curl', '361240 a4134b ff3049 ff8550', 'x1=".2" y1="0" x2=".7" y2="1"')
grad('copper', 'fff888 ffb738 b5431e 791735 fca82a fff798 fffde8 fcb32b', 'x1=".2" y1=".9" x2=".8" y2=".1"')
grad('skin', 'ff9479 ffc3a1 ffe2bb fff1d6 fff7e6', 'x1=".07" y1=".65" x2=".87" y2=".35"')
grad('cheek', 'ff635c/.84 ff7563/.42 fd7363/0', '', true)
grad('hand', 'b33849 f27758 ffbd84 ffe4ac fff8d9', diag)
grad('pearl', 'ffffff a5fff9 1fcad5 005181 21204c', 'cx=".65" cy=".26" r=".76"', true)
grad('sea', '171333 153365 067297 01c6c0 98ffd6 fff58a')
grad('wool', '121637 19315f 195899 268eb9', diag)
grad('silk', '14235c 005a91 009ea7 37e9ce 9ffff3', diag)
grad('porcelain', '454477 8096cc c9eeff ffffff', diag)
grad('light', 'ffffdf ffffbe/.65 fffb9d/0', '', true)
grad('shadow', '65103f/0 66143d/.55')
const paint = (c) => (c === 'none' || c.startsWith('#') ? c : `url(#${c})`)
const style = (c, s, w) => `fill="${paint(c)}"` + (s ? ` stroke="${paint(s)}" stroke-width="${w}"` : '')
const p = (d, c, s, w = 3, a = '') => {
  body += `<path ${a} d="${d}" ${style(c, s, w)}/>`
}
const l = (d, c, w = 2, a = '') => p(d, 'none', c, w, a)
const e = (x, y, rx, ry, c, s, w = 2, a = '') => {
  body += `<ellipse ${a} cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${style(c, s, w)}/>`
}
const dot = (x, y, r, c, s, w, a) => e(x, y, r, r, c, s, w, a)
const g = (id = '', tr = '', extra = '') => {
  body += `<g ${id ? 'id="' + id + '"' : ''} ${tr ? 'transform="' + tr + '"' : ''} ${extra}>`
}
const end = () => {
  body += '</g>\n'
}
const clip = (id, d) => {
  defs += `<clipPath id="${id}"><path d="${d}"/></clipPath>`
  g('', '', `clip-path="url(#${id})"`)
}
const star = (x, y, r, c = white, angle = 0) => {
  g('', `translate(${x} ${y}) rotate(${angle}) scale(${r / 20})`)
  p('M0 -24Q2 -3 17 0Q2 2 0 24Q-2 3 -17 0Q-2 -2 0 -24', c)
  end()
}
function stroke(d, width, color = ink, nib = 'silk', pressure = [0, 0.64, 1, 0.62, 0]) {
  const t = d.match(/[MCQL]|-?\d*\.?\d+/g),
    vec = () => ({ x: +t.shift(), y: +t.shift() }),
    commands = []
  while (t.length) {
    const op = t.shift()
    if (!['M', 'L', 'C', 'Q'].includes(op)) throw Error('Use explicit commands ' + d)
    commands.push({
      op,
      ...(op === 'C' ? { c1: vec(), c2: vec() } : op === 'Q' ? { c: vec() } : {}),
      to: vec(),
    })
  }
  const recipe = inkRecipe.parse({
    type: 'ink',
    brush: 'anime-ink',
    width,
    pressure,
    seed: 83,
    ...finish(nib),
  })
  const pts = inkOutline(commands, recipe, 'stroke' + ++marks)
  const f = (n) => +n.toFixed(2)
  p(pts.map((t) => (t.op === 'Z' ? 'Z' : t.op + f(t.to.x) + ' ' + f(t.to.y))).join(''), color)
}
function finish(kind) {
  if (rev === 2 && kind === 'fleck')
    return modern
      ? {
          nib: [-0.52, -0.06, 0.39, -0.13, 0.54, 0.06, -0.31, 0.125],
          orientation: 'fixed',
          angle: 62,
          spacing: 1.05,
          dry: 0.25,
          angleJitter: 8,
          sizeJitter: 0.19,
        }
      : { brush: 'calligraphy', angle: 62, aspect: 0.34 }
  if (!modern) return {}
  if (rev === 2 && kind === 'silk')
    return {
      nib: [-0.13, 0, 0, -0.38, 0.15, 0, 0.05, 0.85, -0.08, 0.74],
      orientation: 'tangent',
      bias: -0.07,
    }
  return kind === 'shine'
    ? { nib: [-0.52, -0.14, 0.42, -0.18, 0.55, 0.11, -0.44, 0.18], orientation: 'fixed', angle: 57 }
    : {
        nib: [-0.105, 0, -0.03, -0.46, 0.045, -0.44, 0.11, 0, 0.045, 0.54, -0.03, 0.5],
        pivot: [0, 0.04],
        bias: 0.12,
        orientation: 'tangent',
      }
}
g('noon')
p('M0 0H1000V1000H0Z', paper)
dot(474, 537, 426, 'sun')
dot(474, 537, 445, 'none', '#ec6442', 1.6)
dot(474, 537, 457, 'none', gold, 1.1)
for (let i = 0; i < 96; i++) {
  g('', `rotate(${i * 3.75} 474 537)`)
  l('M474 93v' + (i % 4 ? 9 : 23), i % 4 ? gold : '#de4332', i % 4 ? 2 : 4)
  end()
}
for (const [x, y, r, c] of [
  [113, 114, 50, gold],
  [167, 86, 14, lip],
  [803, 254, 37, white],
  [912, 135, 21, '#e7552d'],
  [941, 172, 10, gold],
  [63, 670, 29, aqua],
  [128, 721, 12, lip],
  [973, 372, 40, gold],
])
  star(x, y, r, c, 12)
for (const [x, y, r] of [
  [292, 44, 8],
  [134, 643, 4],
  [789, 95, 4],
  [918, 274, 7],
  [78, 194, 6],
  [77, 718, 4],
  [293, 860, 17],
  [835, 286, 5],
])
  dot(x, y, r, 'none', '#ee683d', 2)
for (let j = 0; j < 12; j++)
  for (let i = 0; i < 7; i++) dot(923 + j * 9, 328 + i * 10 - j * 5, 3.2 - j * 0.24, gold)
end()
// Wind from the bright side. Leave air through the two curling tips.
g('wake')
p(
  'M527 118C278 -44 198 355 -63 246C32 355 175 315 232 257C154 379 -39 385 -38 590C45 430 173 559 269 447C199 559 115 545 91 674C166 552 246 695 419 567L624 458Z',
  'fire',
  ink,
  5,
)
p(
  'M349 188Q173 385 3 281C193 379 257 151 384 157M-3 525C60 384 206 446 255 292C204 421 64 361 -3 525',
  '#ff954e',
)
p(
  'M300 229C237 450 115 366 -9 555C110 444 238 527 338 336Q296 521 165 586C294 484 339 604 402 462L482 227Z',
  '#511242',
)
p(
  'M274 343C159 509 21 425 -8 630C29 502 133 581 237 503C166 622 -15 591 12 821C35 679 227 749 383 533L416 288Z',
  'curl',
  ink,
  4,
)
p('M333 346C245 622 51 538 17 761C87 610 274 771 388 434Q299 556 244 555Z', '#651048')
p(
  'M313 380C193 551 60 467 10 581C94 488 226 576 313 380M25 737C110 615 242 717 320 503C262 628 99 569 25 737',
  '#ff4255',
)
p('M222 479L181 512L183 500L101 525L136 507L115 508L177 489L151 506Z', '#ffba73')
stroke('M310 188C203 224 77 401 -49 185', 4, wine)
stroke('M314 229C143 456 48 304 -34 496', 6, ink)
stroke('M228 447C114 564 67 414 -22 625', 5, '#ffb462', 'shine')
stroke('M370 411C285 724 18 548 27 864', 7, ink)
stroke('M367 442C360 650 32 649 2 911', 3, lip)
stroke('M223 566C106 596 -12 644 36 822', 5, '#ff8a57')
stroke('M218 332C108 432 27 348 -42 501', 3, '#ffbb54')
end()
// Fitted naval jacket with a gathered shoulder, quilted sleeve and a gold collar stay.
g('uniform')
p(
  'M293 605Q388 567 451 561L624 562Q705 627 731 706C867 799 840 904 932 1040H85Q142 925 139 786Q140 665 293 605Z',
  'wool',
  ink,
  6,
)
p('M586 580Q645 575 667 532L702 654L614 708Z', 'porcelain', ink, 5)
p('M633 602L660 565L682 656L649 663Z', blue)
p('M432 425Q486 530 386 602L521 747L620 694Q554 571 596 460Z', 'hand', ink, 4)
p('M441 459L593 510L576 579Q545 612 503 617L534 695L397 584Q451 555 441 459', '#962243')
p('M379 594L419 561Q475 662 606 659L646 707L718 1022L513 994Z', 'porcelain', ink, 5)
p('M548 689L593 710L603 748L638 749L697 966Q600 830 571 745L524 763Z', '#5679b0')
p('M706 665Q728 687 742 721L766 881L635 718L674 633Z', '#102349', ink, 3)
p('M685 632Q798 716 826 936Q750 753 651 707Z', 'silk', ink, 4)
l('M688 648Q757 721 783 810L660 702', lemon, 5)
p('M606 680Q584 807 429 849Q476 824 486 794L328 880L390 774L527 684Z', '#0e1841', ink, 5)
p('M601 697Q548 779 403 809L436 700L304 650L415 584Z', 'wool', ink, 4)
l('M408 600Q474 689 580 707Q509 768 423 782', gold, 8)
l('M414 597Q480 677 586 700Q519 769 423 789', lemon, 2.5)
p(
  'M221 712Q211 632 353 615Q455 615 459 738Q466 804 421 899L447 1033H86Q149 929 147 843Q114 752 221 712',
  'porcelain',
  ink,
  5,
)
p(
  'M202 729C126 884 320 861 238 962L180 1038H397L386 942Q327 911 328 849L404 908L463 802Q385 859 282 742Z',
  '#608ac1',
)
p(
  'M138 1030Q215 946 166 844Q260 903 260 975L263 921Q301 999 364 1000L321 951Q381 997 386 839Q452 835 459 756Q430 891 448 1014Z',
  '#243e79',
)
p('M171 785C220 681 376 690 442 817L462 752C397 622 240 622 171 732Z', 'wool', ink, 5)
p('M166 755C214 653 386 650 450 783L446 799C372 669 224 675 165 773Z', 'copper', ink, 2)
stroke('M169 746C233 639 407 696 438 758', 5, white, 'shine')
p('M257 686L299 656L339 690L295 732Z', 'copper', ink, 4)
p('M274 687L299 669L325 691L295 716Z', navy)
star(298, 691, 15, sky, 4)
if (rev === 2) {
  p('M150 779C181 870 300 932 410 852L397 903C281 994 134 884 150 779Z', 'wool', ink, 4)
  l('M150 807C183 910 305 960 403 878', gold, 7)
  stroke('M157 822C210 936 325 929 392 888', 5, white, 'shine')
  p('M270 902L303 880L325 914L292 940Z', 'copper', ink, 3)
  p('M283 905L301 893L313 913L295 925Z', blue)
  star(298, 909, 9, white, 10)
  stroke('M206 853Q238 887 270 895', 11, lemon, 'fleck')
}
stroke('M212 820Q245 900 348 882', 6, blue)
stroke('M160 836Q208 939 121 997', 4, ink)
stroke('M402 795Q413 866 355 926', 8, navy)
stroke('M181 796Q187 759 247 744', 9, white, 'shine')
p('M668 741L746 925L815 1018L716 1010Z', navy)
for (let i = 0; i < 2; i++) {
  dot(686 + 26 * i, 825 + 80 * i, 16, 'copper', ink, 3)
  dot(690 + 26 * i, 819 + 80 * i, 5, white)
}
end()
g('streamer', rev ? 'rotate(13 530 709)' : '')
p('M560 694C328 814 330 531 60 717L-33 816Q120 704 240 804C384 920 529 826 567 749Z', 'silk', ink, 5)
p('M504 775Q406 856 301 753Q143 617 -25 799Q76 640 272 744Q383 814 504 775', '#0dcada')
l('M-21 795C160 560 323 948 543 727', lemon, 5)
p('M541 750C379 802 205 540 -49 748L-28 562C162 459 273 787 540 690Z', 'silk', ink, 6)
p('M-32 587Q79 528 216 677L157 600Q96 547 -17 556Z', sky)
p('M-12 665Q97 564 212 671Q315 773 488 704Q449 766 320 766Q146 634 -12 731Z', '#0d4286')
p(
  rev === 2
    ? 'M-80 547C118 481 231 715 402 699Q265 731 192 660C131 598 44 538 -74 604Z'
    : 'M-18 548C136 505 252 721 402 699Q265 731 192 660C131 598 44 558 -18 586Z',
  '#5dffdf',
)
l('M-18 704C172 552 254 843 488 729', gold, 8)
l('M-18 698C172 546 254 837 488 723', lemon, 2)
if (rev === 2) {
  stroke('M32 588C147 582 173 701 306 710', 9, white, 'shine')
  stroke('M101 642Q144 646 207 703', 13, '#4bfff6', 'fleck')
  stroke('M166 761Q308 846 435 789', 6, sky, 'shine')
  stroke('M387 749Q291 746 254 717', 5, navy)
}
star(67, 608, 25, white, 20)
star(101, 601, 9, lemon, 20)
end()
g('collar')
p('M314 485Q371 506 443 530C462 617 545 663 618 656L627 706C531 787 315 684 314 485Z', 'silk', ink, 5)
p('M332 535Q470 675 584 664Q499 674 345 582L401 629L365 613Q443 714 574 694Q400 771 332 535Z', '#025480')
stroke('M352 566Q448 668 560 667', 12, '#85ffe2', 'shine')
l('M330 541Q367 720 591 711', gold, 6)
l('M331 550Q369 727 584 717', lemon, 2)
p(
  'M597 676C561 883 227 950 284 1040L428 1021Q394 971 554 882L531 946C657 832 640 744 629 684Z',
  'silk',
  ink,
  5,
)
p('M582 768Q548 854 456 904Q578 876 530 946Q644 834 607 711Z', blue)
l('M598 743C531 926 339 888 320 1026', gold, 6)
stroke('M579 780Q564 817 478 864', 12, sky, 'shine')
if (rev) {
  stroke('M536 837Q462 930 419 928', 6, '#56ffdb', 'shine')
  stroke('M450 689Q394 654 374 619', 5, sky)
  p('M476 687Q525 702 594 686L581 710L547 702L553 697Z', '#174277')
}
p('M604 628L670 674L622 747L548 697Z', 'copper', ink, 5)
p('M606 644L654 679L619 727L563 695Z', navy)
dot(610, 685, 27, 'pearl', gold, 3)
star(620, 671, 16)
star(592, 695, 7, lemon)
end()
g('head', 'rotate(8 530 330)')
p(
  'M314 175Q467 -40 674 107C812 252 690 403 774 463Q740 465 708 430Q723 501 759 499Q658 534 635 449L447 500Q443 574 394 580L411 537Q352 566 305 538Q351 533 363 490C293 540 217 502 167 547Q189 484 267 457C196 456 165 436 152 400Q294 447 267 313Z',
  'red',
  ink,
  5,
)
p('M313 290Q325 496 231 511Q370 468 378 344L450 479L434 514Q559 583 695 468Q772 481 713 265Z', '#3f113c')
p('M692 291Q706 465 764 487Q703 487 682 366Z', '#fb3750')
const face =
  'M345 354C346 184 432 103 579 119Q718 127 719 294C717 362 711 399 699 440C689 475 648 523 603 550Q586 561 559 554C513 543 427 519 388 468Q348 427 345 354Z'
p(face, 'skin', ink, 5)
clip('face-edge', face)
p(
  rev
    ? 'M302 146H728V315Q646 281 594 194Q584 285 609 318Q548 288 513 225Q484 254 426 328L403 359L409 410Q416 429 455 449L398 436Q441 541 607 558L614 592L288 508Z'
    : 'M302 146H728V315Q676 300 594 194Q622 279 574 325L557 315L568 287Q485 317 429 348L401 373L414 409Q415 429 455 449L398 436Q441 541 607 558L614 592L288 508Z',
  '#ff9070',
)
p('M317 284L415 343L371 404Q405 433 484 450Q437 471 390 447L459 524L338 498Z', '#cc4254')
p('M510 547Q593 572 645 511L693 452Q648 537 591 571Z', '#fffbea')
e(478, 412, 86, 36, 'cheek')
e(686, 394, 51, 29, 'cheek')
for (let i = 0; i < 5; i++) {
  l(`M${448 + i * 11} ${413 - (i % 2) * 3}l5 -10`, '#f37565', 1.9)
  l(`M${665 + i * 7} 397l3 -8`, '#f37565', 1.4)
}
end()
p('M383 375C324 291 280 374 344 429Q367 450 389 436L398 423', 'hand', ink, 4)
p('M371 386Q338 341 331 381Q353 363 355 401L369 418L379 407Q357 401 371 386', '#b83748')
stroke('M341 379Q362 372 362 414', 3, wine)
g('pendant')
dot(361, 426, 15, 'copper', ink, 3)
dot(365, 421, 6, white)
l('M361 440L351 474', ink, 6)
l('M361 440L351 474', gold, 3)
p('M354 450L371 497L340 530L325 488Z', 'copper', ink, 3.5)
p('M351 467L361 496L341 518L334 489Z', 'pearl', ink, 2)
star(355, 480, 10)
end()
g('features')
function eye(side, x, y, sx, sy) {
  const name = side === 1 ? 'near' : 'far'
  g(name, `translate(${x} ${y}) scale(${sx * side} ${sy})`)
  stroke('M-78 -62Q-24 -106 42 -65', 10, wine, 'silk', [0, 0.99, 0.83, 0.3, 0])
  stroke('M-59 -69Q-20 -99 35 -70', 2, lip)
  stroke('M-70 -29C-52 -64 8 -64 39 -36', 3.3, lip)
  const opening = 'M-66 -12Q-48 -52 6 -43Q45 -37 61 2Q44 38 3 40Q-52 47 -66 -12Z'
  g(name + '-lids')
  g(name + '-open')
  p(opening, white)
  clip(name + '-edge', opening)
  g(name + '-gaze')
  const cx = side * 13
  e(cx, 0, 43, 49, 'sea', ink, 4)
  e(cx, -5, rev ? 20 : 24, rev ? 28 : 34, ink)
  if (rev) {
    stroke(`M${cx - 31} -10Q${cx - 33} 23 ${cx - 12} 28`, 6, '#03888e')
    dot(cx + 20, 20, 3, white)
    dot(cx - 9, 31, 2, white)
  }
  p(
    `M${cx - 40} -11q22 33 32 42l-8 -4l4 10q-23 -9 -28 -48M${cx + 37} 1q-10 6 -25 34l8 -6l-3 7q15 -9 20 -35`,
    sky,
  )
  p(`M${cx - 33} 20q31 31 62 -2q-9 28 -33 27q-19 -1 -29 -25`, '#fff8a5')
  e(cx - 13, -18, 11, 8, '#4356ac')
  end()
  p('M-72 -19Q-23 -46 48 -16L62 -66H-69Z', ink, null, 0, 'opacity=".35"')
  dot(24, -24, 13, white)
  dot(39, -10, 4, white)
  dot(-19, 12, 5, white)
  star(side * 14, 27, 10, white, -10)
  end()
  p(
    'M-86 -32Q-69 -26 -60 -32C-25 -69 46 -48 64 3C18 -59 -46 -32 -55 9L-68 2L-83 -7L-69 -6Q-90 -14 -96 -24Q-76 -14 -70 -18Z',
    ink,
  )
  p('M-72 -26L-89 -44L-61 -30Z', ink)
  stroke('M-63 5Q-49 41 -3 41', 3.6, wine)
  stroke('M-50 30Q-29 52 3 47', 2.3, '#ee7251')
  p('M-43 35L-50 40L-47 32L-58 31L-54 23Z', ink)
  if (rev === 2) {
    stroke('M-32 35Q-11 48 26 39', 2.8, wine)
    stroke('M-79 -46Q-48 -10 -30 -35', 4, ink)
    dot(-37, 23, 2, lemon)
  }
  dot(-51, 46, 2.7, white)
  end()
  g(name + '-half', '', 'opacity="0"')
  p('M-61 7Q-6 31 59 6Q-12 66 -61 7', white)
  p('M-31 15Q3 65 43 14Q19 21 -31 15', ink)
  p('M-82 -6Q-41 24 61 6Q-21 44 -82 -6', ink)
  end()
  g(name + '-closed', '', 'opacity="0"')
  p('M-82 4Q-19 46 59 5Q-2 62 -74 22L-87 13L-69 15Z', ink)
  stroke('M-56 34Q-6 51 45 23', 2, lip)
  end()
  end()
  end()
}
eye(1, 474, 354, 1, 1)
eye(-1, 659, 329, 0.74, 0.93)
if (rev) e(594, 398, 24, 18, 'cheek')
p(
  rev
    ? 'M583 386Q587 395 600 397L589 406L582 407Q589 397 583 386'
    : 'M586 377Q580 392 604 397L593 409L582 413Q578 397 586 377',
  '#f78a68',
)
stroke('M594 390Q612 398 591 407', 3.6, wine)
p('M584 389L595 395L584 397Z', white)
p('M530 453Q581 457 643 420C637 480 597 520 559 487Q538 473 530 453Z', '#782042', ink, 4)
p('M536 455Q588 456 639 424L634 437Q592 465 546 466Z', white)
p('M560 485Q591 452 620 472Q590 511 560 485', '#f86572')
p('M568 490Q581 473 608 481Q589 503 568 490', '#ffab93')
stroke('M521 457Q525 447 544 451', 3, wine)
stroke('M570 508Q592 516 607 504', 4, '#f78977')
dot(592, 504, 3, white)
end()
g('windward')
p(
  'M393 398C370 268 464 303 485 157Q509 282 598 306Q563 278 557 213C606 277 683 230 729 342L713 293Q757 341 778 333C700 264 800 81 545 60Q441 -14 324 110C241 192 245 326 291 373Q281 339 299 308C312 354 352 336 393 398Z',
  'fire',
  ink,
  4.5,
)
p('M299 282C322 106 468 64 539 67Q463 22 358 112Q277 187 282 258Q295 209 323 187Z', '#ff6345')
p(
  'M301 200Q349 90 487 59L458 80L490 70Q350 121 301 200M567 79Q660 84 714 161Q647 94 591 95L599 91Z',
  '#ffa54b',
)
p('M711 292C667 191 536 219 541 99Q584 163 655 164L632 145Q712 174 711 292', '#ff6739')
p(
  'M546 112C541 193 636 230 701 239L664 210Q723 228 742 293C650 191 615 306 546 112M537 120Q491 210 587 296Q461 233 537 120M455 130Q454 227 393 246L430 207L342 269L367 262L325 332Q344 281 367 229Z',
  '#a41143',
)
p('M388 387Q319 314 359 228Q313 277 337 323Q314 313 308 283Q290 344 345 361L365 362Z', wine)
p('M549 67C647 -38 720 69 687 108C671 28 611 51 549 67Z', '#fa5246', ink, 2.5)
p('M561 68Q500 -6 422 24Q502 20 537 74Z', '#ff995d', ink, 3)
stroke('M488 136C419 275 250 247 198 385', 7, ink)
stroke('M471 119C389 232 272 224 240 378', 5, lip)
stroke('M548 71C491 146 474 298 605 305', 3.2, wine)
stroke('M537 79C592 172 620 176 669 219', 3.3, wine)
stroke('M552 70C657 50 764 140 737 275', 4, wine)
stroke('M568 72C722 43 677 310 811 348', 3, lip)
stroke('M292 289C220 96 412 -8 538 65', 3.2, lip)
stroke('M430 74Q307 117 286 263', 5, '#ffebb0', 'shine')
stroke('M512 93C414 117 441 282 357 335', 15, '#ff795b', 'shine')
stroke('M571 104Q641 112 683 172', 13, '#ffd378', 'shine')
stroke('M498 133Q464 225 520 269', 8, '#ff8868', 'shine')
p(
  'M424 151L388 186L398 168L360 187L379 163L369 167Q391 134 439 128L423 140L467 130L430 166L436 146Z',
  '#ffb972',
)
p('M457 147L487 117L477 143L457 157L467 137M500 126L517 111L509 141L500 151Z', '#ffdf86')
p('M612 137L639 149L637 145L682 160L670 144L690 152L676 135L645 121L658 134L616 119Z', '#ffe393')
p('M670 137L697 149L704 161L686 156Z', white)
for (const [x, y, r] of [
  [401, 150, 7],
  [384, 169, 3],
  [420, 148, 3],
  [642, 126, 6],
  [661, 132, 3],
  [455, 136, 3],
  [686, 164, 3],
])
  dot(x, y, r, white)
end()
g('tress')
p('M479 180C484 302 297 370 484 466Q290 419 383 274Q320 338 348 371C288 317 395 248 439 211Z', 'red', ink, 4)
p('M392 284Q349 387 438 440Q315 379 392 284', '#f7444e')
stroke('M456 196C439 294 282 367 456 479', 4, wine)
stroke('M484 160C482 281 344 382 506 427', 4, wine)
stroke('M423 202C390 231 345 302 355 348', 9, '#ffb850', 'shine')
stroke('M408 384Q423 431 484 457', 4, '#f77651', 'shine')
end()
if (rev === 2) {
  stroke('M505 153Q518 271 581 291', 6, '#ff8564')
  stroke('M490 144Q433 236 394 307', 5, wine)
  stroke('M368 333Q381 478 526 461', 4, ink)
  stroke('M325 183Q362 115 481 94', 14, '#ffd576', 'fleck')
  stroke('M565 91Q622 73 688 121', 12, lemon, 'fleck')
  stroke('M738 187Q737 251 775 307', 4, '#ffc95e')
  stroke('M285 327Q264 420 201 420', 12, '#df1a48')
  stroke('M299 391Q286 462 206 463', 4, '#f94157')
}
g('pin', 'translate(324 210) rotate(-32)')
p('M-9 21Q-30 -10 -95 -14L-54 -33L-74 -45L-29 -47L-44 -65Q1 -64 15 -12Z', 'copper', ink, 3)
p('M-55 -23L-12 -4L-38 -26L-21 -24L-26 -37L-5 -17L-8 -39L9 -1Z', blue)
dot(0, 0, 34, 'copper', ink, 4)
dot(0, 0, 23, 'pearl', ink, 3)
star(10, -11, 18)
star(-32, 9, 9, lemon)
end()
end()
// The compass sits between the far palm and the near thumb.
g('bearing')
p(
  'M864 786L831 710L775 588Q778 533 830 535L895 521Q949 533 970 594L971 659Q973 710 1002 730L973 810Z',
  'hand',
  ink,
  5,
)
p('M811 625L859 569Q921 540 952 599L976 737L900 783Z', '#c3404a')
g('compass', 'translate(775 656) rotate(12)')
dot(0, -124, 24, 'copper', ink, 4)
dot(0, -124, 13, wine, ink, 3)
p('M-24 -105L-27 -127H27L24 -105Z', 'copper', ink, 4)
dot(0, 0, 119, navy, ink, 6)
dot(0, 0, 114, 'copper', ink, 2)
dot(0, 0, 102, 'none', lemon, 2)
dot(0, 0, 95, 'sea', ink, 6)
dot(0, 0, 73, navy, lemon, 2)
dot(0, 0, 63, 'none', aqua, 2)
for (let i = 0; i < 48; i++) {
  g('', `rotate(${7.5 * i})`)
  l('M0 -92V' + (i % 3 ? '-86' : '-78'), i % 3 ? white : gold, i % 3 ? 1.8 : 4)
  if (i % 6 === 0) {
    p('M0 -67L14 -9L0 0L-14 -9Z', i % 12 ? sky : lemon, ink, 2)
    p('M0 -65V0L14 -9Z', i % 12 ? aqua : '#e98126')
    dot(0, -106, 5, navy, lemon, 1)
  }
  end()
}
g('needle', 'rotate(23)')
p('M0 -82L15 0L0 82L-15 0Z', white, ink, 3)
p('M0 -82L15 0H-15Z', '#ff2645')
p('M0 0L15 0L0 82Z', '#0794ba')
dot(0, 0, 16, 'copper', ink, 3)
dot(0, 0, 8, wine)
dot(3, -4, 4, white)
end()
p('M-66 -62Q-18 -116 51 -77L-61 66Q-78 52 -87 30Z', white, null, 0, 'opacity=".20"')
p('M62 -65L70 -55L-37 82L-50 75Z', white, null, 0, 'opacity=".25"')
stroke('M-91 -57Q-52 -125 25 -107', 7, white, 'shine')
stroke('M-96 -12Q-94 58 -45 80', 4, '#fff098')
if (rev === 2) {
  stroke('M-78 90Q-55 108 -14 113', 10, lemon, 'fleck')
  stroke('M-45 -88Q-6 -108 40 -91', 7, white, 'fleck')
}
star(50, -97, 33)
star(-99, 47, 16, white, 10)
end()
g('fingers')
p(
  'M947 576Q941 535 909 506L870 466Q855 451 832 461L758 494Q739 503 752 516Q763 526 782 522L845 504L871 544L871 574Z',
  'skin',
  ink,
  4,
)
if (rev) {
  p('M872 537L851 485L820 497L856 471L893 511Z', '#ffc88b')
  stroke('M787 492Q811 478 834 472', 6, white, 'shine')
}
p('M762 520L850 491L891 546L873 558L845 505L783 523Z', '#ed7059')
p('M876 545L883 522Q892 515 904 527L939 560L957 604L948 633L923 602L897 578L897 555Z', 'skin', ink, 4)
p('M886 580Q879 553 898 548Q919 550 940 578L959 628L945 652L915 614Z', 'hand', ink, 4)
p('M915 622Q889 605 894 584Q899 565 919 582L956 622L966 688L931 730L879 749L862 708Z', 'skin', ink, 4)
p(
  'M855 755Q808 728 820 681L846 636Q860 611 882 617Q893 621 886 640L868 678Q919 660 945 694Q970 738 1001 750L920 816Z',
  'hand',
  ink,
  4.5,
)
if (rev) {
  p('M873 705Q879 695 916 688Q876 673 866 681Z', '#fa9674')
  stroke('M931 709Q918 715 910 749', 3, lip)
  stroke('M944 637Q927 591 901 591', 4, white, 'shine')
  stroke('M904 557Q916 563 927 582', 4, white, 'shine')
}
p('M839 668L851 639Q862 623 875 627L866 649Q860 670 839 668', '#ffb99c', lip, 2)
p('M749 506L781 491Q793 498 781 505L752 515Z', '#ffc0af', lip, 1.5)
stroke('M836 684Q846 674 867 679', 2.8, wine)
stroke('M890 710Q923 662 959 708', 3, lip)
stroke('M826 475Q846 459 863 473', 5, white, 'shine')
stroke('M913 518Q923 532 923 545', 3, white)
end()
p('M823 775Q930 786 993 702L1061 808L997 1031L817 1018Z', 'wool', ink, 6)
p('M817 812Q929 844 1010 735L986 698Q934 777 830 758Z', 'porcelain', ink, 5)
p('M820 802Q934 821 1002 722L994 711Q926 790 826 781Z', 'copper', ink, 3)
p('M828 828L794 1044L992 1015Q917 984 963 852L915 912L927 849Q894 909 826 941L870 814Z', navy)
stroke('M830 825Q941 846 1026 743', 6, lemon, 'shine')
stroke('M971 827Q889 926 945 1000', 9, blue)
star(970, 761, 19)
end()
for (const [x, y, r, c] of [
  [154, 392, 30, lemon],
  [115, 423, 12, white],
  [734, 130, 27, white],
  [738, 147, 8, white],
  [64, 855, 21, gold],
  [783, 856, 37, lemon],
  [752, 822, 9, white],
  [72, 335, 8, white],
  [320, 140, 12, white],
])
  star(x, y, r, c, 9)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000" stroke-linejoin="round" stroke-linecap="round"><defs>${defs}</defs>${body}</svg>`
writeFileSync(out + '.svg', svg)
for (const width of [112, 820, 1600])
  writeFileSync(
    out + '-' + width + '.png',
    new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng(),
  )
console.log({ mode, rev, marks, bytes: svg.length })
