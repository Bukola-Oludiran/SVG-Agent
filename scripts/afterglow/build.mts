import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { horizon, village, dyes, roofArt } from './port'
import { action } from './score'
import { lights } from './light'
import { cat, ink, faces } from './cast'

const fx = lights()
const plan = { ...action, faces, props: fx.props }
const art = `<svg xmlns="http://www.w3.org/2000/svg">
<defs>${ink}${dyes}</defs>
${horizon()}${village()}${roofArt(plan.surfaces)}
${cat}${fx.svg}
</svg>`
const dest = process.argv[2]
if (!dest) throw Error('Pass a new directory for the two source files')
mkdirSync(dest)
writeFileSync(join(dest, 'course.json'), JSON.stringify(plan, null, 2))
writeFileSync(join(dest, 'art.svg'), art)
