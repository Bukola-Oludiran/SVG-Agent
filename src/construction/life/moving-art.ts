import {reverse,type Line} from '../handoff/geometry'
import type {V,P} from '../space'
import type {PlateView,Volume,View} from './head-depth'
import type {Trail} from './face-mesh'
import {group,curve,plus,perp,unit,diff} from './ink'
import {carryStroke,type StrokeView,type Nib} from './moving-ink'

export type MovingArt={light?:import('./cast-light').Practical,inspect?:(plate:PlateView,model:Volume)=>void}
type Printing={mono:boolean,weight:number}
type Head=Printing&{ama:boolean}
type Finish=Nib&{colour:string}
type Run=ReturnType<typeof carryStroke>[number]

export function movingFace(q:Volume,camera:PlateView,head:Head){
  const print=(trail:Trail)=>{
    const flip=(trail.id==='tip-plane'||trail.id==='septum')&&q.view.z[0]<0
    const points=flip?trail.points.map(([x,y,z]):V=>[-x,y,z]):trail.points
    const view=plane(camera,q.view,(z,depth)=>depth<z+trail.bias+.0025)
    return draw(points,facePen(trail,head),view)
  }
  return group('moving-pressure',q.trails.map(print).join(''))
}

export function movingHand(lines:Line[],plate:{camera:PlateView,view:View},print:Printing){
  const view=plane(plate.camera,plate.view,(z,d)=>Math.abs(d-z)<.0058)
  const crease=(line:Line)=>{
    const width=line.width*print.weight
    const colour=print.mono?'#21152d':line.colour
    return draw(line.points,{width,colour,load:[.16,.89,1.06,.89,.16]},view)
  }
  return group('moving-creases',lines.map(crease).join(''))
}

function plane(c:PlateView,view:View,check:(z:number,d:number)=>boolean):StrokeView{
  const visible=([x,y,z]:V)=>{
    const i=Math.round(c.ox+x*c.scale),j=Math.round(c.oy-y*c.scale)
    return i>=0&&j>=0&&i<c.w&&j<c.h&&check(z,c.depth[i+j*c.w]!)
  }
  return {project:p=>reverse(view,p),visible,step:1.55/c.scale}
}

function facePen({id,weight,load}:Trail,head:Head):Finish{
  const hair=/flow|tease|tendril|curl|wisp|flyaway|arc|hairline/.test(id)
  const light=hair&&/flow|curl|tease/.test(id)
  const face=/lip|lid|corner/.test(id)?'#40172f':'#622035'
  const glint=head.ama?'#9c5765':'#804866'
  const colour=head.mono?'#211a2e':light?glint:hair?'#170f2e':face
  const width=(light?.31:hair?.41:/lid|bridge/.test(id)?.49:.415)*weight*head.weight
  return {colour,width,load:load??[.06,.81,1,.69,.03]}
}

function draw(points:V[],pen:Finish,view:StrokeView){
  const paths=carryStroke(points,pen,view).map(ribbon).join('')
  return paths?'<path fill="'+pen.colour+'" d="'+paths+'"/>':''
}

function ribbon(run:Run){
  const xy=run.map(({point:[x,y]}):P=>[x*100,-y*100])
  const normals=run.map((s,i)=>{
    const direction=diff(xy[Math.min(xy.length-1,i+1)]!,xy[Math.max(0,i-1)]!)
    return plus([0,0],perp(unit(direction)),.5*s.width)
  })
  const side=(k:number)=>xy.map((p,i)=>plus(p,normals[i]!,k))
  return curve([...side(1),...side(-1).reverse()],true,.72)
}
