import type { Particle } from './particles'

// Keep one transparent surface for the composition. Repaint in depth order
// from scratch, including after a cut, skipped frame or backwards seek.
export function particleLayer(
  parent: HTMLElement,
  width: number,
  height: number,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText =
    'position:absolute;inset:0;z-index:1;pointer-events:none'
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('No 2D context for particles')
  parent.append(canvas)
  const petal = new Path2D(
    'M-1 0 Q-.2 -.94 .86 -.4 L.67 -.1 Q1.35 .42 .2 .56 Q-.4 .55 -1 0Z',
  )
  const vein = new Path2D('M-1 0 Q-.32 .16 .67 -.1 Q-.12 .56 -1 0Z')
  const glint = new Path2D(
    'M0 -1.5 Q.13 -.15 1 0 Q.13 .15 0 1.5 Q-.13 .15 -1 0 Q-.13 -.15 0 -1.5Z',
  )
  const gradients = new Map<string, CanvasGradient>()
  function soft(color: string) {
    let g = gradients.get(color)
    if (!g) {
      g = ctx!.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, color)
      g.addColorStop(0.38, color + '82')
      g.addColorStop(1, color + '00')
      gradients.set(color, g)
    }
    ctx!.fillStyle = g
    ctx!.fillRect(-1, -1, 2, 2)
  }
  return (particles: Particle[]) => {
    ctx.resetTransform()
    ctx.clearRect(0, 0, width, height)
    for (const p of particles) {
      ctx.setTransform(p.size, 0, 0, p.size, p.x, p.y)
      ctx.globalAlpha = p.opacity
      if (p.kind === 'mist') {
        ctx.rotate(0.07 * Math.sin(p.angle))
        ctx.scale(2.5, 0.48)
        soft(p.color)
      } else if (p.kind === 'petal') {
        ctx.rotate(p.angle)
        ctx.scale(1, 0.17 + 0.83 * Math.abs(Math.cos(p.turn)))
        ctx.fillStyle = p.color
        ctx.fill(petal)
        ctx.fillStyle = '#fff7daab'
        ctx.fill(vein)
      } else {
        ctx.scale(4, 4)
        ctx.globalAlpha = p.opacity * 0.45
        soft(p.color)
        ctx.scale(0.25, 0.25)
        ctx.globalAlpha = p.opacity
        ctx.fillStyle = p.color
        ctx.fill(glint)
        ctx.fillStyle = '#fff7d5'
        ctx.beginPath()
        ctx.arc(0, 0, 0.31, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}
