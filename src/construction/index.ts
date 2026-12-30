import {readGaps} from './air'
export {gapSchema,readGaps,type GapRequest,type GapResult} from './air'
import type {MeshRecord} from './surface-ink'
export {attachInk,inkSurfaces, type InkSurface} from './attach-ink'
export {inkTrace,type Trace,type SurfaceInk} from './surface-ink'
import { expandRecipe } from './recipe'
export { expandRecipe, editPlan, type Changes, type StudyRecipe } from './recipe'
import { observeAlignment } from './alignment'
export {
  lengthenLens,
  diagnoseProjection,
  describeProjection,
  projectionRows,
  type ProjectionTest,
  type Alignment,
} from './alignment'
export { expressions, poseExpression, type Expression } from './expression'
import { sheetDrawing } from './sheets'
import { applyVariation } from './variations'
export {
  comparisonSheet,
  comparisonOptions,
  comparisonLabels,
  applyVariation,
  type Comparison,
} from './variations'
export type { Variation } from './board'
import { blendItem, drawBlend } from './fillet'
import { checkSchema, checkDrawing } from './checks'
import { review } from './review'
import { latheItem, drawLathe } from './lathe'
import { sightItem, drawSight } from './sight'
import { squareItem, transferItem, drawSquares, drawTransfer } from './layout'
import { drapeItem, drawDrape } from './drape'
import { figureItem, type Side } from './pose'
import { readFoldSections } from './fold-section'
export type { FoldSections } from './fold-section'
import { drawFigure } from './figure'
import { handItem, footItem, drawHand, drawFoot } from './extremities'
import { headItem, drawHead } from './head'
import { siteItem, drawSite } from './site'
import { aircraftItem, drawAircraft } from './aircraft'
import { vehicleItem, drawVehicle } from './vehicle'
import { z } from 'zod'
import { Board, setup } from './board'
import { drafting, drawDraft } from './drafting'
import { sectionItems, drawSections } from './sections'
import { renderBoard } from './render'
import {rememberCaster} from './sun-view'
import { O, type V } from './space'

export const itemSchema = z.discriminatedUnion('type', [
  blendItem,
  latheItem,
  sightItem,
  squareItem,
  transferItem,
  drapeItem,
  figureItem,
  handItem,
  footItem,
  headItem,
  siteItem,
  aircraftItem,
  vehicleItem,
  ...drafting,
  ...sectionItems,
])
export const constructionSchema = z
  .object({
    ...setup,
    checks: z.array(checkSchema).max(64).default([]),
    items: z.array(itemSchema).min(1).max(128),
  })
  .strict()
export type ConstructionPlan = z.input<typeof constructionSchema>
export type ConstructionItem = ConstructionPlan['items'][number]
export type PreparedPlan = z.output<typeof constructionSchema>

export function prepareDrawing(input: unknown, capture?: V[], wire?: V[][],onMesh?:(m:MeshRecord)=>void,byItem?:Map<string,V[]>) {
  if(byItem&&!capture)throw Error('Supply a capture array to collect points by item.')
  return prepareBoard(constructionSchema.parse(expandRecipe(input)), capture, wire,onMesh,byItem)
}
/** Cut the shoulder in model space, then return the samples in world space.
 * The selected arm is anatomical left or right, independent of the camera. */
