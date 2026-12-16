import { cameraRect, type Camera } from '../core'
import { clamp, lerp, mix, smooth, type XY, type Course } from './plan'
import { feet, world, type Foot } from './locomotion'
import { focus, landmarks, type Pose } from './pose'

export function cover(p: Course, rows: Pose[]): Camera[] {
  const targets = rows.map((row) => world(p, row.origin, focus(row)))
  const cameras: Camera[] = []
  for (const [i, lens] of p.shots.entries()) {
    const start = lens.frame,
      end = p.shots[i + 1]?.frame ?? rows.length
    let y = targets[start]![1]
    const rail = targets.slice(start, end).map(([x, cy]) => {
      const tolerance = (lens.deadband * lens.width * p.height) / p.width
      y = clamp(y, cy - tolerance, cy + tolerance)
      return [x, y] as XY
    })
    for (let j = 0; j < rail.length; j++) {
      const t = smooth(j / Math.max(1, rail.length - 1))
      const width = mix(lens.width, lens.endWidth ?? lens.width, t)
      const height = (width * p.height) / p.width
      const radius = lens.smooth
      let x = 0,
        y = 0,
        weight = 0
      // A centered filter gets to the apex on time. No state survives a cut.
      for (let k = -radius; k <= radius; k++) {
        const w = radius + 1 - Math.abs(k)
        const pt = rail[clamp(j + k, 0, rail.length - 1)]!
        x += pt[0] * w
        y += pt[1] * w
        weight += w
      }
      const target =
        lens.lock && lens.endLock
          ? lerp(lens.lock, lens.endLock, t)
          : (lens.lock ?? [
              x / weight + lens.lead * width * p.direction,
              y / weight - lens.lift * height,
            ])
      cameras.push({ x: target[0], y: target[1], scale: p.width / width })
    }
  }
  frameGaps(p, rows, cameras)
  return cameras
}

// Reserve a wide composition from anticipation through impact. Fit both
// launch and landing edges, the actual arc and the trailing tail together.
// Never move an authored lock or smooth across an editorial cut.
function frameGaps(p: Course, rows: Pose[], cameras: Camera[]) {
  for (const b of p.beats) {
    if (b.kind !== 'leap') continue
    const index = p.shots.findIndex(
      (_, i) => b.off < (p.shots[i + 1]?.frame ?? rows.length),
    )
    const lens = p.shots[index]!,
      end = p.shots[index + 1]?.frame ?? rows.length
    if (!lens.showGap || lens.lock || b.land >= end) continue
    const from = rows[b.off]!.legs.rear.support
    if (!from || from === b.on) continue
    const start = Math.max(lens.frame, b.off - 6),
      stop = Math.min(end - 1, b.land + 1)
    const pts: XY[] = []
    const u = p.body.scale
    for (const row of rows.slice(start, stop + 1)) {
      for (const q of [...landmarks(row), ...row.tailPoints])
        pts.push(world(p, row.origin, q))
      const [x, y] = world(p, row.origin, row.head)
      pts.push([x + 30 * p.direction * u, y - 34 * u * p.body.head])
    }
    const lips: number[] = []
    for (const surface of p.surfaces)
      if (surface.id === from || surface.id === b.on) {
        const edge =
          (surface.id === from) === (p.direction === 1)
            ? surface.right
            : surface.left
        lips.push(edge)
        pts.push([edge, surface.y + 20 * u])
      }
    const xx = pts.map(([x]) => x),
      yy = pts.map(([, y]) => y)
    const minX = Math.min(...xx),
      maxX = Math.max(...xx),
      minY = Math.min(...yy),
      maxY = Math.max(...yy)
    const width = Math.max(
      p.width / cameras[start]!.scale,
      (maxX - minX) / 0.81,
      ((maxY - minY) * p.width) / p.height / 0.8,
    )
    const centerY = (minY + maxY) / 2
    const left = Math.max(...lips) - 0.405 * width,
      right = Math.min(...lips) + 0.405 * width
    const entry = clamp(cameras[start]!.x, left, right),
      exit = clamp(cameras[stop]!.x, left, right)
    for (
      let f = Math.max(start - 12, lens.frame);
      f < Math.min(stop + 20, end);
      f++
    ) {
      const c = cameras[f]!,
        k = smooth(Math.min(1 + (f - start) / 12, 1 + (stop - f) / 20))
      const w = mix(p.width / c.scale, width, k)
      const targetX = mix(entry, exit, (f - start) / (stop - start))
      const y = mix(c.y, centerY, k)
      const x = mix(c.x, targetX, k)
      // Keep an incoming runner inside the easing portion of a reveal.
      const row = rows[f]!
      const safe = [...landmarks(row), row.tailPoints.at(-1)!].map((v) =>
        world(p, row.origin, v),
      )
      const xs = safe.map((q) => q[0]),
        ys = safe.map((q) => q[1]),
        h = (w * p.height) / p.width
      cameras[f] = {
        x: clamp(x, Math.max(...xs) - 0.44 * w, Math.min(...xs) + 0.44 * w),
        y: clamp(y, Math.max(...ys) - 0.41 * h, Math.min(...ys) + 0.41 * h),
        scale: p.width / w,
      }
    }
  }
}

