import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { study } from './skill-scene.mts'

// Stdin only. No browser, output directory, score or submission receipt.
const cases = JSON.parse(readFileSync(0, 'utf8'))
for (const { task, edit, ensemble } of cases) {
  try {
    study(task, edit, ensemble)
  } catch (error) {
    const details =
      error instanceof z.ZodError
        ? error.issues
            .map((issue) => [issue.path.join('.'), issue.message].join(': '))
            .join('; ')
        : String(error)
    console.log(JSON.stringify({ id: task.id, details }))
    process.exitCode = 1
    break
  }
}
