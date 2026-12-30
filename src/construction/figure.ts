import {continuousHips,suitSurface} from './hip-seam'
import {isBoot,drawShaft} from './boot'
import {limbGuides} from './limb-guides'
import {axilla} from './axilla'
import {drawAxilla} from './axilla-drawing'
import {bodyGuides} from './body-guides'
import {torsoModel} from './torso'
import {neckMarks} from './neck-drawing'
import {blockFigure} from './scaffold'
import { tailoredHem } from './tailoring'
import { blend } from './media'
import { SurfacePrint } from './transfer'
import { type Part, type Layer, type Pen, basis } from './board'
import {
  type V,
  type P,
  add,
  sub,
  mul,
  norm,
  mix,
  perpendicular,
  length,
  dot,
  cross,
  turn,
  dist,
  clamp,
  sample,
  range,
  lerp,
  spline,
  close,
  rotate,
  tau,
  rad,
  X,
  Y,
  Z,
  O,
} from './space'
import { type Figure, type Pose, type Side, signOf, sides, figurePose, balanceOf } from './pose'
import { ellipsoid, mass, spindle } from './forms'
import { drawHead } from './head'
import { drawHand, drawFoot, footStyle } from './extremities'
import {forceFlow,turnAccents} from './force/flow'
import {palmAxes} from './force/support'
import {on,limbSection,type LimbSite} from './limb-section'

function landmarks(p: Part, s: Figure, pose: Pose) {
  const { joints: j, limbs: a, angles } = pose
  const weight = balanceOf(pose, s.phase === 'airborne' ? 'none' : s.support, p.world)
  p.measure('balance', weight)
  p.measure('story', { action: s.story, phase: s.phase })
  const flow=s.rhythm&&forceFlow(pose,s.rhythm.path,s.rhythm.leg)
  const standing = flow?.leg??weight.active[0] ?? 'left'
  const support = a[standing].leg
  const k = support.joint
  const action = flow?.turns??[j.crown!, j.skull!, j.neck!, j.ribcage!, j.lumbar!, j.pelvis!, k, support.tip]
  if(flow){
    p.measure('rhythm',{path:flow.route,leg:flow.leg,to:flow.destination,
      accents:turnAccents(flow.turns.map(p.world)),branch:flow.branch.map(p.world)})
    if(flow.branch.length)p.guide('force-branch',flow.branch,'gesture',flow.loading?'accent':'muscle',1.59)
    p.guide('force-free',flow.secondary,'gesture','bone',1.1)
  }
  p.guide('action', flow?.through??spline(action, 6, false, 0.86), 'gesture', 'accent', 1.84)
  p.measure('action', action.map(p.world))
  const base = (key: string) => j[key]!
  const link = (
    name: string,
    keys: string[],
    layer: Layer = 'landmarks',
    pen: Pen = 'bone',
    smooth = false,
  ) => {
    const points = keys.map(base)
    p.guide(name, smooth ? spline(points, 5) : points, layer, pen)
  }
  const spine = spline(pose.spine, 8)
  p.guide('spine', spine, 'landmarks', 'muscle', 1.31)
  p.guide('spine-curve', spine, 'gesture', 'bone', 1.1)
  link('center', ['notch', 'manubrium', 'sternum', 'xiphoid', 'navel', 'pubis'], 'landmarks', 'accent', true)
  link('pelvic-arch', ['leftCrest', 'leftASIS', 'pubis', 'rightASIS', 'rightCrest'])
  link('sacral-triangle', ['leftPSIS', 'sacrum', 'rightPSIS', 'leftPSIS'])
  link('thoracic-arch', ['leftCostalArch', 'xiphoid', 'rightCostalArch'])
  link('shoulder-axis', ['leftAcromion', 'rightAcromion'], 'gesture', 'bone')
  link('pelvic-axis', ['leftCrest', 'rightCrest'], 'gesture', 'bone')
  for (const [id, q] of Object.entries(j)) {
    p.pin(id, q)
    if (p.want('landmarks'))
      p.dot(
        id,
        p.plot(q),
        'landmarks',
        /Crest|Shoulder|ASIS|c7|notch|Knee/.test(id) ? 'accent' : 'bone',
        0.0053,
      )
  }
  const size: V = [pose.ribSpan * 0.435 * s.build, 0.92, s.build * 0.485*pose.measures.chestDepth]
  mass(p, 'rib-cage', j.ribcage!, size, angles.chest)
  mass(p, 'pelvis', j.pelvis!, [s.hips * 0.507, 0.497, s.build * 0.44], angles.pelvis)
  mass(p, 'skull', j.skull!, [0.382, 0.491, 0.422], angles.head)
  if (p.want('gesture')) {
    // Tilted eggs drawn in screen space from projected anatomical endpoints.
    for (const [name, center, width, height, turn] of [
      ['basin', j.pelvis!, s.hips * 0.51, 0.48, angles.pelvis],
      ['cage', j.ribcage!, size[0], size[1], angles.chest],
      ['head', j.skull!, 0.408, 0.5, angles.head],
    ] as const) {
      const center2 = p.plot(center),
        top = p.plot(add(center, rotate([0, height, 0], turn)))
      const dx = top[0] - center2[0],
        dy = top[1] - center2[1]
      p.page(
        name + '-egg',
        sample(44, (t): P => {
          const y = Math.sin(t * tau),
            x = ((Math.cos(t * tau) * width) / height) * (1 + (name === 'cage' ? 0.075 : -0.047) * y)
          return [center2[0] + dy * x + dx * y, center2[1] - dx * x + dy * y]
        }),
        { layer: 'gesture', pen: 'under', weight: 1.45 },
      )
    }
  }
  for (const key of sides) {
    const sign = signOf(key),
      { arm, leg } = a[key]
    for (const [name, chain] of [
      ['arm', arm],
      ['leg', leg],
    ] as const) {
      const { root, joint, tip, residual } = chain
      const center = add(mix(root, joint, 0.47), [sign * (name === 'leg' ? 0.094 : 0.065), 0, 0.062])
      const counter = add(mix(joint, tip, 0.55), [-sign * 0.051, 0.003, -0.066])
      p.guide(
        key + '-' + name + '-rhythm',
        spline([root, center, joint, counter, tip]),
        'gesture',
        'muscle',
        1.24,
      )
      p.guide(key + '-' + name + '-bones', [root, joint, tip], 'landmarks', 'bone', 1.02)
      p.measure(key + '-' + name + '-chain', {
        bend: chain.bend,
        residual,
        lengths: [dist(root, joint) * p.size, dist(joint, tip) * p.size],
      })
      if (residual > 0.001)
        p.warn(
          key + ' ' + name + ' cannot reach the requested target. Miss in head units ' + residual.toFixed(3),
        )
    }
    const plant = (key === 'left' ? s.leftLeg : s.rightLeg).plant
    if (plant) {
      const pad = j[key + ({ heel: 'Heel', outer: 'Outer', ball: 'Ball' } as const)[plant.pad]]!
      const height = p.world(plant.at)[1]
      const clearance = Math.min(
        ...['Heel', 'Outer', 'Ball'].map((name) => p.world(j[key + name]!)[1] - height),
      )
      p.pin(key + 'Plant', plant.at)
      p.measure(key + '-plant', { pad: plant.pad, error: dist(plant.at, pad) * p.size, clearance })
      if (clearance < -0.001 * p.size)
        p.warn(key + ' foot extends below the horizontal support at the selected pad')
      p.guide(key + '-plant', [pad, plant.at], 'landmarks', 'axis')
    }
    link(key + '-shoulder', ['notch', key + 'Acromion', key + 'Shoulder', key + 'Scapula', 'c7', 'notch'])
    link(key + '-blade', [key + 'Acromion', key + 'Scapula', key + 'Blade', key + 'Acromion'])
    link(key + '-girdle', [key + 'Crest', key + 'Trochanter', key + 'Hip', 'pelvis'])
    const compressed = weight.pinch === key
    const side = spline([
      j[key + 'Acromion']!,
      j[key + 'CostalArch']!,
      add(mix(j[key + 'CostalArch']!, j[key + 'Crest']!), [-sign * (compressed ? 0.132 : 0.052), 0, 0]),
      j[key + 'Crest']!,
      j[key + 'Trochanter']!,
    ])
    p.guide(
      compressed ? 'pinch' : 'stretch',
      side,
      'gesture',
      compressed ? 'accent' : 'bone',
      compressed ? 1.25 : 0.96,
    )
  }
  if (s.balance) {
    const plot = p.cam.plot
    const pad=weight.bearing
    if(pad){
      if(!pad.aligned)p.warn('The prop contact moved or tilted. Recheck the drawing before counting this support.')
      p.dot('prop-contact',plot(pad.at),'landmarks',pad.counts?'accent':'bone',.013)
      if(pad.counts)p.page('prop-projection',[plot(pad.at),plot([pad.at[0],weight.floor,pad.at[2]])],{layer:'landmarks',pen:'axis'})
    }
    if (weight.hull.length >= 3)
      p.page('support', close(weight.hull.map(([x, z]) => plot([x, weight.floor, z]))), {
        layer: 'landmarks',
        pen: 'accent',
      })
    p.page('gravity', [plot(weight.center), plot(weight.drop)], {
      layer: 'landmarks',
      pen: 'axis',
      weight: 1.25,
    })
    p.dot('mass-center', plot(weight.center), 'landmarks', 'accent', 0.012)
    p.page('anticipation', close(weight.triangle.map(plot)), { layer: 'gesture', pen: 'ghost' })
    if (weight.state !== 'within' && s.phase === 'held')
      p.warn('Held pose has no supported mass projection. Check stance or specify an action phase.')
  }
}

