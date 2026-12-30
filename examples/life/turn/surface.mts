/** Capture the actual normals from a fixed, unpainted three-quarter head.
 * Run on either side of a surface change. This record contains no
 * colours, inks, cast shadows or rendered images. */
import {deflateSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
import {stage} from '../../../src/construction/life/model.ts'
import {shot,type Actor} from '../poses.mts'
import {exposure,volume} from '../../../src/construction/life/head-depth.ts'
import {character} from '../../../src/construction/life/cast.ts'
import {headSurface,faceStyle} from '../../../src/construction/head.ts'
import {add,mul} from '../../../src/construction/space.ts'
const path=process.argv[2]
if(!path)throw Error('Choose a new file for the two normal maps.')
const width=828,height=576,scale=900
function capture(actor:Actor){
  const v=stage(shot(actor,22,0,{azimuth:32,elevation:5,expression:'happy'}))
  const role=character(v,{},true),q=volume(v,role)
  const f=headSurface(faceStyle.strip().parse(role.plan.items[0])).planes!
  // Keep the lids, ears, teeth, mouth and nose. Exclude decals, neck,
  // hair and accessories before the visibility test.
  const mesh=q.pieces[0]!
  const geometry:number[]=[],parts:number[]=[]
  for(let i=0;i<mesh.solid;i+=3){
    const part=mesh.parts[i/3]!,name=mesh.surfaces[part]!.name
    if(!name.startsWith(actor+'-')||/brow|hair|lash|temple|coil|knot|fringe/.test(name))continue
    parts.push(part)
    geometry.push(mesh.indices[i]!,mesh.indices[i+1]!,mesh.indices[i+2]!)
  }
  const raw={...mesh,solid:geometry.length,indices:Uint32Array.from(geometry),parts:Uint16Array.from(parts)}
  const {camera:c,sun}=exposure({...q,pieces:[raw],collar:undefined},scale,false)
  const map=new Int8Array(3*width*height)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=x+c.ox-446,v=y+c.oy-98,i=u+v*c.w
    if(u<0||v<0||u>=c.w||v>=c.h||!c.ids[i])continue
    const a=c.nx[i]!,b=c.ny[i]!,d=c.nz[i]!,norm=Math.hypot(a,b,d)
    if(norm<1e-8)continue
    const s=(d<0?-127:127)/norm
    const j=3*(y*width+x)
    map[j]=Math.round(s*a);map[j+1]=Math.round(s*b);map[j+2]=Math.round(s*d)
  }
  // Numerical test independent of the visible mesh and quantised map.
  // For each vertical cut, measure the greatest increase above the
  // minimum so far while walking down from the cheekbone.
  const {view}=q
  const key=add(add(mul(view.x,sun[0]),view.y,sun[1]),view.z,sun[2])
  const h=.0001,columns=[]
  for(let j=0;j<=178;j++){
    const x=.0019*j
    if(x<=.185||x>=.24)continue
    let lowest=Infinity,rebound=0,count=0
    for(let i=0;i<=180;i++){
      const y=-.08-i*.002
      if(y<=-.33||y>=-.15||x>=f.width(y)-.002)continue
      const dx=(f.bed(x+h,y)-f.bed(x-h,y))/(2*h),dy=(f.bed(x,y+h)-f.bed(x,y-h))/(2*h)
      const d=(-dx*key[0]-dy*key[1]+key[2])/Math.hypot(dx,dy,1)
      lowest=Math.min(lowest,d)
      rebound=Math.max(rebound,d-lowest);count++
    }
    if(count)columns.push({x,count,rebound})
  }
  const mean=columns.reduce((a,c)=>a+c.rebound,0)/columns.length
  const peak=Math.max(...columns.map(t=>t.rebound))
  const report={actor,mean,peak,columns,key,sun,triangles:parts.length}
  console.log(actor,mean,peak)
  return {report,vectors:deflateSync(map,{level:9}).toString('base64')}
}
const output={format:'life-cheek/v1',width,height,scale,azimuth:32,elevation:5,oru:capture('oru'),ama:capture('ama')}
writeFileSync(path,JSON.stringify(output)+'\n',{flag:'wx'})
