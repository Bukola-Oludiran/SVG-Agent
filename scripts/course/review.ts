import { createFilm } from '../../src/film/player'
import { evaluateFilm } from '../../src/film/core'
import { world, feet } from '../../src/film/course/locomotion'
import type { Course, XY } from '../../src/film/course/plan'
import type { compileCourse } from '../../src/film/course/compiler'
import type { Pose } from '../../src/film/course/pose'
import { active } from './probe'
async function start() {
  const el = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id) as T
  const { plan, film, rows, cameras, report } = JSON.parse(
    el('data').textContent!,
  ) as ReturnType<typeof compileCourse> & { plan: Course }
  const screen = el('screen'),
    bar = el<HTMLInputElement>('frame')
  const overlay = el<HTMLCanvasElement>('overlay'),
    g = overlay.getContext('2d')!
  const { width, height, fps } = film,
    n = rows.length
  document.title = film.title + ' · Motion review'
  document.querySelector('h1')!.textContent = film.title
  overlay.width = width
  overlay.height = height
  el('viewport').style.aspectRatio = width + '/' + height
  bar.max = String(n - 1)
  let f = 0,
    playing = false,
    stamp = 0
  const marked = (id: string) => el(id).getAttribute('aria-pressed') === 'true'
  const player = await createFilm(screen, film, {
    observeVisibility: false,
    prepareSvg: true,
    maxScenes: 1,
    respectReducedMotion: false,
  })
  function paint() {
    const cam = cameras[f]!
    const current = rows[f]!
    const a = active(screen, f).querySelector<SVGGElement>('[data-animal]')!
    const black = marked('silhouette')
    a.style.filter = black ? 'brightness(0)' : ''
    g.clearRect(0, 0, width, height)
    function xy(row: Pose, v: XY): XY {
      const [x, y] = world(plan, row.origin, v)
      return [
        (x - cam.x) * cam.scale + width / 2,
        (y - cam.y) * cam.scale + height / 2,
      ]
    }
    function bone(row: Pose, v: XY[], c: string, w: number) {
      g.beginPath()
      for (const q of v) g.lineTo(...xy(row, q))
      g.lineWidth = w
      g.strokeStyle = c
      g.lineCap = 'round'
      g.lineJoin = 'round'
      g.stroke()
    }
    function ghost(row: Pose, c: string) {
      g.globalAlpha = 0.6
      bone(
        row,
        [...row.tailPoints.slice().reverse(), row.hip, row.shoulder, row.head],
        c,
        4,
      )
      for (const leg of Object.values(row.legs))
        bone(row, [leg.root, leg.hinge, leg.ankle, leg.pad], c, 2.5)
      g.globalAlpha = 1
    }
    if (marked('onion')) {
      if (f > 0) ghost(rows[f - 1]!, '#ff6256')
      if (f + 1 < n) ghost(rows[f + 1]!, '#47c7ff')
    }
    const cut = report.cuts.find((e) => e.frame === f)
    if (marked('guides')) {
      if (cut) {
        const x = cut.from[0] * width,
          y = cut.from[1] * height
        g.save()
        g.beginPath()
        g.arc(x, y, 10, 0, Math.PI * 2)
        g.moveTo(x, y)
        g.lineTo(cut.to[0] * width, cut.to[1] * height)
        g.strokeStyle = cut.review ? '#ffb565' : '#9fedff'
        g.lineWidth = 3
        g.setLineDash([6, 4])
        g.stroke()
        g.restore()
      }
      g.beginPath()
      for (let i = Math.max(0, f - 10); i <= Math.min(n - 1, f + 10); i++)
        g.lineTo(...xy(rows[i]!, rows[i]!.shoulder))
      g.lineWidth = 1.8
      g.strokeStyle = '#fff'
      g.stroke()
      for (const key of feet) {
        const leg = current.legs[key]
        g.beginPath()
        g.arc(...xy(current, leg.pad), 5, 0, Math.PI * 2)
        g.fillStyle = leg.support ? '#61f9a1' : '#ffba40'
        g.fill()
        g.strokeStyle = '#182128'
        g.lineWidth = 1.5
        g.stroke()
      }
    }
    const state = evaluateFilm(film, f)
    el('phase').textContent =
      state.shotId +
      ' / ' +
      current.beat +
      ' / ' +
      current.phase +
      (cut && marked('guides')
        ? ' · head shift ' +
          Math.round(100 * cut.dx) +
          '% x, ' +
          Math.round(100 * cut.dy) +
          '% y'
        : '')
    el('touch').textContent =
      feet
        .filter((k) => current.legs[k].support)
        .map((k) => k + (current.legs[k].wall ? ' (wall)' : ''))
        .join(' · ') || 'air'
    el('time').textContent =
      f + ' / ' + (n - 1) + ' · ' + (f / fps).toFixed(2) + 's'
    bar.value = String(f)
  }
  function stop() {
    playing = false
    stamp++
    el('play').textContent = 'Play'
  }
  async function go(i: number) {
    stop()
    f = Math.min(n - 1, Math.max(0, i))
    const t = stamp
    await player.seek(f / fps)
    if (stamp === t) {
      el('timing').textContent = ''
      paint()
    }
  }
  function play() {
    if (playing) {
      stop()
      return
    }
    playing = true
    el('play').textContent = 'Pause'
    function showError(error: unknown) {
      stop()
      el('error').textContent = String(error)
    }
    const first = f === n - 1 ? 0 : f,
      since = performance.now(),
      ticket = ++stamp
    const rate = Number(el<HTMLSelectElement>('rate').value)
    const every = el<HTMLSelectElement>('mode').value === 'drawings'
    let missed = 0
    el('timing').textContent = ''
    async function tick() {
      if (ticket !== stamp) return
      const due = Math.min(
        n - 1,
        first + Math.floor(((performance.now() - since) * fps * rate) / 1000),
      )
      const next = f === n - 1 && first === 0 ? 0 : f + 1
      const i = every ? Math.min(due, next) : due
      if (i !== f) {
        missed += Math.max(0, i - next)
        f = i
        await player.seek(f / fps)
        if (ticket !== stamp) return
        paint()
        el('timing').textContent =
          missed +
          ' skipped · ' +
          ((performance.now() - since) / 1000).toFixed(2) +
          ' s'
      }
      if (f < n - 1)
        requestAnimationFrame(() => {
          void tick().catch(showError)
        })
      else stop()
    }
    void tick().catch(showError)
  }
  for (const k of ['guides', 'onion', 'silhouette'])
    el(k).onclick = async () => {
      el(k).setAttribute('aria-pressed', String(!marked(k)))
      await go(f)
    }
  bar.oninput = () => void go(Number(bar.value))
  el('play').onclick = play
  el('mode').onchange = el('rate').onchange = () => {
    if (playing) {
      stop()
      play()
    }
  }
  el('previous').onclick = () => void go(f - 1)
  el('next').onclick = () => void go(f + 1)
  window.addEventListener('keydown', (e) => {
    if (
      e.target instanceof HTMLSelectElement ||
      e.metaKey ||
      e.altKey ||
      e.ctrlKey
    )
      return
    if (e.key === ' ') {
      e.preventDefault()
      play()
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      void go(f + (e.key === 'ArrowLeft' ? -1 : 1))
    }
  })
  function button(title: string, i: number) {
    const b = document.createElement('button')
    b.textContent = title + ' · ' + i
    b.onclick = () => void go(i)
    el('jump').append(b)
  }
  for (const shot of plan.shots) button(shot.id, shot.frame)
  for (const e of report.events) {
    button(e.id + ' / off', e.off)
    button('apex', e.apex)
    button('land', e.land)
  }
  await go(0)
}
start().catch((e) => {
  document.getElementById('error')!.textContent = String(e)
})
