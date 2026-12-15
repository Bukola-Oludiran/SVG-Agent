import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LayerSession, layerInput } from '../illustration/layers'
import { compareSelection, renderPreview } from '../project/measure'
import { publishManifest, underProjectLock } from '../project/store'
import { inspectSvg } from '../project/artwork'
import { revise } from '../backends/vectorcraft/client'
import type { StudioProject } from '../motion/core'

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const print = (data: unknown) => console.log(JSON.stringify(data, null, 2))
function svg(project: StudioProject) {
  if (project.asset.kind !== 'svg') throw Error('Expected SVG project')
  return project.asset.source
}

export async function layersCommand([action, dir, file]: string[], flags: Record<string, string>) {
  if (!dir) throw Error('illustration layers init|inspect|stage|commit|undo|redo|export DIR [FILE]')
  const open = () => LayerSession.reopen(read(join(dir, 'layers.json')))
  const save = (session: LayerSession) => {
    publishManifest(dir, 'layers.json', session.save())
    print(session.inspect())
  }
  if (action === 'init' && file) {
    const data = layerInput(readFileSync(file, 'utf8'))
    const session =
      (data as { format?: string })?.format === 'svg-agent-layers-v1'
        ? LayerSession.reopen(data)
        : new LayerSession(data, flags.asset, Number(flags.fps ?? 24))
    mkdirSync(dir)
    return save(session)
  }
  if (action === 'inspect') return print(open().inspect())
  if (action === 'export' && flags.out) {
    const s = open()
    writeFileSync(
      flags.out,
      flags.out.endsWith('.svg') ? svg(s.project()) : JSON.stringify(s.export(), null, 2),
      { flag: 'wx' },
    )
    return
  }
  const rev = flags.revision
  if (!rev || !/^[0-9a-f]{64}$/.test(rev))
    throw Error('Supply --revision with the current hash or staged token')
  if (action === 'stage' && file) {
    const s = open(),
      stage = s.stage(rev, read(file), flags.exchange ? readFileSync(flags.exchange, 'utf8') : undefined)
    const before = svg(s.project()),
      after = svg(stage.project)
    const { parent, revision, operations, impact, snapshots, sourceHash } = stage
    const pixels = impact.affected.length ? compareSelection(before, after, impact.affected, true) : null
    if (pixels?.protectedChanges)
      throw Error('Pixels changed outside the selection. Check shared dependencies.')
    const backend = flags.backend ?? 'native'
    if (!['native', 'vectorcraft'].includes(backend)) throw Error('Unknown backend')
    const out = mkdtempSync(join(dir, 'preview-'))
    let version: string | undefined
    if (backend === 'vectorcraft') {
      const op = operations[0]
      if (operations.length !== 1 || op?.kind !== 'fill')
        throw Error('VectorCraft exchange supports one solid fill. Rebind geometry separately.')
      const { target, fill } = op
      const result = await revise(before, { kind: 'palette', changes: [{ target, fill }] }).catch((e) => {
        throw Error(String(e) + '. Rebind externally changed geometry before importing.')
      })
      const paint = (source: string) =>
        inspectSvg(source).byId.get(target)?.getAttribute('fill')?.toLowerCase()
      if (paint(result.sourceSvg) !== fill.toLowerCase() || paint(after) !== paint(result.sourceSvg))
        throw Error('Color exchange mismatch')
      version = result.version
      writeFileSync(join(out, 'edited.vectorcraft'), result.master)
      writeFileSync(join(out, 'vectorcraft.png'), result.preview)
    }
    writeFileSync(join(out, 'before.png'), renderPreview(svg(s.project(true))))
    writeFileSync(join(out, 'after.png'), renderPreview(svg(stage.preview)))
    const report = { parent, revision, operations, impact, sourceHash, pixels, backend, version, out }
    publishManifest(out, 'review.json', { ...report, snapshots })
    publishManifest(dir, 'stage-' + revision + '.json', { parent, operations })
    return print(report)
  }
  if (!['commit', 'undo', 'redo'].includes(action ?? '')) throw Error('Invalid layer command or missing file')
  return underProjectLock(dir, () => {
    const s = open()
    if (action === 'commit') {
      const item = read(join(dir, 'stage-' + rev + '.json'))
      s.accept(item.parent, item.operations, rev)
    } else s.move(rev, action === 'undo' ? 'undo' : 'redo')
    save(s)
  })
}
