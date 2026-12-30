/** Report distances in the construction's head units. A named support
 * has to stay on the same material point. A touch may move on the
 * surface. Neither is permission to cross through the surface. */
export type Rule=
  | {kind:'clear',gap:number,margin:number}
  | {kind:'touch',gap:number}
  | {kind:'support',gap:number,slip:number,load:number}
export function violation(rule:Rule,pierces=false){
  if(pierces)return 'crossing'
  if(!Number.isFinite(rule.gap))return 'invalid gap'
  if(rule.kind==='clear'){
    if(!(rule.margin>=0&&Number.isFinite(rule.margin)))return 'invalid margin'
    if(rule.gap<rule.margin)return 'inside margin'
    return
  }
  if(Math.abs(rule.gap)>1e-7)return 'lost contact'
  if(rule.kind==='support'){
    if(!(Math.abs(rule.slip)<=1e-7))return 'slip'
    if(!(rule.load>0&&Number.isFinite(rule.load)))return 'lost pressure'
  }
}

/** Re-pose at real subframes. Do not interpolate silhouettes or sweep
 * over a cut. The returned samples are evidence at the specified times,
 * not a continuous proof for an arbitrarily fast motion. */
export function* sweep(start:number,end:number,subdivisions=2){
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||end<start||
      !Number.isInteger(subdivisions)||subdivisions<1||subdivisions>64)
    throw Error('Choose an ordered frame range and 1 to 64 samples per frame')
  for(let t=start;t<end;t++)for(let j=0;j<subdivisions;j++)yield t+j/subdivisions
  yield end
}
