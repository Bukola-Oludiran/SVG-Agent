/** Each input is a list of numbers. Only the assessor sees the reference
 * meshes. Exercise the same quantized model and limits as the drawing tool. */
import {readFileSync} from 'node:fs'
import {fitMeasurements} from '../../../src/construction/life/bind.ts'

const cards=JSON.parse(readFileSync(0,'utf8')) as number[][]
const results=cards.map(card=>fitMeasurements(card))
process.stdout.write(JSON.stringify(results))
