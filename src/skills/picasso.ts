import { SkillRegistry } from './registry'
import type { AuthoringSkill, CompiledSkillSelection, SkillSelection } from './types'

export const popArtSkill: AuthoringSkill = {
  id: 'pop-art', version: '1.0.0', kind: 'style', name: 'Pop Art',
  description: 'Construct bold, print-derived editorial illustration with decisive hierarchy.',
  grammar: ['Use large isolated silhouettes and heavy contour hierarchy.', 'Build color from a restricted, high-contrast ink/paper/accent relationship.', 'Treat halftones and registration offsets as structural fields, not decoration.'],
  construction: ['Reduce the subject to one dominant action or expression.', 'Separate contour, flat color, halftone shadow, and impact devices into editable groups.', 'Frame the focal subject with a panel crop, burst, caption, or diagonal action field.'],
  techniques: ['halftone fields', 'heavy contours', 'print-registration offsets', 'impact bursts', 'panel crops'],
  constraints: ['Do not substitute bright colors for graphic hierarchy.', 'Do not cover every region with halftones.', 'Keep small details subordinate to the focal silhouette.'],
  critic: ['Does the image read immediately at thumbnail size?', 'Are halftones describing form or emphasis?', 'Is there one dominant graphic action?'],
  parameters: { intensity: { description: 'From restrained editorial treatment to forceful print abstraction.', min: 0, max: 1, default: 0.65 } },
}

export const cubismSkill: AuthoringSkill = {
  id: 'cubism', version: '1.0.0', kind: 'style', name: 'Cubism',
  description: 'Reconstruct subjects as meaningful planes that reconcile multiple viewpoints.',
  grammar: ['Fragment semantic volumes into interlocking planes.', 'Use overlap and value shifts to preserve figure-ground tension.', 'Allow selected features to appear from different viewpoints while retaining identity.'],
  construction: ['Identify the subject landmarks that must remain recognizable.', 'Build major volume planes before facial, mechanical, or surface detail.', 'Reconnect fragmented landmarks through repeated angles, contours, and palette roles.'],
  techniques: ['planar decomposition', 'viewpoint shifts', 'geometric overlap', 'palette compression', 'contour recurrence'],
  constraints: ['Do not apply arbitrary polygon noise.', 'Do not fragment every region equally.', 'Preserve enough semantic landmarks for the requested intensity.'],
  critic: ['Do the planes explain the subject rather than obscure it?', 'Are viewpoint shifts deliberate and locally coherent?', 'Does the subject remain recognizable at the requested intensity?'],
  parameters: { intensity: { description: 'From legible planar stylization to strong multi-view fragmentation.', min: 0, max: 1, default: 0.55 } },
}

export const graffitiSkill: AuthoringSkill = {
  id: 'vector-graffiti', version: '1.0.0', kind: 'style', name: 'Vector Graffiti',
  description: 'Construct lettering and subjects with graffiti-native anatomy and layer hierarchy.',
  grammar: ['Establish a readable skeleton before exaggerating letter or subject anatomy.', 'Layer fill, keyline, outer outline, shadow, highlights, and flourishes explicitly.', 'Use overlaps and directional rhythm to bind the composition into one gesture.'],
  construction: ['Choose tag, throw-up, block, or wildstyle grammar deliberately.', 'Build the main silhouette and counters before arrows, drips, highlights, or texture.', 'Group outline levels and environmental accents as independently editable layers.'],
  techniques: ['multi-level outlines', 'inline highlights', 'cast shadows', 'arrows and extensions', 'controlled drips'],
  constraints: ['Do not use generic urban texture as a substitute for lettering anatomy.', 'Never sacrifice all counters and word readability without an explicit high-intensity request.', 'Keep flourishes subordinate to the primary gesture.'],
  critic: ['Is the underlying structure intentional?', 'Do outline levels remain distinct at output size?', 'Does the composition carry directional flow rather than decorative clutter?'],
  parameters: {
    intensity: { description: 'From clean mural lettering to dense wildstyle construction.', min: 0, max: 1, default: 0.6 },
    subgrammar: { description: 'tag, throw-up, block, or wildstyle.', default: 'block' },
  },
}

export const picassoSkillRegistry = new SkillRegistry([popArtSkill, cubismSkill, graffitiSkill])

function section(label: string, items: readonly string[]): string {
  return `${label}:\n${items.map((item) => `- ${item}`).join('\n')}`
}

export function compilePicassoSkills(selection: SkillSelection, registry = picassoSkillRegistry): CompiledSkillSelection {
  const ids = [selection.subject, selection.style, selection.composition].filter((id): id is string => Boolean(id))
  const skills = ids.map((id) => registry.get(id))
  const style = skills.find((skill) => skill.kind === 'style')
  if (!style) throw new Error('A Picasso style skill is required')
  if (style.id !== selection.style) throw new Error(`Skill "${selection.style}" is not a style skill`)

  const defaultIntensity = style.parameters?.intensity?.default
  const intensity = Math.min(1, Math.max(0, selection.intensity ?? (typeof defaultIntensity === 'number' ? defaultIntensity : 0.5)))
  const parameters = Object.freeze({ ...(selection.parameters ?? {}), intensity })
  const prompt = skills.map((skill) => [
    `## ${skill.name} (${skill.kind} skill ${skill.version})`,
    skill.description,
    section('VISUAL GRAMMAR', skill.grammar),
    section('CONSTRUCTION PROCEDURE', skill.construction),
    section('AVAILABLE TECHNIQUES', skill.techniques),
    section('CONSTRAINTS', skill.constraints),
    section('CRITIC RUBRIC', skill.critic),
  ].join('\n\n')).join('\n\n') + `\n\nINTENSITY: ${intensity.toFixed(2)}. Change decomposition and construction strength accordingly; do not implement intensity as opacity.`

  return {
    skills, intensity, parameters, prompt,
    provenance: { skills: skills.map(({ id, version, kind }) => ({ id, version, kind })), intensity, parameters },
  }
}

