import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {expect,it} from 'vitest'
import {farewellCommand as direct} from '../src/tools/farewell-cli.ts'

it('saves a line drawing and replays the same actor and pose from a page recipe',async()=>{
  const root=mkdtempSync(join(tmpdir(),'direction-'))
  try{
    const out=join(root,'proof'),again=join(root,'again')
    const flags={out,frame:'29',pass:'lines',layers:'Front',direction:'doubt',width:'512'}
    const info=await direct('silent',flags)
    expect(info).toMatchObject({t:29,tick:449,pass:'lines',quality:'detailed',ok:true})
    const source=join(out,'source.json')
    const replay=await direct('',{source,out:again,width:'512'})
    expect(replay).toMatchObject({tick:449,take:{performance:'silent',direction:'doubt'}})
    for(const name of ['frame.svg','frame.png','contacts.json','source.json']){
      expect(readFileSync(join(out,name)).equals(readFileSync(join(again,name)))).toBe(true)
    }
  }finally{
    rmSync(root,{force:true,recursive:true})
  }
},90000)

it('rejects contradictory input, out-of-range frames and unrecognized directions before drawing',async()=>{
  await expect(direct('silent',{frame:'151',check:'true'})).rejects.toThrow(/frame/i)
  await expect(direct('film',{direction:'pride',check:'true'})).rejects.toThrow(/direction/i)
  await expect(direct('film',{check:'true',out:'unused'})).rejects.toThrow(/out/i)
  await expect(direct('film',{take:'unknown',source:'unknown'})).rejects.toThrow(/source/i)
  await expect(direct('silent',{smile:'3',check:'true'})).rejects.toThrow(/smile/i)
})

it('checks both on-deck poses and the interval between them without exporting cels',async()=>{
  const data=await direct('silent',{direction:'doubt',frame:'28',through:'29',check:'true'})
  expect(data).toMatchObject({ok:true,first:28,last:29,counts:{frames:2,adjacent:1,contacts:12}})
  await expect(direct('silent',{frame:'10',through:'8',check:'true'})).rejects.toThrow()
  await expect(direct('silent',{frame:'1',through:'151',check:'true'})).rejects.toThrow()
},30000)
