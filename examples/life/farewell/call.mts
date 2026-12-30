/** Follow two pulses over the last ridge. The second follows a different arc. */
import type {P} from '../../../src/construction/space.ts'
import {tracking} from '../../../src/construction/travel/course.ts'
import {at,ease} from '../station/company.mts'
import {group,round,ice,glint} from '../station/style.mts'
import {frame} from '../lantern/stage.mts'
import {ring,sparkTrail} from '../lantern/light.mts'
import {night,ink,scintilla} from './horizon.mts'

export const crossing=(t:number)=>t>=1147&&t<1267

function trace(n:number,echo:boolean):P{
  const k=at(n)
  const x=k([-44,-836],[-12,-76],[21,691],[39,1193],[68,1462],[96,1597])
  const y=k([-31,1436],[2,666],[29,451],[52,334],[81,472],[96,460])
  const ripple=ease(n,-13,18)-ease(n,66,95)
  return [x,y+(echo?93:-62)*ripple*Math.cos(.072*n-1.14)]
}

function relay(n:number,echo:boolean){
  const path=(u:number)=>trace(u,echo)
  const point=path(n),size=at(n)([-15,128],[8,78],[39,39],[68,16],[95,4])
  const visibility=1-ease(n,74,89)
  if(visibility===0)return ''
  const body=round(...point,5.4*size,'@honey',undefined,0,.637)+
    sparkTrail(n+64,u=>path(u-64),size,1,21)+scintilla(n,point,size*.96)
  return group(echo?'second-call':'first-call',body,'',visibility)
}

export function chase(t:number){
  const s=t-1147,pan=-839*ease(s,-23,92)
  const layers=night(t,pan,52-83*ease(s,-15,76))
  const c=tracking([0,0,0],0,0,1000,550)
  layers.Flight=relay(s+6,false)+relay(s-18,true)
  layers.Crystal=ring(...trace(83,false),s-75,92,26,ice)+ring(...trace(83,true),s-99,81,20,glint)
  return frame(layers,c,[],ink())
}
