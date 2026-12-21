import {describe,it,expect} from 'vitest'
import {type ConstructionPlan,prepareDrawing,constructDrawing,drawingStage,findDrawingMethods,searchLessons,constructionAdvice,
   limbAcross,limbSection,armBones,legBones,bladeSection,axilla,figurePose,torsoModel,ribCage,
   shoulderRun,firstShoulder,fittedShoulder,physiqueSchema} from '../src/construction'
import {type Figure,figureItem,signOf,sides} from '../src/construction/pose'
import {handFrame} from '../src/construction/volume-read'
import {handSkeleton} from '../src/construction/extremities'
import {type V,add,sub,dot,norm,rotate,cross,mix,dist,X,Y,Z} from '../src/construction/space'
import {compileToSvg} from '../src/compile/resolve'
const actor=(opts:Record<string,unknown>={}):Figure=>figureItem.parse({
    type:'figure',id:'study',physique:{template:'neutral'},...opts})
const plan=(s:Figure):ConstructionPlan=>({items:[s],size:1072,layers:['ink'],
    camera:{projection:'orthographic',span:11,target:[0,.68,0],azimuth:23,elevation:-6}})
const visible=(s:Figure)=>prepareDrawing({...plan(s),layers:['landmarks']}).board.report.controls.study!
const close=(a:V,b:V,eps=1e-8)=>expect(dist(a,b)).toBeLessThan(eps)
describe('Neck and shoulder construction',()=>{
   it('carries a locally turned and nodded head in a tilted chest frame',()=>{
      for(const turn of [[0,0,0],[57,-11,-17],[-41,27,14],[14,7,0]] as V[]){
         const p=figurePose(actor({head:turn,lean:13,forward:23,twist:48,ribTilt:-18,face:{planes:{}}}))
         const n=p.cervical!
         for(const q of [X,Y,Z])close(p.head.vector(q),p.girdle.vector(rotate(q,turn)))
         close(p.head.point(n.seat),n.pivot)
         for(const k of sides){
            const s=n[k]
            close(s.scm(1),s.mastoid)
            close(s.scm(0),s.sternum)
            close(s.scm(0,true),s.clavicle)
            close(s.collar(1),p.limbs[k].cap!.acromion)
            close(s.slope(0),n.occiput)
            expect(dist(n.occiput,s.mastoid)).toBeGreaterThan(.111)
            expect(dist(s.sternum,s.clavicle)).toBeGreaterThan(.025)
         }
      }
   })
   it('intersects the head along the actual 48 neck edges on the two views',()=>{
      for(const azimuth of [-90,132]){
         const scene=plan(actor({face:{planes:{},hair:'none',eyeModel:'sphere'},head:[32,-7,-5],leftArm:{spread:131}}))
         const {board}=prepareDrawing({...scene,camera:{...scene.camera,azimuth}})
         expect(board.report.controls.study!['head-neck-seam']).toMatchObject({hits:48,count:48})
      }
   })
   it('samples the selected shoulder curve at the same normalized stations as training',()=>{
      for(const slope of ['simple','fitted']){
         const n=figurePose(actor({neck:{slope}})).cervical!
         const hi=n.breadth(n.upper),lo=n.breadth(n.lower)
         for(let i=1;i<8;i++){
            const t=i/8,d=n.breadth(n.upper+(n.lower-n.upper)*t)
            expect((d-hi)/(lo-hi)).toBeCloseTo(shoulderRun(t,slope==='fitted'?fittedShoulder:firstShoulder),8)
         }
      }
   })
   it('keeps each clavicle and the triangle of the blade rigid through elevation',()=>{
      const standing=figurePose(actor())
      for(const k of sides)for(const n of [0,18,34,72,89,90,91,124,155,179]){
         const p=figurePose(actor({[k+'Arm']:{spread:n,bend:53,swing:15,shrug:.04}}))
         const a=p.limbs[k].cap!,z=standing.limbs[k].cap!
         expect(dist(a.medial,a.acromion)).toBeCloseTo(z.bar,12)
         for(const name of ['spine','pocket','inner','blade'] as const){
            expect(dist(a[name],a.acromion)).toBeCloseTo(dist(z[name],z.acromion),12)
            expect(dist(a[name],a.shoulder)).toBeCloseTo(dist(z[name],z.shoulder),12)
         }
         const other=k==='left'?'right':'left'
         close(p.limbs[other].cap!.acromion,standing.limbs[other].cap!.acromion)
         if(n>120){
            expect(a.blade[0]*signOf(k)).toBeGreaterThan(z.blade[0]*signOf(k)+.2)
            expect(a.acromion[1]).toBeGreaterThan(z.acromion[1]+.15)
            expect(a.tilt).toBeLessThan(0)
         }
      }
   })
   it('distinguishes both folds and the underarm hollow on either side',()=>{
      for(const style of ['female','male'])for(const k of sides){
         const p=figurePose(actor({physique:{template:style},[k+'Arm']:{spread:139,bend:44,swivel:-17}}))
         const a=axilla(p,k)
         const across=norm(sub(a.edge(.5),a.edge(.5,false)))
         expect(dot(across,a.front)).toBeGreaterThan(.72)
         const near=a.crest(.5),far=a.crest(.5,false),mid=mix(near,far)
         expect(dist(near,far)).toBeGreaterThan(.19)
         expect(dist(a.pit,mid)).toBeGreaterThan(.005)
         expect(dist(a.root,a.lat)).toBeLessThan(dist(a.root,a.pec))
         expect(a.skin().flat(2).every(Number.isFinite)).toBe(true)
      }
   })
})

