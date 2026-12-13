import { tested } from './tested'
import { canonicalJsonSha256 } from '../../agent/canonical-json'
import { digest, isolateArtwork } from '../../project/exchange'
import {
  applyOperation,
  verifyOperation,
  stopColors,
  targets,
  type Operation,
} from '../../project/revision'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  realpathSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'
import {
  applyFill,
  verifyExchange,
  type PaintChange,
} from '../../project/exchange'

const timeout = 15000
export const limits = {
  palette: '1–32 distinct shapes with explicit solid fills',
  gradient: 'One opaque stop on an unshared linear gradient with 2–16 stops',
  path: 'One vertex, ±16 document units per axis, three decimals, untransformed convex M/L/Z ornament with 3–32 vertices and no rig',
}
type Fingerprints = Record<string, string>
export function compatibility(
  version: string,
  tools: Fingerprints,
  commands: Fingerprints,
) {
  const match = (k: keyof typeof tested.tools) => tools[k] === tested.tools[k]
  const base =
    version === tested.version &&
    match('open_file') &&
    match('inspect_document') &&
    match('export') &&
    match('render_preview')
  const run = base && match('list_commands') && match('run_command')
  const command = (k: keyof typeof tested.commands) =>
    commands[k] === tested.commands[k]
  return {
    palette: base && match('set_paint'),
    gradient: run && command('paint.editGradient'),
    path: run && command('select.anchors') && command('path.moveAnchors'),
  }
}
type Support = ReturnType<typeof compatibility>
export function requireSupport(support: Support, kind: Operation['kind']) {
  if (!support[kind])
    throw Error(
      'Unsupported VectorCraft ' +
        kind +
        ' operation. Check CLI version and tool schemas',
    )
}
const versionOf = (binary: string) =>
  execFileSync(binary, ['--version'], {
    encoding: 'utf8',
    timeout: 5000,
  }).trim()
export const binaryPath = () => process.env.VECTORCRAFT_CLI || 'vectorcraft-cli'

