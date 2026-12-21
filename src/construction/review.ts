import type { Alignment } from './alignment'
import type { Contact } from './grip'
import type { PreparedPlan } from './index'
import type { StudyReport } from './board'
import { lesson } from './lessons'
import { type P, type V, distance2, dist, det } from './space'

export type Evidence = {
  item: string
  method: string
  state: 'measured' | 'review' | 'attention'
  finding: string
  next: string
}
const fmt = (x: number, n = 3) => Number(x.toFixed(n)).toString()
type Pin = { world: V; page: P; depth: number }
type StrokeError = { departure: { worst: number }; gap: { worst: number }; closure: number }
/** Only state what the geometry measures. A review cue is deliberately
 * distinct from a verified measurement or a request for correction. */
export function review(plan: PreparedPlan, report: StudyReport) {
  const evidence: Evidence[] = []
  const record = (item: string, method: string, state: Evidence['state'], finding: string, next?: string) => {
    const l = lesson(method)
    evidence.push({
      item,
      method,
      state,
      finding,
      next: next ?? (state === 'attention' ? l.revise : l.inspect),
    })
  }
  for(const gap of report.gaps??[]){
    record(gap.id,'air-gaps',gap.within?'measured':'attention',
      'The gap from '+gap.first+' to '+gap.second+' is '+fmt(gap.percent)+'% of the page width before ink. Requested minimum '+fmt(gap.minPercent)+'%.',
      'Check both edges after inking. A third form can cover the space. If you want an overlap, carry one shape clearly across the other.')
  }
  for (const c of report.checks) {
    const qualifier =
      c.within == null
        ? ''
        : (c.within ? ' Within' : ' Outside') +
          ' the specified interval ' +
          (c.min ?? (c.kind === 'offset' ? '−∞' : 0)) +
          '–' +
          (c.max ?? '∞') +
          '.'
    const observed = c.space + ' ' + c.kind + ' ' + fmt(c.value) + ' ' + c.unit + '.' + qualifier
    if (c.cylinder) {
      const { overhang, clearance } = c.cylinder
      record(
        c.id,
        'hand-pads',
        c.within === false ? 'attention' : 'measured',
        observed + ' Radial clearance ' + fmt(clearance, 5) + '. Past the end by ' + fmt(overhang, 5) + '.',
        overhang
          ? 'Move the hand along the handle until the pad lies between its ends.'
          : c.within === false
            ? clearance < 0
              ? 'The point enters the handle. Check its radius and the grip scale.'
              : 'Close the gap to the handle. Check the hand and the prop in a second view.'
            : 'Check the other pads and the ends. This measures the straight round part only.',
      )
      continue
    }
    if (c.support) {
      const { overhang, inset, normalGap } = c.support
      record(
        c.id,
        'sole',
        c.within === false ? 'attention' : 'measured',
        observed +
          ' Plane gap ' +
          fmt(normalGap, 5) +
          '. ' +
          (overhang ? 'Past the edge by ' + fmt(overhang, 5) : 'Inside the edge by ' + fmt(inset, 5)) +
          '.',
        overhang
          ? 'Move the contact point over the support. A matching height alone can leave a foot in midair.'
          : c.within === false
            ? 'Close the gap normal to the support. Check the other contact points too.'
            : 'Test the other tread or edge. One contact point cannot prove balance.',
      )
      continue
    }
    const next =
      c.within === false
        ? c.space === 'page'
          ? 'Adjust the view or pose and recheck the projected spacing.'
          : 'Change the geometry or attachment. Verify the intended dimensions.'
        : 'Compare the two endpoints in depth and on the page. Their centers do not measure clearance between the surrounding surfaces.'
    record(
      c.id,
      c.kind === 'ratio' ? 'face-measure' : c.kind === 'angle' ? 'axes' : 'scale-transfer',
      c.within === false ? 'attention' : 'measured',
      observed,
      next,
    )
  }
  if (!report.counts.paths)
    record(
      'page',
      'thumbnail',
      'attention',
      'No visible marks.',
      'Check the subject position and enable a relevant layer.',
    )
  else if (report.counts.clipped)
    record(
      'page',
      'cone',
      'review',
      report.counts.clipped + ' stroke paths reach past the frame.',
      'Keep an intentional close-up. Use fit for a full view of objects in space.',
    )
  if (plan.spot && plan.layers.includes('ink')) {
    const {pass,line,feather}=plan.spot
    if(pass==='silhouette')record('page','air-gaps','review','Solid silhouette. Check hands, profile and the gaps inside the action.')
    else if(pass==='contour')record('page','loaded-edge','review','Outer contour with '+line+' line weight.')
    else {
      record('page','spot-blacks','review','Two tones with '+plan.spot.cut+' shadow coverage and '+feather+' feather strokes.')
      if(pass==='finish')record('page','reduction-proof','review','The page has a '+line+' outline. Compare it at the intended print size and a smaller size.')
    }
  }
  if (plan.layers.includes('values') && !plan.spot && plan.light.mode !== 'flat')
    record(
      'page',
      'light-planes',
      'review',
      'Light direction ' + plan.light.direction.map((v) => fmt(v)).join(', ') + '.',
      'Compare the ink-only silhouette with the lit study.',
    )
  for (const s of plan.items) {
    const { id } = s,
      c = report.controls[id]!
    const pin = (name: string) => c[name] as Pin
    const measured = (key: string, why: string, next?: string) => record(id, key, 'measured', why, next)
    const check = (key: string, why: string, next?: string) => record(id, key, 'review', why, next)
    const alert = (key: string, why: string, next?: string) => record(id, key, 'attention', why, next)
    if(s.type==='stroke'&&s.load)measured('brush-control',s.load.length+' pressure samples, from '+fmt(Math.min(...s.load))+' to '+fmt(Math.max(...s.load))+' times the pen width.')
    if (s.type === 'head' || s.type === 'figure') {
      const sweep=c.sweep as {to:string}|undefined
      if(sweep&&plan.scaffold!=='depth')check('central-sweep','The main curve connects the crown to '+sweep.to+' through the pelvis.')
      const lengths=c['depth-study'] as {start:string;end:string;ratio:number;depth:number}[]|undefined
      if(lengths?.length){
        const short=lengths.reduce((a,b)=>a.ratio<b.ratio?a:b)
        measured('paired-lengths',short.start+' to '+short.end+' projects to '+fmt(100*short.ratio,1)+'% of the same length parallel to the page at mid-depth.')
      }
      const ruler=c[s.type==='head'?'face-ruler':'head-face-ruler'] as {intervals:number[]}|undefined
      if(ruler)measured('eye-units','Five projected intervals run from '+fmt(Math.min(...ruler.intervals),5)+' to '+fmt(Math.max(...ruler.intervals),5)+' page units.')
      const { body, face, projection } = c.alignment as Alignment
      if (body) {
        const { shoulders, wristScale: w } = body
        const separation =
          'Shoulder centers ' +
          fmt(shoulders.px, 1) +
          ' px apart. ' +
          fmt(shoulders.fraction * 100, 1) +
          '% of the axis lies across the line of sight.'
        record(
          id,
          'counterpose',
          shoulders.fraction < 0.3 ? 'review' : 'measured',
          separation,
          shoulders.fraction < 0.3
            ? 'For a readable chest, turn the rib cage or orbit the camera. Keep the small interval for a deliberate profile.'
            : 'Check shoulder and pelvis tilts against the line of action.',
        )
        const scale =
          'Equal marks at the two wrists differ in projected scale by ' +
          fmt((w.ratio - 1) * 100, 1) +
          '%.' +
          (w.ratio >= 1.001 ? ' Larger on the ' + w.larger + '.' : '')
        record(
          id,
          'cone',
          w.ratio > 1.2 ? 'review' : 'measured',
          scale,
          w.ratio > 1.2 && projection === 'perspective'
            ? 'Check whether the hand is meant to reach toward the lens. Increase distance and reduce field of view together to soften the perspective.'
            : 'Inspect the hand shapes and wrist bends separately. This compares magnification only.',
        )
      }
      const prefix = s.type === 'figure' ? 'head-' : ''
      if (c[prefix + 'gaze-target']) {
        const misses = ['left', 'right'].map((k) => (c[prefix + k + '-gaze'] as { error: number }).error)
        const worst = Math.max(...misses)
        record(
          id,
          'acting',
          worst > 0.01 ? 'attention' : 'measured',
          'Largest miss from the gaze target ' + fmt(worst, 2) + '°.',
          worst > 0.01
            ? 'Turn the head toward the target to bring it within eye movement.'
            : 'Verify that the eyelids reveal the intended gaze in the final view.',
        )
      }
      for (const side of ['left', 'right']) {
        const exposure = c[prefix + side + '-exposure'] as
          | { fraction: number; closure: number; center: boolean }
          | undefined
        if (exposure && exposure.closure < 0.35 && (!exposure.center || exposure.fraction < 0.54)) {
          check(
            'acting',
            'The ' +
              side +
              ' lids reveal about ' +
              fmt(100 * exposure.fraction, 0) +
              '% of the pupil in the head frame.',
            'Check for an intentional glance. For clearer eye direction, turn the head toward the target or open the lids.',
          )
        }
      }
      const side=c[prefix+'profile-ruler'] as {trueSide:boolean,axes:{angle:number,aspect:number}|null,upperLead:number}|undefined
      if(side){
        const exact=side.trueSide&&side.axes&&Math.abs(side.axes.angle-90)<.001&&Math.abs(side.axes.aspect-1)<.0001
        record(id,'profile',exact?'measured':'review',
          side.axes?'Projected square '+fmt(side.axes.angle,2)+'°, width divided by height '+fmt(side.axes.aspect)+'.':'The square projects to an edge.',
          exact?'Check the ear band and the jaw angle. A square camera cannot verify the shape of the jaw.':'For a true profile, isolate a side view with a parallel camera.')
        record(id,'lip-line','measured','The upper lip leads the lower by '+fmt(side.upperLead*100,2)+'% of head height.',
          'Compare both lip crests with the line from the tip of the nose to the chin.')
      }
      const ear=c[prefix+'ear-ruler'] as {top:number,bottom:number,height:number,band:number[]}|undefined
      if(ear)record(id,'ear',ear.top>ear.band[0]!||ear.bottom<ear.band[1]!?'review':'measured',
         'Ear height '+fmt(100*ear.height,1)+'% of the head. Top and base at '+fmt(ear.top)+' and '+fmt(ear.bottom)+'.',
         'Check the top against the brow and the lobe against the base of the nose. A tilted view shifts the two bands on the page.')
      const mouth=c[prefix+'mouth-volume'] as {width:number,open:number}|undefined
      if(mouth)record(id,'muzzle','measured','Corner span '+fmt(mouth.width*100,1)+'% and center opening '+fmt(mouth.open*100,1)+'% of head height.',
         'Compare the near and far corners at the same expression. Turn the head to see which part of the dental arch disappears.')
      if (face) {
        const { eyes, yaw, widthRatio } = face
        const pupil = (side: string) => (c[prefix + side + '-pupil-area'] as { px2: number } | undefined)?.px2
        const left = pupil('left'),
          right = pupil('right')
        if (left != null && right != null) {
          const sizes =
            'Pupil area after clipping, left ' + fmt(left, 1) + ' px² and right ' + fmt(right, 1) + ' px².'
          const narrow =
            Math.abs(yaw) < 66 && Math.min(left, right) < Math.max(0.5, Math.max(left, right) * 0.26)
          record(
            id,
            'acting',
            narrow ? 'review' : 'measured',
            sizes,
            narrow
              ? 'Check the lids, the nose and any foreground object. Decide if the smaller pupil should stay hidden.'
              : 'Compare the eye direction at final size. This area excludes any part hidden by the lids, other geometry or the frame.',
          )
        }
        const tilt =
          eyes.tilt === null
            ? 'The eye centers coincide.'
            : 'Eye line ' + fmt(eyes.tilt, 1) + '° from page horizontal.'
        const interval =
          widthRatio == null
            ? ''
            : ' Smaller projected corner span ' + fmt(widthRatio * 100, 1) + '% of the larger.'
        const crowded = widthRatio != null && widthRatio < 0.5 && Math.abs(yaw) < 65
        record(
          id,
          'eyelids',
          crowded ? 'review' : 'measured',
          tilt + interval,
          crowded
            ? 'Check the far lid against the face outline. For a clearer three-quarter view, turn the face slightly toward the lens.'
            : 'Keep the near and far corners on the same head. A profile can hide an eye. Projected points do not measure visible area.',
        )
      }
    }
    if (s.type === 'hand' || s.type === 'figure') {
      for (const [key, value] of Object.entries(c)) {
        if (key === 'grasp' || key.endsWith('-grasp')) {
          const g = value as { radius: number; pads: { clearance: number }[] }
          const error = Math.max(...g.pads.map((p) => Math.abs(p.clearance)))
          record(
            id,
            'hand-study',
            error > 1e-5 ? 'attention' : 'measured',
            (key.startsWith('left-') ? 'Left ' : key.startsWith('right-') ? 'Right ' : '') +
              'grip radius ' +
              fmt(g.radius, 5) +
              '. Largest pad error on the ideal cylinder ' +
              fmt(error, 6) +
              ' units.',
            'Measure the drawn handle with cylinder checks. Confirm that the wrist and thumb are clear in a second view.',
          )
        }
        if (!key.endsWith('-contact')) continue
        const contact = value as Contact
        if (!contact.finger) continue
        const side = key.startsWith('left-') ? 'Left ' : key.startsWith('right-') ? 'Right ' : ''
        record(
          id,
          contact.finger === 'thumb' ? 'thumb' : 'hand-study',
          contact.within ? 'measured' : 'attention',
          side + contact.finger + ' tip error ' + fmt(contact.error, 5) + ' hand lengths.',
          contact.within
            ? 'Inspect the pad, the adjacent fingers and the visible contact in a second view.'
            : 'Move the wrist or the target closer. The finger length is fixed.',
        )
      }
    }
    switch (s.type) {
      case 'figure': {
        const b = c.balance as { active: string[]; margin: number | null; pinch: string }
        const text =
          b.margin == null
            ? 'No ground support selected.'
            : 'Support margin ' +
              fmt(b.margin / ((c.mount as { scale: number } | undefined)?.scale ?? s.scale)) +
              ' head units. Contact set ' +
              b.active.join(' + ') +
              '.'
        if (s.phase === 'held' && (b.margin == null || b.margin < 0)) alert('gravity', text)
        else
          measured(
            'gravity',
            text,
            s.phase !== 'held'
              ? 'This phase can depart from static balance. Check the next contact.'
              : undefined,
          )
        if (b.pinch !== 'even')
          measured('compression', 'The shorter rib-to-crest interval is on the ' + b.pinch + '.')
        for (const side of ['left', 'right'])
          for (const limb of ['arm', 'leg']) {
            const v = c[side + '-' + limb + '-chain'] as { residual: number }
            if (v.residual > 0.001)
              alert(
                'limb-pins',
                side + ' ' + limb + ' misses the target by ' + fmt(v.residual) + ' head units.',
                'Move the target inside the two-link reach or move the root.',
              )
          }
        for (const side of ['left', 'right']) {
          const ground = c[side + '-plant'] as { pad: string; error: number; clearance: number } | undefined
          if (!ground) continue
          const bad = ground.clearance < -0.001 || ground.error > 0.001
          record(
            id,
            'sole',
            bad ? 'attention' : 'measured',
            side +
              ' ' +
              ground.pad +
              ' error ' +
              fmt(ground.error, 5) +
              '. Lowest pad relative to its support ' +
              fmt(ground.clearance, 5) +
              ' world units.',
            'Check the heel and both front pads. Adjust the pitch of the foot before moving the knee.',
          )
        }
        for (const pair of ['Wrist', 'Ankle', 'Elbow', 'Knee']) {
          const a = pin('left' + pair),
            d = pin('right' + pair)
          if (a && d && distance2(a.page, d.page) < 0.025)
            check(
              'acting',
              pair +
                ' centers are within ' +
                fmt((distance2(a.page, d.page) * plan.size) / 2, 1) +
                ' pixels.',
              'Check the silhouette in ink. Try the optional oblique camera or change one bend.',
            )
        }
        break
      }
      case 'head': {
        const pose = pin('brow'),
          chin = pin('chin'),
          nose = pin('nose')
        if (pose && chin && nose)
          measured(
            'face-measure',
            'Projected brow to nose ' +
              fmt((distance2(pose.page, nose.page) * plan.size) / 2, 1) +
              ' px. Nose to chin ' +
              fmt((distance2(nose.page, chin.page) * plan.size) / 2, 1) +
              ' px.',
          )
        check('portrait-ink', 'Head turned in the same frame as its features.')
        break
      }
      case 'hand': {
        const lengths = c['middle-lengths'] as number[] | undefined
        if (lengths)
          measured(
            'hand-structure',
            'Middle phalanges in local units ' +
              lengths
                .map((n) => fmt(n / ((c.mount as { scale: number } | undefined)?.scale ?? s.scale)))
                .join(' / ') +
              '.',
          )
        check(
          'thumb',
          'Thumb opposition ' +
            fmt((c['thumb-contact'] as Contact | undefined)?.angles[0] ?? s.thumb[0]) +
            '°.',
          'Check the thumb pad and its clearance against the curled fingers.',
        )
        break
      }
      case 'foot': {
        const d = c.arches as { archLift: number }
        measured(
          'foot-arch',
          'Local inner arch lift ' + fmt(d.archLift) + '. Load ' + fmt(s.load * 100, 1) + '%.',
        )
        break
      }
      case 'drape': {
        const g = c.construction as { supports: V[] }
        measured('tension', 'Support span ' + fmt(dist(g.supports[0]!, g.supports[1]!)) + ' world units.')
        if (s.bind)
          check(
            'compound-fold',
            'Attached to ' + s.bind.figure + '.',
            'Inspect both sides for gaps and penetration. Pinned cloth does not solve collisions.',
          )
        break
      }
      case 'underlay': {
        const v = c.match as ReturnType<typeof import('./registration').registerUnderlay>
        const note = v.ambiguous
          ? 'Possible turns ' + fmt(v.azimuth, 1) + '° and ' + fmt(v.alternateAzimuth, 1) + '°.'
          : 'Turn ' + fmt(v.view.azimuth, 1) + '°.'
        measured(
          'photo',
          'Field ' + fmt(v.fov, 1) + '°. Roll ' + fmt(v.roll, 1) + '°. ' + note,
          v.position
            ? 'Verify a new edge in the image. A correct scale edge alone does not check the lens.'
            : 'Use the scene orientation to choose a turn. Supply a known reference edge to place the camera.',
        )
        const px = (err: number) => fmt((err * plan.size) / 2, 2) + ' px'
        if (v.position) {
          const drift = v.position.reprojection
          record(
            id,
            'scale-transfer',
            (drift * plan.size) / 2 > 2 ? 'attention' : 'measured',
            'Reference reprojection error ' + px(drift) + '.',
            'Check the measured length, endpoints and direction. This is the edge used to fit the camera.',
          )
        }
        if (Math.min(...v.separation) < 1)
          check(
            'photo',
            'Two source lines converge less than 1° apart.',
            'Use more widely separated lines. A small point error can move a distant vanishing point considerably.',
          )
        for (const { axis, degrees, endpointDrift } of v.verification)
          record(
            id,
            'photo',
            degrees > 1 ? 'attention' : 'measured',
            'Independent ' +
              axis.toUpperCase() +
              ' edge misses by ' +
              fmt(degrees, 2) +
              '°, or ' +
              px(endpointDrift) +
              '.',
            'Check that the independent edge is parallel to the selected world axis. Inspect the crop and the lens.',
          )
        break
      }
      case 'measure':
        measured(
          'scale-transfer',
          'Transferred height ' + fmt((c.transfer as { height: number }).height) + ' world units.',
        )
        break
      case 'circle': {
        const e = c['disc-0'] as { offset?: number; degree?: number; mode?: string }
        if (e.offset != null)
          measured(
            'cube-circles',
            'Hub to ellipse center ' +
              fmt((e.offset * plan.size) / 2, 2) +
              ' pixels. Opening ' +
              fmt(e.degree!, 1) +
              '°.',
          )
        else
          check(
            'circle-plane',
            'Circle mode ' + e.mode + '.',
            'Choose a rectilinear view with some opening for exact ellipse axes.',
          )
        break
      }
      case 'drill': {
        const v = c.error as StrokeError | undefined
        const px = (d: number) => fmt((d * plan.size) / 2, 1) + ' px'
        const k =
          s.mode === 'ellipse'
            ? 'ellipse-drill'
            : s.mode === 'curve'
              ? 'curves'
              : s.mode === 'wrap'
                ? 'wrap-lines'
                : 'lines'
        if (v) {
          measured(
            k,
            'Maximum excursion ' +
              px(v.departure.worst) +
              '. Uncovered guide ' +
              px(v.gap.worst) +
              (s.mode === 'ellipse' ? '. Closure gap ' + px(v.closure) : '') +
              '.',
            s.mode === 'ellipse' && v.closure > Math.max(v.gap.worst, v.departure.worst)
              ? 'Aim for the start point on the last quarter.'
              : v.departure.worst > v.gap.worst
                ? 'Follow the guide through the largest deviation.'
                : 'Cover the missing interval before changing curvature.',
          )
        } else
          check(
            k,
            'No attempt recorded.',
            'Add a sampled stroke in page coordinates to compare the path with the target.',
          )
        break
      }
      case 'divide': {
        const crossing = (c.division as { center: P }).center
        const [a, b, d] = s.corners
        const area = Math.abs(det(a, b, d))
        measured('halve', 'First diagonal crossing at ' + crossing.map((n) => fmt(n)).join(', ') + '.')
        if (area < 0.0005)
          check(
            'odd-divisions',
            'Very narrow reference rectangle.',
            'Use a better-separated set of reference edges.',
          )
        break
      }
      case 'fillet': {
        const b = c.blend as { radii: [number, number]; sagitta: number; error: number }
        measured(
          'fillet',
          'End radii ' +
            b.radii.map((n) => fmt(n)).join(' and ') +
            '. Maximum chord deviation ' +
            fmt(b.sagitta, 6) +
            ' world units.',
          'Check both tangent rails. Increase steps for a closer approximation of the arc.',
        )
        break
      }
      case 'loft':
      case 'orthos': {
        measured('xyz', (c.sections as unknown[]).length + ' defining sections.')
        for (const join of (c.extensions ?? []) as { station: number; end: number; handle: number }[]) {
          measured(
            'extend',
            'Join at X ' +
              fmt(join.station) +
              '. Extra length ' +
              fmt(Math.abs(join.end - join.station)) +
              ' local units. Tangent handle ' +
              fmt(join.handle, 4) +
              '.',
            'Compare the form on each side of the join. The extending curve retains the incoming slope. Inspect the sampled contour at the intended resolution.',
          )
        }
        s.cuts.forEach((_, i) => {
          const k = c['body-cut-' + i] as { segments: number }
          if (!k.segments) alert('cut-volume', 'Cut ' + (i + 1) + ' has no sampled rim.')
          else measured('cut-volume', 'Cut ' + (i + 1) + ' has ' + k.segments + ' sampled rim segments.')
        })
        break
      }
      case 'vehicle': {
        const w = c.package as { wellRadius: number; turnHalfWidth: number }
        measured(
          'vehicle-grid',
          'Wheelbase ' +
            fmt(s.wheelbase / (2 * s.tire), 2) +
            ' tire diameters. Wheel well radius ' +
            fmt(w.wellRadius) +
            '.',
        )
        const turn = c['wheel-envelope'] as { front: { radius: number }; between: number; clearance: number }
        measured(
          'wheel-well',
          'Full cylinder sweep radius ' +
            fmt(turn.front.radius) +
            '. Extra radial space ' +
            fmt(turn.clearance, 4) +
            '.',
          'Check the top of each tire at full travel, then rotate the view for side clearance. This estimate uses a vertical steering axis through the hub.',
        )
        if (s.track < 2 * w.turnHalfWidth + 0.36)
          alert('wheel-well', 'The turn envelopes leave less than 0.36 local units between tires.')
        check('package', s.seats + ' seats. Drive location ' + s.motor + '.')
        break
      }
      case 'aircraft':
        measured(
          'plane-sections',
          'Span ' + fmt(s.span) + ' and tip chord ' + fmt(s.chord * s.taper) + ' in local units.',
        )
        break
      case 'site': {
        const span = s.elements.find((e) => e.kind === 'arcade')
        const deck = s.elements.find((e) => e.kind === 'pier')
        if (span?.kind === 'arcade')
          measured(
            'site',
            span.bays +
              ' openings. Clear span ' +
              fmt(span.span) +
              ' and bay spacing ' +
              fmt(span.pier + span.span) +
              ' in site units.',
            'Check the tops of the piers against the shared spring line. Test the view through each opening.',
          )
        if (deck?.kind === 'pier')
          measured(
            'site',
            deck.boards + ' deck boards on ' + fmt(deck.length / deck.boards) + ' centers in site units.',
            'Measure contact against ' +
              s.id +
              '/' +
              deck.id +
              '-deck. Check the corners before placing a figure.',
          )
        if (!deck && !span)
          check(
            'site',
            s.elements.length +
              ' placed elements, ' +
              s.routes.length +
              ' routes, ' +
              s.lots.length +
              ' lots.',
            'Compare the ground plane and overlaps with the horizon. Check the scale where the ground changes height.',
          )
        break
      }
      case 'grid':
        measured(
          s.rows === s.columns ? 'diagonal' : 'two-point',
          s.columns + ' × ' + s.rows + ' cells with a local edge of ' + fmt(s.cell) + '.',
          'Check convergence against the station controls.',
        )
        break
    }
  }
  return evidence
}