export function foldSections(input: unknown, side: Side = 'left', stations = [.34,.50,.67], actor?: string) {
  const plan = constructionSchema.parse(expandRecipe(input))
  if (plan.sheet) throw Error('Use one view for a fold section.')
  const available = plan.items.filter(q => q.type === 'figure' && (!actor || q.id === actor))
  if (available.length !== 1) throw Error('Choose one figure with --actor ID.')
  const figure = available[0]!
  if (figure.type !== 'figure') throw Error('Choose a figure.')
  const meshes: MeshRecord[] = []
  const sleeves = new Set<string>()
  if (figure.garment !== 'study') for (const item of plan.items) {
    if (item.type !== 'drape' || !item.crown || !item.bind?.fit || item.bind.figure !== figure.id) continue
    const {a,elbow,b} = item.bind
    if (a===side+'Shoulder' && elbow===side+'Elbow' && b===side+'Wrist') sleeves.add(item.id)
  }
  prepareBoard({...plan, layers:['values'], light:{...plan.light,mode:'flat'},spot:undefined},
    undefined,undefined,m=>{
      if (m.part.owner===figure.id || (sleeves.has(m.part.owner) && m.key===m.part.owner+'-cloth')) meshes.push(m)
    })
  return readFoldSections(figure,meshes,side,stations,sleeves)
}
function prepareBoard(plan: PreparedPlan, capture?: V[], wire?: V[][],onMesh?:(m:MeshRecord)=>void,byItem?:Map<string,V[]>) {
  // A standalone portrait can carry the same mounted accessories as
  // a figure. Reserve the existing portrait budget for that case too.
  const portrait=plan.items.some(q=>q.type==='figure'&&q.faceDetail==='portrait'&&q.face.planes||
    q.type==='head'&&q.planes&&plan.spot?.features==='portrait'&&
      plan.items.some(k=>'mount' in k&&k.mount?.item===q.id))
  // A second subject or multipart wardrobe can add boots, cuffs, gear
  // and a complete prop hierarchy. Bound their shared reserve once.
  const parts=portrait?plan.items.filter(q=>('mount' in q&&q.mount)||(q.type==='drape'&&q.bind)).length:0
  const collect=!capture&&plan.layers.includes('ink')&&plan.spot?.shadows?.amount
      ?(m:MeshRecord)=>{rememberCaster(m);onMesh?.(m)}
      :onMesh
  const b = new Board(plan,capture,wire,collect,!portrait?85000:parts>=8?160000:128000)
  // The body is built first. Identify any fitted, capped sleeves so
  // it can continue the garment down to the moving underarm seam.
  for(const q of plan.items){
    if(q.type!=='drape'||!q.crown||!q.bind?.fit||!q.bind.elbow)continue
    const {a,b:tip,elbow,figure}=q.bind
    for(const side of ['left','right'])if(a===side+'Shoulder'&&elbow===side+'Elbow'&&tip===side+'Wrist')
       b.sleeves.set(figure+'/'+side,q.color)
  }
  for (const item of plan.items) {
    const start=capture?.length??0
    const p = b.part('at' in item ? item : { id: item.id, at: O, rotate: O, scale: 1 })
    try {
      switch (item.type) {
        case 'fillet':
          drawBlend(p, item)
          break
        case 'lathe':
          drawLathe(p, item)
          break
        case 'sight':
          drawSight(p, item)
          break
        case 'square':
          drawSquares(p, item)
          break
        case 'transfer':
          drawTransfer(p, item)
          break
        case 'drape':
          drawDrape(p, item)
          break
        case 'figure':
          drawFigure(p, item)
          break
        case 'hand':
          drawHand(p, item)
          break
        case 'foot':
          drawFoot(p, item)
          break
        case 'head':
          drawHead(p, item, item.bust,false,item.neck)
          break
        case 'site':
          drawSite(p, item)
          break
        case 'aircraft':
          drawAircraft(p, item)
          break
        case 'vehicle':
          drawVehicle(p, item)
          break
        case 'patch':
        case 'combine':
        case 'loft':
        case 'slice':
        case 'orthos':
          drawSections(p, item)
          break
        default:
          drawDraft(p, item)
      }
      if(capture&&byItem)byItem.set(item.id,capture.slice(start))
      if (item.type === 'figure' || item.type === 'head') observeAlignment(p, item.type === 'figure')
    } catch (e) {
      throw Error(
        'Construction ' + item.id + ' (' + item.type + '): ' + (e instanceof Error ? e.message : String(e)),
      )
    }
  }
  if(!capture&&plan.layers.includes('ink'))for(const stroke of plan.details??[])
    if((b.meshes.get(stroke.mesh)??0)<=stroke.index)b.warn('Missing host for surface stroke '+stroke.id)
  if(!capture&&plan.gaps?.length&&plan.layers.some(s=>s==='ink'||s==='values'||s==='anatomy'))b.report.gaps=readGaps(b.faces,plan.gaps,plan.size)
  if (!capture && plan.checks.length)
    checkDrawing(b, plan.checks, new Set(plan.items.filter((i) => 'at' in i).map((i) => i.id)))
  return { board: b, plan }
}
export function constructDrawing(input: unknown, prefix = '', wire?: V[][]) {
  const data = constructionSchema.parse(expandRecipe(input))
  if (data.sheet) {
    const choices =
      data.sheet.kind === 'compare'
        ? data.sheet.choices.map((s) => {
            try {
              return constructionSchema.parse(applyVariation(data, s))
            } catch (error) {
              throw Error(
                'Comparison ' + s.name + '. ' + (error instanceof Error ? error.message : String(error)),
              )
            }
          })
        : []
    return {
      ...sheetDrawing(data, prefix, (p, capture) => prepareBoard(p, capture).board, choices),
      plan: data,
    }
  }
  const { board, plan } = prepareBoard(data, undefined, wire)
  const result = renderBoard(board, prefix)
  result.report.evidence = review(plan, result.report)
  return { ...result, plan }
}
export type { SheetInfo, SheetView } from './sheets'
export { wheelEnvelope } from './wheel-envelope'
export { supportContact, checkSchema, type CheckRequest, type CheckResult } from './checks'
export { layers, media, type StudyReport } from './board'
export { viewSchema, camera } from './space'
export * from './draft'
export { registerUnderlay, matchConstruction, type Underlay } from './registration'
export { continueSections } from './extension'
export { twoCurve, readSections, profile, surfacePoint, wrapDistance, cutDistance, trim } from './sections'
export { fillet } from './forms'
export { tangentStrip } from './fillet'
export { strokeCheck } from './drafting'
export {limbSection,type LimbSection,type LimbSite,on as limbPoint} from './limb-section'
export {armBones,legBones,type ArmBones,type LegBones} from './long-bones'
export {bladeSection,type BladeSection} from './blade-section'
export {armDirection,shoulderFrame,type Girdle} from './girdle'
export {axilla,type Axilla} from './axilla'
export {torsoModel,ribCage,type RibCage,type Torso} from './torso'
export {bodyMeasures,physiqueSchema,type Measures,type Physique} from './proportions'
export {pelvicBasin,type PelvicBasin} from './pelvis'
export {firstShoulder,shoulderRun,type ShoulderRule} from './shoulder-rule'
export {fittedShoulder} from './shoulder-performance'
export {neckModel,bustNeck,neckStyle,carryHead,type Neck,type NeckStyle} from './cervical'
export { limbAcross,figurePose, reachChain, fromAnatomy, balanceOf } from './pose'
export { fitConstruction, fitView, envelope } from './framing'
export {
  stageConstruction,
  trainedView,
  baselineView,
  candidates,
  rankViews,
  type ViewPolicy,
} from './staging'
export { findDrawingMethods, constructionAdvice } from './lookup'
export { lessons, books, locator, exercise, lesson, describe, searchLessons, type Lesson } from './lessons'
export { examples, example, studyLessons, type ExampleId } from './library'
export { transferWitness } from './layout'
export {headLevels,headSurface,faceStyle,type FaceStyle} from './head'
export {planeDesign,type Planes} from './profile-form'
export {noseModel} from './nasal'
export {cranialArc} from './occipital'
export {jawModel,type Jaw} from './jaw'
export {jawBorder,jawOutline} from './jaw-outline'
export {fittedJaw} from './jaw-performance'
export {jawCorner,simpleJaw,type JawRule} from './jaw-rule'
export {earModel} from './auricle'
export {fittedEarControls} from './ear-performance'
export {dentalCore,type DentalCore} from './dental'
export {oralModel} from './oral'
export {studyHead,checkHeadProfile,headStudySchema,headViews,type HeadStudy} from './study-head'
export {measureProfile,squareAxes} from './ruler'
export {locateMouth} from './mouth-policy'
export {mouthControls,seedMouth,mouthCues,type MouthCue,type MouthRule} from './mouth-cue'
export {fittedMouth,fittedMouthControls} from './mouth-performance'
export { aimDigit, type Contact, type FingerAngles } from './grip'
export { handSkeleton, footSkeleton } from './extremities'
export { clothSurface, foldKinds } from './drape'
export { condition, castPoint, pressureRibbon } from './media'
export {verbs, actionRequest, rankActions, studyAction, poseRoughs, studyGesture, firstAction, trainedAction, actionPolicy, firstVolume, rankVolumes, volumeCandidates,type VolumePolicy,
 type ActionRequest,type Verb,type ActionPolicy} from './action'
