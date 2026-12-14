import { actingRequest } from '../characters/performance'
import { continuityRequest, sequenceSchema } from '../film/continuity/schema'
import { join } from 'node:path'
import { AssetCatalog } from '../project/catalog'
import { catalogAction, searchQuery } from '../project/schema'
import {
  importReference,
  referenceSchema,
  referenceOptions,
} from '../characters/reference'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { previewRequest } from '../compile/preview'
import type { ProjectStore } from '../project/store'
import { bakeReach, inspectReach } from '../motion/ik'
import {
  learnAction,
  retargetAction,
  characterSchema,
  recipeSchema,
} from '../characters/actions'
import { holdAction, continuityReport } from '../film/revisions'
import { compileMotion } from '../motion/core'
import { projects } from '../project/schema'
import { editSchema, hash, revisionSchema, swimRequest, secondaryRequest } from '../project/schema'

const text = (data: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(data) }],
})
// Bind a server to one initialized directory. Tool inputs never select filesystem paths.
export function projectServer(store: ProjectStore) {
  const server = new McpServer({ name: 'svg-agent', version: '1.0.0' })
  const revision = hash.optional()
  const catalog = new AssetCatalog(join(store.dir, 'catalog'))
  server.registerTool(
    'catalog.search',
    { description: 'Find approved versions and exact pins in this project catalog.', inputSchema: searchQuery.shape },
    async (query) => text(catalog.search(query)),
  )
  server.registerTool(
    'catalog.stage',
    { description: 'Stage a placement, upgrade or detach. Inspect comparison and scene.preview before revision.commit.', inputSchema: { request: catalogAction } },
    async ({request}) => text(store.stageAsset(request, catalog)),
  )
  server.registerTool(
    'project.open',
    {
      description:
        'Get the current revision, artwork IDs, fills and motion digests.',
    },
    async () => text(store.inspect()),
  )
  server.registerTool(
    'scene.inspect',
    { inputSchema: { revision } },
    async (a) => text(store.inspect(a.revision)),
  )
  server.registerTool(
    'scene.capabilities',
    { description: 'Inspect eligible targets, limits and backend availability for scene.revise.', inputSchema: { revision, asset: z.string().optional() } },
    async a => text(await store.editOptions(a.asset, a.revision)),
  )
  server.registerTool(
    'motion.secondary',
    { description: 'Stage editable swing or articulated wing tracks from a secondary plan. Inspect warnings and preview motion before revision.commit.', inputSchema: secondaryRequest.shape },
    async a => text(store.stageSecondary(a)),
  )
  server.registerTool(
    'motion.swim',
    { description: 'Stage a named spine recipe, revise its stroke or correct a local interval. Inspect the returned revision before revision.commit.', inputSchema: swimRequest.shape },
    async a => text(store.stageSwim(a)),
  )
  server.registerTool(
    'scene.revise',
    { description: 'Stage a palette, gradient stop or ornament edit. Preview it before revision.commit.', inputSchema: revisionSchema.shape },
    async a => text(await store.stage(a)),
  )
  server.registerTool(
    'scene.patch',
    {
      description:
        'Stage a solid fill. Preview the returned revision before committing.',
      inputSchema: editSchema.shape,
    },
    async (a) => text(await store.stage(a)),
  )
  server.registerTool(
    'scene.preview',
    { inputSchema: { revision, asset: z.string().optional() } },
    async (a) => {
      const { bytes, ...report } = store.previewDetails(a.asset, a.revision)
      return {
        content: [
          { type: 'image' as const, mimeType: 'image/png', data: bytes.toString('base64') },
          { type: 'text' as const, text: JSON.stringify(report) },
        ],
      }
    },
  )
  server.registerTool(
    'revision.commit',
    { inputSchema: { revision: hash } },
    async (a) => text(store.commit(a.revision)),
  )
  for (const action of ['undo', 'redo'] as const) {
    server.registerTool(
      'revision.' + action,
      { inputSchema: { revision: hash } },
      async (a) => text(store.move(a.revision, action)),
    )
  }
  server.registerTool(
    'project.export',
    { inputSchema: { revision } },
    async (a) => text(store.export(a.revision)),
  )
  const selection = { revision, asset: z.string().default('main') }
  server.registerTool(
    'scene.measure',
    {
      inputSchema: {
        ...selection,
        target: z.string(),
        width: z.number().int().min(16).max(2048).default(512),
      },
    },
    async (a) => text(store.measure(a.target, a.asset, a.width, a.revision)),
  )
  const select = (r: string | undefined, key: string) => {
    const all = projects(store.export(r))
    if (!Object.hasOwn(all, key)) throw Error('Unknown asset ' + key)
    return all[key]!
  }
  server.registerTool(
    'motion.inspect',
    {
      description: 'Sample the current motion in seconds.',
      inputSchema: { ...selection, time: z.number().min(0) },
    },
    async (a) =>
      text(compileMotion(select(a.revision, a.asset).motion).sample(a.time)),
  )
  server.registerTool(
    'motion.learn',
    {
      description:
        'Normalize an edited reach into a reusable arm recipe. Check against the source rest project.',
      inputSchema: {
        ...selection,
        character: characterSchema,
        action: z.record(z.unknown()),
        limb: z.string().min(1),
        hand: z.string().min(1),
        prop: z.string().optional(),
        face: z.string().optional(),
      },
    },
    async (a) => {
      const recipe = learnAction(a.action, a.character, {
        limb: a.limb,
        hand: a.hand,
        prop: a.prop,
        face: a.face,
      })
      retargetAction(select(a.revision, a.asset), a.character, recipe)
      return text(recipe)
    },
  )
  server.registerTool(
    'motion.reference',
    {
      description:
        'Map authorized 2D landmarks to editable arm targets. Review gaps and candidate grips. Only settings.grip attaches a prop. Read only.',
      inputSchema: {
        ...selection,
        character: characterSchema,
        reference: referenceSchema,
        settings: referenceOptions.optional(),
      },
    },
    async (a) =>
      text(
        importReference(
          select(a.revision, a.asset),
          a.character,
          a.reference,
          a.settings,
        ),
      ),
  )
  server.registerTool(
    'motion.retarget',
    {
      description:
        'Map an arm action to a named character. Return editable targets, track IDs and diagnostics without changing the project.',
      inputSchema: {
        ...selection,
        character: characterSchema,
        recipe: recipeSchema,
      },
    },
    async (a) => {
      const { action, performance, report } = retargetAction(
        select(a.revision, a.asset),
        a.character,
        a.recipe,
      )
      return text({ action, performance, report })
    },
  )
  const film = (r?: string) => {
    const value = store.export(r)
    if (!('shots' in value)) throw Error('Select a film project')
    return value
  }
  server.registerTool(
    'film.preview',
    {
      description: 'Compare up to six frame alternatives against one film revision. Use null edits for the original and verify to compare against a clean render. Read-only.',
      inputSchema: {
        revision,
        width: z.number().int().min(16).max(1920).optional(),
        requests: z.array(previewRequest).min(1).max(6),
      },
    },
    async ({ revision: id, ...batch }) => {
      const { previewFrames } = await import('../film/preview')
      const content = []
      for await (const { bytes, ...report } of previewFrames(film(id), batch)) {
        content.push(
          { type: 'text' as const, text: JSON.stringify(report) },
          { type: 'image' as const, data: bytes.toString('base64'), mimeType: 'image/png' },
        )
      }
      return { content }
    },
  )
  server.registerTool(
    'film.acting.inspect',
    { description: 'Read shots, pose names, expressions and the editable acting sheet.', inputSchema: { revision } },
    async a => text(store.inspectActing(a.revision)),
  )
  server.registerTool(
    'film.acting.preview',
    {
      description: 'Stage the sheet with pose, expression, gaze and timing edits. Inspect frames with film.preview. If art is missing, no revision is staged.',
      inputSchema: { request: actingRequest },
    },
    async a => text(store.stageActing(a.request)),
  )
  server.registerTool(
    'film.acting.apply',
    { description: 'Publish the reviewed acting revision.', inputSchema: { revision: hash } },
    async a => text(store.applyActing(a.revision)),
  )
  server.registerTool(
    'film.continuity.inspect',
    {
      description: 'Check cut rules on a film revision. Omit sequence to use saved intent.',
      inputSchema: { revision, sequence: sequenceSchema.optional() },
    },
    async (a) => text(store.inspectContinuity(a.sequence, a.revision)),
  )
  server.registerTool(
    'film.continuity.preview',
    {
      description: 'Stage a weather repair, reset or handled cut move. Review the impact before applying.',
      inputSchema: { request: continuityRequest },
    },
    async ({ request }) => text(store.stageContinuity(request)),
  )
  server.registerTool(
    'film.continuity.apply',
    {
      description: 'Publish an approved continuity preview by revision hash.',
      inputSchema: { revision: hash },
    },
    async ({ revision }) => text(store.applyContinuity(revision)),
  )
  server.registerTool(
    'film.inspect',
    {
      description:
        'Inspect shared artwork and sample the last and first frame at each cut.',
      inputSchema: { revision },
    },
    async (a) => text(continuityReport(film(a.revision))),
  )
  server.registerTool(
    'film.hold',
    {
      description:
        'Return a separate film with one action held at a shot-local frame. Zero duration removes a hold.',
      inputSchema: {
        revision,
        shot: z.string().min(1),
        frame: z.number().int().nonnegative(),
        frames: z.number().int().nonnegative(),
      },
    },
    async (a) => text(holdAction(film(a.revision), a.shot, a.frame, a.frames)),
  )
  for (const command of ['solve', 'bake'] as const)
    server.registerTool(
      'motion.' + command,
      {
        description:
          'Check a two-bone reach action or return a separate v1 project with the baked tracks.',
        inputSchema: { ...selection, action: z.record(z.unknown()) },
      },
      async (a) => {
        const project = select(a.revision, a.asset)
        return text(
          command === 'solve'
            ? inspectReach(project, a.action).report
            : bakeReach(project, a.action),
        )
      },
    )
  return server
}
export async function serve(store: ProjectStore) {
  await projectServer(store).connect(new StdioServerTransport())
}
