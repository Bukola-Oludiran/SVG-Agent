import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  buildBenchRegisterCanaryPlan,
  inspectBenchRegisterCanaryCandidate,
  type BenchRegisterCanaryCandidate,
} from '../src/skills'

function requiredOption(name: string): string {
  const prefix = `--${name}=`
  const value = process.argv.slice(2).find((item) => item.startsWith(prefix))?.slice(prefix.length)
  if (!value) throw new Error(`--${name} is required`)
  return value
}

const registerId = requiredOption('register')
const candidateDirectory = resolve(requiredOption('candidate-directory'))
const cell = buildBenchRegisterCanaryPlan().cells.find((candidate) => candidate.registerId === registerId)
if (!cell) throw new Error(`Unknown Bench canary register "${registerId}"`)
const directory = resolve(candidateDirectory, registerId)
const candidate: BenchRegisterCanaryCandidate = {
  svg: readFileSync(resolve(directory, 'logo.svg'), 'utf8'),
  commitment: JSON.parse(readFileSync(resolve(directory, 'art-style.json'), 'utf8')),
  run: JSON.parse(readFileSync(resolve(directory, 'run.json'), 'utf8')),
}
process.stdout.write(JSON.stringify(inspectBenchRegisterCanaryCandidate(cell, candidate)))