/** Express an anatomical form by its long direction, then its footprint,
 * then a few transverse sections. Every study uses the same moving attachments. */
function bundle(
  p: Part,
  name: string,
  s: Figure,
  track: (t: number, u: number) => V,
  w: number,
  color: Pen = 'muscle',
) {
  if (!p.want('anatomy')) return
  const path = (u: number) => sample(16, (t) => track(t, u * w * Math.pow(Math.sin(t * Math.PI), 0.68)))
  const axis = path(0)
  p.measure('muscle-' + name, {
    start: p.world(axis[0]!),
    end: p.world(axis[axis.length - 1]!),
    pass: s.muscles,
  })
  const full = p.prefix + name
  if (s.bundles && !s.bundles.some((n) => full === n || full.endsWith('-' + n))) return
  const send = (id: string, pts: V[], pen: Pen, width: number) =>
    p.line(name + id, pts, {
      layer: 'anatomy',
      pen,
      lift: 0.043,
      through: s.muscleView === 'through',
      weight: width,
    })
  if (s.muscles === 'rhythm') send('-pull', axis, color, 1.4)
  else {
    send('-boundary', [...path(1), ...path(-1).reverse()], color, 1)
    if (s.muscles === 'volume') {
      send('-flow', axis, 'light', 0.72)
      for (const t of [0.31, 0.55, 0.73])
        send(
          '-wrap',
          sample(8, (u) => track(t, w * (u * 2 - 1) * Math.pow(Math.sin(t * Math.PI), 0.68))),
          'bone',
          0.75,
        )
    }
  }
}

