/** Selected exposures for the contact study. The second variants change one setting. */
export type Negative={
  name:string
  version:string
  pass?:'silhouette'
  delay?:number
  alt:string
}
export type Plate={
  beat:string
  focus:[number,number]
  title:string
  description:string
  t:number
  lens:'river'|'tower'|'close'
  actor:'oru'|'ama'
  variants:Negative[]
}
export const plates:Plate[]=[
  {beat:'Transfer',focus:[50,48],title:'Two hands, one key',t:37,lens:'tower',actor:'oru',
    description:'Oru closes three fingertips around the bow. Ama still supports the shaft. Switch to the silhouette to see the spaces between the fingers.',
    variants:[
      {name:'The transfer',version:'Color',alt:'Oru catches the brass ring while Ama holds the key on her palm.'},
      {name:'Silhouette',version:'Silhouette',pass:'silhouette',alt:'The two arms, the loop of the key and the open fingers in silhouette.'}]},
  {beat:'Stop',focus:[19,90],title:'The braking step',t:125,lens:'river',actor:'oru',
    description:'Oru takes her weight on the left heel as the gate closes. Her sash swings past her hips. Both of Ama’s boots are still in the air.',
    variants:[{name:'The brake',version:'Color',alt:'Oru checks her stride in front of the closing gate. Ama follows.'}]},
  {beat:'Touch',focus:[57,74],title:'An empty hand',t:234,lens:'close',actor:'oru',
    description:'Oru keeps the key in her right hand. She opens her left and waits. The two hands meet for the last eleven frames.',
    variants:[{name:'The wait',version:'Color',alt:'Oru offers her open glove to Ama. Their fingertips meet in the sunlight.'}]},
  {beat:'Recast',focus:[39,52],title:'Six frames longer',t:55,lens:'tower',actor:'ama',
    description:'Ama takes the key in this version. Oru lets go on frame 52 or 58. Compare her glove against the shaft on frame 55. Ama already carries all the weight in both takes.',
    variants:[
      {name:'Recast',version:'Release 52',alt:'The key lifts from Oru’s glove after the first release.'},
      {name:'Delayed release',version:'Release 58',delay:6,alt:'Oru’s glove stays at the shaft for six more frames.'}]}
]
