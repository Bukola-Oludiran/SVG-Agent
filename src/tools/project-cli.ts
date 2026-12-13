import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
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
      'project <init|inspect|measure|paint|preview|commit|undo|redo|export|master|solve|bake|mcp> DIR [INPUT]',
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
    switch (command) {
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
      case 'preview':
        return out(store.preview(flags.asset, flags.revision))
      case 'master':
        return out(store.master(flags.asset, flags.revision))
      case 'solve':
      case 'bake': {
        const { bakeReach } = await import('../motion/ik')
        const { projects } = await import('../project/schema')
        const all = projects(store.export(flags.revision)),
          key = flags.asset ?? 'main'
        if (!Object.hasOwn(all, key)) throw Error('Unknown asset ' + key)
        const action = JSON.parse(
          readFileSync(required(input, 'action JSON'), 'utf8'),
        )
        const result = bakeReach(
          all[key]!,
          command === 'solve' ? { ...action, required: false } : action,
        )
        if (command === 'bake') out(JSON.stringify(result.project, null, 2))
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
