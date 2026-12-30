import { Type } from 'typebox'
import { defineTool } from '@earendil-works/pi-coding-agent'
import {
  example,
  examples,
  studyLessons,
  lesson,
  locator,
  exercise,
  findDrawingMethods,
} from '../construction'
import {
  constructDrawing,performDrawing,performanceSpec,type PerformanceReport,
  diagnoseProjection,
  prepareDrawing,
  constructionSchema,
  fitConstruction,
  matchConstruction,
  stageConstruction,
  type ConstructionPlan,
  studyHead,headStudySchema,checkHeadProfile,
  attachInk,inkSurfaces,type Trace,studyAction,actionRequest,drawingStage,drawingStages,type DrawingStage,
} from '../construction'
import {drawingPractice} from '../construction/practice'
import { expandRecipe, fromExample } from '../construction/recipe'
import { operations, studySource, planSchema } from '../construction/source'

import type { DesignStore } from './store'
import { findById } from '../ir/patch'
import { editPlan } from '../construction/recipe'

/** Resolve the durable Study alone. A local measurement does not include
 * outer transforms, page overlays or the rest of the composition. */
function currentPlan(store?: DesignStore, id?: string) {
  if (!store?.current || !id) throw Error('Choose a current Study by elementId')
  const node = findById(store.current.root, id)
  if (node?.kind !== 'group' || node.design?.type !== 'Study') throw Error('No current Study with id ' + id)
  return expandRecipe(JSON.parse(node.design.recipe))
}
function outline(plan: ConstructionPlan, control?: string) {
  const { items, checks, guides, ...settings } = plan
  const item = control ? items.find((i) => i.id === control) : undefined
  if (control && !item) throw Error('Unknown drawing item ' + control)
  return {
    settings,
    checks: checks?.map((t) => t.id) ?? [],
    guides: guides?.map((g) => g.item) ?? [],
    parts: items.map((i) => [i.id, i.type]),
    item,
  }
}

/** Read-only method and geometry assistant. No file reads, mutation of
 * DesignStore, rendering side effects or bypass of composition inspection. */