describe('Separate controls for the rib cage, basin and limb masses',()=>{
   it('admits mixed proportions and does not mutate the authored frame',()=>{
      const a=actor({physique:{template:'female',shoulders:1.095,breast:0,pubicArch:77}})
      const before=JSON.stringify(a),p=figurePose(a)
      expect(JSON.stringify(a)).toBe(before)
      expect(p.dimensions.shoulders).toBeCloseTo(a.shoulders*1.095)
      expect(p.measures.pubicArch).toBe(77)
      const rest=torsoModel(p).bust(1)
      close(rest.anchor,rest.surface)
      expect(()=>physiqueSchema.parse({template:'unknown'})).toThrow()
      expect(()=>physiqueSchema.parse({cage:-2})).toThrow()
      expect(()=>physiqueSchema.parse({shear:.08})).toThrow()
      const bare=figurePose(figureItem.parse({type:'figure',id:'classic'}))
      expect(bare.cervical).toBeUndefined()
      expect(bare.pelvic).toBeUndefined()
   })
   it('keeps two sockets and the true pubic angle as the basin turns',()=>{
      for(const template of ['male','female','neutral']){
         const s=actor({physique:{template},hipTilt:23,pelvicPitch:28})
         const p=figurePose(s),pelvis=p.pelvic!
         const z=figurePose({...s,hipTilt:0,pelvicPitch:0}).pelvic!
         close(pelvis.inlet(0),pelvis.inlet(1))
         const [a,b]=[pelvis.left,pelvis.right].map(h=>norm(sub(h.corner,pelvis.apex)))
         const viewAxis=p.basin.vector(Z)
         const axis=(v:V)=>norm(add(v,viewAxis,-dot(v,viewAxis)))
         expect(Math.acos(dot(axis(a!),axis(b!)))*180/Math.PI).toBeCloseTo(p.measures.pubicArch,9)
         expect(dist(pelvis.left.crest,pelvis.right.crest)).toBeCloseTo(dist(z.left.crest,z.right.crest),9)
         for(const k of sides){
            close(pelvis[k].socket,p.limbs[k].leg.root)
            close(pelvis[k].asis,p.joints[k+'ASIS']!)
            close(pelvis[k].opening[0]!,pelvis[k].opening.at(-1)!)
         }
      }
   })
   it('moves the attachment on the raised side without altering the rib cage or the other side',()=>{
      const s=actor({physique:{template:'female'}})
      const base=figurePose(s),a=torsoModel(base)
      const lifted=figurePose({...s,leftArm:{...s.leftArm,spread:146}})
      const b=torsoModel(lifted)
      expect(b.bust(1).level).toBeGreaterThan(a.bust(1).level)
      close(a.bust(-1).surface,b.bust(-1).surface)
      expect(dist(b.bust(1).anchor,b.bust(1).surface)).toBeGreaterThan(.06)
      const r=ribCage(lifted)
      expect(r.section(.472)).toEqual(ribCage(base).section(.472))
      const twisted=figurePose({...s,twist:43,ribTilt:-19,forward:27})
      const t=ribCage(twisted)
      expect(dist(r.at(1,0),r.at(0,.317))).toBeCloseTo(dist(t.at(1,0),t.at(0,.317)),10)
   })
   it('retains exact planted-pad and wrist targets while the sockets move',()=>{
      const s=actor({physique:{template:'male'},twist:23,hipTilt:6})
      const a=figurePose(s)
      const hand=add(a.joints.leftShoulder!,[.64,1.29,.874])
      const foot=add(a.joints.rightBall!,[0,.501,.773])
      const p=figurePose(actor({...s,leftArm:{reach:{target:hand,pole:[2.2,2.98,-.41]}},
         rightLeg:{foot:s.rightLeg.foot,plant:{pad:'ball',at:foot,pole:[-.78,-1.7,2]}}}))
      close(p.joints.rightBall!,foot)
      close(p.limbs.left.arm.tip,hand)
   })
})
describe('Local limb frames and finishing passes',()=>{
   it('carries the elbow pole continuously across a horizontal arm',()=>{
      for(const bend of [0,1,90,138])for(const k of sides){
         let last:V|undefined
         for(const spread of [86,88,89.999,90,90.001,93,96]){
            const p=figurePose(actor({[k+'Arm']:{spread,bend,swivel:5,swing:0}}))
            const v=limbAcross(p,k,true)
            const f=limbSection(p,k,true)
            expect(dot(v,f.upper)).toBeCloseTo(0,9)
            if(last)expect(dot(v,last)).toBeGreaterThan(.992)
            last=v
         }
      }
   })
   it('keeps the radial wrist end toward the thumb and the other bone fixed',()=>{
      for(const side of sides)for(const bend of [0,90]){
         let tip:V|undefined
         for(const pronation of [0,76,87,136,171]){
            const s=actor({[side+'Arm']:{spread:127,bend,pronation,swivel:18}})
            const p=figurePose(s)
            const q=limbSection(p,side,true),b=armBones(q)
            const h=handFrame(s,p,side)
            const hand=handSkeleton({...h.arm.hand,color:s.color,side})
            const knuckles=(i:number)=>h.point(hand.fingers[i]!.joints[0]!)
            const towardThumb=norm(sub(knuckles(0),knuckles(3)))
            expect(dot(towardThumb,norm(sub(b.radialEnd,b.uTip)))).toBeGreaterThan(.976)
            const ht=Math.abs(dot(norm(cross(b.across,q.high(1).z)),sub(b.olecranon,q.joint)))
            if(bend===0)expect(ht).toBeLessThan(.00001)
            else expect(ht).toBeGreaterThan(.1)
            if(tip)close(tip,b.uTip)
            tip=b.uTip
         }
      }
   })
   it('uses the same heel, ankle and knee landmarks in the shin and foot',()=>{
      const s=actor({leftLeg:{foot:[24,17,-20],swing:42,bend:89},footSize:1.21})
      const p=figurePose(s),r=visible(s)
      for(const k of sides){
         const q=legBones(p,k,limbSection(p,k,false))
         const point=(key:string)=>(r[k+'-leg-'+key] as {world:V}).world
         close(q.innerAnkle,point('foot-medial-ankle'))
         close(q.outerAnkle,point('foot-lateral-ankle'))
         close(q.shield,point('patella'))
         close(q.femur[0]!,p.pelvic![k].socket)
         close(point('foot-heel'),p.joints[k+'Heel']!)
      }
   })
   it('changes only guides in the figure and local studies and preserves the grip',()=>{
      const s=actor({leftArm:{spread:139,bend:61,hand:{grasp:{radius:.093}}}})
      const src=plan(s),ref=visible(s)
      for(const step of ['figure-map','torso-map','pelvis-map','shoulder-map','arm-map','hand-map','leg-map','foot-map','support-map'] as const){
         const q=drawingStage(src,step)
         const {board}=prepareDrawing({...q,layers:['forms']})
         const report=board.report.controls.study!
         expect(board.faces).toHaveLength(0)
         if(step==='shoulder-map'){
           for(const k of sides)expect(report[k+'-blade-section']).toMatchObject({covered:true,complete:true})
         }
         for(const name of ['left-arm-hand-index-pad','left-arm-hand-grip','right-leg-foot-first-pad','right-leg-foot-heel',
           'left-arm-axilla','right-leg-patella','left-arm-olecranon']){
           expect(report[name]).toBeDefined()
           expect(report[name]).toEqual(ref[name])
         }
         expect(board.marks.some(mark=>mark.id.includes('rough-'))).toBe(true)
      }
   },45000)
   it('emits vector-only studies for a hand and a foot in their own local frames',()=>{
      for(const type of ['hand','foot'] as const){
         const src:ConstructionPlan={items:[{type,id:type,side:'left',rotate:[-24,0,-7]}],size:900,camera:{span:3}}
         const step=type==='hand'?'hand-map':'foot-map'
         const {document,report}=constructDrawing(drawingStage(src,step))
         const {svg,warnings}=compileToSvg(document)
         expect(warnings).toEqual([])
         expect(svg).not.toMatch(/NaN|Infinity|<image|<script|<filter/)
         expect(svg).toContain('rough-map')
         expect(report.counts.paths).toBeGreaterThan(19)
         expect(report.controls[type]![type+'-construction']).toBeDefined()
      }
   })
})

