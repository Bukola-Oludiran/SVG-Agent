/** Candidate placements on a side plane, in head heights. Distances
 * are from the brow vertical. These describe drawings, not anatomy norms. */
export const sideChoices={
  dome:{short:.81,round:.886,full:.945,long:.99},
  turn:{shallow:.302,angle:.386,high:.448,low:.512},
  ear:{front:.407,near:.488,center:.553,back:.626},
  socket:{flat:.091,light:.126,wrap:.168,deep:.201},
  plane:{recede:[.08,.006,-.005,-.041],soft:[.09,.019,.006,-.016],upright:[.105,.034,.02,.006],strong:[.14,.055,.041,.028]},
} as const
export type SideRule={ [K in keyof typeof sideChoices]:keyof typeof sideChoices[K] }
export const firstSide:SideRule={dome:'short',turn:'shallow',ear:'front',socket:'flat',plane:'upright'}
export function sideStations(cfg:SideRule){
 const d=sideChoices.dome[cfg.dome],r=sideChoices.turn[cfg.turn]
 const [nose,upper,lower,chin]=sideChoices.plane[cfg.plane]
 return {
   back20:d*.927,back50:d*.988,back70:d*.856,back75:d*.766,jaw85:r,jaw95:r*.563,
   ear:sideChoices.ear[cfg.ear],eye:sideChoices.socket[cfg.socket],nose,upper,lower,chin,
 }
}
