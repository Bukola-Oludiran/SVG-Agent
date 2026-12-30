/** The escapement at dusk. A drawn set in film coordinates. The inset
 * uses broader pools of colour, as if the glass were out of focus. */
import {key} from './score.mts'
const tau=Math.PI*2,rad=tau/360
const f=(x:number)=>String(Math.round(x*100)/100)
const fill=(s:string)=>s.startsWith('@')?'url(#'+s.slice(1)+')':s
const circle=(x:number,y:number,r:number,c:string,a=1,s='none',w=0)=>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill(c)}" opacity="${f(a)}" stroke="${fill(s)}" stroke-width="${w}"/>`
const box=(x:number,y:number,w:number,h:number,c:string,a=1)=>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill(c)}" opacity="${f(a)}"/>`
const path=(d:string,c:string,a=1,s='none',w=0)=>
  `<path d="${d}" fill="${fill(c)}" opacity="${f(a)}" stroke="${fill(s)}" stroke-width="${f(w)}"/>`
const line=(d:string,c:string,w:number,a=1)=>path(d,'none',a,c,w)
const shift=(x:number,y:number,art:string,spin=0,k=1,a=1)=>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(spin)}) scale(${f(k)})" opacity="${f(a)}">${art}</g>`
const pt=(x:number,y:number)=>f(x)+','+f(y)
const polar=(r:number,a:number)=>pt(r*Math.sin(rad*a),-r*Math.cos(rad*a))
function seq(n:number,row:(i:number)=>string){
  let s=''
  for(let i=0;i<n;i++)s+=row(i)
  return s
}
function seed(n:number){
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
}
const stops=(a:string[])=>a.map(v=>{
  const [x,c,o]=v.split(' ')
  return `<stop offset="${x}" stop-color="#${c}" stop-opacity="${o??1}"/>`
}).join('')
const wash=(id:string,...a:string[])=>`<linearGradient id="${id}" x2="0" y2="1">${stops(a)}</linearGradient>`
const bloom=(id:string,...a:string[])=>`<radialGradient id="${id}">${stops(a)}</radialGradient>`
const ring=(r:number,width:number,c:string,o=1)=>circle(0,0,r,'none',o,c,width)
const stars=['#fff7bc','#a9fff9','#ffe5be','#fff6de']
export const defs='<defs>'+
  wash('dusk','0 162246','.238 305184','.447 956e9a','.614 ed9386','.71 ffbb6e','.83 be6871','1 562c57')+
  wash('islands','0 ffc795','.41 eb8b79','1 9d5478')+
  wash('lead','0 272345','.42 453354','.73 885067','1 442b4b')+
  wash('rim','0 a27367','.17 fda56d','.28 ffdc96','.55 ce8064','.69 822f48','1 dd815d')+
  wash('cloud','0 ffc083','.3 e78189','1 915e8e')+
  wash('bank','0 ffde94','.16 ffae76','.56 f08474','1 b56278')+
  wash('bevel','0 fbc385','.4 b36b57','.61 7a4658','1 443151')+
  wash('frost','0 0e203f','.19 274373','.46 675783','.69 ad697c','.9 743951','1 492445')+
  bloom('sun','0 fff8bc','.18 fff09e .84','.37 ffcc6d .61','.71 ff8f57 .22','1 f98158 0')+
  bloom('corona','0 fffbd2','.12 fff9ba .91','.34 ffd368 .56','.63 f49241 .23','1 ff6e41 0')+
  bloom('haze','0 fff0b4 .94','.22 ffdb9e .88','.64 ff9465 .42','1 fa895d 0')+
  bloom('lilac','0 c4d9fc .9','.4 9085cd .65','1 5e77c2 0')+
  bloom('aqua','0 a2fff7','.27 53dbc9 .64','1 178cbb 0')+
  bloom('lens','0 fff5c7 .03','.83 ffe28a .21','.94 fff8bc .29','1 fff2a4 0')+
  bloom('edge','0 17143b 0','.53 180d38 0','.79 170f38 .18','1 1a1237 .45')+
  '</defs>'
