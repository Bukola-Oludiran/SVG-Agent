import { pathRenderer } from '../src/motion/path-player'
import { meshRenderer } from '../src/motion/mesh-player'
import { controlMotion } from '../src/motion/player'
import { compileMotion } from '../src/motion/core'
import type { PoseRenderer } from '../src/motion/types'

const byId = (id: string) => document.getElementById(id)!
const health = byId('health')
async function start() {
  const { rig, mesh, motion } = JSON.parse(byId('inputs').textContent!)
  const vector = pathRenderer(byId('vector'), rig, { experimentalPaths: true })
  const raster = await meshRenderer(byId('mesh'), mesh)
  const play = byId('play') as HTMLButtonElement,
    frame = byId('frame') as HTMLInputElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let playing = false
  function status() {
    const errors = [...vector.diagnostics, ...raster.diagnostics]
    health.textContent = errors.length
      ? errors.map((e) => e.message).join(' ')
      : reduced.matches
        ? 'Reduced motion · Scrub to inspect'
        : 'Two bones · 24 fps · 3 seconds'
  }
  const pair: PoseRenderer = {
    diagnostics: [],
    render(samples) {
      vector.render(samples)
      raster.render(samples)
      status()
    },
    restore() {
      vector.restore()
      raster.restore()
    },
    resize() {
      raster.resize?.()
    },
    destroy() {
      vector.destroy()
      raster.destroy()
    },
  }
  function stop() {
    player.pause()
    playing = false
    play.textContent = 'Play'
  }
  const player = controlMotion(
    document.querySelector('section')!,
    pair,
    motion,
    {
      onTime(seconds) {
        frame.value = String(Math.min(72, Math.floor(seconds * 24 + 1e-6)))
        document.querySelector('output')!.textContent =
          'Frame ' + frame.value + ' / 72'
        if (seconds >= 3 && playing) stop()
      },
    },
  )
  function preference() {
    play.disabled = reduced.matches
    if (reduced.matches) {
      stop()
      player.seek(0)
    }
    status()
  }
  reduced.addEventListener('change', preference)
  preference()
  if (!reduced.matches) player.seek(1.5)
  frame.oninput = () => {
    stop()
    player.seek(Number(frame.value) / 24)
  }
  play.onclick = () => {
    if (playing) {
      stop()
      return
    }
    if (player.time >= 3) player.seek(0)
    playing = true
    play.textContent = 'Pause'
    player.play()
  }
  function zoom(four: boolean) {
    document.body.classList.toggle('zoom', four)
    byId('one').setAttribute('aria-pressed', String(!four))
    byId('four').setAttribute('aria-pressed', String(four))
    raster.resize?.()
    player.seek(player.time)
  }
  byId('one').onclick = () => zoom(false)
  byId('four').onclick = () => zoom(true)
  const source = compileMotion(motion)
  Object.assign(window, { bendLab: { player, zoom, vector, raster, source } })
}
start().catch((error) => {
  health.textContent = String(error)
  throw error
})
