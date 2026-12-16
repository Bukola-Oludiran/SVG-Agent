import { describe, it, expect } from 'vitest'
import {
  inspectMotion,
  undoInspection,
  verdict,
} from '../src/characters/motion-inspection'
import { fixture } from './motion-fixture'
describe('combined drawing review', () => {
  it('chains two private edits and reverses them without changing shared film data', () => {
    const { source, recipe } = fixture()
    const s = inspectMotion(source, recipe)
    expect(s.film.projects.one).toEqual(source.projects.one)
    expect(undoInspection(s.film, s.undo)).toEqual(source)
    expect(() =>
      undoInspection({ ...s.film, title: 'a later save' }, s.undo),
    ).toThrow(/changed/)
    expect(() =>
      undoInspection(s.film, { ...s.undo, joints: s.undo.faces }),
    ).toThrow(/changed/)
  })
  it('rejects a missing transfer, reversed ownership or unreviewed shot', () => {
    const { source, recipe, handoff, patch } = fixture()
    for (const h of [
      { release: 7 },
      { catch: 4 },
      { receiver: handoff.sender },
      { shot: 'missing' },
    ])
      expect(() =>
        inspectMotion(source, { ...recipe, handoff: { ...handoff, ...h } }),
      ).toThrow()
    patch.shots = ['other']
    expect(() => inspectMotion(source, recipe)).toThrow(/same shot/)
  })
  const study = 'f'.repeat(64),
    review = 'a'.repeat(64)
  const accept = { connection: 'accept', acting: 'accept', drawing: 'accept' }
  const revise = { ...accept, connection: 'rework' }
  const key = { study, review, first: 'after' }
  const ballot = { version: 1, review, takes: [accept, revise], notes: '' }
  it('maps both blind orders and blocks a failed or disputed take', () => {
    expect(verdict(study, true, true, key, ballot).ready).toBe(true)
    expect(
      verdict(
        study,
        true,
        true,
        { ...key, first: 'before' },
        { ...ballot, takes: [revise, accept] },
      ).ready,
    ).toBe(true)
    expect(verdict(study, false, true, key, ballot).ready).toBe(false)
    expect(
      verdict(study, true, true, key, { ...ballot, takes: [accept, accept] })
        .ready,
    ).toBe(false)
    for (const axis of ['acting', 'drawing', 'connection'])
      expect(
        verdict(study, true, true, key, {
          ...ballot,
          takes: [{ ...accept, [axis]: 'unsure' }, revise],
        }).ready,
      ).toBe(false)
  })
  it('refuses missing votes and ballots for different sessions', () => {
    expect(() =>
      verdict(study, true, true, key, { ...ballot, takes: [] }),
    ).toThrow()
    expect(() =>
      verdict(study, true, true, key, { ...ballot, review: study }),
    ).toThrow(/match/)
  })
})
