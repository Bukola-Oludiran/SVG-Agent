import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
if (!dir) throw Error('Use correction-report.mts TRIAL_DIRECTORY [COMPARISON.mp4]')
const data = JSON.parse(readFileSync(join(dir, 'comparison.json'), 'utf8'))
for (const item of data.comparisons)
  for (const plate of item.pair) {
    for (const key of ['color', 'thumbnail', 'silhouette', 'grayscale', 'highlight', 'motion']) {
      const file = plate.files[key]
      if (!/^proof\/[a-z-]+\.png$/.test(file)) throw Error('Invalid plate path')
      plate.files[key] = 'data:image/png;base64,' + readFileSync(join(dir, file)).toString('base64')
    }
  }
if (process.argv[3]) data.movie = 'data:video/mp4;base64,' + readFileSync(process.argv[3]).toString('base64')
const page = readFileSync(new URL('./correction-report.html', import.meta.url), 'utf8')
writeFileSync(
  join(dir, 'index.html'),
  page.replace('/*DATA*/', () => JSON.stringify(data).replaceAll('<', '\\u003c')),
  { flag: 'wx' },
)
