// Nia, from the original booth study. All shapes are in scene pixels.
import { technician, reach } from '../tech.mjs'
import { render } from '../../../scripts/image-rig/review.mjs'
import { compile, getLayers } from '../../../scripts/image-rig/geometry.mjs'
import { drawing } from '../../../scripts/image-rig/surfaces.mjs'
import { sha256 } from '../../../scripts/image-rig/release.mjs'

export const palette={ink:'#27192f',skin:'#bd6345',shade:'#863d39',light:'#df7851',hair:'#402648',
  gold:'#ffb22d',navy:'#353459',cream:'#fff1cb',mint:'#77dbcc',coral:'#ef672c'}
export const {ink,skin,shade,light,hair,gold,navy,cream,mint,coral}=palette
export const path=(d,fill,stroke=ink,width=6)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"/>'
export const line=(d,color=ink,w=5)=>path(d,'none',color,w)
export const oval=(x,y,a,b,c,s=ink,w=5)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'"/>'
export const dot=(x,y,r,c,s,w)=>oval(x,y,r,r,c,s,w)
export const box=(x,y,w,h,r,c,s=ink,width=5)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+width+'"/>'
export const move=(x,y,body,a=0)=>'<g transform="translate('+x+' '+y+') rotate('+a+')">'+body+'</g>'
export const group=(id,body)=>'<g id="'+id+'">'+body+'</g>'
export const round=x=>Math.round(x*10)/10
export const selected=()=>render(reach(0).svg,900).asPng()

// Reuse the exact layer boundaries of the source illustration as full-size
// cutouts. Only these stable surfaces can survive a rigid turn.
export function traceDesign() {
  const {rows}=technician(0)
  const parts={},hashes={}
  for(const id of ['body','hair-back','headset']){
    const raster=render(drawing(900,rows.filter(g=>g.id===id)),900)
    const data=Buffer.from(raster.pixels)
    for(let p=0;p<data.length;p+=4){
      const a=data[p+3]
      if(a<128)data[p+3]=0
      else {
        for(let k=0;k<3;k++)data[p+k]=Math.min(255,Math.round(data[p+k]*255/a))
        data[p+3]=255
      }
    }
    const cutout={width:900,height:900,data}
    const {layers}=getLayers(cutout,'vtracer',24)
    const {svg,warnings}=compile(layers,cutout,id)
    if(!layers.length||warnings.length)throw Error('Failed trace '+id)
    const content=svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>')).replace(' id="'+id+'"','')
    hashes[id]=sha256(content)
    parts[id]=id==='body'?content:'<g transform="rotate(-7) translate(-319 -293)">'+content+'</g>'
  }
  return {parts,hashes}
}