function limb(p: Part, s: Figure, pose: Pose, side: Side, isArm: boolean) {
  const segment=limbSection(pose,side,isArm)
  limbGuides(p,pose,side,segment,isArm)
  const {sign,joint,tip,lower,fore,shin,high,low,corner,thighOrArm,jointRows,locations,skin}=segment
  const cloth = s.garment === 'unitard' || (s.garment === 'tunic' && !isArm)
  const fabric=isArm&&pose.cervical&&s.garment!=='study'?p.board.sleeves.get(p.owner+'/'+side):undefined
  const color = fabric??(cloth ? (s.garment === 'tunic' ? blend(s.fabric, '#191e38', 0.57) : s.fabric) : s.color)
  const deltoid=pose.cervical&&isArm?drawAxilla(p,pose,side,segment,color,!!fabric):undefined
  // Sample the exterior of the shoulder as well as the upper arm.
  // The inner side goes under the collar. Keep that transition free
  // rather than forcing the sleeve to contain the whole shoulder blade.
  const sleeve=new Float64Array(14)
  if(deltoid){
    const L=dist(segment.root,joint)
    const outer=pose.girdle.vector([sign,0,0])
    for(const row of deltoid.shell)for(const v of row){
        const relative=sub(v,segment.root)
        if(dot(relative,outer)<-.104*s.build)continue
        const t=dot(relative,segment.upper)/L
        if(t<-.028||t>.438)continue
        const k=clamp(Math.round(t*28),0,13)
        const shell=dist(v,high(k/28).center)
        sleeve[k]=Math.max(sleeve[k]!,Math.min(shell,.303*s.build*pose.measures.upperArm))
    }
  }
  // Preserve the actual taper, offsets and muscle size in world space.
  // A cloth part can have a different scale and coordinate system.
  const ends = isArm ? ['Shoulder', 'Elbow', 'Wrist'] : ['Hip', 'Knee', 'Ankle']
  const chain = [p.owner, ...ends.map((name) => side + name)].join('/')
  p.board.limbs.set(
    chain,
    sample(56, (v) => {
      const site = v <= 0.5 ? high(2 * v) : low(2 * v - 1)
      return { v, center: p.world(site.center), radius: Math.max(site.width, site.depth,sleeve[Math.round(v*56)]??0) * p.size,
        ...(pose.cervical&&isArm?{across:norm(p.vector(site.x))}:{}) }
    }),
  )
  const mergeArm=pose.cervical&&isArm?{insideWeight:.074,envelope:true,underlying:['axilla','deltoid','capsule']}:undefined
  // End the fabric well inside the sleeve. The wrist can extend past
  // a tilted cuff, and must meet the palm in the original skin tone.
  const band=fabric?(row:number,col:number)=>row<thighOrArm.length+jointRows.length||
     (row===skin.length&&col===0)?fabric:s.color:undefined
  if(isArm||!continuousHips(pose))p.skin('limb', skin, { color, band, crease: s.finish === 'planes' ? 36 : 95, weight: 1.06,...mergeArm })
  for (const site of [high(0.1), high(0.62), corner, low(0.27), low(0.77), low(1)]) {
    p.guide('wrap', close(range(24, (i) => on(site, i / 24))), 'forms', 'under')
  }
  for (const angle of [-0.25, 0.25])
    p.guide(
      'taper',
      locations.map((site) => on(site, angle)),
      'forms',
      'under',
    )
  const towards = dot(p.vector(sub(tip, joint)), p.cam.toEye(p.world(joint))) > 0
  for (const site of [high(0.376), low(0.341), low(0.435)]) {
    const phase = dot(p.vector(site.z), p.cam.toEye(p.world(site.center))) > 0 ? 0 : 0.5
    p.guide(
      'timing',
      sample(12, (t) => on(site, phase + 0.37 * (t - 0.5))),
      'gesture',
      'bone',
      0.87,
    )
  }
  p.measure('forward', towards)
  const muscle = (
    id: string,
    f: (t: number) => LimbSite,
    t0: number,
    t1: number,
    b0: number,
    b1: number,
    w: number,
    pen?: Pen,
  ) => {
    bundle(p, id, s, (t, u) => on(f(lerp(t0, t1, t)), sign * (lerp(b0, b1, t) + u), 1.03), w, pen)
  }
  const mark = (
    id: string,
    f: (t: number) => LimbSite,
    t0: number,
    t1: number,
    b0: number,
    b1: number,
    pen: Pen = 'thin',
    weight = 1,
  ) => {
    if (s.finish !== 'masses')
      p.line(
        id,
        sample(13, (t) => on(f(lerp(t0, t1, t)), lerp(b0, b1, t) * sign, 1.007)),
        { pen, weight, lift: 0.009 },
      )
  }
  if (isArm) {
    if(deltoid){
      for(const [id,u] of [['front',.25],['side',0],['back',-.25]] as const)
         bundle(p,'deltoid-'+id,s,(t,d)=>deltoid.deltoid(t,u*(1-t**3)+d),.124,id==='front'?'accent':'muscle')
    }else{
      muscle('deltoid-front', high, -0.031, 0.36, 0.055, 0.247, 0.072, 'accent')
      muscle('deltoid-side', high, -0.072, 0.37, 0.247, 0.244, 0.094)
      muscle('deltoid-back', high, -0.016, 0.356, 0.45, 0.266, 0.067)
    }
    muscle('biceps', high, 0.099, 0.94, -0.046, 0.021, 0.126, 'accent')
    muscle('triceps', high, 0.048, 0.98, 0.526, 0.49, 0.144)
    muscle('brachialis', high, 0.405, 0.96, 0.201, 0.131, 0.069, 'bone')
    muscle('flexors', low, 0.008, 0.942, -0.136, -0.06, 0.139, 'accent')
    muscle('extensors', low, 0.032, 0.998, 0.392, 0.485, 0.143)
    muscle('brachioradialis', low, 0, 0.92, 0.184, 0.265, 0.074, 'bone')
    muscle('pronator', low, 0.032, 0.522, -0.146, 0.22, 0.045)
    const ulna = [
      on(low(0), -0.25 * sign, 0.64),
      on(low(0.44), -0.25 * sign, 0.66),
      on(low(1), -0.25 * sign, 0.72),
    ]

    p.guide('ulnar-edge', spline(ulna), 'anatomy', 'bone')
    if(!pose.cervical)mark('deltoid', high, 0.198, 0.36, 0.12, 0.235, 'crease')
    mark('biceps', high, 0.67, 0.935, 0.136, 0.023)
    mark('elbow', low, 0.013, 0.076, 0.48, 0.25, 'crease')
    mark('forearm', low, 0.117, 0.6, 0.09, -0.013)
    mark('triceps', high, 0.438, 0.853, 0.422, 0.47)
    if (cloth) mark('cuff', low, 0.81, 0.81, 0, 1, 'line')
    const palm = low(1),
      y = lower,
      z = palm.z
    // The hand is drawn fingers-up in its own frame, then attached at its wrist.
    const rot = (q: V) => rotate(q, fore.wrist)
    const b = basis(tip, mul(norm(cross(y, z)), s.handSize), mul(y, s.handSize), mul(z, s.handSize))
    const planted=s.bearing?.kind==='palm'&&s.bearing.side===side?palmAxes(s.bearing.yaw,s.handSize):null
    const hand = p.derived(
      'hand',
      (q) => planted?add(tip,planted.vector(q)):b.point(rot(q)),
      (q) => planted?planted.vector(q):b.vector(rot(q)),
      s.handSize,
    )
    drawHand(hand, { ...fore.hand, side, color: fore.hand.color ?? s.color }, fore.handDetail!=='full')
  } else {
    muscle('tensor-fasciae-latae', high, -0.078, 0.287, 0.166, 0.255, 0.078, 'accent')
    muscle('adductors', high, -0.052, 0.517, -0.284, -0.152, 0.122)
    muscle('iliotibial-tract', high, 0.02, 0.982, 0.245, 0.286, 0.044, 'bone')
    muscle('sartorius', high, -0.032, 0.968, 0.117, -0.233, 0.039, 'bone')
    muscle('rectus-femoris', high, 0.004, 0.881, 0.063, 0.011, 0.084, 'accent')
    muscle('vastus-lateralis', high, 0.115, 0.81, 0.218, 0.118, 0.076)
    muscle('vastus-medialis', high, 0.403, 0.924, -0.088, -0.095, 0.073)
    muscle('biceps-femoris', high, 0.029, 1, 0.445, 0.327, 0.079)
    muscle('semitendinosus', high, 0.02, 1, -0.45, -0.319, 0.069)
    muscle('semimembranosus', high, 0.12, 0.946, -0.496, -0.409, 0.055)
    muscle('gastrocnemius-lateral', low, 0.017, 0.533, 0.417, 0.474, 0.089)
    muscle('gastrocnemius-medial', low, 0.036, 0.55, -0.408, -0.479, 0.091, 'accent')
    muscle('soleus', low, 0.226, 0.83, 0.312, 0.451, 0.063, 'bone')
    muscle('tibialis-anterior', low, 0.069, 0.94, 0.147, 0.018, 0.074)
    muscle('achilles', low, 0.44, 1, 0.5, 0.5, 0.04, 'bone')
    const knee = pose.cervical?segment.capPoint(0,0):on(corner, 0, 0.94)
    p.pin('patella', knee)
    const pad = (x: number, y: number) => pose.cervical ? segment.capPoint(y*1.39,x*.912) : add(add(knee, corner.x, x), corner.axis, y)
    p.guide(
      'patella',
      close([pad(-0.1, -0.067), pad(0.095, -0.071), pad(0.09, 0.059), pad(0, 0.139), pad(-0.092, 0.065)]),
      'landmarks',
      'bone',
    )
    p.guide('tibia', [on(low(0.04), -0.03 * sign), on(low(0.85), -0.063 * sign)], 'landmarks', 'bone')
    if(pose.arc&&s.finish!=='masses'&&!continuousHips(pose)){
       const spread=clamp((dist(pose.limbs.left.leg.joint,pose.limbs.right.leg.joint)-1.41)/1.41)
       const pull=pose.arc.weight*spread
       if(pull>.02){
          // The inner edge of the quadriceps turns toward the adductor
          // high on the leg. Let it die away before the knee.
          p.line('upper-thigh',sample(24,t=>on(high(.044+.294*t),sign*(.213-.128*t-.021*Math.sin(Math.PI*t)),1.009)),
             {pen:'crease',weight:pull*1.25,lift:.008,load:[.01,.4,.86,1,.82,.22,.015]})
          if(cloth){
             p.line('stretch-fold',sample(16,t=>on(high(.083+.124*t),sign*(.19-.117*t),1.01)),
              {pen:'thin',weight:pull,lift:.007,load:[.02,.71,.97,.45,.08]})
          }
       }
    }
    mark('outer-thigh', high, 0.202, 0.68, 0.225, 0.159)
    mark('inner-thigh', high, 0.65, 0.89, -0.165, -0.019, 'crease')
    mark('shin', low, 0.075, 0.788, 0.047, -0.024)
    mark('calf', low, 0.22, 0.508, 0.354, 0.472)
    mark('hamstring', high, 0.608, 0.967, -0.452, -0.333)
    if (s.finish !== 'masses' && !cloth)
      p.line(
        'kneecap',
        spline([pad(-0.062 * sign, -0.038), pad(-0.065 * sign, 0.042), pad(0.011 * sign, 0.073)]),
        { pen: 'crease', lift: pose.cervical?.0073:.029 },
      )
    if (cloth) mark('hem', low, 0.91, 0.91, 0, 1, 'line')
    const shoes = s.shoes
    if(shoes&&isBoot(shoes))drawShaft(p,segment,shoes,s.footSize)
    else if (shoes && shoes.height) {
      const atBoot = (t: number) => {
        const site = low(1 - shoes.height * (1 - t)),
          width =
            (0.052 + 0.011 * Math.sin(t * 7) + 0.022 * Math.cos(t * 13) * Math.exp(-((t - 0.73) ** 2) * 30)) *
            s.footSize
        const minWidth = 0.175 * s.footSize
        return {
          ...site,
          width: Math.max(site.width + width, minWidth),
          depth: Math.max(site.depth + width, minWidth),
        }
      }
      const stations = [
        0, 0.033, 0.061, 0.09, 0.14, 0.27, 0.45, 0.56, 0.68, 0.73, 0.78, 0.812, 0.86, 0.91, 0.96, 1,
      ]
      const shaft = stations.map((t) => range(24, (i) => on(atBoot(t), i / 24)))
      p.skin('boot', shaft, {
        color: shoes.color,
        band: (i) => (i === 1 || i === 10 ? shoes.trim : shoes.color),
        weight: 1,
      })
      for (const k of [1, 2, 10, 11]) p.line('boot-trim', close(shaft[k]!), { pen: 'thin', lift: 0.003 })
      for (const u of [-0.18, 0.18])
        p.line(
          'boot-stitch',
          stations.slice(2, 11).map((t) => on(atBoot(t), u, 1.01)),
          { pen: 'thin', lift: 0.004 },
        )
      p.pin('boot-top', atBoot(0).center)
    }
    drawFoot(
      p.child('foot', tip, shin.foot, s.footSize),
      footStyle.parse({
        side,
        shoe: shoes,
        color: s.color,
        load: s.support === side ? 1 : 0.6,
        toes: shin.toes,
      }),
      true,
    )
  }
  // Only the upper thigh bears the tunic. On a high trailing stride
  // horizontal cuts can also meet the shin, far behind the pelvis.
  // End the fitting surface at the knee after the final upper section.
  return isArm ? skin : skin.slice(0, thighOrArm.length + Math.ceil(jointRows.length / 2))
}

