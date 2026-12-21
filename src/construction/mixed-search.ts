import {trainedSearch,type SearchPolicy} from './search-policy'
// Extended lesson corpus. The earlier foundation benchmark has its own learned policy.
export const mixedSearch:SearchPolicy={...trainedSearch,terminology:'studio',hints:'soft',focus:'procedures'}