describe('Lifting in a specified plane',()=>{
   it('carries elbow and deltoid together while the blade stays behind a forward reach',()=>{
      for(const k of sides)for(const elevation of [0,41,89,90,91,139,179,180]){
         const standing=figurePose(actor({[k+'Arm']:{spread:0,swing:0}})).limbs[k].cap!
         for(const plane of [-18,0,31,65,90]){
            const p=figurePose(actor({twist:27,lean:9,ribTilt:-17,forward:16,
               [k+'Arm']:{raise:{elevation,plane},bend:0,swivel:36}}))
            const cap=p.limbs[k].cap!,q=limbSection(p,k,true)
            const a=axilla(p,k,q)
            expect(a.elevation).toBeCloseTo(elevation,5)
            expect(cap.elevation).toBeCloseTo(elevation,8)
            expect(Math.abs(dot(q.x,q.upper))).toBeLessThan(1e-10)
            const t=q.high(.395)
            close(a.insertion,add(t.center,t.x,signOf(k)*t.width))
            if(elevation>94){
               const d=dot(sub(mix(a.crest(.5),a.crest(.5,false)),a.pit),a.inward)
               expect(d).toBeGreaterThan(.037)
            }
            if(plane===90&&elevation>=89&&elevation<=91){
               const x=dot(sub(cap.inner,p.girdle.at),p.girdle.vector(X))*signOf(k)
               const z=dot(sub(cap.blade,p.girdle.at),p.girdle.vector(Z))
               expect(x).toBeGreaterThan(standing.inner[0]*signOf(k)+.1)
               expect(z).toBeLessThan(-.18)
            }
         }
      }
   })
   it('seats each blade inside the curved back, including a shrug and an overhead reach',()=>{
      for(const template of ['female','male','neutral'])for(const k of sides){
        const ref=figurePose(actor({physique:{template}})).limbs[k].cap!
        for(const [elevation,plane,shrug] of [[18,0,0],[72,90,.25],[94,0,.4],[142,16,0],[169,90,.25],[180,0,0]] as const){
          const p=figurePose(actor({physique:{template},twist:21,forward:14,lean:-12,ribTilt:17,
            [k+'Arm']:{raise:{elevation,plane},shrug}}))
          const cap=p.limbs[k].cap!,seat=cap.contact!
          const section=bladeSection(p,k)
          expect(section.covered).toBe(true)
          expect(section.clearance.ribs).toBeGreaterThan(.01)
          expect(section.clearance.skin).toBeGreaterThan(.01)
          expect(seat.tip).toBeGreaterThan(.85)
          expect(seat.tip).toBeLessThan(.98)
          expect(seat.spine).toBeLessThan(.965)
          expect(seat.upper).toBeLessThan(.98)
          expect(dot(sub(cap.inner,p.girdle.at),p.girdle.vector(X))*signOf(k)).toBeGreaterThan(0)
          for(const v of ['pocket','spine','inner','shoulder'] as const){
             expect(dist(cap[v],cap.blade)).toBeCloseTo(dist(ref[v],ref.blade),10)
             expect(dist(cap[v],cap.acromion)).toBeCloseTo(dist(ref[v],ref.acromion),10)
          }
        }
      }
   })
   it('derives shoulder elevation from the upper arm when reaching to a wrist target',()=>{
      for(const k of sides)for(const plane of [0,34,90])for(const elevation of [35,76,134,174]){
         const p=figurePose(actor({[k+'Arm']:{raise:{elevation,plane},bend:61,swivel:19}}))
         const {root,joint,tip}=p.limbs[k].arm
         const pole=add(joint,norm(sub(joint,mix(root,tip,.55))))
         const solve=figurePose(actor({[k+'Arm']:{reach:{target:tip,pole}}}))
         const answer=solve.limbs[k]
         close(answer.arm.tip,tip)
         close(answer.arm.root,answer.cap!.shoulder)
         expect(answer.cap!.elevation).toBeCloseTo(axilla(solve,k).elevation,3)
      }
   })
   it('rejects infeasible lift angles and preserves an authored plane through a straight elbow',()=>{
      expect(()=>actor({leftArm:{raise:{elevation:191}}})).toThrow()
      const p=(elevation:number)=>figurePose(actor({leftArm:{raise:{elevation,plane:90},bend:0}}))
      expect(dot(limbAcross(p(179),'left',true),limbAcross(p(180),'left',true))).toBeGreaterThan(.999)
      const at=p(90)
      close(norm(sub(at.joints.leftElbow!,at.joints.leftShoulder!)),Z)
   })
})

