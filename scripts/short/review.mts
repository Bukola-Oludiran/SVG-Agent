import { screen, collect } from './responses.mts'
import { compare } from './audit.mts'
import { block } from './boards.mts'
const [mode, input, output, invited] = process.argv.slice(2)
if (!input) throw Error('Expected an input path')
if (mode === 'boards') block(input)
else if (mode === 'audit') console.log(compare(input))
else if (mode === 'screen' && output) console.log(screen(input, output))
else if (mode === 'collect' && output)
  console.log(
    JSON.stringify(
      collect(input, output, invited === undefined ? null : Number(invited)),
      null,
      2,
    ),
  )
else throw Error('See docs/SHORT.md for commands')