function trunk(p: Part, s: Figure, pose: Pose, legs: V[][][]) {
  const {joints:j,angles}=pose
  const model=torsoModel(pose)
  const neck=pose.cervical
  const cloth = s.garment !== 'study'
  const collarStation=.176
  const collarHeight=1.062
  // The coat and the exposed neck share a ring. A separate, level
  // coat tube opened a gap beneath the raised end of the clavicle.
  const at=(t:number,u:number,r=1)=>{
      if(!cloth||!neck||t<=.951)return model.at(t,u,r)
      const stage=clamp((t-1)/(collarHeight-1))*collarStation
      const ring=neck.at(stage,u*tau,r)
      return t<1?mix(model.at(.951,u,r),ring,(t-.951)/.049):ring
  }
  // Attach props in the moving rib, neck, belt or skin frame. A surface
  // mount follows both the centerline and the transverse orientation.
  p.child('chest', j.ribcage!, angles.chest).pin('frame', O)
  p.child('neck', j.neck!, angles.chest).pin('frame', O)
  p.child('hip', j.pelvis!, angles.pelvis).pin('frame', O)
  for (const { id, level, turn } of s.sockets) {
    const e = 0.0001,
      q = at(level, turn),
      u = sub(at(level, turn + e), at(level, turn - e)),
      v = sub(at(level + e, turn), at(level - e, turn))
    p.socket('socket-' + id, q, u, cross(norm(u), norm(v)))
  }
  const n = s.finish === 'planes' ? 12 : neck?48:32
  const skin = sample(s.physique&&s.finish!=='planes'?52:32, (i) => range(n, (k) => at(lerp(-0.177, neck?.951:1.175, i), k / n)))
  const top=neck?.skin(n)
  const seam=neck?.levels.indexOf(collarStation)??0
  if(top)skin.push(...(cloth?top.slice(0,seam+1):top))
  if(continuousHips(pose)&&top){
     const suit=suitSurface(pose,at,top.slice(0,seam+1))
     p.mesh('trunk',suit.vertices,suit.indices,{color:s.fabric,weight:1.03,crease:135})
     for(const {surface,flex} of Object.values(suit.sides)){
        const strong=clamp((flex-.14)*1.36)
        if(strong>.14){
           p.line('hip-fold',sample(26,t=>surface(.195-.228*t,.361-.166*Math.sin(t*Math.PI)+.088*t)),{
              pen:'crease',lift:.004,weight:strong*1.07,load:[.04,.72,1.14,.46,.13,.017]})
        }else if(flex<-.02){
           p.line('thigh-turn',sample(20,t=>surface(.179-.129*t,.397+.525*t)),{
              pen:'crease',lift:.004,weight:1.08,load:[.03,.41,.88,.99,.73,.22,.04]})
        }
     }
  }else p.skin('trunk', skin, { color: cloth ? s.fabric : s.color, crease: s.finish === 'planes' ? 26 : 95 })
  const base = pose.girdle.point([0, -0.006, -0.011]),
    under = pose.head.point([0, -0.139, -0.117])
  const neckStart = p.board.faces.length
  if(neck){
     if(cloth&&top)p.skin('neck',top.slice(seam),{color:s.color,weight:.94,insideWeight:0,envelope:true})
     neckMarks(p,neck,{clothed:cloth,small:s.faceDetail==='compact'})
  }else spindle(
    p,
    'neck',
    base,
    under,
    [
      [0, 0.29, 0.265],
      [0.238, 0.22, 0.213],
      [0.46, 0.187, 0.204],
      [0.704, 0.193, 0.19],
      [1, 0.207, 0.164],
    ],
    pose.girdle.vector(X),
    s.head[0],
    { color: s.color },
    20,
  )
  // Transfer the tendon to the neck in the rib cage frame. With a turned
  // head, the anatomy guide itself can run in front of a raised collar.
  const throat =
    !neck && p.want('ink') && !p.board.capture && s.finish !== 'masses'
      ? new SurfacePrint(p.child('throat', pose.girdle.at, angles.chest), neckStart)
      : undefined
  for (const level of [0, 0.281, 0.493, 0.712, 0.963])
    p.guide(
      'section',
      sample(40, (u) => at(level, u)),
      'forms',
      'under',
    )
  for (const u of [0.125, 0.375, 0.625, 0.875])
    p.guide(
      'plane',
      sample(16, (t) => at(lerp(-0.105, 1.056, t), u)),
      'forms',
      'ghost',
    )
  const trace = (name: string, pts: V[], pen: Pen = 'thin', weight = 1, lift = 0.016) => {
    if (s.finish !== 'masses') p.line(name, pts, { pen, weight, lift })
  }
  const route = (name: string, ps: P[], pen: Pen = 'thin', w = 1) => {
    trace(
      name,
      spline(
        ps.map(([y, u]) => [y, u, 0]),
        5,
      ).map(([y, u]) => at(y, u, 1.009)),
      pen,
      w,
    )
  }
  if (!cloth) {
    route(
      'linea-alba',
      [
        [0.702, 0],
        [0.469, 0],
        [0.316, 0],
      ],
      'light',
    )
    route(
      'sternum',
      [
        [0.94, 0],
        [0.892, 0],
        [pose.measures.breast>.03?.85:0.819,0],
      ],
      'crease',
    )
    route(
      'navel',
      [
        [0.27, -0.007],
        [0.262, 0.003],
        [0.274, 0.007],
      ],
      'crease',
    )
    route(
      'lumbar',
      [
        [0.555, 0.5],
        [0.34, 0.5],
        [0.137, 0.5],
      ],
      'crease',
    )
    route(
      'cervical',
      [
        [1.036, 0.5],
        [0.927, 0.5],
        [0.805, 0.5],
      ],
      'light',
    )
  } else {
    // Terminate the neckline at the lapel seam. A raised collar stroke
    // across the whole ring would draw through the inset and both facings.
    const neckline = (u: number) => neck?collarHeight:1.072 - 0.111 * Math.max(0, Math.cos(u * tau))
    const width = (t: number) => 0.005 + 0.121 * t ** 0.76 + 0.016 * Math.sin(2 * Math.PI * t)
    let opening = 0
    if (s.facings) {
      const { point } = s.facings
      let a = 0,
        b = 1
      for (let i = 0; i < 22; i++) {
        const t = (a + b) * 0.5
        if (lerp(point, 1.06, t) < neckline(width(t))) a = t
        else b = t
      }
      opening = width(b)
    }
    trace(
      'collar',
      sample(48, (t) => {
        const u = lerp(opening, 1 - opening, t)
        return at(neckline(u), u, s.facings ? 1.011 : 1.028)
      }),
      'crease',
      1,
      s.facings ? 0.002 : 0.016,
    )
    trace(
      'waistband',
      sample(64, (u) => at(.164+(pose.arc?.weight??0)*(.052-.019*Math.cos(tau*u)), u, 1.018)),
      'line',
    )
    if (s.facings) {
      // Cut both lapels from the same rotating body surface. Independent
      // offsets in the picture plane would make the outer edge float.
      const { inset, lapel, trim, point } = s.facings
      const along = (t: number) => lerp(point, 1.06, t)
      const across = [
        -1, -0.946, -0.782, -0.57, -0.46, -0.377, -0.23, 0, 0.23, 0.377, 0.46, 0.57, 0.782, 0.946, 1,
      ]
      const station = (t: number, u: number) =>
        at(
          along(t),
          u * width(t),
          1.024 + 0.026 * Math.max(0, Math.sin((Math.PI * (Math.abs(u) - 0.47)) / 0.53)),
        )
      const panel = sample(32, (t) => across.map((u) => station(t, u)))
      p.skin('facings', panel, {
        wrap: false,
        cap: false,
        weight: 0.89,
        color: lapel,
        band: (_, j) => {
          const a = Math.abs(across[j]! + across[j + 1]!) * 0.5
          return a < 0.377 ? inset : a < 0.46 || a > 0.946 ? trim : lapel
        },
      })
      for (const u of [-1, -0.46, 0, 0.46, 1]) {
        trace(
          'lapel',
          sample(32, (t) => station(t, u)),
          u === 0 ? 'thin' : 'crease',
          0.86,
          0.005,
        )
      }
      p.pin('lapel-point', station(0, 0))
    }
    if (s.belt) {
      // Each belt edge follows the current waist. A rotated ellipse can
      // cut through the leading side of a bent or twisted torso.
      const { color, trim, width } = s.belt
      const surface = (t: number, u: number, r = 1.083) =>
        at(0.152 + width * t + 0.009 * Math.sin(2 * Math.PI * u + 0.6), u, r)
      const beltRows = [
        [-0.05, 1],
        [0, 1.072],
        [0.11, 1.083],
        [0.54, 1.084],
        [0.906, 1.083],
        [1, 1.072],
        [1.018, 1],
      ] as const
      const strips = beltRows.map(([t, r]) => range(44, (i) => surface(t, i / 44, r)))
      p.skin('waist-belt', strips, {
        color,
        cap: false,
        band: (i) => (trim && (i === 1 || i === 4) ? trim : color),
        weight: 0.87,
      })
      for (const k of [1, 5]) trace('belt-edge', close(strips[k]!), 'thin', 1, 0.002)
      const u = sub(surface(0.5, 0.005), surface(0.5, -0.005)),
        v = sub(surface(0.75, 0), surface(0.25, 0))
      p.socket('buckle', surface(0.5, 0), u, cross(norm(u), norm(v)))
    }
    if (s.garment === 'tunic') {
      const left = pose.limbs.left.leg,
        right = pose.limbs.right.leg
      const endL = mix(left.root, left.joint, 0.416),
        endR = mix(right.root, right.joint, 0.416)
      const lead = endL[2] > endR[2] ? endL : endR
      const level = clamp((endL[1] + endR[1]) * 0.5, -0.75, -0.384)
      const hem = tailoredHem(
        [skin, ...legs],
        (u) => at(0.159, u, 1.045),
        level,
        clamp(lead[1] - level + 0.042, -0.075, 0.105),
        s.tunic,
      )
      const hemline = (t: number) => sample(72, (u) => hem(u, t))
      const levels = sample(14, (t) => t)
      if (s.trim) {
        levels.push(0.902, 0.97)
        levels.sort((a, b) => a - b)
      }
      p.skin(
        'tunic',
        levels.map((t) => hemline(t).slice(0, -1)),
        {
          color: s.fabric,
          cap: false,
          contact: true,
          band: (i) => (s.trim && levels[i]! >= 0.902 && levels[i]! < 0.97 ? s.trim : s.fabric),
        },
      )
      trace('turn-up', hemline(s.trim ? 0.97 : 0.936), 'thin')
      for (let k = 0; k < 4; k++) p.pin('tunic-' + k, hem(k / 4, 1))
      for (const t of [0.1, 0.53, 0.94]) p.guide('gathers', hemline(t))
      for (let i = 0; i < 7; i++)
        trace(
          'pleat',
          sample(16, (t) =>
            hem((i + 0.73 - 0.085 * t) / 7, lerp(0.16 + 0.12 * Math.cos(i), 0.89 + 0.07 * Math.sin(i), t)),
          ),
          'crease',
          0.84,
        )
      p.measure('tunic', { left: p.world(endL), right: p.world(endR) })
    }
  }
  for (const key of sides) {
    const sign = signOf(key),
      arm = pose.limbs[key].arm,
      shoulder = arm.root
    // Slide the collar mass with the shoulder blade. The outside ends of
    // both collar and deltoid terminate inside the other's volume.
    const bridge = pose.girdle.point([sign * 0.161, 0.044, -0.03]),
      end = neck ? add(shoulder,pose.girdle.vector([sign*.019,.017,-.005])):
        add(mix(shoulder, arm.joint, 0.045), pose.girdle.vector([sign * 0.023, 0, 0]))
    const hingeWidth = (value:number)=>neck?value*1.066:value
    const collar = spindle(
      p,
      key + '-girdle',
      bridge,
      end,
      [
        [0, 0.207, 0.246],
        [0.17, 0.194, 0.266],
        [0.39, hingeWidth(0.164), 0.275],
        [0.61, hingeWidth(0.158), 0.24],
        [0.82, neck?.164:.177, 0.209],
        [0.94, neck?.151:0.159, 0.172],
        [1, 0.082, 0.085],
      ],
      pose.girdle.vector([0, 1, 0]),
      0,
      { color: cloth ? s.fabric : s.color, weight: 0.83,
        ...(neck?{insideWeight:0,envelope:true,related:['trunk',key+'-arm-limb',key+'-arm-deltoid',key+'-arm-capsule']}:undefined) },
      20,
    )
    p.guide(key + '-collar', close(collar[3]!), 'forms', 'under')
    const above = pose.head.point([sign * 0.254, -0.153, -0.04]),
      low = j.notch!
    const cuff = (u: number, t: number) =>
      add(
        mix(above, add(low, pose.girdle.vector([sign * 0.07, 0, 0])), t),
        pose.girdle.vector([u, 0.021, 0.081 * Math.sin(Math.PI * t)]),
      )
    if(s.physique){
      const chest=model.bust(sign)
      p.pin(key+'-chest-base',chest.anchor)
      p.pin(key+'-chest-surface',chest.surface)
      p.measure(key+'-chest-layer',{turn:chest.turn,level:chest.level,rise:chest.rise,
        depth:p.size*dist(chest.surface,chest.anchor)})
    }
    const pathNeck=neck?.[key]
    if(pathNeck) {
      bundle(p,key+'-sternocleidomastoid',s,(t,u)=>pathNeck.scm(1-t,false,u),.046)
      bundle(p,key+'-clavicular-head',s,(t,u)=>pathNeck.scm(1-t,true,u),.036)
    }else bundle(p, key + '-sternocleidomastoid', s, (t, u) => cuff(u, t), 0.067)
    if (throat) {
      const axes = [X, Y, Z].map(pose.girdle.vector)
      const line = sample(14, (t) => {
        const d = sub(cuff(sign * 0.014, t), pose.girdle.at)
        return axes.map((a) => dot(a, d)) as V
      })
      throat.line('scm', line, { pen: 'crease', weight: 0.84 })
    }
    const run = (id: string, t0: number, u0: number, t1: number, u1: number, w: number, pen?: Pen) => {
      bundle(p, key + '-' + id, s, (t, u) => at(lerp(t0, t1, t), sign * (lerp(u0, u1, t) + u), 1.026), w, pen)
    }
    const fan = (id: string, from: V, to: V, delta: V, w: number, pen: Pen = 'muscle') => {
      const mid = add(mix(from, to), delta)
      bundle(
        p,
        key + '-' + id,
        s,
        (t, u) =>
          add(mix(mix(from, mid, t), mix(mid, to, t), t), pose.girdle.vector([u * sign, u * 0.27, 0])),
        w,
        pen,
      )
    }
    const attach = mix(shoulder, arm.joint, 0.172)
    if(pathNeck)bundle(p,key+'-upper-trapezius',s,(t,u)=>pathNeck.slope(t,u),.126,'accent')
    else fan(
      'upper-trapezius',
      j.cranialNotch!,
      j[key + 'Acromion']!,
      pose.girdle.vector([-0.13 * sign, -0.16, -0.166]),
      0.146,
      'accent',
    )
    // Separate blade surfaces and preserve a short, movable insertion at
    // the upper arm. Teres major runs below the short cuff into the arm.
    const blade = j[key + 'Blade']!,
      scapula = j[key + 'Scapula']!,
      acromion = j[key + 'Acromion']!
    const back = (x: number, y: number, z: number) => pose.girdle.vector([sign * x, y, z])
    const bearing=pose.limbs[key].cap
    const spine = bearing?.spine??add(scapula, back(-0.116, 0.163, -0.093))
    const superior = bearing?.inner??add(spine, back(-0.029, 0.146, 0.013))
    const lower = bearing?.blade??add(blade, back(-0.093, 0.009, -0.036))
    const socket = bearing?.pocket??add(shoulder, back(-0.136, -0.054, -0.127))
    const cap = bearing?.shoulder??mix(shoulder, arm.joint, 0.083)
    const rot = norm(sub(arm.joint, shoulder))
    // Carry the outer and rear directions around the humeral head with
    // the arm. A projection of a fixed lateral direction would flip at 90°.
    const down = back(0, -1, 0),
      swingAxis = cross(down, rot)
    const arc = Math.acos(clamp(dot(down, rot), -1, 1)) / rad
    const outside = turn(back(1, 0, 0), length(swingAxis) > 1e-6 ? swingAxis : back(0, 0, 1), arc)
    const insertion = (k: number, angle: number) =>
      add(mix(shoulder, arm.joint, k), turn(outside, rot, angle * sign), 0.181)
    if(bearing){
      p.pin(key+'-blade-top',superior)
      p.measure(key+'-shoulder-girdle',{
         bar:[bearing.medial,acromion].map(p.world),length:dist(bearing.medial,acromion)*p.size,
         reference:bearing.bar*p.size,rotation:bearing.swivel,elevation:bearing.elevation,
         glide:bearing.glide,tilt:bearing.tilt,contact:bearing.contact,
         blade:[spine,superior,socket,lower].map(p.world),
      })
    }
    p.pin(key + '-socket', socket)
    p.pin(key + '-scapular-spine', spine)
    p.pin(key + '-humeral-head', cap)
    p.guide(key + '-blade-edge', close([superior, socket, lower, spine]), 'landmarks', 'bone')
    p.guide(key + '-spine-of-blade', [spine, acromion], 'landmarks', 'accent')
    p.guide(
      key + '-top-plane',
      close([j.notch!, acromion, add(acromion, back(-0.054, 0, -0.358)), j.c7!]),
      'forms',
      'under',
    )
    mass(p, key + '-ball', cap, [0.199, 0.204, 0.192], angles.chest)
    const ramp = (id: string, a: V, b: V, offset: V, w: number, pen: Pen) => {
      const mid = add(mix(a, b), offset)
      const lateral = perpendicular(norm(sub(b, a)), back(-0.142, 1, 0))
      bundle(
        p,
        key + '-' + id,
        s,
        (t, u) => add(mix(mix(a, mid, t), mix(mid, b, t), t), lateral, u * (1.22 - 0.71 * t)),
        w,
        pen,
      )
    }
    ramp('supraspinatus', superior, insertion(0.046, -22), back(0.073, 0.141, -0.228), 0.084, 'accent')
    ramp(
      'infraspinatus',
      mix(spine, lower, 0.32),
      insertion(0.074, -73),
      back(0.049, 0.04, -0.307),
      0.152,
      'muscle',
    )
    ramp(
      'teres-minor',
      mix(lower, socket, 0.129),
      insertion(0.101, -111),
      back(0.055, 0.021, -0.24),
      0.071,
      'bone',
    )
    const join=bearing&&p.want('anatomy')?axilla(pose,key,undefined,model):undefined
    ramp('teres-major', lower, join?.lat??insertion(0.182, -161), back(0.084, -0.067, -0.252), 0.094, 'accent')
    ramp(
      'subscapularis',
      add(mix(spine, lower, 0.42), back(0.012, 0, 0.092)),
      insertion(0.087, 62),
      back(0.087, 0.005, 0.173),
      0.115,
      'bone',
    )
    if(join){
      bundle(p,key+'-pectoral-insertion',s,(t,u)=>join.sheet(.39+.61*t,.28+u),.162,'accent')
      bundle(p,key+'-clavicular-pec',s,(t,u)=>join.sheet(t,.876+u),.117,'accent')
      bundle(p,key+'-pectoralis-major',s,(t,u)=>join.sheet(t,.404+u),.384)
      bundle(p,key+'-latissimus-dorsi',s,(t,u)=>join.sheet(t,.395+u,true),.387)
    }else{
    fan(
      'pectoral-insertion',
      at(0.803, 0.084 * sign),
      attach,
      pose.girdle.vector([0.118 * sign, 0.05, 0.08]),
      0.104,
      'accent',
    )
    run('clavicular-pec', 1.01, 0.027, 0.842, 0.174, 0.068, 'accent')
    run('pectoralis-major', 0.943, 0.032, 0.701, 0.157, 0.105)
    }
    run('rectus-abdominis', 0.682, 0.053, -0.108, 0.028, 0.049, 'accent')
    run('external-oblique', 0.552, 0.169, 0.075, 0.105, 0.062)
    for (let i = 0; i < 4; i++)
      run('serratus-' + i, 0.733 - i * 0.063, 0.264, 0.608 - i * 0.057, 0.139, 0.026, 'bone')
    run('trapezius', 1.117, 0.458, 0.554, 0.478, 0.097, 'accent')
    run('erector-spinae', 0.836, 0.473, 0.079, 0.462, 0.028, 'bone')
    if(!join)run('latissimus-dorsi', 0.869, 0.318, 0.146, 0.437, 0.083)
    run('gluteus-medius', 0.16, 0.28, -0.049, 0.27, 0.084)
    run('gluteus-maximus', 0.099, 0.45, -0.108, 0.337, 0.114, 'accent')
    const sweptArc = (id: string, pts: P[], pen: Pen = 'thin', w = 1) =>
      route(
        key + '-' + id,
        pts.map(([v, u]) => [v, u * sign]),
        pen,
        w,
      )
    if (!cloth) {
      const lifting=bearing?.lift??0
      if(!neck)sweptArc(
        'clavicle',
        [
          [1, 0.013],
          [1.006, 0.076],
          [1.029, 0.147],
          [1.004, 0.199],
        ],
        'crease',
        1.21,
      )
      if(pose.measures.breast>.037){
         const mass=model.bust(sign)
         if(s.finish!=='masses')p.line(key+'-chest-fold',sample(34,t=>mass.fold(lerp(.061,.954,t))),{
            pen:'crease',weight:.99-mass.rise*3.61,load:[.03,.78,1.23,.92,.57,.46,.06],lift:.0051})
         if(s.finish!=='masses')p.line(key+'-chest-fan',sample(14,t=>at(.796+.087*t+.41*mass.rise,sign*(.182+.036*t),1.003)),
             {pen:'thin',weight:.96,load:[.12,1,.81,.11],lift:.0045})
      }else sweptArc(
        'lower-pec',
        [
          [0.715, 0.019],
          [0.696+.025*lifting, 0.081],
          [0.715+.068*lifting, 0.123],
          [0.776+.135*lifting, 0.174+.021*lifting],
        ],
        'crease',
      )
      sweptArc(
        'oblique',
        [
          [0.535, 0.155],
          [0.416, 0.122],
          [0.251, 0.117],
        ],
        'thin',
      )
      const shoulderBlade=model.shoulderBlade(sign)
      if(shoulderBlade){
         if(s.finish!=='masses')p.line(key+'-scapula',sample(32,shoulderBlade.border),{
            pen:'crease',weight:1.08,lift:.0041,load:[.011,.43,.96,.93,.76,.61,.94,.54,.02]})
         if(s.finish!=='masses'&&lifting>.11)p.line(key+'-spine',sample(16,t=>shoulderBlade.edge(.166+.57*t)),{
            pen:'thin',weight:1.24*lifting,lift:.0043,load:[.04,.81,1,.03]})
      }else sweptArc(
        'scapula',
        [
          [0.964, 0.355],
          [0.921, 0.393],
          [0.751, 0.388],
          [0.705, 0.366],
        ],
        'crease',
      )
      sweptArc(
        'back',
        [
          [0.702+.053*lifting, 0.306-.029*lifting],
          [0.569, 0.342],
          [0.497, 0.354],
        ],
        'thin',
      )
      sweptArc(
        'hip',
        [
          [0.164, 0.26],
          [0.122, 0.155],
          [0.047, 0.105],
        ],
        'crease',
      )
      sweptArc(
        'sacrum',
        [
          [0.141, 0.442],
          [0.073, 0.484],
          [0.052, 0.5],
        ],
        'light',
      )
    } else {
      sweptArc(
        'seam',
        [
          [0.98, 0.195],
          [0.778, 0.166],
          [0.55, 0.171],
          [0.294, 0.186],
          [continuousHips(pose)?.228:0.158, 0.181],
        ],
        'crease',
      )
      if(!continuousHips(pose))sweptArc(
        'dart',
        [
          [0.187, 0.168],
          [0.232, 0.139],
          [0.245, 0.076],
        ],
        'thin',
      )
    }
  }
  return at
}
export function drawFigure(p: Part, s: Figure) {
  if (s.facings && s.garment === 'study') throw Error('Add clothing before fitting lapels')
  if (s.tunic && s.garment !== 'tunic') throw Error('Choose the tunic garment to adjust its flare and trail')
  const pose = figurePose(s)
  s=pose.dimensions
  landmarks(p, s, pose)
  blockFigure(p,s,pose)
  bodyGuides(p,pose)
  const gestureMarks = p.board.marks.length
  // Generate the same attachment points even on gesture-only studies.
  // A prop on a fingertip must survive turning the ink off.
  const leg = (key: Side) => limb(p.child(key + '-leg', O), s, pose, key, false)
  const clothed = s.garment === 'tunic'
  trunk(p, s, pose, clothed ? sides.map(leg) : [])
  for (const key of sides) {
    limb(p.child(key + '-arm', O), s, pose, key, true)
    if (!clothed) leg(key)
  }
  if (p.want('anatomy')) {
    const names = Object.keys(p.board.report.controls[p.owner]!)
      .filter((k) => k.includes('muscle-'))
      .map((k) => k.replace('muscle-', ''))
    p.measure('bundles', names)
    if (s.bundles)
      for (const selected of s.bundles) {
        if (!names.some((n) => n === selected || n.endsWith('-' + selected)))
          throw Error('Unknown muscle ' + selected + '. See the bundles control with anatomy enabled.')
      }
  }
  const h = p.child('head', pose.joints.skull!, pose.angles.head)
  if (s.finish === 'masses') ellipsoid(h, 'skull', O, [0.389, 0.5, 0.437], { color: s.color })
  else drawHead(h, { ...s.face, color: s.color }, false, s.faceDetail === 'compact', undefined, pose.cervical, s.finish==='planes'?12:48)
  if (!p.want('ink') && !p.want('forms') && !p.want('anatomy') && !p.want('values'))
    p.board.marks.length = gestureMarks
}
