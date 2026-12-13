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
const required = [
  'open_file',
  'inspect_document',
  'render_preview',
  'export',
  'set_paint',
]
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
    let cursor: string | undefined
    let pages = 0
    do {
      if (++pages > 64) throw Error('Unexpected tool catalog pagination')
      const response = await client.listTools({ cursor }, { timeout })
      for (const tool of response.tools) {
        if (
          tool.name === 'set_paint' &&
          (!tool.inputSchema.properties?.ids ||
            !tool.inputSchema.properties?.fill)
        )
          throw Error('Incompatible VectorCraft set_paint schema')
      }
      names.push(...response.tools.map((t) => t.name))
      cursor = response.nextCursor
      if (names.length > 4096) throw Error('Unexpected tool catalog size')
    } while (cursor)
    for (const name of required)
      if (!names.includes(name)) throw Error('Missing VectorCraft tool ' + name)
    return await fn(client, dir, version, names)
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

export const capabilities = () =>
  session(async (_c, _d, version, tools) => ({ version, tools }))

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
  return session(async (client, dir, version) => {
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
      if (response.warnings?.length)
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
    const id = uniquePath(
      await call('inspect_document', { depth: 24 }),
      edit.target,
    )
    const before = readFileSync(path('before.svg'), 'utf8')
    verifyExchange(source, before, applyFill(before, edit), edit)
    await call('set_paint', { ids: [id], fill: edit.fill.toLowerCase() })
    await call('export', {
      format: 'vectorcraft',
      path: path('edited.vectorcraft'),
    })
    await call('open_file', { path: path('edited.vectorcraft') })
    await call('export', { format: 'svg', path: path('after.svg') })
    const sourceSvg = verifyExchange(
      source,
      before,
      readFileSync(path('after.svg'), 'utf8'),
      edit,
    )
    await call('render_preview', { max_side: 640 })
    return {
      sourceSvg,
      version,
      master: readFileSync(path('edited.vectorcraft')),
      preview: readFileSync(path('preview.png')),
    }
  })
}
