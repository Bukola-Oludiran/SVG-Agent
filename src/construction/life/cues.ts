import {z} from 'zod'
import {type V,vec,length,mul,add,mix,sub,dot,cross,perpendicular,Y} from '../space'
import {reachChain} from '../pose'

export const sides=['left','right'] as const
export type LifeSide=typeof sides[number]
export const links=['leftArm','rightArm','leftLeg','rightLeg'] as const
export type Link=typeof links[number]
export const signs=[1,-1] as const
const positive=z.number().finite().min(.00001).max(12)
const pair=z.tuple([positive,positive])
const tape=z.object({leftArm:pair,rightArm:pair,leftLeg:pair,rightLeg:pair}).strict()
const center=['base','waist','spine','chest','neck','head','top','chin']
const both=['Shoulder','Hip','Wrist','Ankle','Big','Toe','Little','Index','Middle','Pinky','Eye',
  'Scapula','Collar','Ring','Thumb',...Array.from({length:15},(_,i)=>'F'+(Math.floor(i/3)+1)+(i%3+1))]
export const cueNames=[...center,...sides.flatMap(side=>both.map(x=>side+x))]
export const lifeCues=z.object({
  format:z.literal('life-pose/v1'),
  points:z.object(Object.fromEntries(cueNames.map(k=>[k,vec]))).strict(),
  lengths:tape,radii:tape,
  // Authored neck moves include the hidden pivots and one transverse
  // direction per segment. Ordinary sparse captures need no extra input.
  neckLinks:z.object({lower:vec,upper:vec,across:z.tuple([vec,vec,vec])}).strict().optional(),
}).strict().superRefine(({points:p,neckLinks},ctx)=>{
  if(neckLinks){
    const chain=[p.neck!,neckLinks.lower,neckLinks.upper,p.head!]
    for(let i=0;i<3;i++){
      const axis=sub(chain[i+1]!,chain[i]!),x=neckLinks.across[i]!
      if(length(axis)<1e-7||length(cross(axis,x))<1e-8)
        ctx.addIssue({code:'custom',message:'Separate neck links and give each a transverse direction.',path:['neckLinks']})
    }
  }
  for(const [a,b] of [['head','top'],['leftEye','rightEye'],['chest','base'],['leftShoulder','rightShoulder'],
    ['leftHip','rightHip'],['leftShoulder','leftWrist'],['rightShoulder','rightWrist'],['leftHip','leftAnkle'],['rightHip','rightAnkle']] as const){
    if(length(sub(p[a]!,p[b]!))<1e-7)ctx.addIssue({code:'custom',message:'Separate '+a+' and '+b+'.',path:['points',a]})
  }
})
export type LifeCues=z.output<typeof lifeCues>
export type Recipe={mode:string,coeff?:number[],penalty?:number}
export type PoseRules=Record<'elbow'|'knee'|'forearm'|'calf',Recipe>
export const safe=(v:V,fallback:V=Y):V=>length(v)<1e-8?fallback:mul(v,1/length(v))
export const reject=(v:V,n:V)=>add(v,n,-dot(v,n))
export function sight(azimuth:number,elevation:number){
  const a=azimuth*Math.PI/180,e=elevation*Math.PI/180
  return [Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)] as V
}
export function cues(input:LifeCues,link:Link){
  const p=input.points
  const arm=link.endsWith('Arm'),side:LifeSide=link.startsWith('left')?'left':'right',sign=side==='left'?1:-1
  const get=(name:string)=>p[side+name]!
  const a=get(arm?'Shoulder':'Hip'),c=get(arm?'Wrist':'Ankle')
  const [upper,lower]=input.lengths[link]
  const [thick,thin]=input.radii[link]
  const n=safe(sub(c,a)),span=length(sub(c,a))/(upper+lower)
  const lateral=safe(sub(p.leftShoulder!,p.rightShoulder!))
  const hips=safe(sub(p.leftHip!,p.rightHip!))
  const up=safe(sub(p.neck!,p.base!))
  const front=safe(cross(arm?lateral:hips,up),[0,0,1])
  const out=mul(arm?lateral:hips,sign)
  const center=arm?mix(mix(get('Index'),get('Pinky')),mix(get('Middle'),get('Ring'))):
    mix(get('Toe'),mix(get('Little'),get('Big')),.38)
  const along=safe(sub(center,c),n)
  const edge=sub(get(arm?'Pinky':'Little'),get(arm?'Index':'Big'))
  const across=perpendicular(along,edge)
  const normal=mul(cross(along,across),sign)
  return {a,c,n,arm,side,sign,upper,lower,span,thick,thin,up,front,out,along,across,normal}
}
export type ChainCues=ReturnType<typeof cues>
/** The residual to the unknown hinge lies in the plane normal to the
 * target ray. Reflect left and right by using outward and palm axes.
 * These columns never use a knee, an elbow, or a projected contour. */
export function poleTerms(q:ChainCues,mode:string):V[]{
  const {up,front,out,along,across,normal,n,arm,sign,span}=q
  const vector=(v:V)=>reject(v,n)
  const turn=(v:V)=>mul(cross(n,v),sign)
  const tangent=arm?mul(along,-1):along
  if(mode==='aim')return [vector(tangent)]
  const basic=[tangent,front,out,up,Y]
  const frame=[...basic,normal,across,turn(tangent),turn(front),turn(out),turn(up),turn(Y)]
  if(mode==='basic')return basic.map(vector)
  if(mode==='frame')return frame.map(vector)
  const cues=[dot(n,up),dot(n,out),dot(n,front),dot(n,along),dot(n,across),dot(n,normal),1-span]
  const directions=mode==='flex'?[1-span,dot(n,along)]:cues
  const basis=mode==='broad'?frame:basic
  return frame.concat(...directions.map(t=>basis.map(d=>mul(d,t)))).map(vector)
}
export function pole(q:ChainCues,recipe:Recipe):V{
  const {arm,sign,a,c}=q
  // Existing Force full-lean arm pole and free-foot pole in stage space.
  const original=arm?add(a,[sign*1.10,-.40,-1.59]):add(c,[sign*1.05,.38,2.2])
  if(recipe.mode==='force')return original
  const terms=poleTerms(q,recipe.mode)
  let bias:V=[0,0,0]
  for(let i=0;i<terms.length;i++)bias=add(bias,terms[i]!,recipe.coeff?.[i]??1)
  return length(bias)<1e-7?original:add(a,safe(bias))
}
export const bend=(q:ChainCues,recipe:Recipe)=>reachChain(q.a,q.c,pole(q,recipe),q.upper,q.lower)
