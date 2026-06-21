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
            return json(res, 400, { error: 'no model API key set — add one to .env.local at the project root.' })
          }
          const { brief, rounds, mode } = JSON.parse((await readBody(req)) || '{}')
          if (!brief || typeof brief !== 'string') return json(res, 400, { error: 'missing brief' })

          // 'illustration' / 'agent' drive the dedicated agent harness (the author_design → render →
          // finalize loop that produced dist-illustration) — far richer (materials + lighting) but
          // slower (many LLM turns). 'fast' is the legacy plan→compose→critique pipeline.
          if (mode === 'illustration' || mode === 'agent') {
            const { runAgent } = await import('../src/agent/run')
            const logs: string[] = []
            // Capture the LAST backend/model error (e.g. a 429 rate-limit) so a failed run reports
            // its REAL cause instead of the misleading "no usable design". The agent harness retries
            // model errors internally (auto_retry) and then ends with an empty assistant message —
            // which otherwise looks identical to "the model chose not to author anything".
            let backendError: string | undefined
            const INTERESTING = new Set(['agent_start', 'turn_start', 'tool_execution_start', 'tool_execution_end', 'auto_retry_start', 'agent_end'])
            const result = await runAgent(brief, {
              mode: mode === 'illustration' ? 'illustration' : 'logo',
              onEvent: (ev) => {
                const e = ev as Record<string, unknown>
                const m = e.message as Record<string, unknown> | undefined
                if (m && m.stopReason === 'error' && typeof m.errorMessage === 'string') backendError = m.errorMessage
                if (typeof e.errorMessage === 'string') backendError = e.errorMessage
                if (!INTERESTING.has(ev.type)) return
                const name = typeof e.toolName === 'string' ? ` ${e.toolName}` : typeof e.name === 'string' ? ` ${e.name}` : ''
                logs.push(`${ev.type}${name}`)
              },
            })
            // Guard the "blank white" failure: if the agent never authored a real mark, return a
            // clear error instead of an empty canvas the browser renders as blank.
            const svg = result.svg ?? ''
            if (!/<(path|circle|rect|ellipse|polygon|polyline|line|text)\b/i.test(svg)) {
              if (backendError) {
                const rateLimited = /\b429\b|too many requests|rate.?limit/i.test(backendError)
                return json(res, rateLimited ? 429 : 502, {
                  error: rateLimited
                    ? `Model backend rate-limited (${backendError}). Kimi runs on NVIDIA NIM, which throttles requests — wait ~30–60s and Generate again. This is a backend quota limit, not a design failure.`
                    : `Model backend error: ${backendError}`,
                  logs,
                })
              }
              return json(res, 502, { error: `the agent produced no usable design (authored×${result.authored}). Try again, or use a different mode.`, logs })
            }
            return json(res, 200, {
              svg,
              variations: (result.variations ?? []).map((v) => ({ name: v.name, svg: v.svg })),
              headline: `${result.model} · ${mode} · authored×${result.authored} rendered×${result.rendered}${result.finalized ? ' · finalized' : ' · auto-finalized'}`,
              logs,
            })
          }

          const logs: string[] = []
          const result = await agent.generate(brief, {
            rounds: rounds ? Number(rounds) : undefined,
            onLog: (m) => logs.push(m),
          })
          return json(res, 200, {
            svg: result.svg,
            variations: result.variations.map((v) => ({ name: v.name, svg: v.svg })),
            headline: `${result.spec.concept} · best score ${result.bestScore}/100`,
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
