/** Lines, form tones and directional cast shadows on visible geometry. No embedded bitmap, shader or opacity ramp.
 * First join the dark shapes. Then give the outside edge a separate brush pass.
 * Surface paint (e.g. irises on a turned head) stays on the visible substrate. */
import { type P,type V,type Camera,clamp,distance2,dot,norm,det,rad,lerp,add,mul } from './space'
import { type Face,positiveHalf,substantial } from './visibility'
import type { Settings, Mark } from './board'
import {weighMark,outlineLoad,lineUnit,type PenProof} from './line-weight'
import {castMap,smoothFace,floorShapes} from './sun-view'
import {type Shade,guard,angles,planes,drops,casts} from './shadow-rule'
import {blend} from './media'
import type {Spot} from './ink-policy'
import { boundaries } from './boundaries'
import { commands,makeStroke,type palette } from './media'
import type { PathCmd } from '../ir/types'
import { path } from '../illustration/art'
type Profile=ReturnType<typeof palette>
type Tone=NonNullable<Spot['assign']>[number]['tone']
type Region={paint:string;polys:P[][];priority?:number}
export type LightPatch={face:Face;areas:P[][];cast:P[][];normal:number[];hold:boolean}
export type LightProof=(piece:LightPatch)=>void

const isHair= /-(hair|fringe|plait|knot|coil|lock|brow|beard|curl|bang|tress)(-|$)/
const isFace= /-(cranium|cheek|nose|ear|lip|globe|chin|muzzle|jaw|head|mouth|eye)(-|$)/
const preserve= /-(white|teeth|catch|shine|enamel|sclera)$/
const digits= /-(hand|thumb|index|middle|ring|little|finger|palm)(-|$)/
const luma=(s:string)=> (54*parseInt(s.slice(1,3),16)+183*parseInt(s.slice(3,5),16)+19*parseInt(s.slice(5,7),16))/65280
const fillAt={narrow:-.21,middle:.012,broad:.235}
const local={plain:0,local:.69,rich:1.08}
const outside={even:0,fine:.0047,brush:.0075,poster:.0115}
const pressure={even:.08,fine:.86,brush:1,poster:1}
const inside={even:1,fine:.71,brush:.92,poster:1.08}

/** Interpolate an implicit half-plane over a facet. A transition through
 * the middle of a facet must meet its neighbour at the same point. */
export function shadePlane(f:Face,k:number[]):V {
 const [{p:a},{p:b},{p:c}]=f.tri
 const sum=(x:number,y:number,z:number)=>(x*k[0]!+y*k[1]!+z*k[2]!)/f.area
 return [sum(b[1]-c[1],c[1]-a[1],a[1]-b[1]),sum(c[0]-b[0],a[0]-c[0],b[0]-a[0]),
    sum(det([0,0],b,c),det([0,0],c,a),det([0,0],a,b))]
}
/** Taper strokes to a point across the light-side transition. Clip in
 * page space, then merge across shared edges before emitting paths. */
