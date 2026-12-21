import {type V,add,sub,mul,mix,norm,turn,lerp,clamp,rad,range,sample,cross,dist,cubic,dot,tau} from './space'
import {type Pose,type Side,signOf,limbAcross} from './pose'
import {profile} from './sections'
import {oval3} from './forms'

/** Build a moving section frame rather than mirroring the near-side outline.
 * +lateral is the model's left. Front is the flexor side in the reference pose. */
export type LimbSite = { center: V; axis: V; x: V; z: V; width: number; depth: number; sculpt?:(p:V)=>V }
export const on = (r: LimbSite, t: number, scale = 1) =>{
  const q=oval3(r.center, mul(r.z,r.depth*scale),mul(r.x,r.width*scale),t)
  return r.sculpt?r.sculpt(q):q
}
const blendSite = (a: LimbSite, b: LimbSite, t: number): LimbSite => ({
  center: mix(a.center, b.center, t),
  axis: norm(mix(a.axis, b.axis, t)),
  x: norm(mix(a.x, b.x, t)),
  z: norm(mix(a.z, b.z, t)),
  width: lerp(a.width, b.width, t),
  depth: lerp(a.depth, b.depth, t),
})

export function limbSection(pose: Pose, side: Side, isArm: boolean) {
  const s=pose.dimensions
  const sign = signOf(side),
    c = pose.limbs[side][isArm ? 'arm' : 'leg'],
    { root, joint, tip } = c
  const upper = norm(sub(joint, root)),
    lower = norm(sub(tip, joint))
  const x = limbAcross(pose,side,isArm)

  const a = isArm ? c.bend : 0,
    k = isArm ? 0 : c.bend
  const flex = Math.sin(a * rad * 0.78),
    fold = Math.sin(k * rad * 0.78)
  const fore = side === 'left' ? s.leftArm : s.rightArm
  const shin = side === 'left' ? s.leftLeg : s.rightLeg
  const twist = isArm ? sign * fore.pronation : sign * 6
  const scale = s.build * (0.65 + (0.35 * s.heads) / 7.5)
  // Separate timing for the two edges: deltoid high, triceps lower,
  // medial quadriceps low, outer calf high, Achilles nearly straight.
  type Row = [number, number, number, number, number]
  const top: Row[] = isArm
    ? [
        [-0.115, 0.052, 0.062, 0, 0],
        [-0.07, 0.158, 0.173, 0.005, 0],
        [0.038, 0.226, 0.235, 0.012, -0.018],
        [0.157, 0.239, 0.258, 0.028, -0.02],
        [0.3, 0.213, 0.244, 0.025, -0.035],
        [0.43, 0.186, 0.232 + 0.035 * flex, 0.009, 0.012 * flex],
        [0.57, 0.182, 0.23 + 0.036 * flex, 0, 0.028 * flex],
        [0.69, 0.168, 0.206 + 0.019 * flex, -0.009, 0.016],
        [0.83, 0.149, 0.166, -0.012, -0.006],
        [0.937, 0.145, 0.147, 0, -0.012],
        [1, 0.142, 0.141, 0, 0],
      ]
    : [
        [-0.154, 0.185, 0.216, 0, 0],
        [-0.082, 0.29, 0.339, -0.015, -0.041],
        [0, 0.331, 0.369, -0.006, -0.038],
        [0.107, 0.346, 0.377, -0.009, -0.008],
        [0.264, 0.337, 0.373, 0.016, 0.01],
        [0.421, 0.314, 0.355, 0.022, 0.033],
        [0.589, 0.257, 0.303, 0.004, 0.032],
        [0.743, 0.216, 0.248, -0.024, 0.013],
        [0.816, 0.202, 0.222, -0.024, 0.009],
        [0.914, 0.181, 0.192, -0.009, 0],
        [1, 0.184, 0.192, 0, 0.013],
      ]
  const bottom: Row[] = isArm
    ? [
        [0, 0.142, 0.141, 0, 0],
        [0.075, 0.156, 0.157, 0.008, -0.007],
        [0.196, 0.188, 0.181, 0.011, 0.005],
        [0.321, 0.178, 0.173, 0.014, 0.014],
        [0.461, 0.147, 0.143, 0.016, 0.019],
        [0.616, 0.124, 0.113, 0.012, 0.012],
        [0.78, 0.103, 0.087, 0.005, 0.002],
        [0.921, 0.102, 0.077, 0, 0],
        [1.012, 0.109, 0.072, 0, 0],
      ]
    : [
        [0, 0.184, 0.192, 0, 0.013],
        [0.062, 0.177, 0.184, 0, 0.004],
        [0.156, 0.194, 0.218, 0.012, -0.017],
        [0.245, 0.218, 0.247 + 0.023 * fold, 0.017, -0.058],
        [0.334, 0.216, 0.225 + 0.022 * fold, -0.004, -0.067],
        [0.445, 0.182, 0.193, -0.01, -0.049],
        [0.588, 0.143, 0.152, -0.002, -0.04],
        [0.731, 0.114, 0.134, 0, -0.029],
        [0.858, 0.104, 0.116, -0.004, -0.024],
        [0.953, 0.128, 0.127, -0.003, -0.018],
        [1.044, 0.12, 0.119, 0, -0.026],
      ]
  const make = (rows: Row[], first: boolean) => {
    const fields = [1, 2, 3, 4].map((index) => profile(rows.map((r) => [r[0], r[index]!])))
    return (t: number): LimbSite => {
      const [w, d, lateral, forward] = fields.map((f) => f(t)) as [number, number, number, number]
      const axis = first ? upper : lower
      const xx = turn(x, axis, first ? 0 : twist * clamp(t)),
        zz = norm(cross(axis, xx))
      const center = add(
        add(mix(first ? root : joint, first ? joint : tip, t), xx, lateral * sign * scale),
        zz,
        forward * scale,
      )
      const {upperArm,forearm,thigh,calf}=pose.measures
      const mid=(isArm?upperArm+forearm:thigh+calf)/2
      const mass=lerp(mid,isArm?(first?upperArm:forearm):(first?thigh:calf),clamp((first?1-t:t)*4.8))
      const hipOverlap=!isArm&&first&&s.physique?.template?1-.071*Math.exp(-(((t+.06)/.153)**2)):1
      const width = scale * w * mass*hipOverlap,
        depth = scale * d * mass
      if(pose.arc&&!isArm&&first&&t<.22){
        // Set the proximal end inside the socket instead of exposing
        // the flat end cap through the seat as the thighs separate.
        const v=clamp((.057-t)/.211),w=v*v*(3-2*v)*pose.arc.weight
        const target=add(mix(root,pose.basin.at,.17),pose.basin.vector([0,.088,-.049]))
        const at=mix(center,target,w*.87)
        const round=clamp((-.046-t)/.108)**2*pose.arc.weight
        return {center:at,x:xx,z:zz,width:width*(1-.714*round),depth:depth*(1-.704*round),axis}
      }
      return { center, x: xx, z: zz, width, depth, axis }
    }
  }
  const high = make(top, true),
    low = make(bottom, false)
  // Leave a finite strip on each side of the hinge, including at
  // full extension. Repeating an identical ring makes a false crease.
  const radius=high(1).depth
  const theta=c.bend*rad/2
  const trim=Math.min(radius*(.606+Math.tan(theta)*.933),.203*dist(root,joint),.22*dist(joint,tip))
  const n = s.finish === 'planes' ? 8 : pose.cervical ? 24 : 20,
    upperEnd = pose.cervical ? 1-trim/dist(root,joint):1 - (0.106 * c.bend) / 150,
    lowerStart = pose.cervical ? trim/dist(joint,tip):(0.118 * c.bend) / 150
  const capStart = high(upperEnd),
    capEnd = low(lowerStart),
    corner = blendSite(capStart, capEnd, 0.5)
  corner.center = joint
  const gap = Math.max(0.02, c.bend / 180)
  const section = (t: number):LimbSite => {
    if(pose.cervical){
       const bendSign=isArm?1:-1
       const inward=mul(norm(cross(norm(add(upper,lower)),x)),bendSign)
       const axis=turn(upper,x,-bendSign*c.bend*t)
       const xx=turn(x,axis,twist*lowerStart*t*t),zz=norm(cross(axis,xx))
       const ca=add(capStart.center,upper,.964*trim)
       const cb=add(capEnd.center,lower,-.964*trim)
       const center=cubic(capStart.center,ca,cb,capEnd.center,t)
       const u=4*t*(1-t)
       // Let the outer ridge carry over the bend. Inside the elbow
       // or behind the knee the two surfaces close toward a crease.
       const swell=.184*trim*Math.sin(theta)*u
       const depth=lerp(capStart.depth,capEnd.depth,t)+swell
       const width=lerp(capStart.width,capEnd.width,t)*(1+.027*u)
       return {center:add(center,inward,-swell*.52),x:xx,z:zz,axis,depth,width}
    }
    const r = t < 0.5 ? blendSite(capStart, corner, t * 2) : blendSite(corner, capEnd, 2 * t - 1)
    r.center = add(r.center, c.normal, Math.sin(t * Math.PI) * 0.018 * gap)
    return r
  }
  // The patella rides the front of the groove. Its broad superior
  // edge narrows toward the shin. The smaller olecranon stays with
  // the elbow, independent of the roll of the wrist.
  const station=isArm?.5+.215*Math.sin(theta):.412+.088*Math.sin(theta)
  const shield=section(station)
  const normal=mul(norm(cross(shield.axis,x)),isArm?-1:1)
  const capCenter=add(shield.center,normal,shield.depth)
  const fade=(v:number)=>clamp(v)**2*(3-2*clamp(v))
  const sculpt=(q:V):V=>{
     const rel=sub(q,capCenter)
     const t=dot(rel,shield.axis)/radius,u=dot(rel,x)/radius,v=dot(rel,normal)/radius
     if(v<-.62||Math.abs(t)>.931)return q
     const width=isArm?.524:.692-.319*Math.max(0,t)
     const a=Math.abs(u+(isArm?.09*sign:.033*sign))
     const end=isArm?.613:.851
     const fadeOut=fade((width-a)/.284)*fade((end-Math.abs(t))/.343)*fade((v+.605)/.334)
     const ridge=isArm?.107-.20*a-.103*t*t:.117-.037*a-.032*t-.042*t*t
     return add(q,normal,radius*fadeOut*(ridge-.829*v))
  }
  const bend=(t:number):LimbSite=>{
     const b=section(t)
     if(pose.cervical){
        const w=clamp(Math.min(t*5,(1-t)*5))
        b.sculpt=(v:V)=>mix(v,sculpt(v),w)
     }
     return b
  }
  const capPoint=(v:number,u:number)=>{
     const t=clamp(station+v)
     return on(bend(t),u+(isArm?.5:0)+(pose.cervical?twist*lowerStart*t*t*rad/tau:0))
  }
  const start = top[0]![0],
    end = bottom[bottom.length - 1]![0]
  const divisions = s.finish === 'planes' || s.garment !== 'tunic' ? 13 : 24
  const dense=pose.cervical&&s.finish!=='planes'
  // Keep the same material addresses as the elbow and knee turn.
  // Pack more rings around the cap. Stretch only the short run into
  // and out of the hinge. This also avoids coincident samples where
  // a regular grid crossed an authored profile knot.
  const topKeys=isArm?
      [start,-.106,-.092,-.082,-.07,-.051,-.028,.007,.038,.068,.114,.157,.213,.262,.3,.365,.43,.5,.57,.63,.69]:
      [start,-.122,-.082,-.035,0,.028,.071,.107,.186,.264,.34,.421,.502,.589,.665,.743]
  const hingeRun=sample(isArm?5:4,t=>lerp(topKeys.at(-1)!,upperEnd,t)).slice(1,-1)
  const thighOrArm=dense?[...topKeys,...hingeRun].map(high):
    sample(divisions, (t) => high(lerp(start, upperEnd, t))).slice(0, -1)
  if(pose.cervical)Object.assign(corner,bend(.5))
  const jointRows = sample(dense?12:5, bend).slice(0, -1)
  const rest=isArm?[.263,.321,.392,.461,.539,.616,.698,.78,.852,.921,.964,end]:
       [.245,.29,.334,.388,.445,.516,.588,.657,.731,.798,.858,.908,.953,.995,end]
  const lowerRows=dense?[...sample(5,t=>lerp(lowerStart,rest[0]!,t)).slice(0,-1),...rest].map(low):
    sample(divisions, (t) => low(lerp(lowerStart, end, t)))
  const locations = [...thighOrArm, ...jointRows, ...lowerRows]
  const skin = locations.map((q) => range(n, (i) => on(q, i / n)))
  return {sign,c,root,joint,tip,x,upper,lower,fore,shin,scale,high,low,corner,bend,capPoint,station,thighOrArm,jointRows,locations,skin}
}
export type LimbSection=ReturnType<typeof limbSection>