export { spotInk, bodyStages,isBodyStage,inkPolicy, firstInk, inkPasses, type InkRequest, type InkPolicy } from './ink-policy'
export { drawingStage,drawingStages,type DrawingStage } from './scaffold'
export { loadedStrokes } from './brush'

export { performDrawing, performanceSpec, finishDrawing, finishSpec,
  type PerformanceRequest, type PerformanceReport, type FinishRequest } from './performance'
export { beatSchema, beats, type BeatInput } from './dynamics'
export { performBeat } from './flight'
export { advancingPose, approachSchema, depthSubjects, type Approach } from './advance'
export { directDepth } from './depth-space'
export { performFace, faceBeat, actingSpec, emotions, type Acting } from './acting'
export { castMember, studyHead as designHead, studyBuild, headShapes, bodyShapes, castSpec, type Cast } from './cast'
export { shapeBody, outlineFigure, outlineSpec, outlines, type Outline } from './silhouette'
export { refineCharacter, accentFace, accentSpec, accents } from './accent'
export { composeDrawing, composeSpec } from './composition'
export { stageExchange } from './exchange'
export { directScene, sceneSpec, type SceneRequest } from './scene'
export { weightPolicy } from './line-weight-policy'
export { tonePolicy, strongCast } from './shadow-policy'
export { weightSchema, type WeightRule } from './line-weight'
export { shadowSpec, toneRule, type ToneRule } from './shadow-rule'
export { touchPolicy, fineTouch } from './touch-policy'
export { touchSchema, type Touch } from './touch'
export {forceSpec,forcePose,type ForceRequest,type ForceSpec,type ForceResult} from './force/pose'
export {loadRange,supportMargin,palmAxes,palmOffset,seatOffset,type Bearing} from './force/support'
export {animalLeg,wingStroke,type Footing} from './force/animals'
export {forceLessons} from './force/lessons'
export {forceFlow,turnAccents,routeSchema,routes,type Route} from './force/flow'
export {studyView,type StudyView} from './force/view'
export {drawForce,studyArt,studyLayers} from './force/drawing'
export {crossing,benchMotion,timing,listenMotion,listening} from './force/timing'
export {contourStops,blockLimb,contourAt,evenShape,type ShapeRule} from './force/shape'
export {forceRule} from './force/policy'
export {drapeAtBend,type Cloth} from './force/cloth'
export {segmentSpec,segmentLengths,measureSegments,measureMPFB,type Segments} from './force/segments'
export {lifeCues,type LifeCues} from './life/cues'
export {lifeDrawing,stage as lifeStage,type LifeInput,type Stage as LifeStage} from './life/model'
export {volume as lifeVolume,card as lifeCard} from './life/volume'
export {lifeSvg} from './life/drawing'
export {lifeBust,lifeBustSvg} from './life/bust'
export {headPlan as lifeHeadPlan,type PortraitOptions} from './life/cast'
export {shoulderPivot,type ShoulderMode} from './life/shoulder'
export {lifeSurface,type LifeSurface} from './life/surface'
export {neckChain,neckSurface,neckTurnTo,type NeckChain,type NeckSurface} from './life/neck'
export {neckArt,neckGuide} from './life/neck-art'
export {portraitSeat} from './life/neck-portrait'
export {measured as lifeEdges} from './life/guide'
export {marksSchema,marks as lifeMarks,overlay as lifeOverlay} from './life/overlay'
export {lifeMoves,editLifePose,type LifeMoves} from './life/adjust'
export {directLifePose,lifeDirection,type LifeDirection} from './life/direct'
export {buildTransfer,transferPose,handCue,type TransferPose} from './handoff/controller'
export {support as keySupport,keyBalance,balancePoint,type Hold,type Support as KeySupport} from './handoff/load'
export {weightTrack} from './handoff/compliance'
export {inspectTransfer,type TransferCheck} from './handoff/inspect'
export {figures as transferFigures,exchange as transferHands,layers as transferSurfaces,type Exchange} from './handoff/draw'
export {clockKey} from './handoff/key'
export {windSupport,windingPose,type WindGrip,type WindingSupport} from './winding/grip'
export {plantedPalm,fitBrace} from './winding/brace'
export {workingElbow,wield,type WorkingPose} from './winding/reach'
export {fitStance,footAt,sole as bootSole,type Step as BootStep,type Foot as BootPose} from './winding/step'
export {supportCues,massCue} from './winding/balance'
export {makeSpring,camLift,dock as dockKey,fitSocket,keyProfile,exposedKey,type Drive as WindingDrive,type Socket as KeySocket} from './winding/spring'
export {inspectWinding,type WindingCheck} from './winding/inspect'
export {drawWorkingPose,workingHands} from './winding/print'
export {stand as stageReaction} from './response/stage'
export {timing as reactionTiming,cameraTrack,cameraCut,type CameraCut,type Revision as ReactionRevision} from './response/take'
export {facialPose,focusMark,inspectEyes,reaction,type Beat as ReactionBeat,type FaceKey} from './response/acting'
export {palmPoint,openArms,seats as palmSeats,type PalmMark} from './response/support'
export {movingFloor,suspend,hanger,type Floor as MovingFloor,type Inputs as PendulumInputs} from './lantern/swing'
export {cradle as cradleHandle,bear as supportHandle,gaps as handleGaps,closed as handleClosure} from './lantern/grip'
export {hardware as lanternFrame,shell as lanternShell} from './lantern/hardware'
export {weightLine,balanceOnDeck,supportPolygon as deckSupport} from './lantern/balance'
export {placement,bend,tracking,onPlatform,wrapAngle,type Path as TravelPath,type Placement,type Camera as TrackingCamera,type Plate as TrackingPlate} from './travel/course'
export {stride,sprint,bound,type Strike as FootStrike,type Gait,type Run as FootRun,type Motion as StrideMotion} from './travel/stride'
export {runStance,running,type Drive as RunDrive,type FollowThrough,type Arc as ArmArc} from './travel/runner'
export {closestSweep,trace as contactTrace,transit as contactTransit,castTransit,wallTransit,
  type Trace as ContactTrace,type FittedMotion} from './contact/transit'