function feather(polys:P[][],ink:V,settings:Spot){
 const many=settings.feather==='dense',gap=many?.012:.021,span=many?.42:.27
 const a=settings.angle*rad,x=Math.cos(a),y=Math.sin(a)
 const result:P[][]=[]
 for(const q of polys){
   const dots=q.map(([u,v])=>u*x+v*y)
   const first=Math.floor(Math.min(...dots)/gap),last=Math.ceil(Math.max(...dots)/gap)
   if(last-first>256)continue
   for(let i=first;i<=last;i++){
      // Slightly different shoulder on each stroke. The phase is global,
      // so clipping does not restart the brush pattern on each triangle.
      const w=gap*(.165+.035*Math.cos(i*3.07))
      const [r,s,t]=ink
      const side=(k:number):V=>[k*x+r*w/span,k*y+s*w/span,w*(1+t/span)-k*i*gap]
      const cut=positiveHalf(positiveHalf(q,side(1)),side(-1))
      if(substantial(cut))result.push(cut)
   }
 }
 return result
}
export class InkPass {
 readonly ground:string
 readonly dark:string
 readonly blocks:boolean
 readonly strokes:boolean
 readonly masses:boolean
 readonly picks=new Map<string,Tone>()
 private light:V
 private planes?:ReturnType<typeof smoothFace>
 private lamp?:ReturnType<typeof castMap>
 private seen?:LightProof
 private skin:P[][]=[]
 constructor(readonly rule:Spot,readonly settings:Settings,readonly p:Profile,readonly cam:Camera,readonly proof?:PenProof){
    this.ground=p.paper==='none'?'#ffffff':p.paper
    this.dark=p.ink
    this.blocks=rule.pass==='silhouette'
    this.strokes=rule.pass==='finish'||rule.pass==='contour'
    this.masses=rule.pass==='finish'||rule.pass==='shadow'
    this.light=rule.key==='world'?norm(settings.light.direction):
      norm(add(add(mul(cam.right,rule.key[0]),cam.up,rule.key[1]),cam.toward,rule.key[2]))
    for(const a of rule.assign??[])this.picks.set(a.id,a.tone)
 }
 prepare(board:import('./board').Board,observe?:LightProof){
    this.seen=observe
    if(this.masses&&this.rule.shadows?.simplify)this.planes=smoothFace(board)
    if(this.masses&&casts(this.rule.shadows))this.lamp=castMap(board,this.light)
 }
 capture(polys:P[][]){
   if(this.rule.shadows?.floor===undefined&&(!this.strokes||(this.rule.line==='even'&&(this.rule.weights?.outside??'prior')==='prior')))return
   for(const q of polys)if(substantial(q))this.skin.push(q)
   if(this.skin.length>260000)throw Error('Too many silhouette facets. Divide the scene by subject.')
 }
 bands(f:Face,areas:P[][],print:boolean):Region[]{
    const flat=(paint:string,polys=areas)=>[{paint,polys}]
    if(this.blocks)return print?[]:flat(this.dark)
    if(f.inkFill)return flat(luma(f.inkFill)>.88?this.ground:this.dark)
    const paper=print?flat(this.ground):[]
    if(!this.masses)return []
    if(preserve.test(f.id)||/-iris$/.test(f.id))return paper
    const value=this.picks.get(f.id)??this.picks.get(f.owner)
    if(value==='paper')return paper
    if(value==='solid')return flat(this.dark)
    const tint=this.rule.shadows
    if(tint&&!value&&!print){
       if(!tint.amount)return []
       const hold=this.rule.protect&&guard(f.id)
       const ns=f.normals??[f.normal,f.normal,f.normal]
       const normal=(this.planes?.(f,ns)??ns).map(n=>dot(n,this.light))
       const cast=hold?[]:this.lamp?.patches(f,areas)??[]
       const stamp={face:f,areas,cast,normal,hold}
       this.seen?.(stamp)
       return this.shade(stamp,tint)
    }
    const hair=isHair.test(f.id)
    const safe=!value&&this.rule.protect
    const face=safe&&isFace.test(f.id)&&!hair
    const hand=safe&&digits.test(f.id)
    const mid=fillAt[this.rule.cut]
    const lightness=luma(f.paint)
    let threshold=mid+clamp((.52-lightness)*2.35,-.42,1)*local[this.rule.material]
    if(hair)threshold=Math.max(threshold,.867+mid*.28)
    if(face)threshold=Math.min(threshold,-.26+.51*mid)
    if(hand)threshold=Math.min(threshold,-.145+.55*mid)
    if(value==='light')threshold=mid*.72-.21
    if(value==='mid')threshold=mid+.047
    if(value==='dark')threshold=.774+mid*.55
    const brush=this.rule.feather!=='none'&&!face&&!hand&&!hair&&!print
    const k=(f.normals??[f.normal,f.normal,f.normal]).map(n=>threshold-dot(n,this.light))
    const low=Math.min(...k),high=Math.max(...k)
    if(low>=0)return flat(this.dark)
    if(high<(brush?-.42:0))return paper
    const eq=shadePlane(f,k)
    const core=areas.map(a=>positiveHalf(a,eq)).filter(substantial)
    if(brush){
       const rim=areas.map(a=>positiveHalf(a,[-eq[0],-eq[1],-eq[2]])).filter(substantial)
       core.push(...feather(rim,eq,this.rule))
    }
    return core.length?[...paper,...flat(this.dark,core)]:paper
 }
 /** Build the form in at most two steps. Reuse a definite colour
  * for each depth so overlapping polygons never darken twice. */
 shade({face:f,areas,cast,normal,hold}:LightPatch,s:Shade):Region[]{
    if(hold||!s.amount)return []
    const {turn,plane:style,cast:strength}=s.recipe
    const [a,b]=angles[turn],[half,core]=planes[style]
    const wash=(factor:number)=>blend(this.ground,s.tint??this.dark,factor*s.amount)
    const regions:Region[]=[]
    if(s.mode!=='cast'&&(cast!==areas||strength==='off')){
       const low=Math.min(...normal),high=Math.max(...normal)
       const draw=(cut:number,level:number,priority:number)=>{
          if(low>=cut)return
          const line=shadePlane(f,normal.map(v=>cut-v))
          const groups=high<=cut?areas:areas.map(q=>positiveHalf(q,line)).filter(substantial)
          if(groups.length)regions.push({paint:wash(level),polys:groups,priority})
       }
       if(half!==core&&a!==b&&high>b)draw(a,half,-3)
       draw(half===core?a:b,core,-2)
    }
    if(cast.length&&strength!=='off'){
       regions.push({paint:wash(s.mode==='both'?Math.max(core,drops[strength]):drops[strength]),polys:cast,priority:-1})
    }
    return regions
 }
 stroke(id:string,m:Mark,lines:P[][]){
    this.proof?.lines?.(m,lines)
    if(this.rule.weights){
       const weighted=weighMark(id,m,lines,this.rule.weights,this.cam,this.settings.weight,this.dark,this.rule.touch)
       if(weighted)return weighted
    }
    const type=this.rule.line
    const soft=m.pen==='thin'||m.pen==='light'
    const main=m.pen==='rim'
    const isSmall=digits.test('-'+m.id)||isFace.test('-'+m.id)
    const cut=m.pen==='shine'
    const gain=type==='even'?1:(isSmall?.85:1)*(main?1:soft?.79:1.04)*inside[type]
    const pen=cut?'shine':m.pen==='accent'?'line':m.pen==='light'?'thin':m.pen
    const penInk=cut?this.ground:this.dark
    const mark={...m,pigment:penInk,pen,weight:m.weight*gain,
        fill:m.fill&&m.fill!=='pen'?(luma(m.fill)>.86?this.ground:this.dark):m.fill}
    const profile={...this.p,ink:penInk,accent:penInk,size:1,pressure:pressure[type],grain:0}
    return makeStroke(id,mark,lines,this.settings,profile)
 }
 floor(board:import('./board').Board,reserve:(key:string)=>string){
   const s=this.rule.shadows
   if(!this.masses||s?.floor===undefined||!casts(s))return []
   const q=floorShapes(board,this.light,s.floor).flatMap(poly=>commands(poly,true))
   if(!q.length)return []
   const gray=blend(this.ground,s.tint??this.dark,drops[s.recipe.cast]*s.amount*.79)
   const cut=boundaries(this.skin).flatMap(loop=>commands(loop,true))
   return [ {...path(reserve('ground-shadow'),q,gray),meshBand:true},
     ...(cut.length?[{...path(reserve('ground-reserve'),cut,this.ground),meshBand:true}]:[]) ]
 }
 /** Trace the air boundary of all visible subjects together. Overlapping
  * internal lines cannot acquire this weight. The shadow side is thicker.
  * The two closed loops have opposite winding so white holes stay white. */
 rim(id:string,visible?:P[][]){
   const variation=this.rule.weights?.outside??'prior'
   const width=(variation==='prior'?outside[this.rule.line]:lineUnit)*this.settings.weight
   if(!width||(!visible&&!this.skin.length))return
   const hulls=visible??boundaries(this.skin)
   this.proof?.outside?.(hulls)
   const dx=dot(this.light,this.cam.right),dy=dot(this.light,this.cam.up)
   const runs:PathCmd[]=[]
   for(const loop of hulls){
     const n=loop.length
     const at=(i:number)=>loop[(i+n)%n]!
     let area=0,perimeter=0
     for(let i=0;i<n;i++){
         area+=det([0,0],at(i),at(i+1))
         perimeter+=distance2(at(i),at(i+1))
     }
     // Exclude subpixel slivers, especially at T junctions in hair.
     if(Math.abs(area)<width*.25*perimeter||perimeter<.025)continue
     const out:P[]=[],inside:P[]=[]
     for(let i=0;i<n;i++){
       let left=at(i-1),right=at(i+1)
       const here=at(i)
       for(let j=2;j<=Math.min(8,n/2);j++){
          if(distance2(left,here)<width*.78)left=at(i-j)
          if(distance2(right,here)<width*.78)right=at(i+j)
       }
       const x=right[1]-left[1],y=left[0]-right[0],u=Math.hypot(x,y)||1
       const shadow=clamp(.5-(x*dx+y*dy)/u*.52)
       const radius=width*(variation==='prior'?lerp(.25,.76,shadow):.5*outlineLoad(variation,x/u,y/u,dx,dy))/u
       out.push([here[0]+x*radius,here[1]+y*radius])
       inside.push([here[0]-x*radius,here[1]-y*radius])
     }
     if(runs.length+n*2>360000)throw Error('Too many outline points. Divide the scene by subject.')
     runs.push(...commands(out,true),...commands(inside.reverse(),true))
   }
   if(!runs.length)return
   return {...path(id,runs,this.dark),meshBand:true,brushOutline:true}
 }
}
