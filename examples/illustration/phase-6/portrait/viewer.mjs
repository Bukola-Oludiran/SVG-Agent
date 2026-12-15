// Build the offline review from the verified M71 previews and the motion export.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const work=process.argv[2]
const read=f=>readFileSync(join(work,f),'utf8')
function preview(id){
 const text=read('review/'+id+'/index.html')
 const data=text.match(/<script id="dataset" type="application\/json">([\s\S]+?)<\/script>/)
 if(!data)throw Error('Missing M71 data')
 const {report,plates}=JSON.parse(data[1])
 return {report,images:[plates.reference,plates.candidate]}
}
const pair=preview('anonymous'), solar=preview('solar')
const reveal=JSON.parse(read('review/reveal.json'))
if(reveal.review.pair!==pair.report.review.pair)throw Error('Review pair mismatch')
const data={pair,solar,reveal,movie:readFileSync(join(work,'movie/study.mp4')).toString('base64')}
const html=readFileSync(new URL('viewer.html',import.meta.url),'utf8')
writeFileSync(join(work,'index.html'),html.replace('/*EVIDENCE*/',()=>JSON.stringify(data).replaceAll('<','\\u003c')),{flag:'wx'})