describe('A dressed reach',()=>{
   it('transports a fitted sleeve socket with each arm through the horizontal',()=>{
      for (const side of sides) {
        let previous:V|undefined
        for (const elevation of [51,53,55,57,59,61,72,82,90,97,105,114,120,122,124,126,128,130]) {
          const s=actor({[side+'Arm']:{raise:{elevation,plane:0},swivel:0,bend:16}})
          const joint=figurePose(s).limbs[side].arm
          const scene=plan(s)
          scene.items.push({type:'drape',id:'jacket',fold:'pinch',radius:.271,rotate:[14,18,-27],at:[.16,.21,.1],
            bind:{figure:'study',a:side+'Shoulder',elbow:side+'Elbow',b:side+'Wrist'},
            sockets:[{id:'badge',across:0,along:.118}]})
          const {board}=prepareDrawing({...scene,layers:['landmarks']},[])
          const badge=board.report.controls.jacket!['socket-badge'] as {world:V}
          const at=mix(joint.root,joint.joint,.236)
          const ray=norm(sub(badge.world,at))
          const x=limbAcross(figurePose(s),side,true)
          expect(dot(ray,x)).toBeGreaterThan(.99)
          if(previous)expect(dot(previous,ray)).toBeGreaterThan(.974)
          previous=ray
        }
      }
   })
   it('joins the coat and neck around the same ring after a one-sided shrug',()=>{
      const s=actor({garment:'tunic',twist:35,lean:9,head:[31,-23,7],leftArm:{raise:{elevation:156,plane:33}}})
      const shapes=new Map<string,V[]>()
      prepareDrawing({...plan(s),layers:['values']},undefined,undefined,m=>{shapes.set(m.key,m.vertices)})
      const neck=shapes.get('study-neck')!,coat=shapes.get('study-trunk')!
      for(const v of neck.slice(0,48))expect(coat.some(q=>dist(q,v)<1e-9)).toBe(true)
   })
   it('reserves extra detail only for a figure carrying a full portrait',()=>{
      const budget=(s:Figure)=>prepareDrawing({...plan(s),layers:['landmarks']},[]).board.faceLimit
      expect(budget(actor())).toBe(85000)
      expect(budget(actor({face:{planes:{}},faceDetail:'compact'}))).toBe(85000)
      expect(budget(actor({face:{planes:{}},faceDetail:'portrait'}))).toBe(128000)
   })
})