export {certifyMotion,certifyArms,type ArmPose,type SurfacePose} from './contact/chord'
export {panelTests,selectedPanels,motionPanels,panelTransit,type PanelTest,type PanelSnapshot} from './contact/motion'
export {headSkin,collarLoad,type HeadSkin} from './contact/head'
export {assembly as contactAssembly,checkDress,partners as contactPartners,touching as solidContact,contactLines,
  type Solid as ContactSolid,type Assembly as ContactAssembly,type Hit as ContactHit} from './contact/solids'
export {footing,against as againstWall,cutsWall,type Barrier,type Deck,type SetParts,type PrintMark} from './contact/scenery'
export {sweep as contactTimes,violation as contactViolation,type Rule as ContactRule} from './contact/rules'
export {checkPanels,betweenActors,type Crossing as PanelCrossing} from './contact/panels'
export {envelope as torsoEnvelope,handProbes,handGap} from './contact/envelope'
export {arrival,type Bearing as ArrivalBearing} from './keeper/arrival'
export {docking} from './keeper/dock'
export {backbone,profile as swimView,flipper,handPoint,type Swim,type Profile as SwimProfile} from './keeper/leviathan'
export * as performance from './performance'
export {keeperTime,approach as keeperApproach} from './keeper/ratchet'
export {fishBody,starts as fishLaunches,plume as fishArc} from './keeper/shoal'
