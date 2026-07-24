import type { AuthoringSkill, SkillKind } from './types'

export class SkillRegistry {
  readonly #skills = new Map<string, AuthoringSkill>()

  constructor(skills: readonly AuthoringSkill[] = []) {
    for (const skill of skills) this.register(skill)
  }

  register(skill: AuthoringSkill): this {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(skill.id)) {
      throw new Error(`Invalid skill id "${skill.id}"; use lowercase hyphen-case`)
    }
    if (this.#skills.has(skill.id)) throw new Error(`Duplicate skill id "${skill.id}"`)
    this.#skills.set(skill.id, Object.freeze({ ...skill }))
    return this
  }

  get(id: string): AuthoringSkill {
    const skill = this.#skills.get(id)
    if (!skill) throw new Error(`Unknown skill "${id}"`)
    return skill
  }

  list(kind?: SkillKind): AuthoringSkill[] {
    return [...this.#skills.values()].filter((skill) => !kind || skill.kind === kind)
  }
}

