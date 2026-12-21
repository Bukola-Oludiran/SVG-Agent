/** Run after build.mts with a path to Oru.html and a scratch folder. */
import {chromium} from 'playwright'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {Resvg} from '@resvg/resvg-js'
import {compileToSvg} from '../../../src/compile/resolve'
import {constructDrawing} from '../../../src/construction'
import {turns} from './angles.mts'
const file=resolve(process.argv[2]||'out/face-study/Oru.html')
const sink=resolve(process.argv[3]||'out/test-folio')
mkdirSync(sink,{recursive:true})
const browser=await chromium.launch({headless:true})
const page=await browser.newPage({viewport:{width:1420,height:934},deviceScaleFactor:1,acceptDownloads:true})
const errors:string[]=[],checks:string[]=[]
const url=pathToFileURL(file).href
const pass=(s:string)=>{checks.push(s);console.log('OK',s)}
const shot=async(id:string)=>{await page.screenshot({path:join(sink,id+'.png'),fullPage:true,animations:'disabled'})}
const click=async(q:string)=>page.locator(q).click()
const tab=async(name:string)=>click('[data-tab="'+name+'"]')
const labelled=async(q:string)=>page.locator(q).innerText()
const set=async(id:string,n:number)=>{
 await page.locator('#'+id).evaluate((el,v)=>{
   const q=el as HTMLInputElement;q.value=String(v)
   q.dispatchEvent(new Event('input',{bubbles:true}))
 },n)
}
const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Unexpected horizontal scroll: '+page.url())
const exportFile=async(id:string)=>{
 const [d]=await Promise.all([page.waitForEvent('download'),click('#'+id)])
 const name=join(sink,d.suggestedFilename())
 await d.saveAs(name)
 const source=readFileSync(name,'utf8')
 if(name.endsWith('.svg')){
   assert(!/NaN|<image|<script|foreignObject|Infinity/i.test(source))
   const ids=Array.from(source.matchAll(/ id="([^"]+)"/g),m=>m[1])
   assert.equal(new Set(ids).size,ids.length,'Duplicate IDs in '+name)
   const p=new Resvg(source,{fitTo:{mode:'width',value:957}}).render()
   assert(p.pixels.some((b,i)=>i%4===0&&b<96&&p.pixels[i+3]!>0))
   writeFileSync(name+'.png',p.asPng())
 }
 return source
}
page.setDefaultTimeout(10000)
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,140))})
page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network '+r.url())})
try{
 await page.goto(url)
 assert.equal(await labelled('#degree'),'36° right')
 await fits()
 await shot('portrait')
 const initial=await exportFile('savePose')
 const p=JSON.parse(await exportFile('savePlan'))
 assert.deepEqual([p.camera.azimuth,p.camera.elevation],[-36,8])
 const {document:doc}=constructDrawing(p)
 assert.equal(compileToSvg(doc).svg,initial)
 pass('Initial ink and polar angle. The exported plan reproduces the exact SVG.')
 await click('#detail button[value=mouth]')
 await click('#guides')
 await shot('mouth-wires')
 const crop=await exportFile('savePose')
 assert(crop.includes('<circle'))
 await click('[data-y="90"]')
 assert.equal(await labelled('#degree'),'90° right')
 assert.equal((await exportFile('savePlan')).includes('"elevation": 0'),true)
 await click('#detail button[value=ear]')
 await shot('ear-side')
 await click('#guides')
 await page.keyboard.press('ArrowLeft')
 assert.equal(await labelled('#degree'),'110° right')
 await click('#detail button[value=mouth]')
 assert.match(await labelled('#observation'),/cheek hides/)
 await click('#reset')
 pass('True profile, hidden mouth, construction, cropped SVG and arrow keys')
 for(const height of ['level','above']){
    await click('#elev button[value='+height+']')
    for(const expression of ['grin','arc','speak']){
       await click('#act button[value='+expression+']')
       for(let i=0;i<turns.length;i++){
          await set('yaw',i)
          const a=turns[i]!
          const t=a===0?'Front':Math.abs(a)+'° '+(a<0?'right':'left')
          assert.equal(await labelled('#degree'),t)
          assert((await page.locator('#pose svg path').count())>4)
       }
    }
 }
 pass('All 126 independent head drawings load in the viewer')
 await tab('map')
 for(const item of ['mouth','ear']){
    await click('#part button[value='+item+']')
    for(let i=0;i<37;i++){
        await set('probe',i)
        assert.equal(await page.locator('#mapart circle').count(),8)
        assert.doesNotMatch(await labelled('#number'),/NaN|Infinity/)
    }
    const frame=await page.locator('rect[data-plot="0"]').boundingBox()
    assert(frame)
    await page.mouse.move(frame.x+frame.width/2,frame.y+frame.height/2)
    await page.mouse.down()
    await page.mouse.move(frame.x+.35*frame.width,frame.y+.64*frame.height,{steps:4})
    await page.mouse.up()
    const at=Number(await page.locator('#probe').inputValue())
    assert(at>0&&at<17,'Projection drag for '+item+' landed at '+at)
    await click('#center')
    await shot(item+'-map')
    await exportFile('saveSection')
    await set('probe',item==='mouth'?9:26)
    await exportFile('saveSection')
 }
 pass('All 74 movable sections, eight landmarks per cut, four exported maps')
 await tab('pages')
 assert.equal(await page.locator('#pageChoice button').count(),7)
 for(let i=0;i<7;i++){
    await click('#pageChoice button[value="'+i+'"]')
    await exportFile('saveSheet')
 }
 await click('#openSheet')
 assert(await page.locator('dialog').isVisible())
 await page.keyboard.press('Escape')
 await shot('revision')
 pass('All seven sheets enlarge, save as vectors and render again offline')
 await tab('fit')
 for(const mood of ['calm','focus','worry','laugh','startle']){
    await click('#cue button[value='+mood+']')
    assert.equal((await labelled('#case')).split(' ')[0]!.toLowerCase(),mood)
    assert(await page.locator('#fitted path').count()>40)
 }
 await click('#zoomFit')
 await shot('fitted')
 await exportFile('saveFit')
 assert.equal(JSON.parse(await exportFile('saveCue')).items[0].id,'study')
 pass('Five expression pairs, detail crops and optional mouth plans')
 await tab('scene')
 await shot('action')
 for(const step of ['clean','silhouette','finish']){
    await click('#stage button[value='+step+']')
    const q=JSON.parse(await exportFile('saveAction'))
    assert.equal(q.spot?.pass??'clean',step)
 }
 await exportFile('saveScene')
 pass('Action drawing with three saved ink passes')
 for(const width of [1015,904,768,390,340]){
    await page.setViewportSize({width,height:864})
    for(const id of ['turn','map','pages','fit','scene']){
       await tab(id)
       if(id==='turn')await click('#reset')
       await fits()
       if(width===390&&['turn','map','fit'].includes(id))await shot('phone-'+id)
    }
 }
 await page.goto(url+'#study=map&part=mouth&section=8')
 await page.reload()
 assert.equal(await page.locator('#probe').inputValue(),'8')
 assert.equal(await page.locator('#map').isVisible(),true)
 await page.goto(url+'#study=turn&angle=999&expression=unknown')
 await page.reload()
 assert.equal(await labelled('#degree'),'36° right')
 assert.deepEqual(errors,[])
 pass('Phone and tablet layouts, safe links, no network traffic, no script errors')
 writeFileSync(join(sink,'checks.json'),JSON.stringify({checks,errors},null,2))
} finally{await browser.close()}