const ray=(x:number,y:number,r:number,c:string,a=1,o=0)=>shift(x,y,
  path('M0-1C.053-.19 .11-.057 .706 0 .102 .044 .044 .16 0 1-.044 .16-.1 .044-.706 0-.11-.057-.054-.19 0-1Z',c,a),o,r)

function gear(teeth:number,r:number,h:number,bands:number,spokes:number){
  const points:string[]=[]
  const d=360/teeth
  for(let k=0;k<teeth;k++){
    const u=k*d
    for(const [a,b] of [[-.5,0],[-.27,0],[-.2,.88],[-.146,1],[.146,1],[.2,.88],[.27,0]])
      points.push(polar(r+h*b!,u+d*a!))
  }
  const slot=r-bands
  const dark='#2d1b3d',body='@lead'
  const ribs=seq(spokes,k=>shift(0,0,
    path(`M-18 0L-9 -${f(slot-25)}Q-12 -${slot} -38 -${slot+5}H38Q12 -${slot} 9 -${f(slot-25)}L18 0Z`,body,.95,dark,3)+line('M-7 -33L-4 -'+(slot-5),'#db835a',1.7,.7),
    k*360/spokes))
  return ribs+`<path fill-rule="evenodd" d="M${points.join('L')}ZM${slot},0A${slot},${slot} 0 1 1 -${slot},0A${slot},${slot} 0 1 1 ${slot},0" fill="url(#lead)" stroke="#2d1a39" stroke-width="3"/>`+
    line('M'+points.join('L')+'Z','#e89864',1.8,.84)+ring(slot+3,3.5,'#bf7560',.68)+ring(r-8,1.25,'#ffc177',.66)+
    seq(spokes,i=>shift(0,0,circle(0,-slot-13,6,'#281c36',.7,'#d99066',1.56),i*360/spokes))+
    circle(0,0,43,body,1,dark,4)+ring(34,2,'#dda564')+circle(0,0,20,dark,1,'@bevel',5)
}
function sector(r:number,s:number,a:number,b:number){
  return `M${polar(r,a)}A${r} ${r} 0 0 1 ${polar(r,b)}L${polar(s,b)}A${s} ${s} 0 0 0 ${polar(s,a)}Z`
}

