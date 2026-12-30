/** Distances use the same head units as the running path. The moon
 * gate drawing uses 32 drawing units per head. Only its stonework
 * has a depth. Light, water and the opening are passable. */
export const gate={
  distance:130,height:13.991,scale:32,
  inner:266,outer:395,halfDepth:.375,
  towerOffset:427,towerLevel:117,towerScale:.631,towerSpan:306,towerTop:-338,towerBottom:1910
} as const
export const landingDeck={radius:6.32,halfWidth:4.24,from:-12,to:-1.75,depth:1.421,approachDepth:.559} as const
