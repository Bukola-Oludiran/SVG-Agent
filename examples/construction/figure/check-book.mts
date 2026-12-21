/** Local end-to-end check of the index, its links and downloads. */
import {chromium} from 'playwright'
import {readFileSync,existsSync,mkdirSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const file=resolve(process.argv[2]||'out/lab/Start Here.html')
const dir=dirname(file),shots=resolve(process.argv[3]||'out/check-book')
mkdirSync(shots,{recursive:true})
const skip=process.argv.includes('--draft')
const errors:string[]=[]
const browser=await chromium.launch({headless:true})
try{
 const page=await browser.newPage({acceptDownloads:true})
 page.setDefaultTimeout(7000)
 page.on('pageerror',e=>{console.error('Page error',e.message);errors.push(e.message)})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,190));errors.push(m.text().slice(0,190))}})
 const shot=async(id:string,fullPage=false)=>page.screenshot({path:join(shots,id+'.png'),fullPage,animations:'disabled'})
 const painted=async(sel='#old,#new')=>page.waitForFunction(s=>{
    const imgs=Array.from(document.querySelectorAll<HTMLImageElement>(s))
    return imgs.length>0&&imgs.every(a=>a.naturalWidth>0&&a.complete)
 },sel)
 const save=async(k:string)=>{
   const a=page.locator('#'+k)
   const attr=await a.getAttribute('href')
   assert(attr?.startsWith('blob:'))
   const event=page.waitForEvent('download')
   // A burst of more than ten downloads in one second can lose a click.
   await a.click({delay:182})
   const output=await event
   const bytes=readFileSync(await output.path(),'utf8')
   return {bytes,name:output.suggestedFilename()}
 }
 const links=async()=>{
   const urls=await page.locator('a').evaluateAll(list=>list.map(a=>(a as HTMLAnchorElement).href))
   for(const u of urls)if(u.startsWith('file:')){
     if(skip&&u.includes('Evidence/'))continue
     const f=fileURLToPath(u)
     assert(f.startsWith(dir+'/')&&existsSync(f),'Link '+u)
   }
 }
 await page.setViewportSize({width:1360,height:932})
 await page.goto(pathToFileURL(file).href)
 await painted()
 const count=await page.locator('button[data-pose]').count()
 assert.equal(count,12)
 await shot('first')
 for(let j=0;j<count;j++){
   await page.locator('[data-pose="'+j+'"]').click()
   await painted()
   assert.equal(await page.locator('[data-pose][aria-pressed=true]').count(),1)
   const plan=await save('plan'),svg=await save('svg')
   assert(plan.name.endsWith('.json')&&svg.name.endsWith('.svg'))
   const name=plan.name.slice(4,-5)
   const obj=JSON.parse(plan.bytes)
   assert.deepEqual(obj,JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)),'reference',name+'.json'),'utf8')))
   assert.equal(await page.locator('[data-pose="'+j+'"]').innerText(),obj.items[0].leftArm.spread+'°')
   assert(svg.bytes.startsWith('<svg ')&&svg.bytes.includes('<path ')&&!/<image|<script/.test(svg.bytes))
   if(j===7)await shot('rear-side')
 }
 console.log('12 SVG downloads and 12 plans matched their archived inputs')
 await page.click('[data-pose="10"]')
 await page.click('[data-mode="forms"]');await painted()
 assert(await page.isVisible('#legend'))
 const folds=await save('svg'),bones=await save('save-bones')
 assert(folds.bytes.includes('id="study-folds"')&&bones.bytes.includes('id="study-bones"'))
 assert(folds.bytes.includes('scale(1.95)')&&!/undefined|NaN/.test(folds.bytes+bones.bytes))
 await shot('guides-back')
 await page.click('[data-pose="3"]');await painted();await shot('guides-front')
 await page.click('[data-pose="10"]')
 await page.click('[data-mode="overlay"]')
 assert(!(await page.isVisible('#legend')))
 await painted();await shot('overlay')
 await page.click('[data-mode="split"]')
 await page.fill('#split','34')
 assert.equal(await page.locator('#split').getAttribute('aria-valuetext'),'34% before, 66% after')
 await page.focus('#split');await page.keyboard.press('ArrowRight')
 assert.equal(await page.inputValue('#split'),'35')
 await page.click('[data-size="wide"]')
 await painted();await shot('wipe')
 await page.click('#next');await page.click('#next')
 assert.equal(await page.locator('button[data-pose="0"]').getAttribute('aria-pressed'),'true')
 await page.click('#prev')
 assert.equal(await page.locator('button[data-pose="11"]').getAttribute('aria-pressed'),'true')
 for(const s of ['build','figure','shoulder','ink','flat']){
   await page.click('[data-pass="'+s+'"]')
   await painted('#key');await links()
   assert.equal(await page.locator('#pass-svg').getAttribute('href'),'The Clock Key/'+s+'.svg')
   if(s==='flat')await shot('key')
 }
 console.log('Pair, overlay, cut position, crop, angle and five full drawing passes')
 for(const [id,n] of Object.entries({head:7,lift:4,body:7,all:18})){
   await page.click('[data-tag="'+id+'"]')
   assert.equal(await page.locator('#gallery button').count(),n)
 }
 await page.locator('#gallery button').first().click()
 for(let i=0;i<18;i++){
   await painted('#plate')
   await links()
   assert.equal(await page.locator('#sheet-no').innerText(),String(i+1).padStart(2,'0')+' / 18')
   if(i===13)await shot('shoulders')
   if(i<17)await page.keyboard.press('ArrowRight')
 }
 await page.keyboard.press('ArrowLeft');await page.click('#close')
 const folders=await page.locator('#choose option').count()
 assert.equal(folders,23)
 for(let n=0;n<folders;n++){
   await page.selectOption('#choose',{index:n});await links()
 }
 console.log('18 sheet pairs, three topic filters and 23 project links')
 await page.goto(pathToFileURL(file).href)
 await page.evaluate(()=>window.scrollTo(0,0))
 await painted()
 const sizes=[[1360,932],[1024,768],[900,803],[824,901],[700,950],[631,857],[430,923],[393,852],[375,760],[320,640]] as const
 for(const [width,height] of sizes){
   await page.setViewportSize({width,height})
   const overlap=await page.evaluate(()=>{
     const b=document.querySelector('#poses div:last-child button:last-child')!.getBoundingClientRect()
     const c=document.querySelector('.pager')!.getBoundingClientRect()
     const issues=[]
     if(document.body.scrollWidth>innerWidth)issues.push('overflow')
     if(c.x<b.right&&c.bottom>b.y&&c.y<b.bottom)issues.push('pager')
     for(const a of document.querySelectorAll<HTMLButtonElement>('button[data-pose],.toolbar button')){
       const p=a.getBoundingClientRect()
       if(!p.width)continue
       const el=document.elementFromPoint(p.x+p.width/2,p.y+p.height/2)
       if(el&&el!==a&&!a.contains(el as Node))issues.push(a.textContent)
     }
     return issues
   })
   if([900,700,393,320].includes(width)||overlap.length)await shot('book-'+width)
   if(overlap.length)errors.push([width,...overlap].join(' '))
 }
 await page.setViewportSize({width:393,height:852})
 await page.click('[data-mode="overlay"]');await painted()
 await shot('phone-overlay')
 await page.click('[data-tag="lift"]');await page.locator('#gallery button').last().click()
 await painted('#plate');await shot('phone-sheet');await page.keyboard.press('Escape')
 assert.deepEqual(errors,[])
 if(!skip){
   await page.goto(pathToFileURL(join(dir,'Evidence','Results.html')).href)
   assert.equal(await page.locator('article').count(),11)
   await links();await painted('img')
   assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
   await shot('results-phone')
   await page.setViewportSize({width:1300,height:935})
   await shot('results')
   assert.deepEqual(errors,[])
 }
 console.log('10 widths, no clipped page edges, overlaps, page exceptions or network requests')
}finally{await browser.close()}