function canopy(){
  const metal='#2d2446',edge='#f9be78',fine='#ffe6a7'
  let arcs=circle(0,0,788,'none',.92,metal,62)
  for(const [r,w] of [[822,5],[814,2],[770,2],[763,6],[754,1.8]])arcs+=ring(r!,w!,'@rim')
  arcs+=seq(39,i=>{
    const a=(i-19)*5,k=i%3
    const g=['#287b91','#2d5774','#405583'][k]!
    const lead=path(sector(625,750,-2.5,2.5),g,k?.31:.38,edge,1.21)
    const gem=path('M0-754L8-783 0-809 -8-783Z',k===1?'#42cab4':'#743f58',1,edge,1.56)
    const trim=k===1?gem:path('M0-769L5-779 0-789 -5-779Z','#fead58',.9)
    const strut=i%6===1?path('M-13-753L-5-671 0-636 5-671 13-753Z',metal,.86,edge,2.05):''
    return shift(0,0,lead+trim+strut,a)
  })
  arcs+=ring(739,4,metal)+ring(735,2,edge,.93)+ring(641,4,metal,.65)+ring(640,2.1,fine,.69)
  arcs+=ring(626,2.8,'#864a5c',.6)+ring(625,1.36,fine,.79)+ring(610,1.43,'#f3bb9d',.44)
  const marks=seq(101,i=>{
    const major=i%5===0,stop=major?665:698
    return shift(0,0,line('M0 -721V-'+stop,major?edge:fine,major?3:1.24,major?.87:.52)+
      (major?circle(0,-656,3.5,fine,.88):''),(i-50)*1.5)
  })
  const fan=seq(7,i=>shift(0,0,
      path('M0-624C8-550 55-541 107-605Q61-556 0-560Q-61-556-107-605Q-55-541 0-624Z','#a69dda',.155)+
      line('M0-621Q24-513 108-611M0-621Q-24-513-108-611','#ffe6a8',1.46,.51)+
      line('M0-585L0-295','#fcc58c',1.2,.3),(i-3)*20))
  return arcs+marks+fan
}
function crown(){
  const gold='#ffdda0'
  const rays=seq(16,i=>shift(0,0,
    path('M-4-29L0-'+(i%4===0?70:i%2?39:51)+' 4-29 0-31Z',gold,i%2?.57:.91),
    i*22.5))
  return line('M0-184V-36M0 41V120',gold,1.44,.7)+
    ring(71,1.46,gold,.47)+ring(49,1.16,gold,.63)+rays+
    circle(0,0,29,'#3e466c',1,gold,2.25)+ring(24,1.08,gold,.83)+
    path('M0-19L5-6 18 0 5 6 0 19 -5 6 -18 0 -5-6Z',gold)+
    circle(0,0,4,'#ffffcf')+circle(0,105,4.2,gold)+path('M0 117L4 132 0 148 -4 132Z',gold)
}
const leftWheel=gear(41,310,23,36,10),rightWheel=gear(34,247,21,37,7),frame=canopy(),ornament=crown()
function buildings(){
  const rand=seed(1052)
  function row(y:number,h:number,c:string,front:boolean){
    let a='',x=-4
    for(;x<1935;){
      const w=rand()*57+11,X=f(x),C=f(x+w*.5)
      const r=rand(),z=y-h*(rand()**2*.85+.07)
      const roof=rand()
      const top=roof<.49?`L${pt(x+w*.5,z-w*.48)}L${pt(x+w,z)}`:
        roof<.71?'l'+pt(w*.12,-8)+'h'+f(w*.76)+'l'+pt(.12*w,8):'h'+f(w)
      a+=path(`M${X} ${y+12}V${f(z)}${top}V${y+12}Z`,c)
      if(r<.37){
        a+=path(`M${C} ${z+3}l-7 -9 1-29 6-27 6 27 1 25Z`,c)
        a+=line(`M${C} ${z}V${f(z-80)}`,c,1.14)
        a+=circle(x+w/2,z-80,2.28,'#ffe88c',.78)
      }
      for(let i=0;i<Math.min(8,w/6);i++){
        const b=rand()
        if(!front||b<.38)continue
        a+=box(x+4+rand()*(w-9),z+5+rand()*(y-z),b*2.86,4+rand()*4,'#ffcf83',.43+rand()*.5)
      }
      x+=w-.93
    }
    return a+box(-30,y,1980,1180-y,c)
  }
  return row(909,132,'#ab555e',false)+row(980,137,'#88415f',true)+row(1088,158,'#472c50',true)
}
const skyline=buildings()
function bank(seedValue:number,x:number,y:number,c:string,w:number,h:number){
  const rand=seed(seedValue)
  let d='M0 0',u=0
  for(let i=0;i<8;i++){
    const a=(.065+rand()*.112)*w,r=(.116+rand()**2*.571)*h
    d+=`q${pt(a*.35,-r*1.84)} ${pt(a,8-r*.294)}`
    u+=a
  }
  return shift(x,y,path(d+'l'+pt(w*.398,17)+'l'+pt(-u-w*.536,8)+'L-162,6Q-61,6 0,0Z',c))
}
const clouds=bank(791,542,593,'@cloud',385,31)+bank(414,1399,506,'@cloud',486,34)+
 bank(2434,858,653,'@bank',700,23)+bank(512,80,683,'@bank',790,78)+bank(1294,1308,770,'@bank',529,94)

