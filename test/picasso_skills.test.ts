import { describe, expect, it } from 'vitest'
import { SkillRegistry, compilePicassoSkills, cubismSkill, picassoSkillRegistry } from '../src/skills'

describe('Picasso skill system', () => {
  it('ships three distinct style grammars', () => {
    expect(picassoSkillRegistry.list('style').map((skill) => skill.id)).toEqual(['pop-art', 'cubism', 'vector-graffiti'])
  })

  it('compiles procedural guidance with bounded intensity and provenance', () => {
    const compiled = compilePicassoSkills({ style: 'cubism', intensity: 4 })
    expect(compiled.intensity).toBe(1)
    expect(compiled.prompt).toContain('CONSTRUCTION PROCEDURE')
    expect(compiled.prompt).toContain('Do not apply arbitrary polygon noise')
    expect(compiled.prompt).toContain('do not implement intensity as opacity')
    expect(compiled.provenance.skills).toEqual([{ id: 'cubism', version: '1.0.0', kind: 'style' }])
  })

  it('rejects duplicate and malformed skill ids', () => {
    expect(() => new SkillRegistry([cubismSkill, cubismSkill])).toThrow(/Duplicate/)
    expect(() => new SkillRegistry([{ ...cubismSkill, id: 'Bad Id' }])).toThrow(/hyphen-case/)
  })

  it('rejects unknown skills', () => {
    expect(() => compilePicassoSkills({ style: 'watercolor' })).toThrow(/Unknown skill/)
  })
})