export function drawingMethodTool(store?: DesignStore) {
  return defineTool({
    name: 'drawing_method',
    label: 'drawing method',
    description:
      'Find a drawing method, retrieve a lesson or item schema, or outline a study. Outline takes an example name in query or a current Study elementId, with an optional item id in control. Diagnose compares projected joints at two lens distances with the same pose. It takes a current Study elementId or an example name in query. Restrict it to a head or figure with control. For prepare or measure, pose takes a JSON action request. Step shows a construction stage or an ink proof. Head isolates a volume study. Use performance for pose, design, camera, line weight and shadows. Request schema performance, finish, head-study, action, spot, gap or trace for settings. Gaps measure projected space between two groups before inking. Surfaces lists mesh names and page bounds for an example or current Study. Limit to an item with control or to a point with at. Use trace to bind ink to a mesh. Measure takes a current Study elementId and optional JSON changes for a read-only preview. It reports the study before any outer transforms. For prepare, supply a customized JSON plan and a committed elementId. A compact plan can use {example, set, items, add}. Set contains global settings. Items maps existing ids to partial fields. Add lists new items. The returned Study tag goes inside Root in author_design. Revise with patch_design editStudy and JSON changes. Use render and inspect_composition to verify the actual page. No files or image references are accepted.',
    promptSnippet:
      'drawing_method — find lessons, outline parts, prepare Study nodes and measure proposed revisions',
    parameters: Type.Object({
      action: Type.Union([
        Type.Literal('find'),
        Type.Literal('lesson'),
        Type.Literal('examples'),
        Type.Literal('example'),
        Type.Literal('outline'),
        Type.Literal('surfaces'),
        Type.Literal('measure'),
        Type.Literal('diagnose'),
        Type.Literal('schema'),
        Type.Literal('prepare'),
      ]),
      query: Type.Optional(
        Type.String({
          maxLength: 400,
          description:
            'Search phrase, lesson id, example name or item type. Use items with schema for a list.',
        }),
      ),
      plan: Type.Optional(
        Type.String({
          maxLength: 131072,
          description:
            'JSON drawing plan for prepare. Full plan or {"example":"run","items":{"oru":{"head":[20,-26,0]}}}. All items share a camera. Page is [-1,1], Y up.',
        }),
      ),
      changes: Type.Optional(
        Type.String({
          maxLength: 131072,
          description: 'JSON edits for measure only. Same as editStudy. Use set, items and add.',
        }),
      ),
      elementId: Type.Optional(Type.String({ pattern: '^[a-z][a-z0-9-]{1,54}$' })),
      framing: Type.Optional(
        Type.Union([
          Type.Literal('preserve'),
          Type.Literal('fit'),
          Type.Literal('match'),
          Type.Literal('stage'),
        ]),
      ),
      at: Type.Optional(Type.Tuple([Type.Number(),Type.Number()],{description:'Point on a single drawing for surfaces. Edges at ±1, Y up. Closest mesh first.'})),
      trace: Type.Optional(Type.String({maxLength:65536,description:'JSON stroke or array for prepare or measure. Use mesh, index, id, points, width and load. Page coordinates after framing.'})),
      performance: Type.Optional(Type.String({maxLength:8192,description:'Use with prepare or measure. JSON with design, outline, accent, action, force, depth, acting, scene, fit or finish. Example {"action":{"beat":"bound"},"finish":{"mode":"both"}}. Use schema performance.'})),
      pose: Type.Optional(Type.String({maxLength:2048,description:'Use with measure or prepare. JSON such as {"intent":"drive","actor":"oru","carryWrist":"both"}. Preserve fixed contacts by omitting carryWrist. Set take to select a rough.'})),
      head: Type.Optional(Type.String({maxLength:2048,description:'For prepare or measure, isolate a head with JSON settings. Use {"actor":"oru","view":"right-profile"} or provide yaw and pitch. Bare and volumes default to true.'})),
      sections:Type.Optional(Type.Boolean({description:'Report front and side errors on the isolated full volume head. Use head to choose an actor.'})),
      step: Type.Optional(Type.String({maxLength:24,description:'Use with measure or prepare. Choose '+drawingStages.join(', ')+'. Set spot in the plan for key direction and ink style.'})),
      control: Type.Optional(
        Type.String({
          maxLength: 120,
          description:
            'For outline or diagnose, an item id. For measure or prepare, an optional measurement path item/key to inspect, e.g. actor/balance or actor/alignment for shoulder, eye and wrist projection.',
        }),
      ),
    }),
    async execute(_id, args) {
      const query = args.query?.trim() ?? ''
      const send = (data: unknown) => ({
        content: [{ type: 'text' as const, text: JSON.stringify(data) }],
        details: { action: args.action },
      })
      if (args.changes !== undefined && args.action !== 'measure')
        throw Error('Use changes with measure. Prepare takes edits in plan.')
      if (args.plan !== undefined && args.action !== 'prepare') throw Error('Use plan with prepare')
      if (args.framing !== undefined && args.action !== 'prepare') throw Error('Use framing with prepare')
      if(args.at!==undefined&&args.action!=='surfaces')throw Error('Use at with surfaces')
      if(args.trace!==undefined&&!['prepare','measure'].includes(args.action))throw Error('Use trace with prepare or measure')
      if((args.performance!==undefined||args.pose!==undefined||args.step!==undefined||args.head!==undefined||args.sections!==undefined)&&!['measure','prepare'].includes(args.action))throw Error('Use performance, pose, head, sections and step with prepare or measure')
      switch (args.action) {
        case 'surfaces': {
          if(query&&args.elementId)throw Error('Choose one example or one current Study')
          const plan=query?example(query).plan:currentPlan(store,args.elementId)
          return send({hits:inkSurfaces(plan,args.at,args.control),revision:query?undefined:store?.revision})
        }
        case 'diagnose': {
          if (query && args.elementId) throw Error('Choose one example or one current Study')
          const plan = query ? example(query).plan : currentPlan(store, args.elementId)
          if (plan.sheet) throw Error('Choose a single view before diagnosing the camera')
          const data = prepareDrawing(plan)
          return send({
            ...diagnoseProjection(data.board.report, data.plan.size, 2, args.control),
            revision: query ? undefined : store?.revision,
          })
        }
        case 'outline': {
          if (query && args.elementId) throw Error('Choose an example or a current Study, not both')
          if (query) {
            const { plan, title, family } = example(query)
            return send({
              example: query,
              title,
              family,
              methods: studyLessons(query).map((l) => l.id),
              ...outline(plan, args.control),
            })
          }
          return send({
            elementId: args.elementId,
            revision: store?.revision,
            ...outline(currentPlan(store, args.elementId), args.control),
          })
        }
        case 'find':
          return send({
            practice: drawingPractice(query),
            matches: findDrawingMethods(query, 5).map((l) => ({
              id: l.id,
              title: l.title,
              example: l.example,
              check: l.inspect,
            })),
            operations,
          })
        case 'lesson': {
          const card = lesson(query)
          return send({ card, reference: locator(card), plan: exercise(card) })
        }
        case 'examples':
          return send(Object.entries(examples).map(([id, s]) => [id, s.title]))
        case 'example':
          return send({ ...example(query), methods: studyLessons(query).map((l) => l.id) })
        case 'schema':
          return send(
            !query || query === 'items'
              ? {
                  operations,
                  plan: 'Use {camera?,layers?,medium?,guides?,spot?,checks?,gaps?,details?,sheet?,items:[{id,type,...}]}. Request schema checks for dimensions between pins. Use sheet {kind:"draft"} or {kind:"turn"} on world subjects. Compare alternatives with sheet {kind:"compare",choices:[{name:"a",items:{jet:{sweep:8}}},{name:"b",turn:15},{name:"c",layers:["ink"]}]}. The three independent edits share the scale of the original. Choose an item type for its strict schema. World +X right, +Y up, +Z toward the viewer. Angles in degrees.',
                }
              : planSchema(query),
          )
        case 'measure':
        case 'prepare': {
          const prepare = args.action === 'prepare'
          if (!args.elementId || (prepare && !args.plan))
            throw Error('Supply a Study elementId and, for prepare, a JSON plan')
          const data: unknown = prepare ? JSON.parse(args.plan!) : currentPlan(store, args.elementId)
          const base = expandRecipe(data)
          const input = args.changes === undefined ? base : editPlan(base, JSON.parse(args.changes))
          constructionSchema.parse(input)
          let plan =
            args.framing === 'match'
              ? matchConstruction(input)
              : args.framing === 'stage'
                ? stageConstruction(input).plan
                : input
          let action:Omit<ReturnType<typeof studyAction>,'plan'>|undefined
          if(args.pose!==undefined){
            const {plan:pose,...summary}=studyAction(plan,actionRequest.parse(JSON.parse(args.pose)))
            plan=pose
            action=summary
          }
          if(args.head!==undefined)plan=studyHead(plan,headStudySchema.parse(JSON.parse(args.head)))
          let performance:PerformanceReport|undefined
          if(args.performance!==undefined){
            const spec=performanceSpec.parse(JSON.parse(args.performance))
            if(args.pose&&(spec.action||spec.depth?.pose==='advance'))
              throw Error('Choose one pose with pose or performance.')
            if((spec.scene||spec.depth)&&args.framing&&args.framing!=='preserve')
              throw Error('Depth and scene set their own camera.')
            const result=performDrawing(plan,{...spec,fit:args.framing==='fit'?true:
              args.framing==='preserve'&&spec.fit===undefined?false:spec.fit})
            plan=result.plan
            performance=result.report
          }
          if(args.step!==undefined)plan=drawingStage(plan,args.step as DrawingStage)
          if(args.framing==='fit'&&!performance)plan=fitConstruction(plan)
          if(args.trace!==undefined){
             const traces:Trace[]|Trace=JSON.parse(args.trace)
             plan=attachInk(plan,Array.isArray(traces)?traces:[traces])
          }
          const fit=args.sections?checkHeadProfile(plan):undefined
          const source = fromExample(data)&&!action&&!performance&&args.step===undefined&&args.trace===undefined&&args.head===undefined
            ? plan === input
              ? data
              : { ...data, set: { ...data.set, camera: plan.camera } }
            : plan
          const element = prepare ? studySource(source, args.elementId).element : undefined
          const { report } = constructDrawing(plan, args.elementId + '-')
          if (!report.counts.paths)
            throw Error('No marks on the selected layers. Check framing, layers and subject.')
          let measurement: unknown
          if (args.control) {
            const [id, key, ...rest] = args.control.split('/')
            if (rest.length) throw Error('Use a reported item/key pair')
            if (
              !id ||
              !key ||
              !Object.hasOwn(report.controls, id) ||
              !Object.hasOwn(report.controls[id]!, key)
            )
              throw Error('Use a reported item/key pair')
            measurement = report.controls[id]![key]
          }
          const keys = Object.fromEntries(
            Object.entries(report.controls).map(([id, c]) => [
              id,
              Object.hasOwn(c, 'alignment')
                ? [
                    'alignment',
                    ...Object.keys(c)
                      .filter((k) => k !== 'alignment')
                      .slice(0, 63),
                  ]
                : Object.keys(c).slice(0, 64),
            ]),
          )
          const priority = { attention: 0, review: 1, measured: 2 }
          const evidence = [...report.evidence].sort((a, b) => priority[a.state] - priority[b.state])
          return send({
            element,
            revision: prepare ? undefined : store?.revision,
            preview: args.changes !== undefined || (!prepare&&(!!performance||!!action||args.step!==undefined||args.trace!==undefined||args.head!==undefined)),
            step:args.step,
            sections:fit&&{actor:fit.actor,unit:fit.head.unit,count:fit.head.count,
                skull:fit.head.summary,mouth:fit.head.mouth,left:fit.ears?.left.summary,right:fit.ears?.right.summary},
            performance,
            pose:action&&{selected:action.selected,skipped:action.skipped,policy:action.policy,request:action.request,
              alternatives:action.alternatives.map(({id,angle,spread,score})=>({id,angle,spread,score}))},
            sheet: report.sheet && {
              kind: report.sheet.kind,
              primary: report.sheet.primary,
              scale: report.sheet.scale,
              views: report.sheet.views.map(({ name, changes, checks }) => ({
                name,
                changes,
                failed: checks.filter((c) => c.within === false).map((c) => c.id),
              })),
            },
            counts: report.counts,
            warnings: report.warnings,
            checks: report.checks,
            gaps:report.gaps,
            bound:args.trace!==undefined?plan.details:undefined,
            unrepresented: report.unrepresented,
            evidence: evidence.slice(0, 12),
            camera: report.camera,
            keys,
            measurement,
            note: !prepare
              ? 'Study coordinates only. This call does not edit the document. Render and inspect the composition after patch_design.'
              : 'Use the Study element as a named subject. Set the document background separately. Check the rendered composition before finalizing.',
          })
        }
        default:
          throw Error('Unknown drawing method request')
      }
    },
  })
}
