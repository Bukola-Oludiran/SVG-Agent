export type SearchPolicy = {
  terminology: 'basic' | 'studio'
  hints: 'none' | 'soft' | 'full'
  focus: 'names' | 'tags' | 'procedures' | 'repairs'
  spans: 'off' | 'pairs' | 'phrases'
  coverage: 'normal' | 'strong' | 'equal'
}
export const originalSearch: SearchPolicy = {
  terminology: 'basic',
  hints: 'none',
  focus: 'names',
  spans: 'off',
  coverage: 'normal',
}
// Deterministic SkillOpt winner. See examples/construction/training/methods.
export const trainedSearch: SearchPolicy = { ...originalSearch, hints: 'full' }
