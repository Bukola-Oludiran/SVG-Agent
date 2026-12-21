/** The same transverse sections locate the shoulder blade, the moving
 * skin beneath the arm, and the visible back. Work in head units. */
import {profile} from './sections'
import {lerp,clamp} from './space'
import type {Measures} from './proportions'
const bell=(a:number,r:number)=>Math.exp(-((a/r)**2))
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
export function trunkSections(ribSpan:number,hips:number,shaped:boolean,build:number,m:Measures){
  const width = ribSpan * 0.436,
    hip = hips * 0.506
  // Each row controls the transverse mass at one spinal station.
  const levels = [
    [-0.177, 0.31 * hip, 0.19, 0.015],
    [-0.135, 0.79 * hip, 0.343, -0.039],
    [-0.06, 0.989 * hip, 0.421, -0.048],
    [0.045, hip, 0.45, -0.03],
    [0.14, 0.95 * hip, 0.424, -0.006],
    [0.226, (shaped?.809:.852) * hip, 0.363, 0.009],
    [0.316, (shaped?.753:.727) * hip, 0.349, 0.032],
    [0.445, (shaped?.764:.79) * width, 0.401, 0.014],
    [0.574, 0.91 * width, 0.451, 0.017],
    [0.712, width, 0.497, 0.009],
    [0.831, width * 1.046, 0.49, 0.002],
    [0.951, width * 1.015, 0.404, 0],
    [1.016, width * 0.928, 0.331, 0],
    [1.067, width * 0.663, 0.296, 0],
    [1.121, 0.259, 0.239, -0.031],
    [1.175, 0.163, 0.157, -0.046],
  ] as const
  const rail = (i: 1 | 2 | 3) => profile(levels.map((a) => [a[0], a[i]]))
  const widthAt = rail(1),
    depthAt = rail(2),
    shiftAt = rail(3)

  const custom=m.torso?designedTrunk(m.torso,hip,width,build,m):undefined
  const cross=(t:number)=>{
    const phase=ease((t-.145)/.413)
    const waist=bell(t-.314,.127)
    const taper=bell(t-.551,.159)
    const scaleX=(1+(m.waist-1)*waist)*(1+(m.lowerRibs-1)*taper)
    const scaleZ=lerp(m.pelvicDepth,m.chestDepth,phase)*(1+(m.waist-1)*waist*.318)
    const base=clamp(t+(1/m.pelvicHeight-1)*t*ease((t+.177)/.134)*(1-ease((t-.061)/.184)),-.177,1.175)
    const original={width:widthAt(base)*scaleX,depth:depthAt(base)*build*scaleZ,shift:shiftAt(base)}
    if(!custom)return original
    const design=custom(base),w=(m.torso?.amount??1)
    return {width:lerp(original.width,design.width,w),depth:lerp(original.depth,design.depth,w),shift:lerp(original.shift,design.shift,w)}
  }
  return cross
}
export type TrunkSections=ReturnType<typeof trunkSections>

/** Interpolate the whole mass from pelvis to collar. Changing one
 * waist ring can leave a second pinch under the ribs. Instead use one
 * shape-preserving spline for width and independent front/back rails.
 * The same sections feed the shoulder blade, skin, clothing and gear. */
function designedTrunk(o:NonNullable<Measures['torso']>,hip:number,ribs:number,build:number,m:Measures){
 const pear=o.shape==='pear',column=o.shape==='column'
 const top=pear?Math.min(hip*.786,ribs):column?lerp(hip,ribs,.68):ribs
 const bottom=pear?hip:column?lerp(hip,ribs,.25):Math.min(hip,ribs*.849)
 const width=(t:number)=>lerp(bottom,top,t)
 const mix=pear?[.018,.084,.187,.39,.602,.848,.96]:column?
     [.044,.15,.273,.438,.57,.766,.884]:[.015,.012,.043,.198,.452,.81,1]
 const stations=[.14,.226,.316,.445,.574,.712,.831]
 const broad=profile([[-.177,.31*bottom],[-.135,.79*bottom],[-.06,.977*bottom],[.045,bottom],
   ...stations.map((v,i):[number,number]=>[v,width(mix[i]!)]),
   [.951,.968*top],[1.016,.91*top],[1.067,.663*top],[1.121,.259],[1.175,.163]])
 const extra=o.projection??(pear?.169:column?.042:0)
 const front=profile([[-.177,.205],[-.135,.309],[-.06,.411],[.045,.469+.33*extra],[.14,.492+.756*extra],
   [.242,.508+extra],[.35,.504+.954*extra],[.504,.495+.66*extra],[.688,.489+.24*extra],
   [.803,.481+.071*extra],[.951,.404],[1.016,.331],[1.067,.296],[1.121,.208],[1.175,.111]])
 const back=profile([[-.177,.175],[-.135,.382],[-.06,.469],[.045,.48],[.14,.446],
    [.31,pear?.429:.387],[.52,.425],[.712,.488],[.831,.488],[.951,.404],
    [1.016,.331],[1.067,.296],[1.121,.27],[1.175,.203]])
 return (t:number)=>{
    const z=lerp(m.pelvicDepth,m.chestDepth,ease((t-.171)/.538))*build
    const high=front(t)*z,low=back(t)*z
    return {width:broad(t),depth:(high+low)*.5,shift:(high-low)*.5}
 }
}

