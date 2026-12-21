import {
  studyAction, type ActionRequest,
  constructDrawing,
  fitConstruction,
  stageConstruction,
  type ConstructionPlan,
  constructionSchema,
} from '../../../src/construction'
import { group } from '../../../src/illustration/art'
import { compileToSvg } from '../../../src/compile/resolve'
import { studySource } from '../../../src/construction/source'

import type { V } from '../../../src/construction/space'
type Job = { pose?:ActionRequest; plan: ConstructionPlan; validate?: boolean; framing?: 'fit' | 'stage' }
self.onmessage = ({ data }: MessageEvent<Job>) => {
  try {
    let { plan, framing } = data
    if (JSON.stringify(plan).length > 131072) throw Error('Use a plan with at most 128 KiB of compact JSON.')
    constructionSchema.parse(plan)
    if (data.validate) {
      self.postMessage({ valid: true })
      return
    }
    let action,staging
    if(data.pose){
      const {plan:rough,...selection}=studyAction(plan,data.pose)
      plan=rough
      action=selection
    }
    if (framing === 'fit') plan = fitConstruction(plan)
    if (framing === 'stage') {
      const selected = stageConstruction(plan)
      plan = selected.plan
      staging = { policy: selected.policy, candidates: selected.ranked.slice(0, 5) }
    }
    const wire: V[][] = []
    const { document, report } = constructDrawing(plan, 'study-', wire)
    const stride = Math.max(1, Math.ceil(wire.reduce((n, l) => n + l.length, 0) / 8800))
    const outlines = wire
      .map((l) => l.filter((_, i) => !i || i === l.length - 1 || i % stride === 0))
      .slice(0, 7500)
    if (!report.counts.paths)
      throw Error('This view has no marks. Select a different layer or fit the camera.')
    // Preserve the same named outer Study group as the MoonXML compiler.
    document.root.children = [group('study', document.root.children)]
    const { svg, warnings } = compileToSvg(document)
    const { xml } = studySource(plan)
    self.postMessage({ plan, report, svg, xml, warnings, staging, action, outlines })
  } catch (error) {
    const issue = (error as { issues?: { path: (string | number)[]; message: string }[] }).issues?.[0]
    self.postMessage({
      error: issue
        ? issue.path.join('.') + ' — ' + issue.message
        : String((error as Error).message ?? error).slice(0, 480),
    })
  }
}
