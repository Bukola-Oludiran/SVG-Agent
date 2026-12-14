import { readFileSync } from 'node:fs'
import { z } from 'zod'
const [key, ...files] = process.argv.slice(2)
if (!key) throw Error('Supply private.json followed by coded ballots')
const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'))
const digest = z.string().regex(/^[a-f0-9]{64}$/)
const action = z.enum(['follow', 'flee', 'wave', 'wake'])
const clips = z
  .array(
    z.object({ code: z.string(), video: digest, action, kind: z.string() }),
  )
  .length(12)
  .parse(read(key))
if (
  new Set(clips.map((c) => c.code)).size !== 12 ||
  new Set(clips.map((c) => JSON.stringify([c.kind, c.action]))).size !== 12 ||
  new Set(clips.map((c) => c.kind)).size !== 3
)
  throw Error('Expected a full 3 by 4 study')
const ballot = z
  .object({
    version: z.literal(1),
    viewer: z.string().regex(/^[a-f0-9]{32}$/),
    responses: z
      .array(
        z
          .object({
            code: z.string(),
            video: digest,
            recognition: z.number().min(0).max(6).nullable(),
            description: z.string().trim().min(1),
            defects: z.string(),
            approval: z.enum(['Yes', 'No', 'Unsure']),
            codedAction: z.union([action, z.literal('unclear')]),
          })
          .strict(),
      )
      .length(12),
  })
  .strict()
const ballots = files.map((f) => ballot.parse(read(f)))
if (new Set(ballots.map((b) => b.viewer)).size !== files.length)
  throw Error('Duplicate viewer')
const results = clips.map(({ code, action, kind, video }) => {
  const responses = ballots.map((b) => {
    const matches = b.responses.filter(
      (r) => r.code === code && r.video === video,
    )
    if (matches.length !== 1)
      throw Error('Missing, duplicated or mismatched clip ' + code)
    return matches[0]!
  })
  const correct = responses.filter((r) => r.codedAction === action).length
  return {
    code,
    kind,
    action,
    correct,
    responses,
    majority: correct > ballots.length / 2,
  }
})
const count = results.filter((r) => r.majority).length
console.log(
  JSON.stringify(
    {
      viewers: ballots.length,
      minimum: 3,
      recognized: count,
      target: 10,
      status:
        ballots.length < 3
          ? 'pending'
          : count >= 10
            ? 'threshold met'
            : 'revise',
      results,
    },
    null,
    2,
  ),
)
