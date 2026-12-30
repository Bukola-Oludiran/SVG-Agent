import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {expect,it} from 'vitest'
import {umbraCommand as direct} from '../src/tools/umbra-cli.ts'
import {drawing,art} from '../examples/life/umbra/drawing.mts'
import {digest} from '../src/film/storage/model.ts'

it('exports the original pose across passes and can replay a subset from the drawing recipe',async()=>{
  const root=mkdtempSync(join(tmpdir(),'umbra-test-'))
  try{
    const out=join(root,'line'),again=join(root,'again')
    const line=await direct('film',{frame:'622',pass:'lines',out,layers:'Front,Crystal',width:'512'})
    expect(line).toMatchObject({quality:'detailed',pass:'lines',t:622,ok:true})
    const source=join(out,'source.json')
    const copy=await direct('',{source,out:again})
    expect(copy).toMatchObject({quality:'detailed',pass:'lines',t:622})
    checkReprint(out,again)
    const flat=await direct('film',{source,pass:'flat',out:join(root,'flat')})
    expect('world' in flat&&'world' in line&&flat.world===line.world).toBe(true)
    expect(digest(readFileSync(join(out,'frame.svg')))).not.toBe(digest(readFileSync(join(root,'flat','frame.svg'))))
  }finally{rmSync(root,{recursive:true,force:true})}
},90000)

function checkReprint(out:string,copy:string){
  for(const name of ['frame.svg','frame.png','source.json','contacts.json']){
    expect(digest(readFileSync(join(out,name)))).toBe(digest(readFileSync(join(copy,name))))
  }
}

it('rejects invalid frames, recipe combinations, unknown finishes and non-actor studies',async()=>{
  await expect(direct('film',{frame:'1.8',check:'true'})).rejects.toThrow()
  await expect(direct('film',{frame:'1801',check:'true'})).rejects.toThrow(/frame/i)
  await expect(direct('film',{frame:'1',pass:'glow',check:'true'})).rejects.toThrow(/pass/i)
  await expect(direct('film',{frame:'1',through:'80'})).rejects.toThrow(/check/i)
  await expect(direct('silent',{check:'true'})).rejects.toThrow(/film/)
  await expect(direct('film',{check:'true',out:'never'})).rejects.toThrow(/out/i)
  await expect(direct('film',{source:'unused',take:'unused'})).rejects.toThrow(/source/i)
  await expect(direct('film',{check:'true',cast:'pip'})).rejects.toThrow(/cast/i)
  expect(()=>art(11,{},'lines')).toThrow(/actor/i)
})

it('sends all and only the twelve named levels to a compact render',()=>{
  const image=drawing(1240,{})
  const cels=new Map<string,string>()
  const {record}=image.render(320,320,(k,b)=>cels.set(k,digest(b)))
  expect(record).toMatchObject({view:'shadow',part:'fit',pass:'color',quality:'detailed',tick:1240})
  expect(cels.size).toBe(12)
  for(const [name,row] of Object.entries(record.layers))expect(cels.get(name)).toBe(row.png)
  expect(record.svg).toBe(digest(art(1240,{}).image()))
})
