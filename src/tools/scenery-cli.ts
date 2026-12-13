import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { compileToSvg } from '../compile/resolve'
import { applyPatch, type PatchOp } from '../ir/patch'
import { documentToXml, xmlToDocument } from '../ir/xml'
import { rasterizeDetailed } from '../raster/rasterize'

type Flags = Record<string, string>
function required(flags: Flags, key: string) {
  const value = flags[key]
  if (!value || value === 'true') throw Error('Missing --' + key)
  return value
}

function operation(action: string, flags: Flags): PatchOp[] {
  if (action === 'preview') return []
  if (action === 'edit') {
    const value = required(flags, 'fill')
    if (!/^#[0-9a-f]{6}$/i.test(value)) throw Error('Expected --fill "#rrggbb"')
    return [
      {
        op: 'restyle',
        id: required(flags, 'target'),
        paint: { fill: { kind: 'hex', value } },
      },
    ]
  }
  const layer = required(flags, 'layer')
  if (action === 'detach')
    return [{ op: action, layer, target: required(flags, 'target') }]
  if (action === 'freeze') return [{ op: action, layer }]
  const params: unknown = JSON.parse(flags.params ?? '{}')
  if (!params || typeof params !== 'object' || Array.isArray(params))
    throw Error('--params requires a JSON object')
  const changes: Record<string, unknown> = { ...params }
  for (const key of ['seed', 'density'])
    if (flags[key] != null) changes[key] = Number(required(flags, key))
  return [{ op: 'regenerate', layer, params: changes }]
}

export function sceneryCommand(args: string[], flags: Flags) {
  const [action, source] = args
  if (
    !action ||
    !source ||
    args.length !== 2 ||
    !['preview', 'regenerate', 'edit', 'detach', 'freeze'].includes(action)
  )
    throw Error(
      'scenery preview|regenerate|edit|detach|freeze <design.xml> --out <new-directory>',
    )
  const out = resolve(required(flags, 'out'))
  const start = performance.now()
  const input = xmlToDocument(readFileSync(source, 'utf8'))
  const result = applyPatch(input, operation(action, flags))
  if (result.errors.length) throw Error(result.errors.join('\n'))
  const xml = documentToXml(result.doc)
  // Render the persisted recipe so a reopened design matches this preview.
  const { svg, warnings } = compileToSvg(xmlToDocument(xml))
  const compileMs = Math.round(performance.now() - start)
  const { bytes: preview, ...render } = rasterizeDetailed(svg, { width: 900 })
  const { bytes: thumb, ...thumbnail } = rasterizeDetailed(svg, { width: 96 })
  const report = {
    action,
    compileMs,
    totalMs: Math.round(performance.now() - start),
    render,
    thumbnail,
    warnings,
  }
  mkdirSync(dirname(out), { recursive: true })
  mkdirSync(out)
  const json = JSON.stringify(report, null, 2) + '\n'
  for (const [file, content] of Object.entries({
    'design.xml': xml,
    'scene.svg': svg,
    'preview.png': preview,
    'thumb.png': thumb,
    'report.json': json,
  }))
    writeFileSync(join(out, file), content, { flag: 'wx' })
  console.log(json)
}
