/** Verify the portable viewer and the actual SVG / JSON downloads.
 * After build.mts, pass Figure Studio.html and a scratch directory.
 * If Drawing Lab is next to it, check the handoff too. */
import {chromium} from 'playwright'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {Resvg} from '@resvg/resvg-js'
import {draft,start,draw} from './instrument'
const file=resolve(process.argv[2]||'out/studio/Figure Studio.html')
const sink=resolve(process.argv[3]||'out/test-figure')
mkdirSync(sink,{recursive:true})
const browser=await chromium.launch({headless:true})
const page=await browser.newPage({viewport:{width:1440,height:955},acceptDownloads:true})
const errors:string[]=[],checks:string[]=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('External request '+r.url())})
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))})
const pass=(step:string)=>{checks.push(step);console.log('OK',step)}
const capture=async(id:string)=>page.screenshot({path:join(sink,id+'.png'),fullPage:true,animations:'disabled'})
const done=async()=>{
 await page.waitForSelector('#board[aria-busy=false]',{timeout:60000})
 assert.equal(await page.locator('#error').innerText(),'')
 assert.equal(await page.isDisabled('#save-svg'),false)
 assert.equal(await page.locator('#drawing path').count()>0,true)
 assert.deepEqual(errors,[])
}
const press=async(field:string,value:string,wait=true)=>{
 const q=page.locator('[data-'+field+'="'+value+'"]')
 await q.click()
 if(wait)await done()
 assert.equal(await q.getAttribute('aria-pressed'),'true')
}
const set=async(id:string,v:number,wait=true)=>{
 await page.locator('#'+id).fill(String(v))
 if(wait)await done()
}
const val=(id:string)=>page.locator('#'+id).innerText()
const save=async(name:string,ext:'svg'|'json')=>{
 const action=page.waitForEvent('download')
 await page.click(ext==='svg'?'#save-svg':'#save-plan')
 const f=await action
 assert(f.suggestedFilename().endsWith('.'+ext))
 const path=join(sink,name+'.'+ext)
 await f.saveAs(path)
 const data=readFileSync(path,'utf8')
 if(ext==='svg'){
  assert(!/<(?:image|script|foreignObject)\b/i.test(data))
  assert(!data.includes('id="preview"'))
  assert(!/(NaN|Infinity|undefined)/.test(data))
  const image=new Resvg(data,{fitTo:{mode:'width',value:918}}).render()
  assert.equal(image.width,918);assert.equal(image.height,data.includes('id="rib-section"')?638:918)
  writeFileSync(join(sink,name+'-export.png'),image.asPng())
 }
 return data
}
const numeric=async(id:string)=>parseFloat((await val(id)).replace('−','-'))
const firstLength=draft(start).span
try{
 await page.goto(pathToFileURL(file).href)
 await done()
 await capture('start')
 const a=await save('opening','svg')
 assert.equal(await numeric('length'),firstLength)
 const first=draft(start)
 assert.ok(a.includes(first.shoulder)&&a.includes(first.ghost)&&a.includes(first.views.chest.join(' ')))
 assert.equal(await numeric('rise'),first.rise)
 for(const width of [320,375,420,650,768,962,963,1024,1280,1600]){
   await page.setViewportSize({width,height:width>=963?834:796})
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Overflow at '+width)
   const lot=await page.locator('button').evaluateAll(nodes=>nodes.filter(n=>n.clientWidth<n.scrollWidth-1).map(n=>n.textContent))
   assert.deepEqual(lot,[],'Clipped controls at '+width+' / '+lot.join(', '))
   if([375,963,1280].includes(width))await capture('width-'+width)
 }
 pass('Offline start, exact projected guides and ten viewport widths')
 await press('mode','slice')
 const section=await save('cutaway','svg')
 assert(section.includes(first.slice)&&section.includes(first.section.axial)&&first.section.covered)
 await capture('cutaway')
 await press('pose','rest')
 assert.notEqual(await page.locator('#rib-section').innerHTML(),'')
 assert.ok((await save('cutaway-rest','svg')).includes(draft({...start,elevation:14}).section.axial))
 await press('pose','high')
 pass('Rib and skin sections through the exact tip at rest and raised')
 await press('mode','folds')
 await press('lens','low')
 await capture('low')
 const under=await save('low','svg')
 assert(under.includes(draft({...start,az:67,el:-36}).folds))
 const preserved=await numeric('rise')
 await press('lens','back')
 assert.equal(await numeric('rise'),preserved)
 await capture('back')
 await press('pose','level',false)
 await set('plane',0)
 const lateral=await save('side-lift','svg')
 const length=await numeric('length'),rise=await numeric('rise')
 await set('plane',90)
 assert.equal(await numeric('length'),length)
 assert.equal(await numeric('rise'),rise)
 const front=await save('front-lift','svg')
 assert.notEqual(front,lateral)
 assert.ok(front.includes(draft({...start,elevation:90,plane:90,az:167,el:6}).folds))
 pass('Arm at the same height in two directions, unchanged collarbone length and tip height')
 await press('mode','neck')
 await press('side','right')
 await press('lens','side')
 await capture('neck')
 const right=await save('neck','svg')
 assert.ok(right.includes(draft({...start,elevation:90,plane:90,side:'right',az:-90,el:0}).neck))
 await press('model','male',false)
 await press('pose','over',false)
 await set('bend',71,false)
 await set('swivel',22,false)
 await set('roll',98,false)
 await set('shrug',.045,false)
 await set('plane',38,false)
 await press('lens','turn',false)
 await page.check('#both')
 await page.check('#coat')
 await press('mode','structure')
 const last={...start,model:'male',side:'right',elevation:169,plane:38,bend:71,swivel:22,roll:98,
   shrug:.045,az:-26,el:-6,both:true,coat:true} as const
 await capture('sleeves')
 const svg=await save('last','svg')
 const goal=draw(last,false)
 assert(svg.includes(goal.groups)&&svg.includes(draft(last).structure))
 const plan=JSON.parse(await save('last','json'))
 assert.deepEqual(plan,goal.plan)
 assert.equal(plan.items.length,3)
 const actor=plan.items[0]
 assert(actor?.type==='figure')
 assert.deepEqual(actor.leftArm,actor.rightArm)
 pass('Rapid edits, mirrored study side, two fitted sleeves, both arms and matching SVG and JSON')
 await press('mode','rough')
 await press('view','full')
 await page.uncheck('#ghost')
 await done()
 const full=await save('rough','svg')
 assert(full.includes('viewBox="0 0 1000 1000"')&&!full.includes(draft(last).ghost))
 const rough=JSON.parse(await save('rough','json'))
 assert.deepEqual(rough,draw(last,true).plan)
 await capture('rough')
 await press('mode','ink')
 await press('model','neutral')
 await press('pose','rest')
 await press('lens','front')
 await page.focus('#board')
 await page.keyboard.press('ArrowRight')
 await done()
 assert.equal(await val('angle'),'5° / 0°')
 const box=(await page.locator('#board').boundingBox())!
 const x=box.x+box.width*.5,y=box.y+box.height*.5
 await page.mouse.move(x,y);await page.mouse.down()
 await page.mouse.move(x+147,y-32,{steps:6});await page.mouse.up()
 await done()
 assert.notEqual(await val('angle'),'5° / 0°')
 await page.click('#reset');await done()
 assert.equal(await save('reset','svg'),a)
 pass('Construction, whole figure, keyboard, camera drag and exact reset')
 const lab=join(dirname(file),'Drawing Lab.html')
 if(existsSync(lab)){
   await page.goto(pathToFileURL(lab).href)
   const ready=async()=>{
      await page.waitForSelector('#busy[hidden]',{state:'attached',timeout:65000})
      assert(!await page.locator('#fail').isVisible())
   }
   await ready()
   await page.setInputFiles('#file',join(sink,'last.json'))
   await page.waitForFunction(()=>document.querySelector('#title')?.textContent==='last')
   await ready()
   await page.click('#export')
   const got=page.waitForEvent('download')
   await page.click('[data-format=svg]')
   const path=join(sink,'lab-round-trip.svg')
   await (await got).saveAs(path)
   const result=readFileSync(path,'utf8')
   assert.equal(result.slice(result.indexOf('<g '),result.lastIndexOf('</svg>')),goal.groups)
   pass('Opened the saved pose in Drawing Lab and recovered the identical ink paths')
 }
 assert.deepEqual(errors,[])
 writeFileSync(join(sink,'verification.json'),JSON.stringify({checks,errors},null,2)+'\n')
}finally{await browser.close()}
