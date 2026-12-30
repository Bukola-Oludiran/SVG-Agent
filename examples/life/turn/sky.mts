/** The observatory. All distances here belong to the 1920 × 1080 film
 * gate. There is no external texture, image reference or font. */
const tau=Math.PI*2
const f=(n:number)=>Math.round(n*100)/100
const circle=(x:number,y:number,r:number,fill:string,opacity=1)=>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" opacity="${f(opacity)}"/>`
function star(x:number,y:number,r:number,color:string,opacity=1,turn=0){
  return `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(turn)}) scale(${f(r)})" fill="${color}" opacity="${f(opacity)}" d="M0-1C.067-.23 .17-.07 .72 0C.17 .057 .062 .16 0 1C-.062 .16-.17 .057-.72 0C-.17-.07-.067-.23 0-1Z"/>`
}
const glow=(id:string,c:string,s:string)=>`<radialGradient id="${id}"><stop stop-color="${c}"/><stop offset=".29" stop-color="${s}" stop-opacity=".53"/><stop offset="1" stop-color="${s}" stop-opacity="0"/></radialGradient>`
export const defs=`<defs>
  <linearGradient id="sky" x2="0" y2="1">
    <stop stop-color="#1c2449"/><stop offset=".255" stop-color="#384e7c"/>
    <stop offset=".536" stop-color="#756e9c"/><stop offset=".733" stop-color="#c17c86"/>
    <stop offset=".885" stop-color="#ffa15b"/><stop offset="1" stop-color="#fec17a"/>
  </linearGradient>
  <linearGradient id="stratus" x2="0" y2="1">
    <stop stop-color="#f1c2af"/><stop offset=".27" stop-color="#c98b9e"/><stop offset="1" stop-color="#526088"/>
  </linearGradient>
  <linearGradient id="arch" x2="0" y2="1">
    <stop stop-color="#8e91c5"/><stop offset=".35" stop-color="#f2c997"/><stop offset=".76" stop-color="#ffc17c"/><stop offset="1" stop-color="#be91a5"/>
  </linearGradient>
  ${glow('ember','#fffcea','#ffb242')}
  ${glow('rose','#ffc6ad','#ffa76e')}
  ${glow('mist','#82ccdf','#5076bc')}
  ${glow('sun','#ffefbf','#ffb676')}
  ${glow('ice','#cafff2','#65c4e8')}
  <radialGradient id="corners" gradientTransform="translate(.5 .44) scale(1.14 1.25) translate(-.5 -.44)">
    <stop stop-color="#252048" stop-opacity="0"/><stop offset=".46" stop-color="#252048" stop-opacity="0"/>
    <stop offset=".88" stop-color="#170e2d" stop-opacity=".27"/><stop offset="1" stop-color="#160b25" stop-opacity=".36"/>
  </radialGradient>
</defs>`
function seed(n:number){
  return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}
}
function firmament(a:number){
  let s=''
  const random=seed(63181)
  for(let i=0;i<324;i++){
    const x=random()*1920,y=random()*826,r=.47+random()**3*1.97
    const v=(.55+.29*Math.cos(i*37+a*(1+i%3)))*(.41+.59*(1-y/830))
    if(i%13===0){
      const z=r*(i%2?8:6)
      s+=circle(x,y,z*4.1,i%3?'url(#ember)':'url(#ice)',v*.41)
      s+=star(x,y,z,'#ffe1a3',v*.87)+circle(x,y,r,'#fff7df',v)
    }else s+=circle(x,y,r,i%2?'#ffe3b7':'#c3e8fd',v)
  }
  return `<g id="sky-lights">${s}</g>`
}
function astrolabe(a:number){
  let s=''
  const fine='#ffe9b1'
  const ring=(r:number,w:number,o:number)=>`<circle r="${r}" stroke-width="${w}" opacity="${o}"/>`
  const center=ring(60,1,.48)+ring(53,1.2,.67)+ring(37,1,.36)
  // The armillary rings turn through exact subdivisions on the cut.
  for(let i=0;i<144;i++){
    const r=i%12===0?39:i%3===0?22:11
    s+=`<path d="M0 -789v${r}" stroke-width="${i%3?1.25:2.1}" opacity="${i%12?.53:.85}" transform="rotate(${i*2.5})"/>`
    if(i%12===0)s+=`<path transform="rotate(${i*2.5})" d="M0-832L8-798L0-737L-8-798Z" stroke-width="1.65"/>`
  }
  let b=`<g transform="translate(960 839)" stroke="url(#arch)" fill="none" opacity=".54">${ring(797,1.8,.72)+ring(790,3,.78)+ring(745,1.2,.82)+ring(709,.92,.57)}<g stroke="#ffdfae" transform="rotate(${f(30*a/tau)})">${s}</g></g>`
  b+=`<g fill="none" stroke="${fine}" opacity=".49"><path d="M960 50V263 M960 396V584 M907 330H851 M1013 330H1069" stroke-width="1.1"/><path d="M953 154L960 117L967 154L960 199Z M954 487L960 444L966 487L960 519Z"/>
  <g transform="translate(960 330)">${center}<path d="M-66 0L0-76L66 0L0 76Z" opacity=".56"/><path d="M-75 0Q-29-7-16-15Q-4-26 0-82Q6-28 16-15Q36-1 75 0Q27 5 16 15Q4 30 0 82Q-8 33-16 15Q-31 4-75 0Z" stroke-width="1.5"/></g></g>`
  const breath=.71+.19*Math.sin(a*2)
  return b+circle(960,330,184,'url(#ember)',breath*.5)+circle(960,330,66,'url(#sun)',breath*.46)+
    star(960,330,47,'#ffda83',.96)+star(960,330,26,'#ffffdd',.95)+circle(960,330,4.3,'#fffef8')
}
function clouds(a:number){
  const a0=43*Math.cos(a),a1=35*Math.sin(a)
  return `<g id="stratus-layer" fill="url(#stratus)">
    <path opacity=".27" transform="translate(${f(a0)} 0)" d="M-140 530Q28 488 134 507C177 425 249 466 288 454C341 388 477 381 510 454Q593 444 637 487L821 508Q581 506 471 540L-140 703Z"/>
    <path opacity=".38" transform="translate(${f(a1)} 0)" d="M2030 328C1946 336 1911 356 1846 365Q1800 313 1742 342Q1705 283 1641 306Q1610 337 1552 351L1348 408L2050 381Z"/>
    <path opacity=".39" transform="translate(${f(a1)} 0)" d="M-130 702C80 692 198 698 327 671Q423 613 536 649Q647 577 758 632C786 647 841 651 940 655L887 666L1123 673Q977 691 738 701L-130 973Z"/>
    <path opacity=".56" transform="translate(${f(-a0)} 0)" d="M2038 559Q1770 529 1594 605Q1481 558 1421 627Q1330 580 1270 666C1186 685 1018 694 944 711L1236 702L1147 719L1660 729L2041 642Z"/>
    <path opacity=".44" d="M-199 811Q120 749 278 808Q420 782 519 820Q590 755 692 798Q734 766 787 794L905 808L822 813L1066 819L726 846L-204 932Z"/>
    <path opacity=".65" d="M2023 786Q1839 718 1653 784C1557 743 1435 792 1400 805Q1296 776 1245 831L942 850Q1087 851 1212 859L2090 980Z"/>
  </g>`
}
function hills(){
  let out=''
  const next=seed(36773)
  for(let j=0;j<3;j++){
    const h=858+j*95
    const height=(x:number)=>h+48*Math.sin(x*.008+j)*Math.cos(.002*x)+68*Math.sin(.002*x)-152*(x/960-1)**2
    let d=`M-40 1100V${f(height(-40))}`
    for(let x=-40;x<=1960;){
      const y=height(x),w=11+next()*66
      d+=`L${f(x)} ${f(y-next()*13)}L${f(x+w*.43)} ${f(y-next()*29)}`
      if(next()<.19){
        const u=12+next()*95
        d+=`v-${f(u*.38)}l4 0l4-${f(u*.62)}l4 ${f(u*.62)}h4v${f(u*.37)}`
      }
      x+=w
    }
    out+=`<path d="${d}V1120H-40Z" fill="${['#a45f7a','#514875','#302950'][j]}" opacity="${.56+j*.15}"/>`
  }
  return out
}
const town=hills()
export function sky(a:number){
  return defs+'<g id="observatory"><rect width="1920" height="1080" fill="url(#sky)"/>'+
    circle(347,365,735,'url(#mist)',.52)+circle(1610,368,815,'url(#mist)',.50)+
    circle(960,902,709,'url(#rose)',.51)+firmament(a)+clouds(a)+town+
    circle(960,855,512,'url(#sun)',.85)+circle(960,856,112,'url(#ember)',.58)+circle(960,856,29,'#fff7cc',.88)+astrolabe(a)+'</g>'
}
export function air(a:number){
  const rnd=seed(3877)
  let s='<g id="light-in-air">'
  for(let i=0;i<41;i++){
    const t=tau*rnd(),x=rnd()*1920+57*Math.cos(t+a),y=764+rnd()*420+67*Math.sin(2*t+a)
    const v=.176+.163*Math.cos(t-a*2)
    const r=rnd()*3.7+1.2
    s+=circle(x,y,r*6,'url(#ember)',v)+circle(x,y,r,'#ffebbd',v)
  }
  return s+'<rect width="1920" height="1080" fill="url(#corners)"/></g>'
}
