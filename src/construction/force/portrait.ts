/** Redraw facial planes from the live head frame at the scale of a
 * full figure. All distances here are hundredths of a head. */
import type {Study} from './view'
import {perch} from './pip'
import {type P,shift,group,place,sweep,span} from './pen'
import {clamp,lerp,rad,type V,cross,add,mul} from '../space'
import {jointSurfaces,sections} from './neck'
import {characterHead} from '../life/head'

type Face=Pick<Study,'ama'|'profile'|'headTurn'|'c'|'pen'|'zoom'|'expression'|'view'|'joint'>
export function portrait(v:Study){
  const {headTurn}=v
  const pip=v.view.pip
  const tracking=pip&&(v.bench||v.seat)&&v.q.freeHand==='offer'
  const target=tracking?(typeof pip==='object'&&pip.at?v.screen(pip.at):v.pt(perch(v))):undefined
  const focus=target?Math.atan2(target[1]-v.joint('skull')[1]-57-(typeof pip==='object'&&pip.at?0:v.q.beat==='push'?112:0),
      target[0]-v.joint('skull')[0]-20)-headTurn.roll*Math.PI/180:0
  return portraitAt(v,Boolean(tracking),focus,v)
}

/** Shared drawing primitives. A measured head frame can be supplied
 * without inventing a Force action, prop or camera for the character. */