// Near eye center, far eye center, nose bridge, jaw edge, mouth center.
// The last step changes ownership of the outer contour to the nose.
export const views={
  front:[-52,52,0,133,0], early:[-31,67,34,136,20],
  quarter:[20,98,81,142,55], late:[49,124,113,144,82],
  profile:[81,null,137,140,107]
}
export const expressions=['rest','glance','alert','half','shut','offer','round','smile','down','squint']
export function face(view,mood,id) {
  const [near,far,nose,jaw,mouth]=views[view]
  const front=view==='front',profile=view==='profile'
  const closed=mood==='shut',half=mood==='half'||mood==='squint'
  const speech=mood==='offer',alert=mood==='alert',smile=mood==='smile'
  const chin=speech?143:136
  const contour=profile?
    'M-122 12C-138 -109 -18 -178 74 -118Q132 -96 137 -30Q145 2 176 17Q183 35 140 39Q151 82 121 110Q105 '+chin+' 50 '+chin+'C-44 142 -113 87 -122 12Z':
    'M-128 6C-143 -137 -20 -181 77 -122Q'+jaw+' -90 '+jaw+' 4Q'+(jaw+8)+' 119 '+(nose*.46)+' '+chin+'Q-118 140 -128 6Z'
  const brow=alert?-69:half?-42:-53
  function eye(x,r,side){
    if(x===null)return ''
    const h=side?Math.min(37,r+6):41
    const clip=id+'-'+(side?'far':'near')
    const dx=(mood==='glance'||alert||profile||mood==='down'?.51:front?0:.32)*r
    const dy=mood==='down'?14:alert?-5:half?7:0
    const pupil=side&&r<30?11:16
    const aperture='M'+(-r-3)+' -3 Q0 17 '+(r+3)+' -3V52H-'+(r+3)+'Z'
    const eyes=closed?line('M-'+r+' 1Q0 25 '+r+' 1',ink,7):
      '<defs><clipPath id="'+clip+'">'+oval(0,0,r,h,'#ffffff','none')+'</clipPath>'+
      (half?'<clipPath id="'+clip+'-lid">'+path(aperture,'#ffffff','none')+'</clipPath>':'')+'</defs>'+
      '<g clip-path="url(#'+clip+')">'+(half?'<g clip-path="url(#'+clip+'-lid)">':'')+
      oval(0,0,r,h,cream,'none')+dot(round(dx),dy,pupil,ink,'none')+
      dot(round(dx)+4,dy-6,4,'#ffffff','none')+(half?'</g>'+line(aperture,ink,6):'')+'</g>'+
      (half?'<g clip-path="url(#'+clip+'-lid)">'+oval(0,0,r,h,'none')+'</g>':
        oval(0,0,r,h,'none'))
    return move(x,-5,eyes+line('M-'+round(r*.77)+' '+(brow+5)+' q'+round(r*.61)+' -17 '+round(r*1.25)+' -4',ink,8))
  }
  const fringe='M-111 -115C-15 -206 120 -164 148 -88Q105 -58 54 -83Q17 -47 -21 -49Q-48 -24 -101 12L-117 38Q-160 -28 -111 -115Z'
  const noseD=profile?line('M137 -30Q145 2 176 17Q183 35 140 39L123 38'):
    move(nose,0,path(front?'M-4 -9Q-4 4 14 20Q21 34 -17 29L-20 -8Z':
      'M-8 -29Q3 0 30 17Q46 42 -16 36L-19 -23Z',skin,'none')+
      line(front?'M-4 -9Q-4 4 14 20Q21 34 -17 29':'M-8 -29Q3 0 30 17Q46 42 -16 36'))
  const lips=alert||mood==='round'?oval(0,2,alert?10:17,alert?13:19,ink):
    speech||smile?path('M-38 -6Q2 7 39 -8Q29 '+(speech?39:27)+' -10 '+(speech?32:21)+'Q-30 18 -38 -6Z',ink)+
    line('M-26 -3Q1 7 26 -4',cream,7)+path(speech?'M-19 23Q-4 10 13 22Q-6 34 -19 23Z':'M-17 16Q0 7 12 14Q-3 23 -17 16Z','#ff8880','none'):
    line('M-33 2Q3 '+(mood==='squint'?2:16)+' 31 -6',ink,6)
  const cheek=near-32
  return '<defs><clipPath id="'+id+'-jaw">'+path(contour,skin,'none')+'</clipPath></defs>'+
    path(contour,skin)+'<g clip-path="url(#'+id+'-jaw)">'+path('M-122 7Q-53 -53 -47 34Q-18 122 80 124Q-66 161 -122 7Z',shade,'none')+'</g>'+line(contour,ink,6)+
    path(front||view==='early'?fringe.replace('Q17 -47 -21 -49Q-48 -24 -101 12','Q18 -49 -71 -58L-101 12'):fringe,hair)+path('M-117 -49Q-104 -120 -26 -133L-58 -103Q-1 -144 58 -118Q-19 -116 -63 -69Z','#75426a','none')+
    dot(-91,45,25,skin)+dot(-75,68,11,gold)+
    move(cheek,51,oval(0,0,19,9,light,'none')+[-9,0,9].map((v,i)=>dot(v,-11+i%2*4,2.4,shade,'none')).join(''))+
    eye(far,front?39:view==='early'?36:view==='late'?21:28,true)+eye(near,front?39:41,false)+
    noseD+line('M'+(nose-6)+' 26q5 -5 10 0',shade,3)+
    move(mouth,front?68:76,'<g transform="scale('+(profile?.68:1)+' 1)">'+lips+'</g>')
}
