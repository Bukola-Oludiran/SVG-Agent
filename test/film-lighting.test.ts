import { describe, it, expect } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import {
  relightFilm,
  lightingHashes,
  lightingSchema,
} from '../src/film/lighting'
import { parseFilm } from '../src/film/core'
import { inspectSvg } from '../src/project/artwork'
import { compileToSvg } from '../src/compile/resolve'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { validateDocument } from '../src/ir/schema'
import { surfaces } from '../src/ir/lighting'

function fixture() {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><defs><linearGradient id="shared"><stop offset="0" stop-color="#884422"/><stop offset="1" stop-color="#A04030"/></linearGradient><radialGradient id="glow"><stop offset="0" stop-color="#ffce00"/><stop offset="1" stop-color="#ff7800" stop-opacity="0"/></radialGradient></defs><g fill="url(#shared)" id="pair"><rect id="first" width="48" height="100"/><rect id="second" x="52" width="48" height="100"/></g><circle id="bulb" cx="50" cy="50" r="6" fill="url(#glow)"/><path id="tip" d="M0 0 L1 1" fill="#abc" stroke="#ff0000"/></svg>'
  const film = parseFilm({
    version: 1,
    id: 'test',
    title: 'test',
    width: 100,
    height: 100,
    background: '#002040',
    fps: 24,
    projects: {
      valley: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: {
          version: 1,
          tracks: [
            {
              id: 'sway',
              target: 'pair',
              property: 'x',
              keys: [
                { time: 0, value: 0 },
                { time: 1, value: 5 },
              ],
            },
          ],
        },
      },
    },
    shots: [
      {
        id: 'shot',
        project: 'valley',
        durationFrames: 24,
        camera: [{ frame: 0, x: 50, y: 50, scale: 1 }],
      },
    ],
  })
  const plan = lightingSchema.parse({
    version: 1,
    project: 'valley',
    light: { angleDeg: 90, elevation: 10, intensity: 1, color: '#fffede' },
    ambient: {
      shadow: '#102244',
      mid: '#1268AC',
      highlight: '#94ffee',
      haze: '#5588aa',
      density: 0.5,
    },
    locked: ['second'],
    lockedColors: ['#AABBCC'],
    gradients: {
      shared: { role: 'gold', base: '#997700' },
      glow: { colors: ['#ffffff', '#ff5555'], glow: true },
    },
  })
  return { film, plan }
}
function svgOf(film: ReturnType<typeof parseFilm>) {
  const a = film.projects.valley!.asset
  if (a.kind !== 'svg') throw Error('Unexpected asset')
  return a.source
}
function pixel(svg: string, x: number, y: number) {
  const result = new Resvg(svg).render(),
    offset = (y * result.width + x) * 4
  return Array.from(result.pixels.slice(offset, offset + 3))
}
describe('Film lighting', () => {
  it('forks a shared gradient without changing locked inherited paint, animation or geometry', () => {
    const { film, plan } = fixture(),
      copy = structuredClone(film)
    const { film: lit, report } = relightFilm(film, plan)
    expect(report.after).toEqual(report.before)
    expect(report.protectedPaint).toBe(2)
    expect(film).toEqual(copy)
    expect(lit.projects.valley!.source).toEqual(film.projects.valley!.source)
    const svg = svgOf(lit),
      art = inspectSvg(svg)
    expect(art.byId.get('tip')!.getAttribute('fill')).toBe('#abc')
    expect(art.byId.get('first')!.getAttribute('fill')).toMatch(
      /^url\(#lighting-/,
    )
    expect(pixel(svg, 76, 25)).toEqual(pixel(svgOf(film), 76, 25))
    expect(pixel(svg, 22, 25)).not.toEqual(pixel(svgOf(film), 22, 25))
    expect(relightFilm(film, plan).film).toEqual(lit)
    expect(relightFilm(film, { ...plan, amount: 0 }).film).toEqual(film)
    expect(() => relightFilm(lit, plan)).toThrow('Already lit')
  })
  it('changes the illuminated edge with azimuth and disables gradients for flat materials', () => {
    const { film, plan } = fixture()
    for (const angle of [90, 270]) {
      plan.light.angleDeg = angle
      const svg = svgOf(relightFilm(film, plan).film)
      const top = pixel(svg, 24, 4)[0]!,
        bottom = pixel(svg, 24, 95)[0]!
      expect(Math.sign(top - bottom)).toBe(angle === 90 ? 1 : -1)
    }
    plan.detail = 'flat'
    const art = inspectSvg(svgOf(relightFilm(film, plan).film))
    expect(art.byId.get('first')!.getAttribute('fill')).toBe('#997700')
  })
  it('interpolates existing paint, preserves transparent stops and respects per-object glow', () => {
    const { film, plan } = fixture()
    plan.amount = 0.001
    const result = svgOf(relightFilm(film, plan).film)
    expect(
      Math.abs(pixel(result, 13, 75)[0]! - pixel(svgOf(film), 13, 75)[0]!),
    ).toBeLessThan(2)
    plan.amount = 1
    plan.overrides = [{ target: 'bulb', emission: 0.4 }]
    const art = inspectSvg(svgOf(relightFilm(film, plan).film))
    const id = art.byId.get('bulb')!.getAttribute('fill')!.slice(5, -1)
    const stops = art.byId.get(id)!.getElementsByTagName('stop')
    expect(stops.item(0)!.getAttribute('stop-opacity')).toBe('0.4')
    expect(stops.item(1)!.getAttribute('stop-opacity')).toBe('0')
  })
  it('adds the first paint server to a solid drawing and keeps foreground haze separate', () => {
    const { film, plan } = fixture()
    const asset = film.projects.valley!.asset
    if (asset.kind !== 'svg') throw Error()
    asset.source =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g id="pair" fill="#345566"><rect id="first" width="50" height="90"/><rect id="second" x="50" width="50" height="90"/></g></svg>'
    plan.gradients = {}
    plan.locked = []
    plan.overrides = [
      { target: 'pair', surface: { role: 'mist', base: '#aaaaaa' } },
      { target: 'first', depth: 10 },
    ]
    const r = relightFilm(film, plan)
    expect(r.report.before).toEqual(r.report.after)
    expect(r.report.generated).toBe(2)
    expect(pixel(svgOf(r.film), 26, 30)).not.toEqual(
      pixel(svgOf(r.film), 71, 30),
    )
  })
  it('detects geometry, binding and motion edits independently', () => {
    const { film } = fixture()
    const hash = () => lightingHashes(film, 'valley')
    const a = film.projects.valley!.asset
    if (a.kind !== 'svg') throw Error()
    const before = hash()
    a.source = a.source.replace('width="48"', 'width="47"')
    expect(hash().geometry).not.toBe(before.geometry)
    expect(hash().bindings).toBe(before.bindings)
    a.source = a.source.replace('id="tip"', 'id="edge"')
    expect(hash().bindings).not.toBe(before.bindings)
    film.shots[0]!.camera[0]!.scale = 2
    expect(hash().motion).not.toBe(before.motion)
  })
  it('rejects ambiguous settings before export', () => {
    const { film, plan } = fixture()
    expect(() => relightFilm(film, { ...plan, locked: ['absent'] })).toThrow(
      'target',
    )
    expect(() =>
      relightFilm(film, {
        ...plan,
        gradients: { shared: { colors: ['#aabbcc', '#ccddaa', '#ddff11'] } },
      }),
    ).toThrow('stop count')
    expect(() =>
      relightFilm(film, {
        ...plan,
        overrides: [{ target: 'second', fill: '#000000' }],
      }),
    ).toThrow('locked')
    expect(() =>
      relightFilm(film, {
        ...plan,
        overrides: [{ target: 'first' }, { target: 'first' }],
      }),
    ).toThrow('Duplicate')
  })
})
describe('MoonXML surface materials', () => {
  for (const role of surfaces)
    it('round-trips and lights ' + role + ' using the authoring y-axis', () => {
      const doc = xmlToDocument(
        '<Document size="100" lightAngle="90"><Root><Rect id="sample" width="1.8" height="1.8" center="0 0" material="' +
          role +
          '" fill="#805537"/></Root></Document>',
      )
      const again = xmlToDocument(documentToXml(doc))
      expect(validateDocument(again).ok).toBe(true)
      const result = compileToSvg(again)
      expect(result.svg).toContain('linearGradient')
      expect(result.svg).toContain('url(#__mat_fill_sample)')
      expect(pixel(result.svg, 50, 9)[0]!).toBeGreaterThan(
        pixel(result.svg, 50, 90)[0]!,
      )
    })
})
