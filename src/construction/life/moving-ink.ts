/** Pressure follows the whole mark on the posed form. A visible run
 * owns neither the taper nor the end of the underlying stroke. */
import {type V,dist,mix,lerp} from '../space'

export type Nib={width:number,load:readonly number[]}
export type StrokeView={project:(p:V)=>V,visible:(p:V)=>boolean,step:number}
type Knot={point:V,at:number}
type Sample=Knot&{width:number}

export function carryStroke(points:V[],pen:Nib,view:StrokeView):Sample[][]{
  check(pen,view)
  const source=measure(points)
  if(!source.length)return []
  const samples=subdivide(source,view)
  const runs:Knot[][]=[]
  let previous=samples[0]!,seen=false
  for(const current of samples){
    const show=view.visible(current.point)
    if(show!==seen)traceBoundary(runs,{current,previous,show},view)
    if(show)runs.at(-1)!.push(current)
    previous=current
    seen=show
  }
  return runs.filter(longEnough).map(run=>run.map(p=>press(p,pen)))
}

type Crossing={current:Knot,previous:Knot,show:boolean}
function traceBoundary(runs:Knot[][],{current,previous,show}:Crossing,view:StrokeView){
  if(current===previous)return void runs.push([])
  if(show)runs.push([boundary(current,previous,view)])
  else runs.at(-1)!.push(boundary(previous,current,view))
}

function check({width,load}:Nib,{step}:StrokeView){
  if(!Number.isFinite(step)||step<=0)throw Error('Use a positive sample step')
  if(!load.length||[width,...load].some(n=>!Number.isFinite(n)||n<0))throw Error('Check nib width and pressure')
}

function measure(points:V[]){
  const source=points.map(point=>({point,at:0}))
  let length=0
  for(let i=1;i<source.length;i++){
    length+=dist(points[i-1]!,points[i]!)
    source[i]!.at=length
  }
  if(length<1e-8)return []
  for(const item of source)item.at/=length
  return source
}

function subdivide(source:Knot[],{project,step}:StrokeView){
  const result:Knot[]=[]
  let a={at:0,point:project(source[0]!.point)}
  result.push(a)
  for(const p of source.slice(1)){
    const b={at:p.at,point:project(p.point)}
    const count=Math.max(1,Math.ceil(dist(a.point,b.point)/step))
    if(!Number.isFinite(count)||result.length+count>65536)throw Error('Check stroke length and sample step')
    for(let i=1;i<count;i++)result.push(between(a,b,i/count))
    result.push(b)
    a=b
  }
  return result
}

function between(a:Knot,b:Knot,t:number){
  return {at:lerp(a.at,b.at,t),point:mix(a.point,b.point,t)}
}

function boundary(inside:Knot,outside:Knot,view:StrokeView){
  for(let i=0;i<14;i++){
    const middle=between(inside,outside,.5)
    if(view.visible(middle.point))inside=middle
    else outside=middle
  }
  return inside
}

function longEnough(run:Knot[]){
  return run.length>1&&run.at(-1)!.at-run[0]!.at>1e-7
}

function press(p:Knot,{width,load}:Nib):Sample{
  const x=p.at*(load.length-1),i=Math.floor(x)
  const strength=lerp(load[i]!,load[i+1]??load[i]!,x-i)
  return {...p,width:width*strength}
}
