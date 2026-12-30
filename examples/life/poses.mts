import actions from './actions.json'
import records from './inputs.json'
import first from './split.json'
import second from './transfer.json'
import {type LifeInput} from '../../src/construction/life/model.ts'

import {type PlayerId,type Build,defaultBuild} from '../../src/construction/life/company.ts'
export type Actor=PlayerId
export type Frame=Build
export type Method='prior'|'trained'|'basic'
type Action=Partial<LifeInput>&{name:string,slot:number}
export const presets=actions as unknown as Record<string,Action>
export const keys=Object.keys(presets)
export const bodies=first.splits.test.bodies as Frame[]
export const photos=(n:string)=>second.poses.includes(n)?second.cameras:first.splits.test.cameras
export const identity=(n:number|string)=>typeof n==='number'?keys[n]!:n
export const sourceKey=(frame:Frame,n:number|string)=>frame+'--'+identity(n)
export function shot(actor:Actor,n:number|string,slot?:number,options:Partial<LifeInput>={},frame:Frame=defaultBuild(actor)):LifeInput{
  const key=identity(n)
  if(!Object.hasOwn(presets,key))throw Error('Unknown action')
  const {name,slot:base,...action}=presets[key]!
  const pair=photos(key)[slot??base]
  if(!pair)throw Error('Unknown camera for '+name)
  return {format:'life-drawing/v1',actor,pose:records[sourceKey(frame,key) as keyof typeof records] as unknown as LifeInput['pose'],
    pass:'color',azimuth:pair[0]!,elevation:pair[1]!,...action,...options}
}
