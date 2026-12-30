import {dist} from '../src/construction/space'
import {expect,it} from 'vitest'
import {speechAt} from '../src/construction/performance/speech'
import type {MouthCue} from '../src/film/voice'

const cues:MouthCue[]=[
  {frame:0,shape:'round'},{frame:4,shape:'seal'},{frame:5,shape:'open'},
  {frame:9,shape:'teeth'},{frame:12,shape:'rest'}]
const line={first:101,frames:15,cues}

it('uses a zero-based cue at the first film frame and releases the face at the exclusive end',()=>{
  const at=(frame:number)=>speechAt(line,frame)
  expect(at(100)).toBeUndefined()
  expect(at(101)?.shape).toEqual('round')
  expect(at(104)?.shape).toEqual('round')
  expect(at(105)?.shape).toEqual('seal')
  expect(at(106)?.shape).toEqual('open')
  expect(at(110)?.shape).toEqual('teeth')
  expect(at(115)?.shape).toEqual('rest')
  expect(at(116)).toBeUndefined()
  const last=at(105)
  at(103)
  expect(at(105)).toEqual(last)
})

import {facialPose,type Beat} from '../src/construction/response/acting'

it('seals even for one frame, rounds the vowel and leaves both brows and lids alone',()=>{
  const face:Beat={keys:[[1,'worry',.89,.32],[200,'alarm',.61,.41]],time:42,focus:[1,3,5],blink:.41}
  const pose=(t:number)=>facialPose({...face,speech:speechAt(line,t)})
  expect(pose(105).mouth).toBe(0)
  expect(pose(102).purse).toBeGreaterThan(.4)
  expect(pose(108).mouth).toBeGreaterThan(pose(111).mouth*2)
  expect(pose(106).mouth).toBeLessThan(pose(108).mouth)
  expect(pose(104).mouth).toBeLessThan(pose(103).mouth)
  expect(pose(106).brow).toBe(facialPose(face).brow)
  expect(pose(102).acting.left).toEqual(facialPose(face).acting.left)
  expect(pose(105).lids).toEqual(facialPose(face).lids)
  expect(pose(114)).toEqual(facialPose(face))
  expect(pose(116)).toEqual(facialPose(face))
})

import {recordings,verifyRecording} from '../examples/life/farewell/recordings.mts'

it('matches the two readings word for word and verifies every original with the voice importer',()=>{
  const {Doubt,Concern,Goodbye}=recordings()
  expect(Doubt.sheet.words).toBe('We could go back.')
  expect(Doubt.sheet.words).toBe(Concern.sheet.words)
  expect(Doubt.sheet.speaker).toBe(Concern.sheet.speaker)
  expect(Doubt.sheet.hash).not.toBe(Concern.sheet.hash)
  expect(Doubt.sheet.frames-Concern.sheet.frames).toBe(12)
  expect(Goodbye.sheet.speaker).toBe('Ama')
  expect(Goodbye.sheet.frames).toBe(101)
  expect(()=>verifyRecording(Concern.sheet,Doubt.bytes)).toThrow(/hash/i)
  expect(()=>verifyRecording({...Doubt.sheet,frames:2},Doubt.bytes)).toThrow(/duration/i)
  const late={...Doubt.sheet,cues:[{frame:1,shape:'teeth' as const}]}
  expect(()=>verifyRecording(late,Doubt.bytes)).toThrow(/zero/i)
})

import {perform} from '../examples/life/farewell/stage.mts'
import {exchange,voices} from '../examples/life/farewell/dialogue.mts'

it('waits for the recording and the full pause before giving the second actor a line',()=>{
  const {oru,ama}=exchange('concern')
  expect(ama.first).toBe(oru.first+Math.ceil(voices.Concern.samples/1600)+38)
  expect(exchange('doubt').ama.first).toBe(ama.first+12)
  const begin=perform(oru.first,{})
  expect(begin.oru.face.speech?.shape).toBe('rest')
  expect(begin.ama.face.speech).toBeUndefined()
  expect(perform(oru.first+oru.frames-1,{}).oru.face.speech?.shape).toBe('rest')
  expect(perform(oru.first+oru.frames,{}).oru.face.speech).toBeUndefined()
  expect(perform(ama.first-1,{}).ama.face.speech).toBeUndefined()
  const answer=perform(ama.first+60,{})
  expect(answer.oru.face.speech).toBeUndefined()
  expect(answer.ama.face.speech?.shape).toBe('seal')
  expect(perform(ama.first+ama.frames,{}).ama.face.speech).toBeUndefined()
})

it('lets a soft speaker show the dental arch without replacing the underlying expression',()=>{
  const read=(t:number)=>{
    const {oru,ama}=perform(t,{})
    const head=(t<655?oru:ama).portrait.plan.items[0]!
    if(head.type!=='head')throw Error('Expected a constructed head')
    return head.planes!.bite
  }
  expect(read(596)).toBe('open')
  expect(read(607)).toBe('covered')
  expect(read(616)).toBe('open')
  expect(read(730)).toBe('covered')
  expect(read(735)).toBe('open')
  expect(read(795)).toBe('covered')
})

it('keeps the breath silent, breaks eye contact and lets Ama find Oru before she looks up',()=>{
  const at=(t:number)=>perform(t,{}).ama
  const down=at(727),up=at(771)
  const gap=at(691)
  expect(gap.face.speech?.shape).toBe('rest')
  expect(gap.face.blink).toBe(1)
  expect(down.place.world(down.face.focus)[1]).toBeLessThan(down.eye[1]-1)
  expect(up.place.world(up.face.focus)[1]).toBeGreaterThan(up.eye[1]-.5)
  expect(facialPose(down.face).acting.left.inner).not.toBe(facialPose(up.face).acting.left.inner)
})

it('carries the silent reaction into each close-up before the first word',()=>{
  for(const direction of ['doubt','concern'] as const){
    const before=perform(570,{direction}).oru,after=perform(571,{direction}).oru
    const a=facialPose(before.face),b=facialPose(after.face)
    expect(Math.abs(a.smile-b.smile)).toBeLessThan(.04)
    expect(Math.abs(a.blink-b.blink)).toBeLessThan(.04)
    expect(Math.abs(before.head[0]-after.head[0])).toBeLessThan(1)
    const tip=(p:typeof before)=>p.actor.right.seat.joints[1]!.points.at(-1)!
    expect(dist(tip(before),tip(after))).toBeLessThan(.02)
    const onB=direction==='concern'?612:623
    expect(facialPose(perform(onB,{direction}).oru.face).mouth).toBe(0)
  }
})

import {faceStyle} from '../src/construction/head'
import {designSurface} from '../src/construction/profile-form'

it('opens both vowels at the hinge and keeps the upper teeth fixed in the skull',()=>{
  const measure=(t:number)=>{
    const a=perform(t,{})
    const head=(t<655?a.oru:a.ama).portrait.plan.items[0]
    const style=faceStyle.strip().parse(head)
    const {motor,gap}=designSurface(style.planes!,style)
    const high=motor.upperArc(.5),low=motor.lowerArc(.5)
    return {high,air:high[1]-low[1],angle:motor.angle,gap}
  }
  for(const [shut,vowel] of [[612,616],[730,735]] as const){
    const a=measure(shut),b=measure(vowel)
    expect(a.angle).toBe(0)
    expect(a.gap).toBe(0)
    expect(b.high).toEqual(a.high)
    expect(b.air).toBeGreaterThan(.016)
    expect(b.air).toBeLessThan(2*b.gap)
  }
})