export interface Plant {
  foot: Foot
  on: string
  start: number
  end: number
  point: XY
  wall: boolean
}
export interface Flag {
  frame: number
  issue: string
  foot?: Foot
  beat: string
}
export function audit(p: Course, rows: Pose[], cameras: Camera[]) {
  const errors: Flag[] = [],
    notes: Flag[] = [],
    plants: Plant[] = []
  const last: Partial<Record<Foot, Plant>> = {}
  let peakPinError = 0,
    peakSlip = 0,
    peakSwingError = 0
  for (const [f, row] of rows.entries()) {
    const issue = (list: Flag[], issue: string, foot?: Foot) =>
      list.push({ frame: f, issue, beat: row.beat, foot })
    const view = cameraRect(p, cameras[f]!)
    function inside(pt: XY, margin: number) {
      const [x, y] = world(p, row.origin, pt)
      return (
        x >= view.x + margin &&
        x <= view.x + view.width - margin &&
        y >= view.y + margin &&
        y <= view.y + view.height - margin
      )
    }
    if (landmarks(row).some((pt) => !inside(pt, 0)))
      issue(errors, 'Body leaves frame. Widen the lens or change lead/lock.')
    else if (
      !inside(row.head, 32 * p.body.head * p.body.scale) ||
      !inside(row.tailPoints.at(-1)!, 6 * p.body.scale)
    )
      issue(notes, 'Check head or tail crop.')
    for (const s of p.surfaces)
      for (const pt of [row.head, row.hip, row.shoulder]) {
        const [x, y] = world(p, row.origin, pt)
        if (x >= s.left && x <= s.right && y > s.y - 10 * p.body.scale)
          issue(
            errors,
            'Body intersects ' + s.id + '. Check height and approach.',
          )
      }
    for (const foot of feet) {
      const leg = row.legs[foot],
        point = world(p, row.origin, leg.pad)
      const [x, y] = point,
        u = p.body.scale
      const on = leg.support,
        wall = !!leg.wall
      if (on) {
        const s = p.surfaces.find((t) => t.id === on)!
        const miss = leg.error * u
        peakPinError = Math.max(peakPinError, miss)
        if (miss > 0.05) issue(errors, 'Unreachable plant on ' + on, foot)
        if (wall) {
          if (
            Math.abs(x - (p.direction > 0 ? s.left : s.right)) > 0.05 ||
            y < s.y + 6 * u
          )
            issue(errors, 'Missed vertical face of ' + on, foot)
        } else if (
          Math.abs(y - s.y) > 0.05 ||
          x < s.left + 6 * u ||
          x > s.right - 6 * u
        )
          issue(
            errors,
            'Plant falls outside ' +
              on +
              '. Extend that support or move the action.',
            foot,
          )
        const prev = last[foot]
        if (prev && prev.on === on && prev.wall === wall) {
          prev.end = f + 1
          const slip = Math.hypot(x - prev.point[0], y - prev.point[1])
          peakSlip = Math.max(peakSlip, slip)
          if (slip > 0.05) issue(errors, 'Sliding plant on ' + on, foot)
        } else {
          const span = { foot, on, start: f, end: f + 1, wall, point }
          last[foot] = span
          plants.push(span)
        }
      } else {
        delete last[foot]
        peakSwingError = Math.max(peakSwingError, leg.error * u)
      }
      for (const s of p.surfaces) {
        for (const pt of [leg.hinge, leg.ankle]) {
          const [jx, jy] = world(p, row.origin, pt)
          if (jx > s.left + 0.05 && jx < s.right - 0.05 && jy > s.y + 0.05)
            issue(errors, 'Joint goes through ' + s.id, foot)
        }
        if (x > s.left + 0.05 && x < s.right - 0.05 && y > s.y + 0.05)
          issue(
            errors,
            'Pad goes through ' + s.id + '. Raise the arc or move the edge.',
            foot,
          )
        if (!on && x > s.left && x < s.right && Math.abs(y - s.y) < 0.05)
          issue(errors, 'Unscheduled touchdown on ' + s.id, foot)
      }
    }
  }
  // Each side of an edit uses its own camera. A large shift may be an
  // intentional change of focus, so expose it for review without failing.
  const screenHead = (frame: number): XY => {
    const row = rows[frame]!,
      box = cameraRect(p, cameras[frame]!)
    const [x, y] = world(p, row.origin, row.head)
    return [(x - box.x) / box.width, (y - box.y) / box.height]
  }
  const cuts = p.shots.slice(1).map(({ id, frame }) => {
    const from = screenHead(frame - 1),
      to = screenHead(frame)
    const dx = to[0] - from[0],
      dy = to[1] - from[1]
    const review = Math.max(Math.abs(dx), Math.abs(dy)) > 0.25
    if (review)
      notes.push({
        frame,
        beat: rows[frame]!.beat,
        issue:
          'Head shifts over a quarter of the view at cut to ' +
          id +
          '. Check the pan, lead or cut frame.',
      })
    return { id, frame, from, to, dx, dy, review }
  })
  const events = p.beats.flatMap((b) => {
    if (b.kind === 'run' || b.kind === 'hold') return []
    const first = plants.find(
      (a) => a.start > b.off && a.start <= b.until && a.on === b.on,
    )
    if (
      !first ||
      first.start !== b.land ||
      first.foot !== 'fore' ||
      plants.some((a) => a.end > b.off + 1 && a.start < b.land)
    ) {
      errors.push({
        frame: b.land,
        beat: b.id,
        issue: 'Unexpected flight contact or missing leading forepaw.',
      })
    }
    if (b.kind === 'climb' || b.exit === 'stop') {
      for (const row of rows.slice(b.land, b.until + 1)) {
        if (!feet.some((k) => row.legs[k].support === b.on))
          errors.push({
            frame: row.frame,
            beat: b.id,
            issue: 'Lost support during recovery.',
          })
      }
    }
    const pose = rows[b.land]!
    const [x] = world(p, pose.origin, pose.legs.fore.pad)
    if (Math.abs(x - b.paw) > 0.05)
      errors.push({
        frame: b.land,
        beat: b.id,
        issue: 'Landing missed its mark.',
      })
    const air = rows.slice(b.off + 1, b.land)
    const high = air.reduce((a, r) => (a.origin[1] <= r.origin[1] ? a : r))
    let reveal = b.land
    for (let i = b.land - 1; i >= 0; i--) {
      const box = cameraRect(p, cameras[i]!)
      const y = pose.origin[1]
      if (
        b.paw < box.x ||
        b.paw > box.x + box.width ||
        y < box.y ||
        y > box.y + box.height
      )
        break
      reveal = i
    }
    if (b.land - reveal < 5)
      notes.push({
        frame: reveal,
        beat: b.id,
        issue:
          'Late reveal. Check whether the destination reads before contact.',
      })
    return [
      {
        id: b.id,
        kind: b.kind,
        off: b.off,
        apex: high.frame,
        land: b.land,
        on: b.on,
        paw: b.paw,
        reveal,
      },
    ]
  })
  return {
    frames: rows.length,
    events,
    cuts,
    plants,
    peakPinError,
    peakSlip,
    peakSwingError,
    errors,
    notes,
  }
}
export function direct(p: Course, rows: Pose[]) {
  const cameras = cover(p, rows)
  const report = audit(p, rows, cameras)
  if (report.errors.length) {
    const e = report.errors[0]!
    throw Error(
      `${e.beat} frame ${e.frame} ${e.foot ?? ''} — ${e.issue} (${report.errors.length} findings)`,
    )
  }
  return { cameras, report }
}
