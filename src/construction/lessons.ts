import {forceLessons} from './force/lessons'
import type {ForceRequest} from './force/pose'
import {performDrawing} from './performance'
import { rankMethods } from './retrieval'
import {mixedSearch} from './mixed-search'
import { trainedSearch } from './search-policy'
import { curriculum } from './curriculum'
import { example, examples, type ExampleId } from './library'
import { inkLessons } from './ink-lessons'
import { drawingStage,type DrawingStage } from './scaffold'
import type { ConstructionPlan } from './index'

export const books = {
  F:{author:'Michael D. Mattesi',title:'Force: Dynamic Life Drawing for Animators (2006)',pdfPages:245,offset:-17},
  M: {author:'Stan Lee and John Buscema',title:'How to Draw Comics the Marvel Way',pdfPages:157,offset:3},
  H: { author: 'Michael Hampton', title: 'Figure Drawing • Design and Invention', pdfPages: 241, offset: -6 },
  R: {
    author: 'Scott Robertson with Thomas Bertling',
    title: 'How to Draw • Drawing and Sketching Objects and Environments from Your Imagination',
    pdfPages: 211,
    offset: 1,
  },
} as const
export type Lesson = {
  id: string
  book: keyof typeof books
  area: string
  pages: [number, number]
  title: string
  tags: string
  support: 'engine' | 'approximation' | 'judgment' | 'practice'
  example: ExampleId
  force?:ForceRequest
  stage?:DrawingStage
  buildsOn?:string[]
  medium?: ConstructionPlan['medium']
  draw: string
  inspect: string
  revise: string
}
// Upgrade the working examples while retaining the original foundation
// text and family tags used for the earlier search benchmark.
const volumeExamples:Record<string,Pick<Lesson,'example'|'stage'>>={
 ear:{example:'oru-ear',stage:'ear-map'},
 jaw:{example:'oru-head',stage:'jaw-map'},
 occiput:{example:'oru-profile',stage:'skull-map'},
 muzzle:{example:'oru-mouth',stage:'dental-arch'},
 profile:{example:'oru-profile',stage:'profile-map'},
 neck:{example:'oru-neck',stage:'neck-map'},
 girdle:{example:'raised-arm',stage:'shoulder-map'},
 pectorals:{example:'raised-arm',stage:'shoulder-map'},
 trapezius:{example:'arm-forward',stage:'shoulder-map'},
 lats:{example:'arm-forward',stage:'shoulder-map'},
 deltoid:{example:'overhead',stage:'shoulder-map'},
 'upper-arm':{example:'raised-arm',stage:'arm-map'},
 'forearm-turn':{example:'forearm-roll',stage:'arm-map'},
 'hand-structure':{example:'palm-arc',stage:'hand-map'},
 'leg-masses':{example:'knee-bend',stage:'leg-map'},
 'foot-arch':{example:'foot-base',stage:'foot-map'},
 abductors:{example:'pelvic-basin',stage:'pelvis-map'},
 'front-pins':{example:'adult-female',stage:'torso-map'},
 'back-pins':{example:'arm-forward',stage:'figure-map'},
}
export const lessons: readonly Lesson[] = [...curriculum,...inkLessons,...forceLessons].map(l=>
    Object.hasOwn(volumeExamples,l.id)?{...l,...volumeExamples[l.id]}:l)
const byId = new Map(lessons.map((l) => [l.id, l]))
export function lesson(id: string): Lesson {
  const l = byId.get(id)
  if (!l) throw Error('Unknown drawing lesson ' + id + '. Use construct list to find its id.')
  return l
}
const related: Partial<Record<ExampleId, string[]>> = {
  profile:['profile','lip-line'],rear:['ear','occiput'],keystone:['keystone','muzzle'],
  signal: ['acting', 'girdle', 'gesture'],
  fist: ['thumb', 'knuckles', 'palm', 'hand-study'],
  fillet: ['fillet', 'curves', 'tangent-square'],
  quay: ['future-site', 'acting', 'site', 'plane-sections', 'outdoors', 'counterpose', 'sole', 'tension'],
  arcade: ['site', 'scale-transfer', 'outdoors', 'environment'],
  extension: ['extend', 'sections-plan', 'two-curve', 'wrap'],
  run: ['acting', 'counterpose', 'gravity', 'limb-pins', 'sole', 'tension', 'cape-fold', 'cone'],
  relay: ['hand-study', 'acting', 'portrait', 'hand-structure', 'wrap', 'modify'],
  compass: ['thumb', 'hand-study', 'hand-structure', 'knuckles', 'circle-plane', 'spokes'],
  pip: ['applied-volume', 'sections-plan', 'two-curve', 'hinge', 'spokes'],
  'head-turns': ['portrait', 'occiput', 'ear', 'jaw', 'portrait-ink'],
  'inside-shoulder': ['cuff', 'pectorals', 'girdle'],
  watchmaker: ['portrait', 'eyelids', 'muzzle', 'project', 'wrap'],
  sprint: ['gesture', 'acting', 'cape-fold', 'anticipation'],
}

/** A study may combine several methods, including groups of lessons
 * from both books. Use the same links in the agent, CLI and lab. */
