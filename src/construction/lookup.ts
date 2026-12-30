import {drawingPractice,practiceText} from './practice'
import { drawingAdvice, lesson, lessons, searchLessons, type Lesson } from './lessons'

/** Keep explicit references and the frozen SkillOpt ranker independent.
 * Requested measurements can have precise methods even when a word
 * ranking favors the subject, its name, or an incidental word. */
function lookup(query: string) {
  const q = query.trim()
  const signals: string[] = []
  if (
    !q ||
    /^(?:[mf]\s*[:/]|force\b|mattesi\b|marvel\s+|buscema\s+)/i.test(q) ||
    lessons.some((l) => l.id === q.toLowerCase() || l.title.toLowerCase() === q.toLowerCase()) ||
    /^(?:[hrmf]\s*(?:pdf|p|page|\.)?\s*\d+)$/i.test(q) ||
    /\b(first|second|third|fourth|fifth|sixth|seventh) fold\b/i.test(q)
  )
    return { q, signals }
  // A possessive suffix would otherwise match the drawing term S-curve.
  const clean = q.replace(/['’]s\b/gi, '')
  const clauses = clean
    .toLowerCase()
    .slice(0, 2048)
    .split(/[.!?;\n]+/)
    .map((line) =>
      line
        .replace(/[^\p{L}\d]+/gu, ' ')
        .trim()
        .split(/\s+/)
        .slice(0, 160),
    )
  // Require local context. A second sentence about e.g. the hand
  // should not change the interpretation of a shoulder exercise.
  const around = (subject: RegExp, symptom: RegExp) =>
    clauses.some((terms) =>
      terms.some(
        (word, i) =>
          subject.test(word) && terms.slice(Math.max(0, i - 6), i + 7).some((w) => symptom.test(w)),
      ),
    )
  if (/\bpepper\s*(?:&|and)\s*carrot\b/i.test(clean)) signals.push('line-weight','shadow')
  if(/\b(natural (?:poses?|stance|standing|gesture)|weight (?:shift|on one (?:leg|hip))|standing at ease|contrapposto)\b/i.test(clean))
    signals.push('force-fork','force-rhythm')
  if(/\b(stiff|wooden|rigid|robotic)\s+(?:poses?|gesture|figure|torso|body|rhythm)\b/i.test(clean))
    signals.push('force-rhythm','force-torso','force-leader')
  if(around(/^(?:hand|hands|palm|bench|table|seat|stool|desk|seated)$/, /^(?:supports?|supporting|sit|sits|sitting|weight|rest|resting|lean|leans|leaning|brace|braced|touch)$/))
    signals.push('force-prop','force-gravity')
  if(around(/^(?:arm|legs?|limbs?|calf|forearm|outline|contours?)$/, /^(?:tubes?|pipes?|sausage|symmetric|mirrored|parallel|rubber)$/))
    signals.push('force-straight','force-stagger')
  if(around(/^(?:sleeves?|cloth|clothing|coat|shirt|garment|jacket|fabric)$/, /^(?:motion|bunches|bend|bending|compressed|tension|anchor|pulls?|wrinkles?)$/))
    signals.push('force-cloth','force-seam')
  if(/\b(wing ?beat|wing stroke|flapping|upstroke|downstroke)\b/i.test(clean))signals.push('force-wing')
  const overlap =
    /^(?:overlap(?:s|ped|ping)?|stack(?:s|ed|ing)?|coincid(?:e|es|ent|ing)|merge[ds]?|hide[sn]?|hidden|obscure[sd]?|disappear(?:ed|s|ing)?|together|crowded|crowding|collapse[ds]?|aligned|alignment|vanish(?:es|ed|ing)?|behind|skew(?:ed)?|lopsided)$/
  const scale =
    /^(?:bigger|big|smaller|small|larger|large|huge|tiny|giant|enormous|oversized|magnification|enlarged|swollen|stretched|distorted|gigantic|unequal|shrinks?|shrunk|sizes?)$/
  if (around(/^(?:shoulders?|clavicles?|collarbones?|hips?|pelvis)$/, overlap)) signals.push('counterpose')
  if (around(/^(?:wrists?|hands?|feet|foot|ankles?|arms?|boots?|knees?)$/, scale)) signals.push('cone')
  if (around(/^(?:eyes?|eyelids?|lids?|pupils?|irises)$/, overlap)) signals.push('eyelids')
  if (
    around(
      /^(?:boots?|heels?|soles?|feet|foot|toes?)$/,
      /^(?:float(?:s|ed|ing)?|sinks?|sinking|hover(?:s|ing)?|grounded|planted|contact|slipping)$/,
    )
  )
    signals.push('sole')
  if (
    around(
      /^(?:digits?|fingers?|thumbs?|fingertips?|knuckles?|palms?)$/,
      /^(?:handles?|grip(?:s|ping)?|grasp(?:s|ing)?|cylinders?|shafts?|contact|through|penetrate[sd]?)$/,
    )
  )
    signals.push('hand-pads')
  if(/\bforeshorten(?:ing|ed)?\b/i.test(clean))signals.push('push-depth')
  if(around(/^(?:finger|fingers|hands?|boots?|feet|arms?|legs?)$/,overlap))signals.push('air-gaps')
  if(around(/^(?:printing|print|shrink|tiny|small|reduced|thumbnail|reduction)$/, /^(?:lines?|masses|inks?|blacks?|legible|disappears?|detail|muddy)$/))signals.push('reduction-proof')
  if(/\bspot(?:ting)? (?:the )?blacks?\b/i.test(clean))signals.push('spot-blacks')
  if(/\bline of action\b/i.test(clean))signals.push('central-sweep')
  // A raised arm is also a torso question. Keep a more specific camera
  // or contact concern first. Keep plain arm bending and unrelated
  // clauses with the general ranker.
  const arms = /^arms?$/
  const folds = /^(?:armpits?|underarms?|axillae?|axillary)$/
  const opening = clauses.some((terms) => terms.some((t) => folds.test(t)))
  const raising =
    around(arms, /^(?:rais(?:e[ds]?|ing)|lift(?:s|ed|ing)?|up(?:raised|ward|wards)?)$/) ||
    clauses.some((terms) => {
      const s = terms.join(' ')
      return (
        /\b(?:arms?|hands?) (?:held |reach(?:ing)? )?(?:above|over) (?:\w+ )?head\b/.test(s) ||
        /\b(?:arms?|hands?|shoulders?) (?:held |reach(?:ing)? )?overhead\b/.test(s) ||
        /\boverhead (?:reach(?:es|ing)?|arms?|lift)\b/.test(s) ||
        (/\bshoulders?\b/.test(s) && /\breach(?:es|ing)? up\b/.test(s))
      )
    })
  const join = clauses.some((terms) => {
    if (!terms.some((word) => arms.test(word))) return false
    const s = terms.join(' ')
    const trunk = /\b(?:chest|torso|rib ?cage|ribs|body)\b/
    const attachment = /\b(?:connect(?:ions?|s|ed|ing)?|attach(?:es|ed|ing|ments?)?|join(?:s|ts?|ed|ing)?|meet(?:s|ing)?|merge[ds]?)\b/
    return trunk.test(s) && (attachment.test(s) || /\barms? (?:and|to) (?:the )?torso\b/.test(s))
  })

  if (opening || raising || join) {
    const rear = around(folds, /^(?:back|rear|posterior|lats?|latissimus)$/)
    if (opening && rear) signals.push('lats')
    else if (opening && around(folds, /^(?:ribs?|ribcage|serratus)$/)) signals.push('serratus')
    else if (opening && (!raising || around(folds, /^(?:front|anterior|chest|pecs?)$/))) signals.push('pectorals')
    if (raising || join) signals.push('girdle')
    signals.push('pectorals', 'lats', 'girdle', 'deltoid')
  }
  return { q: clean, signals:[...new Set(signals)] }
}
/** Use only explicit symptoms for a fallback when no study name matches. */
export function suggestedStudies(query: string) {
  return [...new Set(lookup(query).signals.map((id) => lesson(id).example))]
}

export function findDrawingMethods(query: string, limit = 6): Lesson[] {
  const { q, signals } = lookup(query)
  const n = Math.max(0, Math.min(lessons.length, Math.floor(limit)))
  if (!n || (query.trim() && !q)) return []
  const primary = signals.map(lesson)
  const other = searchLessons(q, n).filter((l) => !signals.includes(l.id))
  return [...primary, ...other].slice(0, n)
}

export function constructionAdvice(brief: string) {
  const { q, signals } = lookup(brief)
  const practice=drawingPractice(brief)
  const base = [drawingAdvice(q),...(practice?['Optional study. Keep the requested subject and light.',practiceText(practice)]:[])].join('\n')
  if (!signals.length) return base
  const cue = signals.map((id) => {
    const l = lesson(id)
    return '• ' + id + ' — ' + l.inspect + ' ' + l.revise
  })
  if (signals.some((id) => ['counterpose', 'cone', 'eyelids'].includes(id)))
    cue.push(
      'For a projection concern, use drawing_method diagnose on the Study. Compare the same joints in both views. Preserve intentional foreshortening.',
    )
  return [base, 'Check these specific concerns first.', ...cue].join('\n')
}
