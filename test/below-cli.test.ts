import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {expect,it} from 'vitest'
import {belowCommand as direct} from '../src/tools/below-cli.ts'
import {art} from '../examples/life/below/drawing.mts'
import {digest} from '../src/film/storage/model.ts'

it('reopens the same reaction from a source file and reapplies direction explicitly',async()=>{
  const root=mkdtempSync(join(tmpdir(),'glass-draw-'))
  try{
    const out=join(root,'first'),copy=join(root,'again')
    const receipt=await direct('film',{frame:'858','answer-delay':'6',out,layers:'Shadows,Crystal',width:'448'})
    expect(receipt).toMatchObject({action:852,part:'ripple',quality:'detailed',ok:true})
    const source=join(out,'source.json')
    await direct('',{source,out:copy})
    const svg=readFileSync(join(copy,'frame.svg'))
    expect(digest(svg)).toBe(digest(readFileSync(join(out,'frame.svg'))))
    expect(digest(svg)).toBe(digest(art(858,{answerDelay:6}).image(['Shadows','Crystal'])))
    expect(await direct('',{source,'answer-delay':'0',check:'true'})).toMatchObject({action:858,ok:true})
  }finally{rmSync(root,{recursive:true,force:true})}
})

it('rejects invalid directions and reports the intended hand contacts',async()=>{
  const probe=await direct('film',{frame:'796',check:'true','answer-delay':'6'})
  expect(probe).toMatchObject({action:790,tick:796,ok:true})
  expect('gap' in probe&&probe.gap).toBeCloseTo(0,7)
  await expect(direct('',{frame:'1',check:'true','answer-delay':'13'})).rejects.toThrow()
  await expect(direct('',{through:'847'})).rejects.toThrow(/check/)
  await expect(direct('',{frame:'1801',check:'true'})).rejects.toThrow(/frame/)
  await expect(direct('film',{check:'true',angle:'new'})).rejects.toThrow(/angle/)
},30000)
