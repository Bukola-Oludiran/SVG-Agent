/** A printable sequence of original exposures. Fit all four renders
 * inside their own scope so that paint servers do not collide. */
import {Resvg} from '@resvg/resvg-js'
import {writeFileSync,existsSync} from 'node:fs'
import {frame} from './scene.mts'
import {intent} from './score.mts'
const out=process.argv[2]
if(!out||['svg','png'].some(ext=>existsSync(out+'.'+ext)))throw Error('Choose a new file stem for the study.')
const ink='#21192e',soft='#514854',teal='#006974',red='#ab3929',paper='#fbf6ee',line='#cfc4b8'
const serif="Georgia, 'Times New Roman', serif",mono="Menlo, 'DejaVu Sans Mono', monospace",body="Arial, 'DejaVu Sans', sans-serif"
const text=(x:number,y:number,s:string,size=30,f=body,c=ink,end=false,strong=false)=>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${c}" font-family="${f}" text-anchor="${end?'end':'start'}" font-weight="${strong?'bold':'normal'}">${s}</text>`
const rule=(x:number,y:number,w:number,c:string,h=2)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
function note(x:number,y:number,s:string,c=red,end=false){return text(x,y,s,27,mono,c,end,true)}
const pct=(t:number)=>Math.round(100*intent(t).share)
let art=rule(0,0,2560,paper,2232)
art+=note(80,68,'A SONG FOR SIX   /   THE LAST KEY')+note(2480,68,'HAND STUDY   /   02',red,true)+
  text(76,165,'How the key changes hands',80,serif)+
  text(2478,145,'Oru holds the ring. Ama takes the shaft.',36,body,soft,true)+rule(80,202,2400,ink,3)

function block(i:number,t:number,title:string,description:string){
  const x=80+i%2*1224,y=244+Math.floor(i/2)*826
  const pose=frame(t,{shot:'hands',quality:'detailed',pass:'color'})
  const content=pose.svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'')
     .replace(/\bid="/g,`id="s${i}-`).replace(/url\(#/g,`url(#s${i}-`)
  const a=pct(t)
  let box=`<svg x="${x}" y="${y}" width="1176" height="661.5" viewBox="0 0 1920 1080" overflow="hidden">${content}</svg>`
  box+=note(x,y+724,String(t).padStart(3,'0'))+text(x+84,y+725,title,48,serif)
  box+=note(x+1176,y+724,'AMA  '+a+'%',teal,true)+text(x,y+779,description,32,body,soft)
  return `<g id="exposure-${t}">${box}</g>`
}
art+=block(0,82,'First contact','The shaft touches Ama’s palm. Oru still holds all the weight.')
art+=block(1,128,'Hesitation','Ama’s thumb is in place. Oru starts to draw the key back.')
art+=block(2,170,'Full support','Ama carries the whole key. Oru still touches the ring.')
art+=block(3,188,'Release','The glove clears the ring. Ama steadies the key in one hand.')
art+=rule(80,1898,2400,ink,3)
art+=text(80,1988,'Ama’s share of the weight',45,serif)+
  text(80,2052,'Her grip stays closed as her share',31,body,soft)+
  text(80,2099,'falls from 44% to 27% before the nod.',31,body,soft)
const px=(t:number)=>894+(t-82)/106*1516,py=(t:number)=>2101-intent(t).share*116
const pts=Array.from({length:213},(_,i)=>82+i/2).map(t=>[+px(t).toFixed(2),+py(t).toFixed(2)])
const curve='M'+pts.map(p=>p.join(' ')).join('L')
art+=rule(894,1985,1516,line)+rule(894,2101,1516,line)
art+=`<path d="${curve}V2101H894Z" fill="#c6e5d9"/><path d="${curve}" fill="none" stroke="${teal}" stroke-width="7"/>`
for(const t of [82,111,128,145,170,188]){
  const x=px(t),y=py(t)
  art+=rule(x-1,y,2,line,2118-y)+`<circle cx="${x}" cy="${y}" r="10" fill="${teal}" stroke="${paper}" stroke-width="3"/>`+
    text(x-21,y-28,pct(t)+'%',26,mono,teal,false,true)+text(x-24,2164,String(t).padStart(3,'0'),26,mono,soft)
}
art+=note(80,2170,'ORIGINAL FRAMES   /   30 FPS',red)
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="2232" viewBox="0 0 2560 2232" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`
const ids=[...svg.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
if(ids.length!==new Set(ids).size||[...svg.matchAll(/url\(#([^)]+)\)/g)].some(m=>!ids.includes(m[1])))throw Error('Check the plate references.')
const png=new Resvg(svg).render().asPng()
writeFileSync(out+'.svg',svg,{flag:'wx'})
writeFileSync(out+'.png',png,{flag:'wx'})
console.log('Saved study',out)
