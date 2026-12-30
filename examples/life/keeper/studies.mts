import {readFileSync as read,writeFileSync as write,mkdirSync as mkdir} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Resvg} from '@resvg/resvg-js'
import {levels} from './scene.mts'
import {doc} from '../wind/ink.mts'
import type {Exposure,Level} from './scene.mts'
import type {Trail} from './traces.mts'
const [base,where,paths,checks]=process.argv.slice(2)
if(!base||!where||!paths||!checks)throw Error('Supply the performance directory, study folder, guide file and contact report')
const root=base,dir=where
const guide:Trail[]=JSON.parse(read(paths,'utf8')).main
mkdir(dir,{recursive:true})
const readRow=(n:number)=>{
 const name=String(n).padStart(4,'0')
 const b=read(join(root,'Vectors',name+'.json.gz'))
 const info=JSON.parse(read(join(root,'Records',name+'.json'),'utf8'))
 if(createHash('sha256').update(b).digest('hex')!==info.archiveHash)throw Error('Archive mismatch '+n)
 return JSON.parse(gunzipSync(b).toString()) as {defs:string,art:Exposure}
}
const txt=(x:number,y:number,w:number,str:string,font='Georgia',color='#ffeccc',sp=0)=>'<text x="'+x+'" y="'+y+'" font-family="'+font+'" font-size="'+w+'" fill="'+color+'" letter-spacing="'+sp+'">'+str+'</text>'
const gold='#ffc570',mint='#77d9cf'
const tag=(x:number,y:number,w:number,t:string,color=mint)=>txt(x,y,w,t,'Menlo',color,.9)
const title=(n:string,h:string,t:string)=>tag(82,72,25,'A SONG FOR SIX    /    CHAPTER VI',gold)+tag(2147,72,25,n.toUpperCase(),gold)
 +txt(78,153,72,h)+txt(82,203,28,t,'Arial','#bbc9db')+'<path d="M82 242H2478" fill="none" stroke="#435373" stroke-width="2"/>'
const plate=(x:number,y:number,w:number,data:Buffer)=>'<image x="'+x+'" y="'+y+'" width="'+w+'" height="'+(w*9/16)+'" xlink:href="data:image/png;base64,'+data.toString('base64')+'"/>'
function exportStudy(h:number,art:string,path:string){
 const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="2560" height="'+h+'"><rect width="2560" height="'+h+'" fill="#0c1427"/>'+art+'</svg>'
 const image=new Resvg(svg,{font:{loadSystemFonts:true}}).render()
 write(join(dir,path+'.png'),image.asPng(),{flag:'wx'})
 console.log(path,image.width,image.height)
}
function render(art:string,w:number){
 return new Resvg(doc(art),{fitTo:{mode:'width',value:w},font:{loadSystemFonts:false}}).render().asPng()
}

const cutList=[
 [43,'Through the gate'],[145,'The last step'],[191,'Between the towers'],
 [291,'The sleeping city'],[368,'A minute short'],[444,'A glance'],
 [495,'The brass key'],[566,'The whistle'],[636,'The spark'],
 [689,'Over the rooftops'],[763,'One more try'],[850,'She sees them'],
 [924,'A fountain of fish'],[949,'Between friends'],[1080,'The city swims east']
] as const
function frames(){
 let art=title('01   /   02','The Last Minute of Night','Oru and Ama follow a mechanical kingfisher through the moon gate. Somewhere above the clouds, the clock still reads 5:59.')
 for(const [i,[n,t]]of cutList.entries()){
   const {art:pieces,defs}=readRow(n),w=776,x=82+(i%3)*810,y=284+Math.floor(i/3)*538
   art+=plate(x,y,w,render(defs+levels.map(k=>pieces[k]).join(''),w))
   art+=tag(x,y+485,27,String(n).padStart(4,'0'))+txt(x+101,y+486,37,t)
   global.gc?.()
 }
 exportStudy(2994,art,'frames')
}
const moments=[
 [93,4,['Oru','Ama'],'Shortening the stride'],
 [186,11,['Pip'],'The bank above the roofs'],
 [331,9,['Pip'],'The first failed tap'],
 [636,12,['Pip'],'Lifting the spark'],
 [763,10,['Pip'],'The catch releases'],
 [949,5,['Fish'],'A fish passes between them']
] as const
function onion(){
 let art=title('02   /   02','Weight, flight and contact','The two fainter drawings come before and after each pose. White rings mark contact. The numbers give the three film frames.')
 for(const [i,[n,step,who,t]]of moments.entries()){
    const q=readRow(n),w=1184,x=82+(i%2)*1212,y=285+Math.floor(i/2)*779
    const selected:readonly Level[]=who
    const drawing=(d:number,o:number)=>{
      const pieces=d?readRow(n+d*step):q
      const cell=render(pieces.defs+selected.map(l=>pieces.art[l]).join(''),w)
      return '<g opacity="'+o+'">'+plate(x,y,w,cell)+'</g>'
    }
    const other=levels.filter(k=>!selected.includes(k)&&k!=='Light')
    art+=plate(x,y,w,render(q.defs+other.map(l=>q.art[l]).join(''),w))
    art+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+(w*9/16)+'" fill="#101531" opacity=".52"/>'
    art+=drawing(-1,.34)+drawing(1,.52)+drawing(0,1)
    for(const mark of guide[n-1]!.marks){
      if(!mark.solid)continue
      const px=x+mark.points.at(-2)!*w/1920,py=y+mark.points.at(-1)!*w/1920
      if(px<x||px>x+w||py<y||py>y+w*9/16)continue
      art+='<circle cx="'+px+'" cy="'+py+'" r="15" fill="none" stroke="#12102d" stroke-width="6"/>'
        +'<circle cx="'+px+'" cy="'+py+'" r="15" fill="none" stroke="#fffde4" stroke-width="3"/>'
    }
    art+=tag(x,y+719,26,[n-step,n,n+step].map(k=>String(k).padStart(4,'0')).join('  /  '))+txt(x+405,y+719,37,t)
    global.gc?.()
 }
 exportStudy(2638,art,'onion')
}
if(process.argv[6]!=='onion')frames()
if(process.argv[6]!=='frames')onion()
const {rows:_,...measurements}=JSON.parse(read(checks,'utf8'))
const report={...measurements,cuts:cutList.map(([frame,title])=>({frame,title})),
    onion:moments.map(([frame,step,exposed,action])=>({frame,step,exposed,action})),
    units:'Contact distances use the local rig scale. Pixel errors use the 1920 × 1080 camera. The motion trails follow screen positions.'}
write(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
