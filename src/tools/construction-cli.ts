import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { buildDesign } from '../illustration/design'
import { compileToSvg } from '../compile/resolve'
import { xmlToDocument } from '../ir/xml'
import {
  performDrawing,performanceSpec,type PerformanceReport,
  studyHead,headViews,headStudySchema,checkHeadProfile,
  comparisonSheet,studyAction,actionRequest,drawingStage,drawingStages,inkPasses,type DrawingStage,spotInk,
  editPlan,attachInk,inkSurfaces,type Trace,
  expandRecipe,
  lengthenLens,
  diagnoseProjection,
  describeProjection,
  prepareDrawing,
  foldSections,
  camera,
  poseExpression,
  expressions,
  example,
  examples,
  studyLessons,
  lessons,
  lesson,
  locator,
  describe,
  findDrawingMethods,
  exercise,
  constructionSchema,
  fitConstruction,
  matchConstruction,
  stageConstruction,
  media,
  layers,
  type ConstructionPlan,
  type StudyReport,
} from '../construction'
import {lifeCommand} from './life-cli'
import {forceCommand,forceReplay} from './force-cli'
import {drawingPractice,practiceText} from '../construction/practice'
import { planSchema, studySource, operations } from '../construction/source'

type Flags = Record<string, string>
const print = (data: unknown) =>
  process.stdout.write((typeof data === 'string' ? data : JSON.stringify(data, null, 2)) + '\n')