export function studyLessons(id: string) {
  if (!Object.hasOwn(examples, id)) throw Error('Unknown drawing example ' + id)
  const references = new Set([
    ...(related[id as ExampleId] ?? []),
    ...curriculum.filter(l=>l.example===id).map(l=>l.id),
    ...lessons.filter((l) => l.example === id).map((l) => l.id),
  ])
  if (!references.size) throw Error('Study ' + id + ' has no method')
  return [...references].map(lesson)
}
export function locator(l: Lesson) {
  const b = books[l.book],
    range = (offset: number) =>
      l.pages[0] === l.pages[1] ? String(l.pages[0] + offset) : l.pages.map((p) => p + offset).join('–')
  return { author: b.author, title: b.title, pdf: range(0), printed: range(b.offset) }
}
export function exercise(l: Lesson): ConstructionPlan {
  const base=example(l.example).plan
  const plan=l.force?performDrawing(base,{force:l.force,fit:false}).plan:base
  if(l.force)plan.camera={...plan.camera,span:9.7,target:[0,-.3,.9]}
  if (l.medium) plan.medium = l.medium
  if(l.stage==='head-block'&&plan.camera?.projection==='orthographic')plan.camera.span=Math.max(1.69,plan.camera.span??0)
  const out=l.stage?drawingStage(plan,l.stage):plan
  // A flat shape study needs only the projected masses. Surface paint
  // belongs to the original model and may depend on a different mesh.
  if(l.book==='F'&&l.stage==='silhouette'&&out.details)return {...out,details:[]}
  return out
}
/** Retrieve specific working instructions without loading a book or calling a model. */
export function searchLessons(query: string, limit = 6, corpus:'all'|'foundations'='all'): Lesson[] {
  const q = query.trim()
  const fold = /\b(first|second|third|fourth|fifth|sixth|seventh) fold\b/i.exec(q)
  if (fold)
    return [
      lesson(
        ['end-fold', 'pipe-fold', 'u-fold', 'pinch-fold', 'spiral-fold', 'z-fold', 'cape-fold'][
          'first second third fourth fifth sixth seventh'.split(' ').indexOf(fold[1]!.toLowerCase())
        ]!,
      ),
    ].slice(0, Math.max(0, limit))
  const printed=q.match(/^(?:force|mattesi)\s*(?:p(?:age)?\.?\s*)?(\d+)$/i)
  if(printed)return searchLessons('F'+(Number(printed[1])+17),limit)
  const page = q.match(/^([hrmf])\s*(?:pdf|p|page|\.)?\s*(\d+)$/i)
  const n = Math.max(0, Math.min(lessons.length, Math.floor(limit)))
  if (page)
    return lessons
      .filter(
        (l) =>
          l.book === page[1]!.toUpperCase() && l.pages[0] <= Number(page[2]) && l.pages[1] >= Number(page[2]),
      )
      .slice(0, n)
  if (!q) return lessons.slice(0, n)
  if(corpus==='foundations')return rankMethods(q,n,trainedSearch).map(row=>lesson(row.id))
  const exact=byId.get(q.toLowerCase())??lessons.find(l=>l.title.toLowerCase()===q.toLowerCase())
  if(exact)return [exact].slice(0,n)
  const f=/^(?:f\s*[:/]|(?:force|mattesi)(?:\s*[:/]|\s+|$))/i.exec(q)
  if(f){
    const text=q.slice(f[0].length).trim()
    return text?rankMethods(text,lessons.length,mixedSearch,true).filter(l=>l.book==='F').slice(0,n):forceLessons.slice(0,n)
  }
  const specific=/^(?:m\s*[:/]|marvel\s+|buscema\s+)/i.exec(q)
  const request=specific?q.slice(specific[0].length).trim():q
  if(specific&&!request)return inkLessons.slice(0,n)
  const list=rankMethods(request,specific?lessons.length:n,mixedSearch,true).map(row=>lesson(row.id))
  return specific?list.filter(l=>l.book==='M').slice(0,n):list
}
export function describe(l: Lesson) {
  const { author, pdf, printed } = locator(l)
  return [
    l.id + ' · ' + l.title + ' (' + l.support + ')',
    l.draw,
    'Check — ' + l.inspect,
    'Correction — ' + l.revise,
    'Study — ' + l.example + (l.force?' / '+l.force.beat:'') + (l.medium ? ' / ' + l.medium : '') + (l.stage?' / '+l.stage:''),
    ...(l.buildsOn?['Related methods — '+l.buildsOn.join(', ')]:[]),
    author + ' · PDF ' + pdf + ' · print ' + printed,
  ].join('\n')
}
export function drawingAdvice(brief: string) {
  const cards = searchLessons(brief, 3)
  return [
    'Use drawing_method after commit_composition when a construction helps the brief. Get a lesson, an example or a strict item schema. Customize the plan and request a Study element. Give the Study the exact committed semantic ID. Use separate groups for other committed elements.',
    'Start from the action or the main axis. Establish the camera, landmarks, masses and attachments. Verify the contour and overlaps in ink before considering values. Use a specified view. Otherwise test an oblique view and protect the story.',
    ...cards.map(
      (l) => '• ' + l.id + ' — ' + l.draw + ' Check — ' + l.inspect + ' Reference study ' + l.example + '.',
    ),
  ].join('\n')
}
