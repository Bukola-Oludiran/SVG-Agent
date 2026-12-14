import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'

import { release } from 'node:os'
import { compileMotion } from '../../src/motion/core'
import { cameraAt } from '../../src/film/core'
import { digest } from '../../src/project/exchange'
import type { Delivery } from '../../src/film/delivery/plan'

// The bounded studio used by this film emits document translations and
// local-origin rotations only. Refuse any other binding instead of guessing.
export function nativePlate(d: Delivery) {
  const shot = d.film.shots[0]!,
    p = d.film.projects[shot.project]!
  if (
    d.film.shots.length !== 1 ||
    shot.performance ||
    shot.motionStartFrame ||
    shot.visibility.length ||
    shot.particles ||
    p.asset.kind !== 'svg' ||
    d.manifest.transitions
  )
    throw Error('Requires one baked short-film plate')
  const source = p.asset.source
  const rig = compileMotion(p.motion)
  return (frame: number) => {
    const camera = cameraAt(shot, frame),
      z = camera.scale
    const values = new Map<string, Record<string, number>>()
    for (const { target, property, value, pivot } of rig.sample(frame / 24)) {
      if (
        (pivot && pivot.kind !== 'root') ||
        !['x', 'y', 'rotation', 'scaleX', 'scaleY', 'opacity'].includes(
          property,
        )
      )
        throw Error('Unsupported plate binding')
      const v = values.get(target) ?? {}
      v[property] = value
      values.set(target, v)
    }
    const out = source
      .replace(
        'viewBox="0 0 960 540"',
        `width="1920" height="1080" viewBox="${(camera.x - 960 / z) / 2} ${(camera.y - 540 / z) / 2} ${960 / z} ${540 / z}"`,
      )
      .replace(
        /<g id="([^"]+)" data-motion-units="document" transform="translate\(([-.\d]+) ([-.\d]+)\) scale\(([-.\d]+)\)"\s*>/g,
        (tag, id, x, y, s) => {
          const v = values.get(id)
          if (!v) return tag
          values.delete(id)
          return `<g id="${id}" transform="translate(${+x + (v.x ?? 0)} ${+y - (v.y ?? 0)}) rotate(${v.rotation ?? 0}) scale(${s * (v.scaleX ?? 1)} ${s * (v.scaleY ?? 1)})" opacity="${v.opacity ?? 1}">`
        },
      )
    if (values.size)
      throw Error('Unresolved shot bindings ' + [...values.keys()])
    return out
  }
}
export async function nativeRenderer(d: Delivery, browser: Browser) {
  const environment = {
    browser: browser.version(),
    platform: process.platform,
    release: release(),
    arch: process.arch,
    node: process.version,
  }
  const engine = digest(readFileSync(new URL(import.meta.url)))
  const mount = async () => {
    const plate = nativePlate(d)
    const page = await browser.newPage({
      offline: true,
      serviceWorkers: 'block',
    })
    await page.setContent('<canvas width="1920" height="1080"></canvas>')
    const seek = async (f: number) => {
      plate(f)
    }
    const capture = async (f: number) => {
      const pixels = await page.evaluate(async (svg) => {
        const canvas = document.querySelector('canvas')!
        const ctx = canvas.getContext('2d', {
          alpha: false,
          willReadFrequently: true,
        })!
        const img = new Image()
        img.src = URL.createObjectURL(
          new Blob([svg], { type: 'image/svg+xml' }),
        )
        try {
          await img.decode()
          ctx.clearRect(0, 0, 1920, 1080)
          ctx.drawImage(img, 0, 0)
          return canvas.toDataURL('image/png').slice(22)
        } finally {
          URL.revokeObjectURL(img.src)
        }
      }, plate(f))
      return Buffer.from(pixels, 'base64')
    }
    return { capture, seek, close: () => page.close() }
  }
  return {
    environment,
    engine,
    mount,
    close: async () => {},
    memory: () => ({
      browserPeak: 0,
      hostPeak: process.resourceUsage().maxRSS * 1024,
    }),
  }
}
export const openBrowser = () => chromium.launch({ args: ['--disable-gpu'] })
