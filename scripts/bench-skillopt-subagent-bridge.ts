import {
  createSkillOptSubagentJob,
  prepareSkillOptBlindEvidence,
  recordSkillOptAdjudication,
  recordSkillOptBlindReport,
} from '../src/agent/skillopt-subagent-bridge'

function option(name: string, required = true): string {
  const prefix = `--${name}=`
  const value = process.argv.slice(2).find((item) => item.startsWith(prefix))?.slice(prefix.length) ?? ''
  if (required && !value) throw new Error(`--${name} is required`)
  return value
}

const action = option('action')
const jobDirectory = option('job-directory')
let state
if (action === 'create') {
  state = createSkillOptSubagentJob({
    jobDirectory,
    sourceCandidateDirectory: option('source-candidate'),
    skillPath: option('skill'),
    taskId: option('task-id'),
    taskDescription: option('task-description'),
  })
} else if (action === 'prepare-evidence') {
  state = prepareSkillOptBlindEvidence(jobDirectory)
} else if (action === 'record-viewer') {
  state = recordSkillOptBlindReport(jobDirectory, option('report'))
} else if (action === 'record-adjudication') {
  state = recordSkillOptAdjudication(jobDirectory, option('adjudication'))
} else {
  throw new Error(`Unknown action "${action}".`)
}
console.log(JSON.stringify(state, null, 2))