const field=(()=>{
  const rand=seed(62605)
  return seq(117,i=>{
    const x=rand()*1920,y=rand()*586-35,r=rand()**4*2.5+.42
    const c=stars[i%4]!
    return circle(x,y,r,c,.28+rand()*.61)+(r>1.84?circle(x,y,9*r,i%4?'@corona':'@aqua',.24)+ray(x,y,4*r,c,.76,14):'')
  })
})()
export function windowLight(t:number,near:boolean){
  const q=t/240,slide=32*(.5-q)
  const basic=box(-64,-50,2050,1200,near?'@frost':'@dusk')
  if(near){
    const dust=seed(691)
    return basic+circle(823,701,878,'@haze',.72)+
      circle(319,404,623,'@lilac',.419)+circle(1790,469,554,'@aqua',.257)+
      seq(24,i=>{
        const x=dust()*1954+slide*(1+Math.cos(i*39))
        const y=dust()*1158-46,r=dust()*56+13
        return circle(x,y,r*3.8,i%5?'@corona':'@aqua',.098)+circle(x,y,r,'@lens',.39+dust()*.42)
      })+circle(941,883,375,'@sun',.5)
  }
  const far=shift(0,0,basic+circle(1130,424,715,'@lilac',.51)+field+
    shift(slide*.57,0,clouds,0,1,.64)+shift(0,0,skyline,0,1,.81)+circle(946,726,603,'@sun',.86)+
    circle(946,726,184,'@corona',.95)+circle(946,726,42,'#fff6b2',.85))
  const dial=shift(960,821,frame,0,1,.84)+
    shift(960,288,ornament,0,.95,.82)+circle(960,288,129,'@corona',.528)+
    circle(960,288,22,'@sun',.94)+ray(960,288,36,'#fff9cc',.975)+
    shift(960,821,ring(492,1.2,'#fcbb91',.42)+ring(489,1.2,'#ffd18f',.24)+
      seq(61,i=>shift(0,0,line('M0-482V-'+(i%5===0?'453':'474'),'#ffdc9d',1.133,.52),(i-30)*3.75)),10+q*5)
  const works=shift(-32,203,leftWheel,18+8*q,1,.88)+
    shift(1839,54,rightWheel,11-7*q,.944,.91)+shift(1942,601,leftWheel,3+6*q,1.05,.78)+
    shift(0,776,rightWheel,-9*q,1.074,.87)
  return far+dial+works+circle(935,168,583,'@lilac',.094)+
    path('M682-47L948-47 573 1058H91Z','#ffdc90',.054)+path('M1128-49H1206L751 1056H532Z','#ffd79c',.034)
}
export function air(t:number,near:boolean){
  const rand=seed(998)
  const pearls=seq(near?28:54,i=>{
    const a=rand()*tau,s=.42+rand()*.749,side=rand()*1960-20
    const x=side+(near?45:17)*Math.cos(t*.012*s+a),y=rand()*1388-27-t*s
    const r=(i%9?1.58:3.78)*(rand()*.89+.55)*(near?1.7:1)
    const alpha=.244+.43*Math.sin(t*.057*s+a)**2
    const focus=(Math.abs(x-960)<500&&y>306&&y<768)?.38:1
    const c=stars[i%4]!
    return circle(x,y,r*8,i%4?'@corona':'@aqua',alpha*focus*.59)+circle(x,y,r,c,alpha*focus)
  })
  const dusk=key(t,[[1,.089],[45,.13],[125,.074],[155,.113],[196,.224],[237,.169]])
  return box(-12,-12,1944,1104,'@edge',.597)+circle(940,1138,749,'@sun',dusk)+pearls
}
export function glint(t:number,x:number,y:number,near:boolean){
  const v=key(t,[[1,.0],[28,0],[41,.6],[52,0],[76,0],[89,.57],[102,0],[164,0],[177,.91],[192,0],[210,0],[222,.76],[231,.09]])
  if(v<.012)return ''
  const w=near?1.42:1
  return circle(x,y,w*(64+v*135),'@corona',v*.59)+circle(x,y,w*26,'@sun',v*.88)+
    ray(x,y,w*(7+v*59),'#fffde6',v,-11+t*.147)+ray(x,y,w*(8+v*21),'#fff9bc',v*.95,49+t*.046)
}