const help = `svg-agent construct
  list [terms]                 find a method by topic or PDF page, e.g. H69
  lesson <id>                  read one method and its correction
  learn <terms>                read the best matching methods, e.g. "Force p25"
  examples                     list the editable studies
  example <name>               print its JSON plan
  exercise <lesson-id>         print a lesson's plan including its medium
  schema [item-type]           print the strict JSON Schema
  diagnose <name|plan.json>    compare the same head or figure in two lenses (--actor ID, --longer 2)
  surfaces <name|plan.json> [--at x,y] [--item id]   list meshes under a page point, closest first
  folds <name|plan.json>       cut the underarm (--side left|right, --at 0.25..0.75, --actor ID, --json for samples)
  sections <name|plan.json>    compare head and ear profiles to the mesh (--actor ID, --json for all sections)
  inspect <name|plan.json>     return the construction report
  draw <name|plan.json> --out <dir>   save editable source, SVG and previews
  below depth --out NEW_DIR [--azimuth DEG --elevation DEG --pass flat|color --width PX]
  below film --frame N [--take Take.json] [--source source.json]     film 1..1800
            [--answer-delay 0..12] [--pass color|lines|flat] [--layers list] [--width PX]
            --out NEW_DIR   or   --check [--through N]
  umbra film --frame N [--take Take.json] [--source source.json]     film 1..1800
               --out <new dir> [--width 1920] [--layers list]      color or an actor study
               --pass color|lines|flat                              lantern swing 529..738
               --check [--through N] --json                         contact and visibility
  farewell film|silent --frame N [--direction concern|doubt] [--source source.json] [--take Take.json]
               --out <new dir> [--width 1920] [--layers list]      film 1..1800 or silent 1..150
               --pass color|lines|flat|silhouette                  draw one actor pass
               --check [--through N] --json                         check contacts over an interval
  lantern film|aisle|wing --frame N [--take Take.json] [--source source.json] [--load heavy|light]
               --out <new dir> [--width 1920] [--layers list]      film 1..1440 in detailed color
               --pass color|lines|flat|silhouette                   aisle or wing 1..180, film 477..656
               --check [--through N] --json                          deck 91..1230 or either study
  station film|turn|exchange --frame N [--take Take.json] [--arrival-delay 0..4] [--release-delay 0..6]
               --out <new dir> [--width 1920] [--layers list]      film 1..1110 in detailed color
               --pass color|lines|flat|silhouette                    turn 1..180 or exchange 1..306
               --check --json                                       inspect without rendering
  return river|tower|close --frame 1..240 [--carrier oru|ama | --owners file] [--delay 0..6]
               [--source file] [--take file] --pass color|flat|lines|silhouette [--plain] [--layers list] --out <new dir>
               --check [--through 240 --samples 2]    inspect support, contacts, collisions and camera registration
  keeper dawn --frame 1..1080 [--only shot,shot] [--take main|alternate|file] [--orbit deg] [--lift deg] [--yaw deg] [--tide factor] [--wing deg] [--shoal count]
               --quality detailed|standard --pass color|flat|lines|shadows|silhouette [--layers list] --out <new dir>
               --source <frame.json> --check --json   inspect the grip, body, bill, clock and whale
               --check --frame 391 --through 465 --samples 4   test bodies, clothes, key, boots and set
               --swept all                add moving surface checks to a range
               --swept boots,collar       select boots, collar, hem, sash, skirt or walls
  travel kingfisher --frame 1..750 [--take main|alternate|file] [--orbit deg] [--height deg] [--bank deg] [--energy factor]
               --quality detailed|standard --pass color|flat|lines|shadows|silhouette [--layers list] --out <new dir>
               --source <frame.json> --check --json   inspect the key, feet and eye targets
  response clock --frame 1..600 [--take main|alternate|file] [--hold rows] [--orbit deg] [--height deg] [--energy factor] [--layers list] --out <new dir>
  winding clock --frame 1..540 --shot film|wide|hands|study|grip --out <new dir>
               --pass color|flat|lines|ink|shadows|structure|silhouette|form --quality standard|detailed
               --width 3840 --resistance 0..1.1 --plain    use --azimuth and --elevation in study or grip
               --source <source.json>  replay a direction    --check  measure a pose and its contacts
  handoff key --frame 1..240 --shot film|wide|hands --out <new dir>
               --pass color|flat|lines|ink|shadows|structure|silhouette|form --quality standard|detailed
               --plain --width 1920 --share 0..1  use --azimuth and --elevation with hands
               --source <source.json>  replay a saved pose   --check  measure without drawing
  life list                     list the 64 MakeHuman pose studies
  life <oru|ama|sena> --pose <id|number|title> --view 1..7 --compare --out <new dir>
  life <oru|ama|sena> --cues <pose.json> --azimuth <deg> --elevation <deg> --out <new dir>
  life --source <source.json> --out <new dir>   replay an exported drawing
  life options --body oru|ama|tall|compact --method prior|basic|trained
               --pass color|flat|lines|ink|shadows|structure|silhouette|form --shoulders fitted|classic
               --quality standard|detailed --blink 0..1 --mouth 0..1 --strength 0..1
               --bust      add the head and shoulders in the requested pass and quality
               --portrait  add an ink proof, or a colour proof with --pass color
               --neck fitted|classic   --direct '{"neck":{"turn":[25,-12,6]}}'
               --poles JSON --move JSON
               --direct JSON   shift weight and fit targets to the reach limits
  force replay --source <source.json> [--quality standard|detailed] --out <new dir>   rebuild a saved frame
  force <name|plan.json> [--quality standard|detailed] --out <new dir>   draw a six-pass force study of one figure
    --actor ID   --beat wait|listen|touch|lean|push|sit   --travel 0..1 for lean, push or listen
    --frame 0..107 [--sequence bench|listen] in place of a beat   --pip [true|false]   --side left|right
    --path auto|left-bow|right-bow|left-to-right|right-to-left   --shape even|trained
    --material soft|canvas|leather   --azimuth 12..84   --elevation -4..24
    --mpfb-rig rig.default.json   use wrist and ankle segment ratios from an MPFB rest rig

Options for draw and inspect
  --layers gesture,landmarks,forms,anatomy,values,ink
  --medium name   --size N   --weight N   --paper #ffffff|none   --ink #112233
  --azimuth N   --elevation N   --roll N   --distance N   --fov N   --span N
  --projection perspective|orthographic|curvilinear
  --edit JSON         merge set, items by id and add before framing
  --longer factor     move back while retaining framing at the target
  --action drive|recoil|brace   [--actor id] [--lead left|right] [--strength 0..1]
  --carry-wrist left|right|both   explicitly free a gesture target with --action
  --take <id>   use a specific rough from the action report
  --step ${drawingStages.join('|')}
  --trace JSON  add one surface stroke or an array. Use schema trace for coordinates after fitting.
  --perform JSON   set design, outline, accent, action, force, depth, acting, scene or finish
                   use schema performance for the full request
                   e.g. --perform '{"finish":{"mode":"both","key":[-0.6,1,0.9]}}'
  --spot JSON  optional two-tone settings for a finish, shadow or contour step
  --head-view ${headViews.join('|')}   [--actor id] [--with-hair] [--legacy-head]
  --expression ${Object.keys(expressions).join('|')}   [--actor id]
  --sheet draft|turn|compare|single   four views or a single view
  --compare expressions|grips|bodies|sweep|turns|passes|media   use a comparison preset
  --match [underlay-id]   apply the camera solved from the marked lines
  --fit   or   --stage [figure-id]   (optional trained oblique camera)
  --lesson   read a lesson id in place of an example or filename
  --json     machine-readable lists and lessons
  --replace  replace prior drawing outputs in the selected directory
`
function getPlan(arg: string, flags: Flags) {
  let plan: ConstructionPlan
  if (flags.lesson) plan = exercise(lesson(arg))
  else if (Object.hasOwn(examples, arg)) plan = example(arg).plan
  else {
    const file = resolve(arg)
    if (!existsSync(file)) throw Error('No file or drawing example ' + arg)
    if (!statSync(file).isFile() || statSync(file).size > 1048576)
      throw Error('Use a JSON plan file of at most 1 MiB with at most 128 KiB of compact data')
    plan = expandRecipe(JSON.parse(readFileSync(file, 'utf8')))
    constructionSchema.parse(plan)
  }
  if (flags.edit) plan = editPlan(plan, JSON.parse(flags.edit))
  const numeric = ['azimuth', 'elevation', 'roll', 'distance', 'fov', 'span']
  const allowed = new Set([
    ...numeric,
    'edit',
    'layers',
    'medium',
    'size',
    'paper',
    'ink',
    'weight',
    'projection',
    'longer',
    'expression',
    'action','lead','strength','carry-wrist','take','step','spot','trace',
    'actor','head-view','with-hair','legacy-head','perform',
    'fit',
    'match',
    'stage',
    'sheet',
    'compare',
    'lesson',
    'json',
    'out',
    'replace',
  ])
  for (const key of Object.keys(flags)) if (!allowed.has(key)) throw Error('Unknown drawing option --' + key)
  if(flags.actor&&!flags.expression&&!flags.action&&!flags['head-view']&&!flags.perform)throw Error('Use --actor with --head-view, --expression, --perform or --action')
  if((flags['with-hair']||flags['legacy-head'])&&!flags['head-view'])throw Error('Select --head-view first.')
  if (!flags.action && (flags.lead||flags.strength||flags['carry-wrist']||flags.take))
    throw Error('Choose --action before setting rough options')
  if(flags.step&&flags.layers)throw Error('Use --step for preset layers or --layers for manual layers')
  if (flags.expression) plan = poseExpression(plan, flags.expression, flags.actor)
  if(flags['head-view']){
    plan=studyHead(plan,headStudySchema.parse({view:flags['head-view'],actor:flags.actor,
      bare:!flags['with-hair'],volumes:!flags['legacy-head'],
      span:flags.step==='head-block'&&!flags['with-hair']?1.72:undefined}))
  }
  if (flags.compare && flags.sheet && flags.sheet !== 'compare')
    throw Error('Use --compare by itself or with --sheet compare')
  if (flags.sheet === 'single') delete plan.sheet
  else if (flags.compare || flags.sheet === 'compare') {
    if (flags.compare || plan.sheet?.kind !== 'compare') plan = comparisonSheet(plan, flags.compare)
  } else if (flags.sheet) {
    if (!['turn', 'draft'].includes(flags.sheet)) throw Error('Choose draft, turn, compare or single')
    const { margin, pins, lines } = plan.sheet ?? {}
    plan.sheet = { margin, pins, lines, kind: flags.sheet as 'turn' | 'draft' }
  }
  if (flags.longer && (plan.sheet || flags.match || flags.stage || flags.fit))
    throw Error('Lengthen a single perspective view after any automatic framing')
  if (
    plan.sheet &&
    ['fit', 'stage', 'match', 'roll', 'span', 'fov', 'distance', 'projection'].some((k) => flags[k])
  )
    throw Error('A sheet fits four parallel views. Adjust turn and elevation or choose --sheet single.')
  if (flags.match && [...numeric, 'fit', 'stage', 'projection'].some((k) => flags[k]))
    throw Error('Choose explicit framing or --match')
  if (flags.stage && ['fit', 'azimuth', 'elevation', 'distance', 'span'].some((k) => flags[k]))
    throw Error('Choose explicit framing or --stage')
  if (flags.fit && (flags.distance || flags.span))
    throw Error('The fit option computes the viewing distance and span')
  for (const k of ['size', 'weight'] as const) if (flags[k]) plan[k] = Number(flags[k])
  for (const k of ['paper', 'ink'] as const) if (flags[k]) plan[k] = flags[k]
  if (flags.layers) plan.layers = flags.layers.split(',').map((k) => k.trim()) as ConstructionPlan['layers']
  if (flags.medium) plan.medium = flags.medium as ConstructionPlan['medium']
  if (flags.projection || numeric.some((k) => flags[k])) {
    const cam: Record<string, unknown> = { ...plan.camera }
    for (const k of numeric) if (flags[k]) cam[k] = Number(flags[k])
    if (flags.projection) cam.projection = flags.projection
    plan.camera = cam as ConstructionPlan['camera']
  }
  if (flags.longer) plan.camera = lengthenLens(camera(plan.camera).view, Number(flags.longer))
  constructionSchema.parse(plan)
  if (flags.match) plan=matchConstruction(plan, flags.match === 'true' ? undefined : flags.match)
  let staging:Omit<ReturnType<typeof stageConstruction>,'plan'>|undefined
  if (flags.stage) {
    const {
      plan: framed,
      policy,
      ranked,
    } = stageConstruction(plan, undefined, flags.stage === 'true' ? undefined : flags.stage)
    staging={policy,ranked}
    plan=framed
  }
  let action:Omit<ReturnType<typeof studyAction>,'plan'>|undefined
  if(flags.action){
    const {plan:pose,...report}=studyAction(plan,actionRequest.parse({
      intent:flags.action,actor:flags.actor,lead:flags.lead,strength:flags.strength===undefined?1:Number(flags.strength),
      carryWrist:flags['carry-wrist'],take:flags.take,
    }))
    action=report
    plan=pose
  }
  let performance:PerformanceReport|undefined
  if(flags.perform!==undefined){
    const request=performanceSpec.parse(JSON.parse(flags.perform))
    if(flags.actor&&request.actor&&flags.actor!==request.actor)throw Error('Choose one actor for --perform.')
    if(flags.action&&(request.action||request.force||request.depth?.pose==='advance'))
      throw Error('Choose one pose with --action or --perform.')
    if((request.depth||request.scene)&&['stage','fit','match','projection','longer',...numeric].some(k=>flags[k]))
      throw Error('Depth and scene set their own camera.')
    if(request.finish&&flags.layers)throw Error('Finish uses the ink layer.')
    if(request.finish?.weight!==undefined&&flags.weight)throw Error('Choose one line weight.')
    const result=performDrawing(plan,{...request,actor:request.actor??flags.actor,
      fit:flags.fit?true:request.fit})
    plan=result.plan
    performance=result.report
  }
  const spot=flags.spot?spotInk({...plan.spot,...JSON.parse(flags.spot)}):undefined
  const step=(flags.step??spot?.pass) as DrawingStage|undefined
  if(spot&&step&&!inkPasses.some(p=>p===step))throw Error('Use --spot with a two-tone step')
  if(step)plan=drawingStage(plan,step,spot)
  if(flags.fit&&!performance)plan=fitConstruction(plan)
  if(flags.trace!==undefined){
    const traces:Trace[]|Trace=JSON.parse(flags.trace)
    plan=attachInk(plan,Array.isArray(traces)?traces:[traces])
  }
  return {plan,staging,action,performance}
}
export function constructionCommand([cmd, ...args]: string[], flags: Flags) {
  const arg = args.join(' ').trim()
  if (!cmd || cmd === 'help' || flags.help) return print(help)
  switch (cmd) {
    case 'list': {
      const lines = arg ? findDrawingMethods(arg, lessons.length) : lessons
      const rows = lines.map((l) => ({
        id: l.id,
        area: l.area,
        title: l.title,
        support: l.support,
        example: l.example,
        source: l.book + locator(l).pdf,
      }))
      return print(
        flags.json ? rows : rows.map((l) => [l.id, l.title, l.source, l.example].join('\t')).join('\n'),
      )
    }
    case 'learn':
    case 'lesson': {
      if (!arg) throw Error('Supply a method id or a search phrase')
      const result = cmd === 'lesson' ? [lesson(arg)] : findDrawingMethods(arg, 4)
      const practice=cmd==='learn'?drawingPractice(arg):undefined
      if (!result.length&&!practice) throw Error('No matching drawing methods')
      if(flags.json){
        const rows=result.map((l,i)=>({...l,source:locator(l),...(i===0&&practice?{practice}:{})}))
        return print(rows.length?rows:[{practice}])
      }
      return print([...(practice?[practiceText(practice)]:[]),...result.map(describe)].join('\n\n'))
    }
    case 'below': return import('./below-cli').then(async({belowCommand})=>print(await belowCommand(arg,flags)))
    case 'umbra': return import('./umbra-cli').then(async({umbraCommand})=>print(await umbraCommand(arg,flags)))
    case 'farewell': return import('./farewell-cli').then(async({farewellCommand})=>print(await farewellCommand(arg,flags)))
    case 'lantern': return import('./lantern-cli').then(async({lanternCommand})=>print(await lanternCommand(arg,flags)))
    case 'station': return import('./station-cli').then(async({stationCommand})=>print(await stationCommand(arg,flags)))
    case 'return': return import('./return-cli').then(({returnCommand})=>print(returnCommand(arg,flags)))
    case 'keeper': return import('./keeper-cli').then(({keeperCommand})=>print(keeperCommand(arg,flags)))
    case 'travel': return import('./travel-cli').then(({travelCommand})=>print(travelCommand(arg,flags)))
    case 'response': return import('./response-cli').then(({responseCommand})=>print(responseCommand(arg,flags)))
    case 'winding': return import('./winding-cli').then(({windingCommand})=>print(windingCommand(arg,flags)))
    case 'handoff': return import('./handoff-cli').then(({handoffCommand})=>print(handoffCommand(arg,flags)))
    case 'life': return print(lifeCommand(arg,flags))
    case 'force': {
      if(arg==='replay')return print(forceReplay(flags))
      if(!arg)throw Error('Supply a single-figure example or JSON plan.')
      return print(forceCommand(getPlan(arg,{}).plan,flags))
    }
    case 'examples': {
      const rows = Object.entries(examples).map(([id, s]) => ({
        id,
        family: s.family,
        title: s.title,
        methods: studyLessons(id).map((l) => l.id),
      }))
      return print(flags.json ? rows : rows.map((r) => [r.id, r.family, r.title].join('\t')).join('\n'))
    }
    case 'example':
      return print(example(arg).plan)
    case 'exercise':
      return print(exercise(lesson(arg)))
    case 'schema':
      return print(arg === 'items' ? { operations, layers, media } : planSchema(arg))
    case 'draw':
    case 'folds':
    case 'sections':
    case 'surfaces':
    case 'inspect':
    case 'diagnose':
      break
    default:
      throw Error('Unknown construct command. Use construct help')
  }
  if (!arg) throw Error('Choose an example or supply a JSON file')
  if (cmd === 'draw' && (!flags.out || flags.out === 'true'))
    throw Error('Specify a drawing folder with --out <dir>')
  if (cmd === 'folds') {
    const {actor,side='left',at,...rest} = flags
    if (rest.out || rest.replace) throw Error('Folds is read only.')
    if (side !== 'left' && side !== 'right') throw Error('Choose --side left or --side right.')
    const {plan} = getPlan(arg, (rest.expression || rest.action || rest['head-view']) && actor ? {...rest,actor} : rest)
    const result = foldSections(plan,side,at === undefined ? undefined : at.split(',').map(Number),actor)
    if (flags.json) return print(result)
    return print({...result,cuts:result.cuts.map(({at,state,samples,folds})=>({
      at,state,...(folds ? {span:folds.span,depth:folds.depth,
        front:samples[folds.front]!.world, hollow:samples[folds.hollow]!.world,
        back:samples[folds.back]!.world, surface:samples[folds.hollow]!.host} : {})
    }))})
  }
  if(cmd==='sections'){
    const {actor,...rest}=flags
    if(rest.out||rest.replace)throw Error('Sections is read only.')
    const {plan}=getPlan(arg,(rest.expression||rest['head-view'])&&actor?{...rest,actor}:rest)
    const fit=checkHeadProfile(plan,actor)
    const {samples,...head}=fit.head
    return print(flags.json?fit:{actor:fit.actor,head,ears:fit.ears&&{left:fit.ears.left.summary,right:fit.ears.right.summary}})
  }
  if (cmd === 'surfaces') {
    const {at,item,...rest}=flags
    if (rest.out || rest.replace) throw Error('Surfaces is read only.')
    const point=at===undefined?undefined:at.split(',').map(n=>n.trim()===''?NaN:Number(n)) as [number,number]
    return print(inkSurfaces(getPlan(arg,rest).plan,point,item))
  }
  if (cmd === 'diagnose') {
    const { actor, longer, ...rest } = flags
    if (rest.out || rest.replace) throw Error('Diagnose is read only. Use draw to save a view.')
    const { plan } = getPlan(arg, (rest.expression || rest.action) && actor ? { ...rest, actor } : rest)
    if (plan.sheet) throw Error('Diagnose one view. Use --sheet single.')
    const data = prepareDrawing(plan)
    const p = diagnoseProjection(data.board.report, data.plan.size, Number(longer ?? 2), actor)
    return print(flags.json ? p : describeProjection(p))
  }
  const { plan, staging,action,performance } = getPlan(arg, flags)
  const { xml } = studySource(plan)
  // Expand the actual serialized source so what the user reopens and the
  // rendered output share the same geometry, layers and semantic identifiers.
  const warnings: string[] = []
  const { doc, controls } = buildDesign(xmlToDocument(xml), warnings)
  const report = controls.study as StudyReport
  if (cmd === 'inspect') return print({ ...report, staging, action, performance })
  if (!report.counts.paths) throw Error('No visible paths. Check the active layers, camera and subject.')
  const { svg, warnings: compileWarnings } = compileToSvg(doc)
  const folder = resolve(flags.out!)
  const raster = (width: number) =>
    new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } })
      .render()
      .asPng()
  const files: Record<string, string | Uint8Array> = {
    'plan.json':
      (JSON.stringify(plan, null, 2).length > 1000000
        ? JSON.stringify(plan)
        : JSON.stringify(plan, null, 2)) + '\n',
    'source.xml': xml + '\n',
    'ir.json': JSON.stringify(doc) + '\n',
    'report.json': JSON.stringify({ ...report, staging, action, performance, compileWarnings }, null, 2) + '\n',
    'out.svg': svg,
    'out.png': raster(doc.size),
    'thumb.png': raster(256),
  }
  const targets = Object.keys(files).map((key) => resolve(folder, key))
  if (!flags.replace && targets.some(existsSync))
    throw Error('Choose a fresh folder or use --replace to update drawing files')
  if (targets.includes(resolve(arg)) && existsSync(resolve(arg)))
    throw Error('Choose a different folder to preserve the source plan')
  mkdirSync(folder, { recursive: true })
  for (const [name, data] of Object.entries(files)) writeFileSync(resolve(folder, name), data)
  print({
    folder,
    files: Object.keys(files),
    counts: report.counts,
    warnings: [...warnings, ...compileWarnings],
    camera: report.camera,
    policy: staging?.policy,
    performance,
    take:action?.selected,
    skipped:action?.skipped,
  })
}
