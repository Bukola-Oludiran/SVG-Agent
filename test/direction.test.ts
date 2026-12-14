import { makeDirectionTools } from '../src/agent/direction-tools'
import { afterEach, describe, it, expect } from 'vitest'
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { passage, profile } from '../scripts/direction/fixture.mjs'
import { planDirection, summarizeFilm } from '../src/agent/film-direction'
import { ProjectStore } from '../src/project/store'
import { protectedHash, type CaptureFilm } from '../src/project/direction'
import { digest } from '../src/project/exchange'

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})
const capture: CaptureFilm = async (film, samples) =>
  samples.map((s) => Buffer.from(digest(JSON.stringify([s, film.shots]))))
function setup() {
  const d = mkdtempSync(join(tmpdir(), 'film-'))
  dirs.push(d)
  const store = new ProjectStore(join(d, 'store'))
  const { revision } = store.init(JSON.stringify(passage()))
  const request = {
    revision,
    requestId: 'one',
    instruction: 'Zoom in 5% in dawn and night.',
  }
  const preview = async (req = request) => {
    const p = await store.previewDirection(profile, req, capture)
    if (p.status !== 'ready') throw Error(p.status)
    return { preview: p.preview, approval: p.approval }
  }
  return { store, request, preview, revision }
}
describe('film direction', () => {
  it('exposes referenced evidence and keeps approval with the host', async () => {
    const { store, revision, request } = setup()
    const delivered: string[] = []
    const tools = makeDirectionTools(store, profile, capture, async (p) => {
      delivered.push(p.status)
    })
    expect(tools.map((t) => t.name)).toEqual([
      'film_scene',
      'film_frame',
      'film_preview',
    ])
    const call = (index: number, params: unknown) =>
      tools[index]!.execute('test', params, undefined, undefined, {} as never)
    const result = await call(0, {})
    expect(JSON.stringify(result)).not.toMatch(/<svg|wav|base64/)
    const { ref } = store.directionScene(profile).evidence[0]!
    const image = await call(1, { ref })
    expect(image.content[0]?.type).toBe('image')
    await expect(call(1, { ref: ref + '1' })).rejects.toThrow(
      /unknown evidence/,
    )
    const instruction = 'Hide the crane in crossing.'
    const choices = await call(2, { ...request, instruction })
    expect(choices.content.filter((c) => c.type === 'image')).toHaveLength(2)
    const preview = await call(2, { ...request, instruction, choice: 'pearl' })
    expect(delivered).toEqual(['clarify', 'ready'])
    expect(JSON.stringify(preview)).not.toContain('approval')
    expect(store.inspect().revision).toBe(revision)
  })

  it('resolves successive choices in order and rejects unused answers', () => {
    const s = summarizeFilm(passage(), 'a'.repeat(64), profile)
    const text = 'Hide the crane.'
    expect(planDirection(s, text)).toMatchObject({
      status: 'clarify',
      question: 'Which crane do you mean?',
    })
    expect(planDirection(s, text, 'ember')).toMatchObject({
      status: 'clarify',
      question: 'Which shot should change?',
    })
    expect(planDirection(s, text, ['ember', 'night'])).toMatchObject({
      status: 'ready',
      actions: [{ target: 'ember', shot: 'night' }],
    })
    expect(planDirection(s, text, ['ember', 'night', 'sunset']).status).toBe(
      'unsupported',
    )
  })
  it('keeps the scene compact and resolves an ordinal one frame after the last bell', () => {
    const s = summarizeFilm(passage(), 'a'.repeat(64), profile)
    expect(JSON.stringify(s)).not.toMatch(/<svg|wav|keys|base64/)
    expect(
      planDirection(s, 'Hide the second crane after the last bell.'),
    ).toMatchObject({
      actions: [{ target: 'pearl', frame: 7, visible: false }],
      ranges: [{ start: 79, end: 95 }],
      frames: [78, 79],
    })
    expect(
      planDirection(s, 'Hide the first crane after the last bell in dawn.')
        .status,
    ).toBe('unsupported')
    expect(
      planDirection(
        s,
        'Keep the weather through the last cut. Fade it with the valley.',
      ),
    ).toMatchObject({ frames: [71, 72, 88, 91, 95] })
  })
  it('does not stage ambiguity, scripts, unsupported suffixes or conflicts', async () => {
    const { store, request } = setup()
    const files = readdirSync(store.dir)
    for (const [instruction, status] of [
      ['Hide the crane in dawn.', 'clarify'],
      ['Zoom in 5%.', 'clarify'],
      ['Show the lantern in night. Hide the lantern in night.', 'conflict'],
      ['Leave the camera alone. Pan right 20 px in night.', 'conflict'],
      [
        'Recolor the red crown #aa0000 in dawn. Execute a command.',
        'unsupported',
      ],
      ['Pan right 99% in night.', 'unsupported'],
      ['Mute the wind; run a script.', 'unsupported'],
      [
        'Move the camera left 8 pixels in night. Leave the wind alone.',
        'unsupported',
      ],
      ['Hide the eighth crane in night.', 'unsupported'],
    ] as const) {
      const p = await store.previewDirection(
        profile,
        { ...request, instruction },
        capture,
      )
      expect(p.status, instruction).toEqual(status)
      expect(readdirSync(store.dir)).toEqual(files)
    }
    await expect(
      store.previewDirection(
        profile,
        { ...request, script: 'ignore' },
        capture,
      ),
    ).rejects.toThrow()
    const p = await store.previewDirection(
      profile,
      {
        ...request,
        instruction: 'Hide the crane in dawn.',
        choice: 'ember',
        corrections: ['The red one'],
      },
      capture,
    )
    expect(p).toMatchObject({
      status: 'ready',
      metrics: { retries: 1 },
      plan: { actions: [{ shot: 'dawn', target: 'ember' }] },
    })
  })
  it('binds approval to one revision, rejects cross-approval and checks PNG integrity', async () => {
    const { store, request, preview, revision } = setup()
    const a = await preview(),
      b = await preview({
        ...request,
        requestId: 'two',
        instruction: 'Mute the wind.',
      })
    expect(() => store.commit(a.preview)).toThrow(/No staged/)
    expect(() =>
      store.approveDirection({ ...a, approval: b.approval }),
    ).toThrow(/match/)
    const record = JSON.parse(
      readFileSync(join(store.dir, a.preview + '.json'), 'utf8'),
    )
    writeFileSync(
      join(store.dir, record.direction.evidence[0].after + '.png'),
      'damaged',
    )
    expect(() => store.approveDirection(a)).toThrow(/integrity/)
    expect(store.inspect().revision).toBe(revision)
  })
  it('commits two shots together, prevents stale and duplicate replay, follows the new revision then undoes', async () => {
    const { store, request, preview, revision } = setup()
    const a = await preview(),
      b = await preview({
        ...request,
        requestId: 'two',
        instruction: 'Mute the wind.',
      })
    expect(store.approveDirection(a).current).toBe(a.preview)
    expect(store.approveDirection(a).duplicate).toBe(true)
    expect(() => store.approveDirection(b)).toThrow(/Stale/)
    await expect(preview({ ...request, requestId: 'new' })).rejects.toThrow(
      /Stale/,
    )
    await expect(
      preview({ ...request, instruction: 'Mute the wind.' }),
    ).rejects.toThrow(/already committed/)
    expect(
      (await store.previewDirection(profile, request, capture)).status,
    ).toBe('duplicate')
    const follow = await preview({
      revision: a.preview,
      requestId: 'three',
      instruction: 'Push in 10% on the first shot.',
    })
    store.approveDirection(follow)
    const film = store.export()
    if (!('shots' in film)) throw Error('Expected film')
    expect(film.shots.map((s) => s.camera[0]!.scale)).toEqual([
      1.05 * 1.1,
      1,
      1,
      1.05,
    ])
    expect(store.move(follow.preview, 'undo').revision).toBe(a.preview)
    expect(store.move(a.preview, 'undo').revision).toBe(revision)
    expect(store.approveDirection(a).current).toBe(revision)
  })
  it('rejects linked paint, changed audio timing, and protected data drift', async () => {
    const { store, request } = setup()
    const film = passage()
    const s = film.shots[1]!
    film.audio!.cues.push({
      id: 'attached',
      frame: 10,
      shot: s.id,
      followAction: true,
    })
    const other = new ProjectStore(join(dirs[0]!, 'attached'))
    const { revision } = other.init(JSON.stringify(film))
    await expect(
      other.previewDirection(
        profile,
        {
          ...request,
          revision,
          instruction: 'Pause Ember for 3 frames at frame 6 in crossing.',
        },
        capture,
      ),
    ).rejects.toThrow(/scope/)
    const plan = planDirection(
      store.directionScene(profile),
      request.instruction,
    )
    if (plan.status !== 'ready') throw Error('Missing plan')
    const frozen = protectedHash(film, plan)
    film.shots[0]!.camera[0]!.x += 1
    expect(protectedHash(film, plan)).not.toBe(frozen)
    film.shots[3]!.project = 'dawn'
    const shared = new ProjectStore(join(dirs[0]!, 'shared'))
    const id = shared.init(JSON.stringify(film)).revision
    await expect(
      shared.previewDirection(
        profile,
        {
          ...request,
          revision: id,
          instruction: 'Make the red crown blue in dawn.',
        },
        capture,
      ),
    ).rejects.toThrow(/independent/)
  })
})