describe('Fabric at the armpit',()=>{
 it('closes only the fitted sleeve with cloth and keeps the glove separate',()=>{
    const left='#ba482a',skin='#8c493c'
    for(const elevation of [52,96,149,178]){
       const arm={raise:{elevation,plane:31},bend:19,swivel:-25}
       const s=actor({garment:'tunic',color:skin,leftArm:arm,rightArm:arm})
       const p=plan(s)
       p.items.push({type:'drape',id:'coat',color:left,fold:'pinch',crown:.242,radius:.24,
         bind:{figure:'study',a:'leftShoulder',elbow:'leftElbow',b:'leftWrist'}})
       const {board}=prepareDrawing({...p,layers:['values','ink']})
       const color=(id:string)=>[...new Set(board.faces.filter(f=>f.id==='study-'+id).map(q=>q.paint))]
       for(const part of ['deltoid','axilla','capsule']){
          expect(color('left-arm-'+part)).toEqual([left])
          expect(color('right-arm-'+part)).toEqual([skin])
       }
       expect(color('left-arm-hand-palm')).toEqual([skin])
       expect(color('left-arm-limb').sort()).toEqual([left,skin].sort())
       expect(color('right-arm-limb')).toEqual([skin])
       const wrist=figurePose(s).joints.leftWrist!
       const end=board.faces.filter(f=>f.id==='study-left-arm-limb'&&f.tri.every(q=>dist(board.cam.atDepth(q.p,q.depth),wrist)<.15))
       expect(end.length).toBeGreaterThan(0)
       expect(end.every(f=>f.paint===skin)).toBe(true)
       expect(board.report.controls.study!['left-arm-gusset']).toMatchObject({fabric:left})
       expect(board.report.controls.study!['right-arm-gusset']).toBeUndefined()
       const a=axilla(figurePose(s),'left')
       for(const t of [0,1])for(const u of [0,.19,.537,.874])close(a.at(t,u),a.gusset(t,u))
       if(elevation>110)expect(dist(a.at(.5,0),a.gusset(.5,0))).toBeGreaterThan(.015)
    }
 })
 it('keeps finger joints fixed when only the drawing detail increases',()=>{
    const a=actor({leftArm:{raise:{elevation:144,plane:35},bend:31}})
    const b=actor({leftArm:{...a.leftArm,handDetail:'full'}})
    const u=visible(a),v=visible(b)
    for(const id of ['index-3','little-3','thumb-2','middle-2']){
       const pin='left-arm-hand-'+id
       expect(v[pin]).toBeDefined()
       expect(v[pin]).toEqual(u[pin])
    }
 })
})

