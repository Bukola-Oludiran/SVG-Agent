import {forcePlates} from './force/plates'
import {encounter} from './force/ensemble'
import {animalExamples} from './force/animals'
import { examples as exercises, example as base, type StudyExample } from './studies'
import { lesson, lessons, studyLessons as originalMethods } from './lessons'
import type { ConstructionPlan } from './index'
import bell from '../../examples/construction/workshop/bell.json' with { type: 'json' }
import carry from '../../examples/construction/workshop/carry.json' with { type: 'json' }
import tube from '../../examples/construction/workshop/dispatch.json' with { type: 'json' }
import van from '../../examples/construction/workshop/post-van.json' with { type: 'json' }

import study0 from '../../examples/construction/workshop/gust.json' with {type:'json'}
import study1 from '../../examples/construction/workshop/thrust.json' with {type:'json'}
import study2 from '../../examples/construction/workshop/rebound.json' with {type:'json'}
import study3 from '../../examples/construction/workshop/plant.json' with {type:'json'}
import study4 from '../../examples/construction/workshop/stature.json' with {type:'json'}
import study5 from '../../examples/construction/workshop/brush-test.json' with {type:'json'}

import oruHead from '../../examples/construction/workshop/oru-head.json' with {type:'json'}
import oruProfile from '../../examples/construction/workshop/oru-profile.json' with {type:'json'}
import oruMouth from '../../examples/construction/workshop/oru-mouth.json' with {type:'json'}
import oruEar from '../../examples/construction/workshop/oru-ear.json' with {type:'json'}

import oruNeck from '../../examples/construction/workshop/oru-neck.json' with {type:'json'}
import keyFlight from '../../examples/construction/workshop/key-flight.json' with {type:'json'}
import raisedArm from '../../examples/construction/workshop/raised-arm.json' with {type:'json'}
import armForward from '../../examples/construction/workshop/arm-forward.json' with {type:'json'}
import overhead from '../../examples/construction/workshop/overhead.json' with {type:'json'}
import adultFemale from '../../examples/construction/workshop/adult-female.json' with {type:'json'}
import adultMale from '../../examples/construction/workshop/adult-male.json' with {type:'json'}
import pelvicBasin from '../../examples/construction/workshop/pelvic-basin.json' with {type:'json'}
import forearmRoll from '../../examples/construction/workshop/forearm-roll.json' with {type:'json'}
import kneeBend from '../../examples/construction/workshop/knee-bend.json' with {type:'json'}
import palmArc from '../../examples/construction/workshop/palm-arc.json' with {type:'json'}
import footBase from '../../examples/construction/workshop/foot-base.json' with {type:'json'}

import lessonoruready from '../../examples/construction/workshop/oru-ready.json' with {type:'json'}
import lessonama from '../../examples/construction/workshop/ama.json' with {type:'json'}
import lessonsena from '../../examples/construction/workshop/sena.json' with {type:'json'}
import lessonmiro from '../../examples/construction/workshop/miro.json' with {type:'json'}
import lessonamakey from '../../examples/construction/workshop/ama-key.json' with {type:'json'}
import lessonoruworry from '../../examples/construction/workshop/oru-worry.json' with {type:'json'}

import lessonsixthbell from '../../examples/construction/workshop/sixth-bell.json' with {type:'json'}