async function session<T>(
  fn: (
    client: Client,
    dir: string,
    version: string,
    tools: string[],
    support: Support,
  ) => Promise<T>,
) {
  const binary = binaryPath(),
    version = versionOf(binary)
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'svg-agent-art-')))
  const client = new Client({ name: 'svg-agent', version: '1.0.0' })
  const transport = new StdioClientTransport({
    command: binary,
    args: [
      'mcp',
      '--headless',
      '--automation-read-root',
      dir,
      '--automation-write-root',
      dir,
    ],
    stderr: 'pipe',
    cwd: dir,
  })
  let log = ''
  transport.stderr?.on('data', (chunk) => {
    log = (log + chunk).slice(-1024)
  })
  try {
    await client.connect(transport, { timeout })
    const names: string[] = []
    const schemas: Fingerprints = Object.create(null)
    const commands: Fingerprints = Object.create(null)
    let cursor: string | undefined
    let pages = 0
    do {
      if (++pages > 64) throw Error('Unexpected tool catalog pagination')
      const response = await client.listTools({ cursor }, { timeout })
      for (const tool of response.tools) {
        if (schemas[tool.name])
          throw Error('Duplicate VectorCraft tool ' + tool.name)
        schemas[tool.name] = canonicalJsonSha256(tool.inputSchema)
      }
      names.push(...response.tools.map((t) => t.name))
      cursor = response.nextCursor
      if (names.length > 4096) throw Error('Unexpected tool catalog size')
    } while (cursor)
    if (
      version === tested.version &&
      schemas.list_commands === tested.tools.list_commands &&
      schemas.run_command === tested.tools.run_command
    ) {
      for (const id of Object.keys(tested.commands)) {
        const result = await client.callTool(
          { name: 'list_commands', arguments: { filter: id } },
          undefined,
          { timeout },
        )
        if (result.isError) continue
        const items = z
          .array(z.object({ type: z.string(), text: z.string().optional() }))
          .parse(result.content)
        const raw = items.find((i) => i.type === 'text')?.text
        const doc = z
          .object({
            commands: z.array(
              z.object({ id: z.string(), params: z.string().optional() }),
            ),
          })
          .safeParse(result.structuredContent ?? (raw ? JSON.parse(raw) : {}))
        const exact = doc.success
          ? doc.data.commands.filter((v) => v.id === id)
          : []
        if (exact.length === 1 && exact[0]!.params)
          commands[id] = digest(exact[0]!.params!)
      }
    }
    return await fn(
      client,
      dir,
      version,
      names,
      compatibility(version, schemas, commands),
    )
  } catch (error) {
    throw Error(
      'VectorCraft session failed: ' + String(error) + ' ' + log.trim(),
      { cause: error },
    )
  } finally {
    try {
      await client.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
}

export async function capabilities() {
  try {
    return await session(async (_c, _d, version, tools, support) => ({
      version,
      tools,
      support,
      limits,
      testedVersion: tested.version,
    }))
  } catch (error) {
    return {
      version: null,
      tools: [],
      support: { palette: false, gradient: false, path: false },
      limits,
      testedVersion: tested.version,
      error: String(error),
    }
  }
}

interface Layer {
  name?: string
  id: number
  kind: string
  children?: Layer[]
}
const layer: z.ZodType<Layer> = z.lazy(() =>
  z.object({
    id: z.number(),
    kind: z.string(),
    name: z.string().optional(),
    children: z.array(layer).optional(),
  }),
)
export function uniquePath(doc: unknown, name: string) {
  const { layers } = z.object({ layers: z.array(layer) }).parse(doc)
  const collect = (items: Layer[]): Layer[] =>
    items.flatMap((n) => [n, ...collect(n.children ?? [])])
  const matches = collect(layers).filter(
    (n) => n.name === name && n.kind === 'Path',
  )
  if (matches.length !== 1)
    throw Error('Expected exactly one VectorCraft path named ' + name)
  return matches[0]!.id
}

export async function recolor(
  source: string,
  edit: PaintChange,
  master?: Uint8Array,
) {
  applyFill(source, edit)
  return exchange(source, { kind: 'palette', changes: [edit] }, master, edit)
}

export function revise(source: string, op: Operation) {
  applyOperation(source, op)
  return exchange(isolateArtwork(source, targets(op)), op)
}

async function exchange(
  source: string,
  op: Operation,
  master?: Uint8Array,
  legacy?: PaintChange,
) {
  return session(async (client, dir, version, _names, support) => {
    requireSupport(support, op.kind)
    const path = (name: string) => join(dir, name)
    const call = async (name: string, args: Record<string, unknown>) => {
      const result = await client.callTool(
        { name, arguments: args },
        undefined,
        { timeout },
      )
      const content = z
        .array(
          z.object({
            type: z.string(),
            text: z.string().optional(),
            data: z.string().optional(),
          }),
        )
        .parse(result.content)
      const text = content.find((c) => c.type === 'text')?.text
      if (result.isError) throw Error(name + ' failed: ' + text?.slice(0, 400))
      if (name === 'render_preview') {
        const png = content.find((c) => c.type === 'image')?.data
        if (!png) throw Error('No preview returned')
        writeFileSync(path('preview.png'), Buffer.from(png, 'base64'))
        return
      }
      const response =
        result.structuredContent ?? (text ? JSON.parse(text) : {})
      if (response?.warnings?.length)
        throw Error(
          'Unresolved conversion warnings: ' +
            JSON.stringify(response.warnings),
        )
      return response
    }
    const input = master ? 'input.vectorcraft' : 'input.svg'
    writeFileSync(path(input), master ?? source)
    await call('open_file', { path: path(input) })
    await call('export', { format: 'svg', path: path('before.svg') })
    const document = await call('inspect_document', { depth: 128 })
    const before = readFileSync(path('before.svg'), 'utf8')
    const ids = new Map(
      targets(op).map((target) => [target, uniquePath(document, target)]),
    )
    if (new Set(ids.values()).size !== ids.size)
      throw Error('Ambiguous VectorCraft IDs')
    const run = (command: string, params: Record<string, unknown>) =>
      call('run_command', { command, params })
    if (legacy)
      verifyExchange(source, before, applyFill(before, legacy), legacy)
    if (op.kind === 'palette') {
      const groups = new Map<string, number[]>()
      for (const { target, fill } of op.changes) {
        const key = fill.toLowerCase()
        groups.set(key, [...(groups.get(key) ?? []), ids.get(target)!])
      }
      for (const [fill, group] of groups)
        await call('set_paint', { ids: group, fill })
    } else if (op.kind === 'gradient') {
      const stops = stopColors(applyOperation(before, op), op.target)
      await run('paint.editGradient', {
        ids: [ids.get(op.target)],
        stops,
        stroke: false,
      })
    } else {
      await run('select.anchors', {
        id: ids.get(op.target),
        anchors: [[0, op.index]],
        mode: 'set',
      })
      await run('path.moveAnchors', { dx: op.dx, dy: op.dy })
    }
    await call('export', {
      format: 'vectorcraft',
      path: path('edited.vectorcraft'),
    })
    await call('open_file', { path: path('edited.vectorcraft') })
    await call('export', { format: 'svg', path: path('after.svg') })
    const after = readFileSync(path('after.svg'), 'utf8')
    const sourceSvg = legacy
      ? verifyExchange(source, before, after, legacy)
      : verifyOperation(source, before, after, op)
    await call('render_preview', { max_side: 640 })
    return {
      sourceSvg,
      version,
      master: readFileSync(path('edited.vectorcraft')),
      preview: readFileSync(path('preview.png')),
    }
  })
}