describe('Finding the arm and torso studies',()=>{
  it('routes a lift or an arm attachment to the whole shoulder and both folds',()=>{
    for(const prompt of [
      'raised arms and how they connect to the torso',
      'Lift an arm over the head.',
      'two arms up',
      'attach the arm to the body',
      'How the chest meets an arm',
      'both hands above her head',
      'Oru’s raised arm',
      'shoulder when reaching up',
      'overhead reach',
      'arms and the torso',
    ]){
      const methods=findDrawingMethods(prompt,4)
      expect(methods.map(l=>l.id),prompt).toEqual(['girdle','pectorals','lats','deltoid'])
      expect(methods[0]!.example).toBe('raised-arm')
      expect(methods[0]!.stage).toBe('shoulder-map')
    }
  })
  it('starts at a specified fold and respects an explicit book or separate clause',()=>{
    for(const [prompt,id] of [
      ['front armpit fold','pectorals'],['posterior axillary fold','lats'],['rear underarm','lats'],
      ['the ribcage around the armpit','serratus'],['my huge raised arm','cone'],
    ] as const)expect(findDrawingMethods(prompt,1)[0]?.id,prompt).toBe(id)
    for(const prompt of ['an arm bends. Raise the roof', 'overhead view of the street', 'overhead view of a bent arm', 'H122','M: raised arms','Marvel armpit','ARM-PROCESS','forearm pronation']){
      expect(findDrawingMethods(prompt),prompt).toEqual(searchLessons(prompt))
    }
    expect(constructionAdvice('arms overhead')).toContain('girdle')
  })
})
