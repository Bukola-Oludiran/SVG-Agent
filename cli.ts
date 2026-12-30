#!/usr/bin/env -S npx tsx
// svg-agent CLI.
//   svg-agent agent    "<brief>" [--out dir]      (the dedicated agent on pi-coding-agent)
//   svg-agent generate "<brief>" [--rounds N] [--image sketch.png] [--out dir]   (legacy fixed pipeline)
//   svg-agent render <ir.json> [--out file.svg]   (deterministic; no API key)

import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { SvgAgent } from './src/engine'
import { hasApiKey } from './src/llm/client'
import { validateDocument } from './src/ir/schema'
import { fitToFrame } from './src/design/critique'
import type { BenchArtFamilyId, BenchAssetRole } from './src/skills'

function parseFlags(args: string[]): { positional: string[]; flags: Record<string, string> } {
  const positional: string[] = []
  const flags: Record<string, string> = {}
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = args[i + 1]
      if (next && !next.startsWith('--')) {
        flags[key] = next
        i++
      } else {
        flags[key] = 'true'
      }
    } else {
      positional.push(a)
    }
  }
  return { positional, flags }
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2)
  if (cmd === 'storage') {
    if (rest[0] === 'produce') {
      const {produce} = await import('./examples/life/return/compact.mts')
      return produce(rest.slice(1))
    }
    if (rest[0] === 'recover') {
      const {recoveryCommand} = await import('./src/film/storage/recover.ts')
      return recoveryCommand(rest.slice(1))
    }
    const {storageCommand} = await import('./src/film/storage/cli.ts')
    try {
      await storageCommand(rest)
    } catch (error) {
      if (error instanceof Error && /readonly database/i.test(error.message)) {
        console.error('If a save stopped, keep the journal beside the catalog and use storage recover FILE --out NEW_DIR.')
      }
      throw error
    }
    if (!rest.length || rest[0] === 'help' || rest.includes('--help')) {
      const {instructions} = await import('./examples/life/return/compact.mts')
      const {usage} = await import('./src/film/storage/recover.ts')
      console.log(instructions, '\n' + usage)
    }
    return
  }
  const { positional, flags } = parseFlags(rest)
  if (cmd === 'construct') {
    const { constructionCommand } = await import('./src/tools/construction-cli')
    return constructionCommand(positional, flags)
  }
  if (cmd === 'illustration') {
    const { illustrationCommand } = await import('./src/tools/illustration-cli')
    return illustrationCommand(positional, flags)
  }
  if (cmd === 'scenery') {
    const { sceneryCommand } = await import('./src/tools/scenery-cli')
    return sceneryCommand(positional, flags)
  }
  if (cmd === 'project') {
    const {projectCommand} = await import('./src/tools/project-cli')
    return projectCommand(positional,flags)
  }
  const agent = new SvgAgent()

  if (cmd === 'generate') {
    const brief = positional.join(' ').trim()
    if (!brief) {
      console.error('usage: svg-agent generate "<brief>" [--rounds N] [--out dir]')
      process.exit(1)
    }
    if (!hasApiKey()) {
      console.error(
        'ANTHROPIC_API_KEY is not set. Copy .env.example to .env.local and add your key.',
      )
      process.exit(2)
    }
    const outDir = resolve(process.cwd(), flags.out ?? 'dist')
    mkdirSync(outDir, { recursive: true })

    // Optional reference sketch (sketch → logo): load + base64-encode, infer the media type from the ext.
    const MEDIA: Record<string, 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif'> = {
      png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
    }
    let refImage: { base64: string; mediaType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif' } | undefined
    if (flags.image && flags.image !== 'true') {
      const ext = flags.image.split('.').pop()?.toLowerCase() ?? ''
      const mediaType = MEDIA[ext]
      if (!mediaType) {
        console.error(`--image must be .png/.jpg/.webp/.gif (got .${ext}); convert HEIC first`)
        process.exit(1)
      }
      refImage = { base64: readFileSync(resolve(process.cwd(), flags.image)).toString('base64'), mediaType }
    }

    const result = await agent.generate(brief, {
      rounds: flags.rounds ? Number(flags.rounds) : undefined,
      refImage,
      // Checkpoint ir.json + logo.svg into outDir as soon as compose succeeds, so a parent timeout that
      // kills this process still leaves a salvageable asset (the caller reads them before giving up).
      checkpointDir: outDir,
      onLog: (m) => console.error(`· ${m}`),
    })

    // Deterministic finalize: reframe so the mark fills the canvas with even margin (fast GLM models
    // rarely nail scale). Opt out with --no-fit.
    const fit = (s: string): string => (flags['no-fit'] ? s : fitToFrame(s))
    writeFileSync(resolve(outDir, 'logo.svg'), fit(result.svg))
    writeFileSync(resolve(outDir, 'ir.json'), JSON.stringify(result.ir, null, 2))
    writeFileSync(
      resolve(outDir, 'critique.json'),
      JSON.stringify({ spec: result.spec, bestScore: result.bestScore, log: result.critiqueLog }, null, 2),
    )
    for (const v of result.variations) {
      writeFileSync(resolve(outDir, `logo.${v.name}.svg`), fit(v.svg))
    }
    console.error(`\n✓ best score ${result.bestScore} over ${result.rounds} round(s)`)
    console.error(`  wrote ${outDir}/logo.svg (+ ${result.variations.length} variations, ir.json, critique.json)`)
    return
  }

  if (cmd === 'agent') {
    const brief = positional.join(' ').trim()
    if (!brief) {
      console.error('usage: svg-agent agent "<brief>" [--mode logo|illustration|design] [--art-family id] [--art-register id] [--asset-role role] [--out dir]')
      process.exit(1)
    }
    if (!hasApiKey()) {
      console.error('No LLM backend configured. Set ANTHROPIC_API_KEY, or LLM_BACKEND=pi + NVIDIA_API_KEY in .env.local.')
      process.exit(2)
    }
    // Lazy-import the dedicated-agent harness (pulls pi-coding-agent) so the deterministic
    // `render` path stays light and keyless.
    const { runAgent } = await import('./src/agent/run')
    const { documentToXml } = await import('./src/ir/xml')

    // 'illustration' = skeuomorphic Picasso agent; 'design' = design-vocabulary agent; default 'logo'.
    const mode = flags.mode === 'illustration' ? ('illustration' as const) : flags.mode === 'design' ? ('design' as const) : ('logo' as const)
    const outDir = resolve(process.cwd(), flags.out ?? (mode === 'illustration' ? 'dist-illustration' : mode === 'design' ? 'dist-design' : 'dist-agent'))
    mkdirSync(outDir, { recursive: true })

    const INTERESTING = new Set(['agent_start', 'turn_start', 'tool_execution_start', 'tool_execution_end', 'auto_retry_start', 'agent_end'])
    const result = await runAgent(brief, {
      mode,
      artStyle: mode === 'illustration' && (flags['art-family'] || flags['art-register']) ? {
        familyId: flags['art-family'] as BenchArtFamilyId | undefined,
        registerId: flags['art-register'],
      } : undefined,
      assetRole: mode === 'illustration' && flags['asset-role']
        ? flags['asset-role'] as BenchAssetRole
        : undefined,
      onEvent: (ev) => {
        if (!INTERESTING.has(ev.type)) return // skip streaming-token spam
        const e = ev as Record<string, unknown>
        const name = typeof e.toolName === 'string' ? ` ${e.toolName}` : typeof e.name === 'string' ? ` ${e.name}` : ''
        console.error(`· ${ev.type}${name}`)
      },
    })

    const draft = !result.finalized || result.budgetAborted || !result.rendered ||
      (mode === 'illustration' && !result.compositionApproved)
    if (result.ir) {
      writeFileSync(resolve(outDir, 'ir.json'), JSON.stringify(result.ir, null, 2))
      writeFileSync(resolve(outDir, 'design.xml'), documentToXml(result.ir))
    }
    if (result.svg) writeFileSync(resolve(outDir, 'logo.svg'), result.svg)
    if (result.artStyle) writeFileSync(resolve(outDir, 'art-style.json'), JSON.stringify(result.artStyle, null, 2))
    if (result.compositionPlan) {
      writeFileSync(resolve(outDir, 'composition.json'), JSON.stringify(result.compositionPlan, null, 2))
    }
    writeFileSync(
      resolve(outDir, 'run.json'),
      JSON.stringify({
        schemaVersion: 1,
        briefSha256: createHash('sha256').update(brief).digest('hex'),
        model: result.model,
        authored: result.authored,
        rendered: result.rendered,
        finalized: result.finalized,
        status: !result.svg ? 'empty' : draft ? 'draft' : 'finalized',
        compositionInspections: result.compositionInspections,
        compositionApproved: result.compositionApproved,
        usage: result.usage,
        budgetAborted: result.budgetAborted,
      }, null, 2),
    )
    for (const v of result.variations ?? []) writeFileSync(resolve(outDir, `logo.${v.name}.svg`), v.svg)

    console.error(`\n${draft ? "Draft" : "✓"} agent (${result.model}) — authored×${result.authored}, rendered×${result.rendered}, finalized=${result.finalized}`)
    console.error(`  wrote ${outDir}/ (logo.svg, design.xml, ir.json, art-style.json, run.json${result.variations?.length ? `, +${result.variations.length} variations` : ''})`)
    if (draft) process.exitCode = 3
    return
  }

  if (cmd === 'render') {
    const file = positional[0]
    if (!file) {
      console.error('usage: svg-agent render <ir.json> [--out file.svg]')
      process.exit(1)
    }
    const data = JSON.parse(readFileSync(resolve(process.cwd(), file), 'utf8'))
    const v = validateDocument(data)
    if (!v.ok || !v.doc) {
      console.error('invalid IR:', v.error)
      process.exit(1)
    }
    const { svg, warnings } = agent.compile(v.doc)
    // Match the generate path: reframe the mark to fill the canvas (opt out with --no-fit). This is the
    // path ASA's per-variant recolor uses, so the hosted fan-out logos get the same framing.
    const finalSvg = flags['no-fit'] ? agent.optimize(svg) : fitToFrame(agent.optimize(svg))
    const out = flags.out ? resolve(process.cwd(), flags.out) : null
    if (out) {
      writeFileSync(out, finalSvg)
      console.error(`wrote ${out}`)
    } else {
      process.stdout.write(finalSvg)
    }
    if (warnings.length) console.error('warnings:', warnings.join('; '))
    return
  }

  console.error('commands: storage (compact takes), construct (drawing systems), illustration (review static SVG), scenery (editable landscapes), project (editable artwork), agent (dedicated agent), generate (legacy pipeline), render (deterministic)')
  process.exit(1)
}

main().catch((e) => {
  console.error('error:', e instanceof Error ? e.message : e)
  process.exit(1)
})