// The search benchmark uses the fixed curriculum and its original studies.
// Additional worked drawings can live in the same public catalog without
// changing the retrieval corpus against which that policy was measured.
const workshop = {
  ...animalExamples,...forcePlates,
  response:encounter(),gathering:encounter(true),
  'sixth-bell':{family:'A Song for Six',title:'Before the Sixth Bell · Oru and Pip',plan:lessonsixthbell as unknown as ConstructionPlan},
  'oru-ready':{family:'A Song for Six',title:'Oru · open pose for the six lessons',plan:lessonoruready as unknown as ConstructionPlan},
  'ama':{family:'A Song for Six',title:'Ama · clockmaker with a watchmaker’s apron',plan:lessonama as unknown as ConstructionPlan},
  'sena':{family:'A Song for Six',title:'Sena · gate captain with a visor',plan:lessonsena as unknown as ConstructionPlan},
  'miro':{family:'A Song for Six',title:'Miro · tuner with a fork and earphones',plan:lessonmiro as unknown as ConstructionPlan},
  'ama-key':{family:'A Song for Six',title:'Pip brings Ama a key',plan:lessonamakey as unknown as ConstructionPlan},
  'oru-worry':{family:'A Song for Six',title:'Oru · worry under a high light',plan:lessonoruworry as unknown as ConstructionPlan},
  'oru-neck':{family:'A Song for Six',title:'Oru · head and neck',plan:oruNeck as unknown as ConstructionPlan},
  'key-flight':{family:'A Song for Six',title:'The clock key · Oru and Pip',plan:keyFlight as unknown as ConstructionPlan},
  'raised-arm':{family:'Anatomy',title:'One arm up · front fold',plan:raisedArm as unknown as ConstructionPlan},
  'arm-forward':{family:'Anatomy',title:'Forward reach · moving blade',plan:armForward as unknown as ConstructionPlan},
  'overhead':{family:'Anatomy',title:'Both arms overhead',plan:overhead as unknown as ConstructionPlan},
  'adult-female':{family:'Figure',title:'Adult study · female starting build',plan:adultFemale as unknown as ConstructionPlan},
  'adult-male':{family:'Figure',title:'Adult study · male starting build',plan:adultMale as unknown as ConstructionPlan},
  'pelvic-basin':{family:'Figure',title:'Pelvis · bowl and sockets',plan:pelvicBasin as unknown as ConstructionPlan},
  'forearm-roll':{family:'Anatomy',title:'Elbow axis and wrist turn',plan:forearmRoll as unknown as ConstructionPlan},
  'knee-bend':{family:'Anatomy',title:'Knee shield and ankle fork',plan:kneeBend as unknown as ConstructionPlan},
  'palm-arc':{family:'Head and extremities',title:'A fan of fingers',plan:palmArc as unknown as ConstructionPlan},
  'foot-base':{family:'Head and extremities',title:'Heel, arch and toe pads',plan:footBase as unknown as ConstructionPlan},
  'oru-head': {family:'A Song for Six',title:'Oru · a smile at 36°',plan:oruHead as unknown as ConstructionPlan},
  'oru-mouth': {family:'Head and extremities',title:'Oru · dental arch',plan:oruMouth as unknown as ConstructionPlan},
  'oru-ear': {family:'Head and extremities',title:'Oru · ear in the side plane',plan:oruEar as unknown as ConstructionPlan},
  'oru-profile': {family:'Head and extremities',title:'Oru · side profile',plan:oruProfile as unknown as ConstructionPlan},
  'gust': {family:'A Song for Six',title:'Gust · Oru reaches into the wind',plan:study0 as unknown as ConstructionPlan},
  'thrust': {family:'Action and ink',title:'Drive · a hand in depth',plan:study1 as unknown as ConstructionPlan},
  'rebound': {family:'Action and ink',title:'Recoil · a backwards arc',plan:study2 as unknown as ConstructionPlan},
  'plant': {family:'Action and ink',title:'Brace · the wide base',plan:study3 as unknown as ConstructionPlan},
  'stature': {family:'Action and ink',title:'Build · three head scales',plan:study4 as unknown as ConstructionPlan},
  'brush-test': {family:'Action and ink',title:'Pressure · load and release',plan:study5 as unknown as ConstructionPlan},
  carry: {
    family: 'A Song for Six',
    title: 'Last delivery · Oru and the dispatch tube',
    plan: carry as unknown as ConstructionPlan,
  },
  bell: {
    family: 'Head and extremities',
    title: 'Gate bell · fingers around a round handle',
    plan: bell as unknown as ConstructionPlan,
  },
  dispatch: {
    title: 'Dispatch tube · paint on a curved case',
    family: 'A Song for Six',
    plan: tube as unknown as ConstructionPlan,
  },
  'post-van': {
    title: 'Post van · a courier body with a roof rack',
    family: 'Vehicles',
    plan: van as unknown as ConstructionPlan,
  },
} satisfies Record<string, StudyExample>
const links: Record<keyof typeof workshop, string[]> = {
  bows:['force-rhythm'],reversal:['force-sequence'],'sleeve-turn':['force-seam'],
  response:['force-pair'],gathering:['force-crowd'],
  footings:['force-animal'],'cross-step':['force-bridge','force-species'],tide:['force-simplify'],branch:['force-tail'],wingbeat:['force-wing'],
  'sixth-bell':["gesture","eye-accent","hand-study","sole","line-weight"],
  'oru-ready':["gesture","spine","sole","forearm-turn"],
  'ama':["limb-pins","counterpose","sole","pinch-fold","line-weight"],
  'sena':["counterpose","limb-pins","portrait-ink"],
  'miro':["gesture","ear","limb-pins","line-weight"],
  'ama-key':["gesture","hand-study","eye-accent","line-weight"],
  'oru-worry':["eye-accent","jaw","muzzle","portrait-ink","line-weight"],
  'oru-neck':["neck","trapezius","jaw","occiput"],
  'key-flight':["acting","gesture","girdle","pectorals","lats","deltoid","pinch-fold","thumb"],
  'raised-arm':["girdle","pectorals","deltoid","serratus","connections"],
  'arm-forward':["girdle","lats","trapezius","cuff","upper-arm"],
  'overhead':["pectorals","lats","compression","deltoid","connections"],
  'adult-female':["front-pins","limb-pins","pectorals","abdominals","anatomy"],
  'adult-male':["front-pins","limb-pins","anatomy","spinal-muscles"],
  'pelvic-basin':["back-pins","front-pins","abductors","gluteals","spine"],
  'forearm-roll':["forearm-turn","upper-arm","forearm-groups"],
  'knee-bend':["leg-masses","quads","ankle","calf"],
  'palm-arc':["hand-structure","palm","thumb","knuckles","finger-study"],
  'foot-base':["foot-arch","sole","toes","ankle"],
  'oru-head':['head-cage','eye-units','face-measure','ear','jaw','muzzle','eye-accent','portrait-ink'],
  'oru-mouth':['muzzle','lip-line','acting-trio'],
  'oru-ear':['ear','jaw','profile'],
  'oru-profile':['profile','lip-line','occiput','ear','jaw'],
  'gust': ["gesture","sole","portrait-ink","cape-fold"],
  'thrust': ["limb-pins","gesture"],
  'rebound': ["spine","gravity"],
  'plant': ["sole","counterpose"],
  'stature': ["limb-pins"],
  'brush-test': ["brush"],
  carry: [
    'counterpose',
    'gravity',
    'hand-study',
    'forearm-turn',
    'pinch-fold',
    'sole',
    'sections-plan',
    'line-weight',
  ],
  bell: ['hand-structure', 'hand-pads', 'thumb', 'hand-study', 'circle-plane', 'sections-plan'],
  dispatch: ['wrap', 'project', 'sections-plan', 'line-weight', 'modify'],
  'post-van': ['package', 'car-body', 'wheel-well', 'greenhouse', 'car-finish', 'variants'],
}
export const examples = { ...exercises, ...workshop }
export type ExampleId = keyof typeof examples
export function example(id: string): StudyExample {
  if (!Object.hasOwn(workshop, id)) return base(id)
  return JSON.parse(JSON.stringify(workshop[id as keyof typeof workshop])) as StudyExample
}
export function studyLessons(id: string) {
  if(!Object.hasOwn(links,id))return originalMethods(id)
  const extra=lessons.filter(l=>l.example===id).map(l=>l.id)
  return [...new Set([...extra,...links[id as keyof typeof links]])].map(lesson)
}
