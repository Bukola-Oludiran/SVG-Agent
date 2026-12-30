/** Optional closed captions for the effects. Both takes keep the same mix.
 * The end index is exclusive. Convert the row clock only at export. */
export const captions=[
  [1,44,'[Running footsteps and splashing water]'],
  [46,84,'[A rush of air through the gate]'],
  [86,127,'[Footsteps slow and stop]'],
  [132,163,'[Two quick breaths]'],
  [172,205,'[Pip chirps over the flutter of metal wings]'],
  [206,280,'[A deep creak rolls across the sky]'],
  [314,354,'[A tap, then a spring snaps back]'],
  [365,395,'[Another tap and rattle]'],
  [413,464,'[The key jingles softly]'],
  [479,516,'[A high, glassy ring]'],
  [525,547,'[Oru inhales]'],
  [547,590,'[Oru whistles three times]'],
  [601,634,'[A bright ringing builds]'],
  [635,672,'[A click, then a rising hiss]'],
  [673,725,'[Wings beat faster]'],
  [757,779,'[The catch clicks open]'],
  [779,819,'[A bell tolls. The clock starts ticking.]'],
  [825,868,'[A low call beneath the bell]'],
  [868,911,'[A burst of water]'],
  [918,958,'[Tiny fins whir past]'],
  [971,1017,'[The bell continues over the ticking]'],
  [1029,1081,'[The sixth stroke rings out]']
] as const
export const wordsAt=(frame:number)=>captions.find(([a,b])=>frame>=a&&frame<b)?.[2]??''
const two=(n:number)=>String(n).padStart(2,'0')
function stamp(n:number){
  const ms=Math.round((n-1)*1000/30)
  return '00:'+two(Math.floor(ms/60000))+':'+two(Math.floor(ms/1000)%60)+'.'+String(ms%1000).padStart(3,'0')
}
export const webVTT=()=>'WEBVTT\n\n'+captions.map(([a,b,text])=>stamp(a)+' --> '+stamp(b)+'\n'+text+'\n').join('\n')
