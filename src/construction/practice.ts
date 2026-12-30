/** Optional live studies for the drawing assistant. Preserve the order
 * and source of retrieved book methods. Keep the editable request next
 * to the example so a suggestion can be tried directly. */
import {strongCast} from './shadow-policy'
import type {PerformanceRequest} from './performance'
import type {ExampleId} from './library'
export type Practice={
 example:ExampleId
 performance:PerformanceRequest
 check:string
}
export function drawingPractice(query:string):Practice|undefined{
  const q=query.slice(0,2048).toLowerCase().replace(/[-_]+/g,' ')
  const plain=/\b(line(?:s| art)? only|without (?:any )?(?:effects|shadows?|lighting|shading)|no (?:added )?(?:light|lighting|effects|shadows?|shading)|unlit|plain lines?|flat line art)\b/.test(q)
  if(/\b(natural (?:poses?|stance|gesture|standing)|contrapposto|weight shift|one hip|standing at ease|seated|sit(?:s|ting)? (?:on\b|down\b)|listen(?:ing|s)? (?:pose|with|at)|cupp?ed? (?:a |the )?hand (?:near|at|by) (?:the )?ear|(?:oru|ama|sena|miro) (?:listen(?:s|ing)?|sit(?:s|ting)?|wait(?:s|ing)?|lean(?:s|ing)?|push(?:es|ing)?|touch(?:es|ing)?)|stiff (?:pose|figure)|(?:bench|stool|palm support)|force (?:prop|rhythm|fork|leader|torso))\b/.test(q)){
    const beat=/\b(stool|seat|seated|sit|sitting|sits)\b/.test(q)?'sit':
      /\bpush/.test(q)?'push':/\btouch/.test(q)?'touch':
      /\b(lean\w*|prop|palm|bench)\b/.test(q)?'lean':/listen|hand .*ear/.test(q)?'listen':'wait'
    const named=q.match(/\b(oru|ama|miro|sena)\b/)?.[0]
    const example=named==='ama'||named==='miro'||named==='sena'?named:named==='oru'?'oru-ready':beat==='sit'?'ama':'oru-ready'
    return {example,performance:{
      force:{beat,side:/\bleft\b/.test(q)?'left':'right'},finish:{mode:'line'}},
      check:'Find the loaded contact. Compare the rib and pelvic turns. Check the free knee and the space under the elbow in a second view.'}
  }
  const stronger=/\b(?:stronger|deeper|darker|strong|deep|dark) (?:cast )?shadows?\b/.test(q)
  const shadows=stronger||/\b(cast shadows?|form shadows?|shadow shapes?|direction of (?:the )?light|shadow stud(?:y|ies)|shadows? and line weights?|line weights? and shadows?)\b/.test(q)
  const weights=/\b(line ?weights?|stroke widths?|brush pressure|pen pressure|pepper\s*(?:&|and)\s*carrot)\b/.test(q)
  const small=/\b(seams?|crease[sd]?|hair strands?)\b/.test(q)&&/\b(too heavy|too dark|thick|too bold|lighter)\b/.test(q)
  if(small||weights||shadows){
    const mode=plain||small||(!shadows&&weights)?'line':
       stronger?'both':q.includes('cast shadow')&&!q.includes('form')?'cast':
       q.includes('form shadow')&&!q.includes('cast')?'form':'both'
    return {example:small?'sena':mode==='line'?'oru-worry':'ama-key',performance:{finish:{mode,...(stronger&&mode==='both'?{recipe:{...strongCast}}:{}),...(small?{touch:'light' as const}:{})}},
      check:small?'Ease pressure on the interior seams. Preserve the eye and the outside edge.':
        mode==='line'?'Compare the outside edge, an overlap and one fold at the same pen size. Check the result at thumbnail size.':
        stronger?'Compare the shadow of the frames on the cheek. Keep the pen size and the turning planes unchanged.':
        'Check the shadow of the glasses on the cheek. Keep the pose and camera fixed as you turn the light.'}
  }
  if(/\b(extreme foreshortening|foreshorten(?:ed|ing)? (?:a |the )?(?:hand|fist|arm|knee|leg|foot|boot)|toward the lens)\b/.test(q))
    return {example:'oru-ready',performance:{depth:{focus:/\b(boot|sole|foot|leg)\b/.test(q)?'sole':q.includes('knee')?'knee':q.includes('fist')?'fist':'palm'},finish:{mode:'line'}},
      check:'Compare the end faces in perspective. Keep the trailing limbs and both eyes readable.'}
  if(/\b(dynamic pose|jumping pose|running pose|line of action|dynamic poses|pose in motion)\b/.test(q))
    return {example:'oru-ready',performance:{action:{beat:q.includes('jump')?'bound':'sprint'},finish:{mode:'line'}},
      check:'Check the opposition of ribs and hips, the waist bridge, the cuff and the instep.'}
  if(/\b(facial acting|facial expressions?|asymmetric expression|worried face)\b/.test(q))
    return {example:'oru-worry',performance:{acting:{emotion:'question',strength:.84},finish:{mode:'line'}},
      check:'Compare brow and lid changes in three quarters. Keep the jaw and dental arch.'}
  if(/\b(pear shape[ds]?|pear torso|body silhouettes?|character diversity|character designs?)\b/.test(q))
    return {example:'ama',performance:{fit:true,finish:{mode:'line'}},
      check:'Follow the outline from the lower ribs through the waist, belly and supporting legs. Compare Sena and Miro at the same scale.'}
  if(/\b(stage two|two subjects|hand and (?:the )?key|two characters|space between (?:the )?fingers)\b/.test(q))
    return {example:'ama-key',performance:{actor:'ama',scene:{partner:'pip',lead:'left'},finish:{mode:'line'}},
      check:'Follow the gaze to the key. Inspect the gap at the closest fingertip.'}
}
export function practiceText(p:Practice){
 return [p.check,"svg-agent construct draw "+p.example+" --perform '"+JSON.stringify(p.performance)+"' --out study"].join('\n')
}
