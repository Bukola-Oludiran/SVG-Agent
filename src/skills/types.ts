export type SkillKind = 'subject' | 'style' | 'composition'

export interface SkillParameter {
  description: string
  min?: number
  max?: number
  default?: number | string | boolean
}

/** A versioned authoring grammar. Skills guide construction, not just surface styling. */
export interface AuthoringSkill {
  id: string
  version: string
  kind: SkillKind
  name: string
  description: string
  grammar: readonly string[]
  construction: readonly string[]
  techniques: readonly string[]
  constraints: readonly string[]
  critic: readonly string[]
  parameters?: Readonly<Record<string, SkillParameter>>
  compatibleWith?: readonly string[]
}

export interface SkillSelection {
  subject?: string
  style: string
  composition?: string
  intensity?: number
  parameters?: Readonly<Record<string, number | string | boolean>>
}

export interface CompiledSkillSelection {
  skills: readonly AuthoringSkill[]
  intensity: number
  parameters: Readonly<Record<string, number | string | boolean>>
  prompt: string
  provenance: {
    skills: readonly { id: string; version: string; kind: SkillKind }[]
    intensity: number
    parameters: Readonly<Record<string, number | string | boolean>>
  }
}

