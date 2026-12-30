/** No held-out vertices enter this process. */
import {readFileSync} from 'node:fs'
import {fitNeckMeasurements} from '../../../src/construction/life/neck-bind.ts'
const cards=JSON.parse(readFileSync(0,'utf8')) as number[][]
process.stdout.write(JSON.stringify(cards.map(fitNeckMeasurements)))