export function portraitAt(v:Face,tracking=false,focus=0,study?:Study){
  const {ama,profile,headTurn,c,pen,zoom,expression}=v
  if(profile!=='neutral'){
    const {yaw,pitch}=headTurn
    const r=headTurn.roll*rad
    // Invert the yaw/elevation decomposition of the orthographic study
    // camera. Roll acts about the view axis, never as a picture-plane shear.
    const x:V=[Math.cos(yaw),0,Math.sin(yaw)]
    const z:V=[-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)]
    const y=cross(z,x)
    const view={x:add(mul(x,Math.cos(r)),y,Math.sin(r)),y:add(mul(y,Math.cos(r)),x,-Math.sin(r)),z}
    const {glance,blink,quality}=v.view
    const smile=clamp(v.view.smile??(expression==='ease'?.79:0))
    const surprise=clamp(v.view.surprise??(expression==='listen'?.66:0))
    const gaze:P=glance?[clamp(glance[0]*1.78,-1,1),clamp(-glance[1]*.27,-1,1)]:
      tracking?[.72*Math.cos(focus),-.81*Math.sin(focus)]:[0,0]
    const pass=c.mask?'silhouette':c.flat?'color':'lines'
    const {art,plan}=characterHead({actor:profile,expression:smile>surprise?'happy':'listen',
      strength:Math.max(.18,smile,surprise),mouth:.055+.15*smile+.37*surprise,
      pass,quality:quality??'standard',stroke:clamp(v.view.weight??1,.55,1.8),
      blink:blink===undefined?undefined:clamp(blink),gaze},view,v.joint('skull'),zoom,study?jointSurfaces(study):undefined)
    if(study?.pass==='volume')return group('head-sections',art,'opacity=".51"')+sections(study,plan)
    return group('portrait',art,c.guide?'opacity=".39"':'')
  }
  const {contour,dot,brush,fill}=pen
  const {ink,detail,skin,hair,flat}=c
  const facing=headTurn.yaw<0?-1:1
  const theta=Math.min(Math.abs(headTurn.yaw),1.56)
  const turn=Math.sin(theta),front=Math.cos(theta),pitch=clamp(headTurn.pitch,-.47,.57)
  const down=Math.sin(pitch),upright=Math.cos(pitch)
  const older=ama?1:0
  const width=40+older*3,chin=turn*(29-older*4)
  const loc=(x:number,y:number,z:number):P=>[x*front+z*turn,y*upright+down*(z*front-x*turn)]
  const e=clamp(v.view.smile??(expression==='ease'?1:0)),s=clamp(v.view.surprise??(expression==='listen'?1:0))
  const blink=clamp(v.view.blink??0)
  const active=clamp(1-s-e)
  const A=(pts:P[],thickness=1.4,color=ink)=>brush(pts,thickness,color)
  const D=(points:P[],color=c.blank,width=1.7,tension=.82)=>contour(points,color,ink,width,tension)
  const spot=(a:P,r:number,color=c.blank,width=1)=>dot(a,r,color,r,0,width,ink)

  // An egg with a separate mandibular angle. The jaw sweeps under the
  // socket before turning down to the moving chin.
  const ear:P=[-35*front-10*turn,9*upright+down*(38*turn-6*front)]
  const tip=loc(0,13,50.8)
  const mouth=loc(0,25.3,39.6)
  const base=loc(0,44.6,28)
  const under=loc(-8,44.2,24)
  const brow=loc(0,-9.1,41.6)
  const cheekX=width+1.4-1.7*turn
  const jawSide: P=[lerp(-31,-15,turn),lerp(26,29,turn)+down*23]
  const nearTemple=loc(-32,-12,19)
  const hairEar=shift(ear,4,-8)
  const skull:P[]=[[-width*.91,-9],[-32,-30],[-10,-42],[15,-39],[33,-26],
    [cheekX,-13+down*9],[cheekX-.165-2.31*turn**3,1+down*10],[cheekX-.061,11+down*15],
    [lerp(36,38,turn)+older,22+down*16],
    [lerp(29,37,turn)+older*.9,32+down*16],[chin+6,base[1]-1.5],base,under,
    [lerp(-21,2,turn),37+down*20],jawSide,shift(ear,-4,3),[-width,-1+down*12]]
  let back='',features='',locks=''
  back+=D([[-width-3,8],[-width-4,-19],[-28,-43],[-2,-54],[26,-44],[39,-23],[39,-1],[22,18],[-18,26]],hair,2.31)
  const face=D(skull,skin,2.05)
  // The eyes sit on spherical caps. The far palpebral opening narrows
  // along the turned temple. End it behind the nose, never over the ridge.
  const farRadius=11.64*clamp(front-.295*turn)
  const farLimit=cheekX-1.111-2.9*turn**3
  const center=(far:boolean):P=>{
    const p=loc((far?1:-1)*(16.72+older),-.6,far?31.7:35.4)
    return far?[Math.min(p[0],farLimit-farRadius),p[1]+.621*turn]:p
  }
  const eye=(far:boolean)=>{
    const pt=center(far)
    const z=front+.31*turn
    const x=far?farRadius:11.59*clamp(z,.616,1.05)
    const open=1-.13*older-.065*e+.097*s
    const gap=5.853*open*(far?clamp(x*.139,.25,1):1)*(1-.912*blink)
    if(x<1.97||far&&(pt[0]+x*.15<brow[0]||x<3.65))return ''
    const aim=v.view.glance?clamp(v.view.glance[0]*facing,-.55,.55):tracking?clamp(.466*Math.cos(focus)*facing,-.422,.466):clamp(.31+.064*active-.18*e,.08,.4)
    const offset=v.view.glance?clamp(v.view.glance[1],-3.41,3.15):tracking?clamp(3.98*Math.sin(focus),-3.41,3.15):1.06*active-1.12*s-.12*e
    const h=(u:number,y:number):P=>[pt[0]+x*u,pt[1]+y*gap+blink*2.61-u*(far?.958:-.82)-u*turn*down*x*.48]
    const roof=[h(-1,.07),h(-.54,-.75),h(.026,-1),h(.624,-.694),h(1,.009)]
    const baseLid=[h(1,.009),h(.547,.546),h(.003,.766),h(-.67,.574),h(-1,.07)]
    let art=fill(sweep([...roof,...baseLid.slice(1,-1)],true),c.blank)
    // Sample the globe under the two lids. The iris disappears at the
    // lid edge so a steep view does not show a disk on top of the lashes.
    const radius=Math.min(5.21,x*.47)*open
    const irisX=x*aim
    const iris=(r:number,color:string)=>{
      const edge=(side:number)=>span(19,t=>{
        const v=(2*t-1)*r+irisX,u=v/x
        const arc=Math.sqrt(Math.max(0,1-((v-irisX)/r)**2))
        const height=clamp(offset+side*arc*r*(far?1.48:1.147),-.973*(1-u*u)*gap,.732*(1-u*u)*gap)
        return h(u,height/gap)
      })
      return fill([...edge(-1),...edge(1).reverse()],color)
    }
    art+=iris(radius,ink)
    if(x>3.4&&blink<.74){
      if(flat)art+=iris(radius*.79,'#74432c')+iris(radius*.57,ink)
      art+=dot(h(aim-.12,clamp(offset/gap-.28,-.493,.355)),Math.min(1.38,radius*.294),c.blank)
    }
    art+=brush(roof,far?1.91:2.659,ink,far?[.24,1.04,1,.74,.37]:[.5,1.09,1,.54,.14])
    art+=A(baseLid,1.026)
    const wing=far?1:-1
    art+=A([h(wing*1.245,-.511),h(.83*wing,-.22),h(.25*wing,-.865)],1.67)
    if(!far)art+=A([h(-1.071,-.612),h(-.665,-1.059),h(.18,-1.291),h(.71,-.912)],.747)
    const lift=far?-.8*e:-1.13*s
    const arch=[h(-.99*wing,.02),h(-.48*wing,-.38),h(.39*wing,-.47),h(1.12*wing,.121)]
      .map((p,i)=>shift(p,0,-10.51-blink*2.61+lift+active*(1.97-i*.97)-s*(2.42-i*.91)))
    art+=brush(arch,2.855,ink,[.52,.98,.83,.07])
    return art
  }
  if(detail){
    features+=eye(true)
    // Only the observable segment of the bridge is inked. Start level
    // with the upper lid. No extra brow bump.
    const root=loc(0,-6.1,41.32)
    const end=loc(-1.9,16.47,42.18)
    const bridge=[root,loc(.04,3,44.14),loc(-.1,11.111,49.7),tip,loc(-.31,15.19,47.13),end]
    if(turn>.16)features+=fill(sweep([shift(root,-4.14,-.5),...bridge,shift(end,-5.5,1)],false),skin)
    if(turn>.21)features+=brush(bridge,1.46,ink,[.04,.79,1.175,.678,.1])
    else features+=A([shift(end,-4,-1),end,shift(end,3.37,-1.42)],1.06)
    features+=A([loc(-8.8,15.15,39.8),loc(-6.6,14.327,41.6),loc(-4.29,15.56,42.56)],1.404)
    features+=eye(false)
    const spanLeft=13.98*(.79+.21*front)
    const spanRight=Math.max(1.1,Math.min(12.85*front,cheekX-mouth[0]-2.1))
    const lip=(u:number,y:number):P=>shift(mouth,u*(u<0?spanLeft:spanRight),y-u*down*4.47*turn)
    const curve=[lip(-1,-1.14-2*e),lip(-.6,-.44*e),lip(.071,.76-.68*s),lip(.552,.22),lip(1,-1.11)]
    const lower=[lip(.919,.33),lip(.192,4.02+s*3),lip(-.348,3.92+s*2),lip(-.92,.154-1.639*e)]
    if(s>.15)features+=fill(sweep([...curve,...lower],true),ink)
    if(flat)features+=fill(sweep([lip(-.889,-.04-1.534*e),lip(-.271,-1.79),lip(.157,-1.37),lip(.498,-1.62),lip(1,-.804),...lower],true),c.lip)
    if(s>.44)features+=A([lip(-.569,1.6),lip(.028,1.97),lip(.6,1.28)],1.952,c.blank)
    features+=A(curve,1.724)
    features+=A([lip(-.55,3.22+s),lip(-.059,4.29+s),lip(.35,3.736+s)],.969)
    if(!ama){
      for(const [x,y,r] of [[-27,10,.766],[-22,12.09,.666],[-15.4,10.41,.85],[-18,15.792,.599],[-11.58,13.826,.59]] as const){
        features+=dot(loc(x,y,33.14-(Math.abs(x)-21)*.394),r,c.fine)
      }
    }
  }
  const frontLock=loc(-29,-21,27)
  const bang=loc(-9,-23,33)
  locks+=D([shift(ear,-8,8),[-44,-4],[-43,-22],[-29,-43],[-7,-50],[21,-44],
    [36,-32],[40,-19],shift(bang,8,-1),bang,shift(frontLock,7,5),nearTemple,shift(hairEar,6,-1),
    shift(hairEar,8,6),shift(ear,4,8),shift(ear,1,6)],hair,2.01)
  if(detail){
    const fine=flat?c.echo:ink
    locks+=A([[-42,-8],[-37,-25],[-22,-39],[-4,-43],[17,-38]],1.53,fine)
    locks+=A([[-43,0],[-32,-16],[-21,-20],frontLock],1.04,fine)
    locks+=A([[-33,-33],[-14,-46],[5,-45]],.94,fine)
    locks+=A([shift(nearTemple,1,-7),shift(nearTemple,-2,1),shift(nearTemple,2,10),shift(nearTemple,5,9),shift(nearTemple,3,6)],2.17)
    locks+=A([[-43,-13],[-46,-2],[-44,6]],.69)
  }
  const E=(x:number,y:number)=>shift(ear,x,y)
  if(turn>.067){
    locks+=D([E(3,1),E(-1,-6),E(-8,-7),E(-11,-3),E(-8,6),E(-3,12),E(1,12),E(4,9)],skin,1.418)
    if(detail)locks+=A([E(-8,-1),E(-5,-4),E(0,0),E(-3,4),E(.29,6)],1.11)
    const jewel=E(1,12)
    locks+=spot(jewel,2.439,c.gold,1.16)
  }
  return group('portrait',place(back+face+features+locks,v.joint('skull'),headTurn.roll,zoom*.01028*facing,zoom*.01028))
}
