import {
  defineTool,
  type ToolDefinition,
} from '@earendil-works/pi-coding-agent'
import { Type } from 'typebox'
import type { ProjectStore } from '../project/store'
import type { CaptureFilm } from '../project/direction'

type Preview = Awaited<ReturnType<ProjectStore['previewDirection']>>
// The host owns storage, rendering and delivery of the approval page. No paths,
// source payloads, executable code or publication tools enter the agent context.
export function makeDirectionTools(
  store: ProjectStore,
  profile: unknown,
  capture: CaptureFilm,
  review: (preview: Preview) => Promise<void>,
): ToolDefinition[] {
  const summarize = defineTool({
    name: 'film_scene',
    label: 'Film scene',
    description:
      'Read the current film revision, inclusive shot ranges, cue frames, semantic targets and available operations.',
    parameters: Type.Object({}, { additionalProperties: false }),
    async execute() {
      const scene = store.directionScene(profile)
      return {
        content: [{ type: 'text', text: JSON.stringify(scene) }],
        details: { revision: scene.revision },
      }
    },
  })
  const name = Type.String({ minLength: 1, maxLength: 128 })
  const preview = defineTool({
    name: 'film_preview',
    label: 'Preview a direction',
    description:
      'Preview the full artist instruction against film_scene. Ask the exact question on ambiguity. Only pass choice after the artist selects an ID. For multiple questions, pass IDs in answer order. The artist approves separately.',
    parameters: Type.Object(
      {
        revision: Type.String({ pattern: '^[a-f0-9]{64}$' }),
        requestId: name,
        instruction: Type.String({ minLength: 1, maxLength: 800 }),
        choice: Type.Optional(
          Type.Union([name, Type.Array(name, { minItems: 1, maxItems: 12 })]),
        ),
        corrections: Type.Optional(
          Type.Array(Type.String({ maxLength: 800 }), { maxItems: 8 }),
        ),
      },
      { additionalProperties: false },
    ),
    async execute(_id, args) {
      const result = await store.previewDirection(profile, args, capture)
      await review(result)
      const report =
        result.status === 'ready'
          ? {
              preview: result.preview,
              plan: result.plan,
              checks: result.checks,
              evidence: result.evidence,
            }
          : result.status === 'clarify'
            ? { question: result.question, choices: result.choices }
            : result
      const images = result.status === 'clarify' ? result.images : []
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify({ status: result.status, ...report }),
          },
          ...images.map((b) => ({
            type: 'image' as const,
            mimeType: 'image/png',
            data: b.toString('base64'),
          })),
        ],
        details: { status: result.status },
      }
    },
  })
  const evidence = defineTool({
    name: 'film_frame',
    label: 'Read film evidence',
    description:
      'Read one film_scene evidence reference as a PNG. No source or audio leaves the host.',
    parameters: Type.Object(
      { ref: Type.String({ pattern: '^[a-f0-9]{64}#frame=[0-9]{1,9}$' }) },
      { additionalProperties: false },
    ),
    async execute(_id, { ref }) {
      const scene = store.directionScene(profile)
      const item = scene.evidence.find((e) => e.ref === ref)
      if (!item) throw Error('Stale or unknown evidence reference')
      const film = store.export(scene.revision)
      if (!('shots' in film)) throw Error('Expected film')
      const [image] = await capture(film, [item])
      return {
        content: [
          {
            type: 'image' as const,
            mimeType: 'image/png',
            data: image!.toString('base64'),
          },
        ],
        details: item,
      }
    },
  })
  return [summarize, evidence, preview]
}
