import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { commandsToD } from '../compile/path'
import { compileToSvg } from '../compile/resolve'
import { expandBrushes, pressureCurve, resolveInk } from '../illustration/brush'
import { documentToXml, xmlToDocument } from '../ir/xml'
import type { Document } from '../ir/types'

// Compare the same source gesture, width, ID and color under each profile.
// Every cell is a complete independent document and can be edited in isolation.
export function brushSheet(xml: string) {
  const doc = xmlToDocument(xml, { allowEmbeddedRasterAssets: false })
  const profiles = new Map(doc.brushes?.map((p) => [p.id, p]))
  if (!profiles.size || profiles.size !== doc.brushes?.length || profiles.size > 12)
    throw Error('Provide 1–12 uniquely named InkBrush profiles')
  const rows = doc.root.children
  if (!rows.length || rows.length > 12 || new Set(rows.map((s) => s.id)).size !== rows.length)
    throw Error('Provide 1–12 uniquely named InkStroke gestures')
  return rows.map((s, i) => {
    if (
      s.kind !== 'path' ||
      !s.id ||
      s.brush?.type !== 'ink' ||
      s.transform ||
      s.clip ||
      s.mask ||
      s.animate?.length ||
      s.paint?.fill?.kind !== 'hex'
    )
      throw Error('Use plain InkStroke gestures with an ID, width and solid hex color directly under Root')
    const { id, commands } = s
    const original = s.brush
    const { width } = original
    const color = s.paint.fill.value
    const spine = commandsToD(commands, (p) => p, 6)
    const cells = [undefined, ...profiles.keys()].map((name, j) => {
      const brush = name
        ? { type: 'ink' as const, brush: 'anime-ink' as const, width, profile: name }
        : original
      const recipe = resolveInk(brush, profiles)
      const pressure = pressureCurve(recipe)
      const source: Document = {
        size: doc.size,
        root: {
          kind: 'group',
          children: [{ kind: 'path', id, commands, brush, paint: { fill: { kind: 'hex', value: color } } }],
        },
        ...(brush.profile ? { brushes: [profiles.get(brush.profile)!] } : {}),
      }
      const expanded = expandBrushes(source)
      const shape = expanded.root.children[0]!
      if (shape.kind !== 'path') throw Error('Missing brush outline')
      const { svg, warnings } = compileToSvg(expanded)
      if (warnings.length) throw Error(warnings.join(' '))
      const samples = [
        ...new Set([...pressure.stops, ...Array.from({ length: 129 }, (_, k) => k / 128)]),
      ].sort((a, b) => a - b)
      const graph = samples.map((t) => [t, pressure.at(t)])
      const file = 'gesture-' + (i + 1) + '-brush-' + j
      return {
        file,
        name: name ?? 'Original',
        recipe,
        svg,
        xml: documentToXml(source),
        graph,
        outline: commandsToD(shape.commands, (p) => p, 6),
        bytes: Buffer.byteLength(svg),
        sha256: createHash('sha256').update(svg).digest('hex'),
        paths: svg.split('<path ').length - 1,
        contours: shape.commands.filter((c) => c.op === 'M').length,
      }
    })
    return { id, color, width, spine, cells }
  })
}

export function brushSheetCommand(args: string[], flags: Record<string, string>) {
  if (args.length !== 2 || !flags.out)
    throw Error('Use illustration brush-sheet gestures.xml --out directory')
  const dir = resolve(flags.out)
  const sheet = brushSheet(readFileSync(args[1]!, 'utf8'))
  const report = sheet.map(({ id, cells }) => ({
    id,
    cells: cells.map(({ file, name, bytes, paths, contours, sha256 }) => ({
      file,
      name,
      bytes,
      paths,
      contours,
      sha256,
    })),
  }))
  const template = readFileSync(new URL('./brush-sheet.html', import.meta.url), 'utf8')
  const payload = JSON.stringify(sheet).replaceAll('<', '\\u003c')
  const files = new Map([
    ['index.html', template.replace('/*SHEET_DATA*/', () => payload)],
    ['sheet.json', JSON.stringify(report, null, 2)],
  ])
  for (const { cells } of sheet)
    for (const c of cells) {
      files.set(c.file + '.svg', c.svg)
      files.set(c.file + '.xml', c.xml)
    }
  mkdirSync(dir, { recursive: true })
  for (const file of files.keys())
    if (existsSync(join(dir, file))) throw Error('Choose a fresh brush sheet folder')
  for (const [file, data] of files) writeFileSync(join(dir, file), data, { flag: 'wx' })
  console.log(JSON.stringify({ directory: dir, gestures: sheet.length, variants: sheet[0]!.cells.length }))
}
