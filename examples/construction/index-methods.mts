/** Rebuild the page map from the live method records. Pass a directory to
 * export the index and an offline machine-readable catalog together. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { books, examples, lessons, locator, studyLessons, type Lesson } from '../../src/construction/index.ts'
import { operations } from '../../src/construction/source.ts'

const packed = !!process.argv[2],
  dir = resolve(process.argv[2] ?? 'docs')
const notes: Record<Lesson['support'], string> = {
  engine: 'Geometry, placement, guides, measurements or rendering support the task.',
  approximation: 'The engine models part of the effect. Inspect the result at final size.',
  judgment: 'Use the exercise and its review questions to make a drawing decision.',
  practice: 'Perform the exercise. A guide or error reading can help assess a stroke.',
}
const entries = lessons.map((l) => ({ ...l, reference: locator(l) }))
const plans = Object.entries(examples).map(([id, e]) => ({
  id,
  title: e.title,
  group: e.family,
  methods: studyLessons(id).map((l) => l.id),
}))
const book = (k: Lesson['book']) => books[k].author + ' · ' + books[k].title
const rows = (k: Lesson['book']) => lessons.filter((l) => l.book === k)
const areas = (ls: readonly Lesson[]) => Array.from(new Set(ls.map((l) => l.area)))
const text = [
  '# Drawing methods',
  '',
  lessons.length +
    ' methods in ' +
    areas(lessons).length +
    ' groups. The catalog includes ' +
    plans.length +
    ' editable studies and ' +
    operations.length +
    ' construction item types.',
  '',
  'Use a method ID with `construct lesson`. Use a study ID with `construct draw`. In Drawing Lab, search Methods for a term, an ID or a PDF page such as `H69`, `R53` or `M61`.',
  '',
  'Source locators refer to the supplied editions. The PDF column counts from the first page in the file. The print column uses the book’s numbering. A range can include intervening examples. Related techniques share a method or study.',
  '',
  '| Support | Methods | What to expect |',
  '| --- | ---: | --- |',
  ...Object.entries(notes).map(
    ([key, value]) =>
      '| ' + key + ' | ' + lessons.filter((l) => l.support === key).length + ' | ' + value + ' |',
  ),
  '',
  'These are original exercises and short instructions. External video lessons, front matter, promotions, credits and biographies are outside the method map. The last Robertson plate is a vehicle comparison. M covers drawing skills from Lee and Buscema. Story, dialogue and lettering are outside its scope.',
  '',
]
for (const k of ['H', 'R', 'M'] as const) {
  const ls = rows(k)
  text.push('## ' + k + ' · ' + book(k), '', ls.length + ' methods. ' + books[k].pdfPages + ' PDF pages.', '')
  for (const group of areas(ls)) {
    text.push(
      '### ' + group,
      '',
      '| Method ID | Application | PDF | Print | Support | Study |',
      '| --- | --- | --- | --- | --- | --- |',
    )
    for (const l of ls.filter((l) => l.area === group)) {
      const { pdf, printed } = locator(l)
      text.push(
        '| `' +
          l.id +
          '` | ' +
          l.title +
          ' | ' +
          pdf +
          ' | ' +
          printed +
          ' | ' +
          l.support +
          ' | `' +
          l.example + (l.stage?' / '+l.stage:'') +
          '` |',
      )
    }
    text.push('')
  }
}
text.push(
  '## Editable study index',
  '',
  'Each row lists the methods that Drawing Lab associates with the study.',
  '',
  '| Study ID | Name | Methods |',
  '| --- | --- | --- |',
)
for (const s of plans) text.push('| `' + s.id + '` | ' + s.title + ' | ' + s.methods.join(', ') + ' |')
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, 'DRAWING-METHODS.md'), text.join('\n') + '\n')
if (packed)
  writeFileSync(
    join(dir, 'Methods.json'),
    JSON.stringify({ books, operations, support: notes, methods: entries, studies: plans }, null, 2) + '\n',
  )
console.log(entries.length, 'methods', plans.length, 'studies', operations.length, 'item types')
