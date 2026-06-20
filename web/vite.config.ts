import { defineConfig, type Connect } from 'vite'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { SvgAgent } from '../src/engine'
import { hasApiKey } from '../src/llm/client'

const here = dirname(fileURLToPath(import.meta.url))

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((res, rej) => {
    let data = ''
    req.on('data', (c) => (data += c))
    req.on('end', () => res(data))
    req.on('error', rej)
  })
}

function json(res: ServerResponse, code: number, body: unknown) {
  res.statusCode = code
  res.setHeader('content-type', 'application/json')
  res.end(JSON.stringify(body))
}

// Server-side API so the Anthropic key never reaches the browser. This middleware
// is also the prototype of the future tool:svg:generate daemon endpoint.
function apiPlugin() {
  const agent = new SvgAgent()
  return {
    name: 'svg-agent-api',
    configureServer(server: { middlewares: Connect.Server }) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        if (req.url !== '/api/generate' || req.method !== 'POST') return next()
        try {
          if (!hasApiKey()) {
            return json(res, 400, { error: 'ANTHROPIC_API_KEY not set — add it to .env.local at the project root.' })
          }
          const { brief, rounds } = JSON.parse((await readBody(req)) || '{}')
          if (!brief || typeof brief !== 'string') return json(res, 400, { error: 'missing brief' })
          const logs: string[] = []
          const result = await agent.generate(brief, {
            rounds: rounds ? Number(rounds) : undefined,
            onLog: (m) => logs.push(m),
          })
          return json(res, 200, {
            svg: result.svg,
            variations: result.variations.map((v) => ({ name: v.name, svg: v.svg })),
            critiqueLog: result.critiqueLog,
            bestScore: result.bestScore,
            spec: result.spec,
            logs,
          })
        } catch (e) {
          return json(res, 500, { error: e instanceof Error ? e.message : String(e) })
        }
      })
    },
  }
}

export default defineConfig({
  root: here,
  resolve: { alias: { '@': resolve(here, '../src') } },
  plugins: [apiPlugin()],
  server: { port: 5174 },
})
