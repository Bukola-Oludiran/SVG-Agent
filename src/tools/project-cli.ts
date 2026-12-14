import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { AssetCatalog } from '../project/catalog'
import { ProjectStore } from '../project/store'

export async function projectCommand(
  args: string[],
  flags: Record<string, string>,
) {
  const [command, dir, input] = args
  if (command === 'doctor') {
    const { capabilities } = await import('../backends/vectorcraft/client')
    console.log(JSON.stringify(await capabilities()))
    return
  }
  if (!dir)
    throw Error(
      'project <register|search|instance|pack|init|inspect|capabilities|swim|secondary|revise|measure|paint|preview|commit|undo|redo|export|master|solve|bake|learn|reference|retarget|mcp> DIR [INPUT]',
    )
  const store = new ProjectStore(resolve(dir))
  const required = (v: string | undefined, name: string) => {
    if (!v || v === 'true') throw Error('Missing ' + name)
    return v
  }
  const out = (data: string | Uint8Array) => {
    const path = required(flags.out, '--out')
    writeFileSync(path, data, { flag: 'wx' })
    return { path }
  }
  const run = async () => {
    const catalog = new AssetCatalog(flags.catalog ?? resolve(dir, 'catalog'))
    switch (command) {
      case 'register':
        return catalog.register(JSON.parse(readFileSync(required(input, 'entry JSON'), 'utf8')))
      case 'search':
        return catalog.search({
          role: flags.role, style: flags.style, kind: flags.kind,
          tags: flags.tags?.split(','), controls: flags.controls?.split(','),
        })
      case 'instance':
        return store.stageAsset(JSON.parse(readFileSync(required(input, 'action JSON'), 'utf8')), catalog)
      case 'pack':
        return store.pack(required(flags.out, '--out'),flags.revision)
      case 'init':
        return store.init(
          readFileSync(required(input, 'input SVG or project JSON'), 'utf8'),
        )
      case 'inspect':
        return store.inspect(flags.revision)
      case 'measure':
        return store.measure(
          required(flags.target, '--target'),
          flags.asset,
          Number(flags.width ?? 512),
          flags.revision,
        )
      case 'capabilities':
        return store.editOptions(flags.asset, flags.revision)
      case 'secondary':
        return store.stageSecondary({
          plan: JSON.parse(readFileSync(required(input, 'secondary plan JSON'), 'utf8')),
          asset: flags.asset,
          revision: flags.revision,
          requestId: flags['request-id'],
        })
      case 'swim':
        return store.stageSwim({
          plan: JSON.parse(readFileSync(required(input, 'swim plan JSON'), 'utf8')),
          asset: flags.asset,
          mode: required(flags.mode,'--mode'),
          revision: flags.revision,
          requestId: flags['request-id'],
        })
      case 'revise':
        return store.stage({
          operation: JSON.parse(readFileSync(required(input, 'operation JSON'), 'utf8')),
          asset: flags.asset,
          backend: flags.backend,
          revision: flags.revision,
          requestId: flags['request-id'],
        })
      case 'paint':
        return store.stage({
          target: flags.target,
          fill: flags.fill,
          asset: flags.asset,
          backend: flags.backend,
          revision: flags.revision,
          requestId: flags['request-id'],
        })
      case 'commit':
        return store.commit(required(flags.revision, '--revision'))
      case 'undo':
      case 'redo':
        return store.move(required(flags.revision, '--revision'), command)
      case 'export':
        return out(JSON.stringify(store.export(flags.revision), null, 2))
      case 'preview': {
        const { bytes, ...report } = store.previewDetails(flags.asset, flags.revision)
        return { ...out(bytes), ...report }
      }
      case 'master':
        return out(store.master(flags.asset, flags.revision))
      case 'learn': {
        const { learnAction, retargetAction } =
          await import('../characters/actions')
        const { projects } = await import('../project/schema')
        const all = projects(store.export(flags.revision))
        const key = flags.asset ?? 'main'
        if (!Object.hasOwn(all, key)) throw Error('Unknown asset ' + key)
        const profile = JSON.parse(
          readFileSync(required(flags.character, '--character'), 'utf8'),
        )
        const action = JSON.parse(
          readFileSync(required(input, 'action JSON'), 'utf8'),
        )
        const recipe = learnAction(action, profile, {
          limb: required(flags.limb, '--limb'),
          hand: required(flags.hand, '--hand'),
          prop: flags.prop,
          face: flags.face,
        })
        retargetAction(all[key]!, profile, recipe)
        return out(JSON.stringify(recipe, null, 2))
      }
      case 'reference':
      case 'retarget':
      case 'solve':
      case 'bake': {
        const { bakeReach, inspectReach } = await import('../motion/ik')
        const { projects } = await import('../project/schema')
        const all = projects(store.export(flags.revision)),
          key = flags.asset ?? 'main'
        if (!Object.hasOwn(all, key)) throw Error('Unknown asset ' + key)
        const action = JSON.parse(
          readFileSync(required(input, 'action JSON'), 'utf8'),
        )
        if (command === 'retarget' || command === 'reference') {
          const { retargetAction } = await import('../characters/actions')
          const profile = JSON.parse(
            readFileSync(required(flags.character, '--character'), 'utf8'),
          )
          if (command === 'reference') {
            const { importReference } = await import('../characters/reference')
            const settings = flags.settings
              ? JSON.parse(readFileSync(flags.settings, 'utf8'))
              : {}
            const result = importReference(all[key]!, profile, action, settings)
            return {
              ...out(JSON.stringify(result.action, null, 2)),
              review: result.review,
              report: result.report,
            }
          }
          const result = retargetAction(all[key]!, profile, action)
          const file = out(JSON.stringify(result.action, null, 2))
          return {
            ...file,
            report: result.report,
            performance: result.performance,
          }
        }
        if (command === 'solve') return inspectReach(all[key]!, action).report
        const result = bakeReach(all[key]!, action)
        out(JSON.stringify(result.project, null, 2))
        return result.report
      }
      case 'mcp': {
        store.inspect()
        const { serve } = await import('./server')
        return serve(store)
      }
      default:
        throw Error('Unknown project subcommand')
    }
  }
  const result = await run()
  if (result !== undefined) console.log(JSON.stringify(result))
}
