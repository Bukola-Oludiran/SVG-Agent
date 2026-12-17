// Each row is a drawing in cuff space. Landmarks run clockwise, from the
// back of the wrist through three fingers and a thumb to the palm heel.
// keys/swat.png, reading across then down. Tuck is a turn breakdown.
import {pathToFileURL} from 'node:url'
import {g,at,tr,fade,paint as u,path as p,line as l,oval as o,ink,cream,gold,navy,dark,round as r} from '../ink.mjs'
const source=name=>pathToFileURL(process.env.SVG_AGENT_DIR+'/src/characters/'+name+'.ts')
const {contourSpan}=await import(source('drawing-interval'))
const {spacing}=await import(source('interval'))
const poses={
 rest:[
 [-13,-25],[6,-43],[41,-52],[77,-47],[100,-36],
 [116,-19],[124,7],[117,26],[106,36],[97,33],
 [87,41],[71,42],[61,39],[56,34],
 [47,42],[30,43],[21,38],[15,31],
 [4,36],[-10,33],[-17,27],[-20,6]],
 tuck:[
 [-14,-28],[8,-42],[40,-51],[76,-54],[96,-48],
 [113,-37],[122,-12],[117,2],[111,9],[104,10],
 [101,23],[92,33],[80,34],[73,31],
 [69,39],[56,45],[43,44],[36,39],
 [25,45],[9,44],[-5,33],[-17,14]],
 fist:[
 [-19,-31],[8,-42],[32,-62],[65,-70],[87,-65],
 [102,-55],[108,-43],[107,-31],[104,-24],[101,-21],
 [108,-10],[109,3],[104,13],[99,17],
 [102,26],[97,44],[83,55],[65,60],
 [48,60],[26,52],[5,41],[-15,29]],
 reach:[
 [-17,-25],[0,-42],[27,-57],[56,-72],[80,-80],
 [104,-81],[120,-71],[122,-58],[119,-50],[114,-45],
 [126,-42],[134,-29],[131,-13],[121,-3],
 [123,11],[116,23],[98,32],[77,36],
 [60,43],[38,45],[10,39],[-12,26]],
 edge:[
 [-14,-29],[6,-56],[25,-91],[43,-124],[55,-136],
 [65,-141],[74,-142],[82,-137],[85,-130],[85,-126],
 [95,-118],[96,-100],[91,-81],[85,-68],
 [95,-60],[97,-46],[91,-28],[85,-21],
 [75,2],[54,24],[23,33],[-8,26]],
 // Preserve the knuckle volume through the rapid rotation after impact.
 roll:[
 [-16,-27],[13,-48],[45,-62],[78,-67],[107,-62],
 [127,-53],[137,-42],[136,-29],[130,-23],[125,-21],
 [135,-9],[136,4],[127,14],[118,15],
 [115,26],[103,34],[87,34],[75,28],
 [64,32],[46,44],[15,39],[-12,25]],
 flop:[
 [-17,-26],[11,-40],[43,-36],[78,-20],[105,1],
 [121,25],[127,57],[121,77],[112,81],[105,78],
 [100,86],[87,89],[75,84],[68,76],
 [63,82],[47,82],[39,72],[35,53],
 [29,43],[11,37],[-8,30],[-18,15]],
 // keys/acting.png, bottom left. A tense spread with hooked fingertips.
 shock:[
 [-17,-29],[6,-38],[35,-42],[63,-67],[94,-75],
 [114,-61],[115,-43],[103,-38],[89,-44],[66,-25],
 [125,-15],[136,10],[124,25],[76,15],
 [98,49],[87,75],[66,74],[47,39],
 [26,57],[4,58],[-1,39],[-16,25]]
}
// Two folds grow out of real finger valleys. The crease on the inside
// of the fist is a separate occluding thumb drawing.
const folds={
 rest:[[102,10,96,-9,83,-19],[59,12,51,-5,40,-10],[12,23,9,20,5,17]],
 tuck:[[105,-4,99,-19,88,-24],[78,14,76,2,65,-7],[34,32,33,23,26,20]],
 fist:[[78,-33,62,-27,60,-12],[80,4,60,6,56,23],[48,55,43,37,49,29]],
 reach:[[95,-45,77,-39,60,-27],[96,-6,79,1,68,7],[62,31,48,30,40,24]],
 edge:[[79,-128,67,-126,57,-107],[72,-69,59,-56,47,-40],[76,-17,67,-14,63,-12]],
 // Preserve the knuckle volume through the rapid rotation after impact.
 roll:[
 [-16,-27],[13,-48],[45,-62],[78,-67],[107,-62],
 [127,-53],[137,-42],[136,-29],[130,-23],[125,-21],
 [135,-9],[136,4],[127,14],[118,15],
 [115,26],[103,34],[87,34],[75,28],
 [64,32],[46,44],[15,39],[-12,25]],
 roll:[[114,-33,100,-37,83,-36],[107,0,94,-7,77,-8],[70,21,63,17,58,16]],
 flop:[[105,55,96,32,84,24],[64,56,50,39,40,32],[33,49,31,45,27,42]],
 shock:[[56,-19,51,-16,45,-16],[67,11,61,10,54,12],[43,31,38,27,34,26]]
}
const key=(name,frame,fold=-1)=>{
 const shape=poses[name],closed=fold<0
 const pts=closed?shape:[shape[9+4*fold],...Array.from({length:3},(_,i)=>folds[name][fold].slice(2*i,2*i+2))]
 const nodes=pts.map((p,j)=>{
   const a=pts[j-1]??(closed?pts.at(-1):p),b=pts[j+1]??(closed?pts[0]:p)
   const handle=s=>p.map((x,i)=>x+s*(b[i]-a[i])*(closed&&[9,13,17].includes(j)?.048:.171))
   return {id:'v'+j,role:'edge',p,i:handle(-1),o:handle(1)}
 })
 return {frame,view:'paw',nodes}
}
function sequence(chart){
 const result=[]
 for(let j=1;j<chart.length;j++){
  const [a,start,rate='smooth']=chart[j-1],[b,end]=chart[j]
  const spans=[-1,0,1,2].map(k=>contourSpan({id:'paw',kind:k<0?'closed':'open',spacing:rate,keys:[key(start,0,k),key(end,b-a,k)]}))
  for(let i=0;i<=b-a;i++){
   const t=spacing(i/(b-a),rate)
   const curl=(start==='fist'?1-t:0)+(end==='fist'?t:0)
   const [outline,...creases]=spans.map(x=>x[i])
   result[a+i]=p(outline,u('glove'),5)+l(creases.join(' '),ink,3.8)+
    (curl>.05?at(41,1,p('M-30 -33C-21 -55 1 -68 17 -53Q31 -40 20 -25Q10 -16 1 -25Q-16 -15 -27 -3','#62404a',4),0,r(curl)):'')
  }
 }
 return result
}
const swat=sequence([[242,'rest'],[251,'tuck'],[259,'fist'],[263,'fist','late'],[267,'reach','linear'],[270,'edge','late'],[273,'roll','linear'],[276,'flop'],[281,'flop'],[292,'tuck'],[302,'rest']])
const jolt=sequence([[460,'rest','early'],[463,'tuck','early'],[468,'shock'],[478,'shock'],[485,'tuck'],[491,'rest']])
const right=[
 [242,797,716,6,746,682],[248,813,701,-15,767,685],[254,844,596,-59,800,686],
 [259,815,520,-71,806,649],[263,797,514,-74,793,639],
 [265,822,523,-57,790,637],[267,892,560,-24,801,615],[268,949,606,-13,822,632],
 [269,1017,661,-4,860,665],[270,1065,690,0,886,677],
 [271,1117,679,1,921,664],[273,1150,621,4,938,620],[276,1130,573,6,945,580],
 [281,1081,568,-1,906,584],[289,921,641,-6,804,648],
 [299,801,712,6,750,680],[302,794,720,5,744,686],[306,797,716,6,746,682],
 [460,797,716,6,746,682],[463,786,662,-38,759,708],[467,761,553,-80,759,679],
 [471,779,576,-73,754,677],[475,765,567,-80,744,666],[479,771,578,-69,743,669],
 [484,805,628,-48,757,687],[490,795,720,5,747,686],[493,797,713,6,747,680],[496,797,716,6,746,682]]
const left=[
 [460,346,716,6,220,694],[463,342,714,-9,213,693],[469,355,632,-39,218,692],
 [472,348,652,-29,221,693],[477,359,644,-36,220,687],[480,354,652,-33,220,689],
 [485,342,684,-22,220,694],[491,345,720,5,220,695],[494,346,713,6,220,689],[497,346,716,6,220,694]]
// Monotone cubic interpolation avoids a dead stop at each positional breakdown.
function route(list,f){
 const j=list.findIndex(k=>k[0]>=f)
 if(j<=0)return list[j<0?list.length-1:0].slice(1)
 const a=list[j-1],b=list[j],len=b[0]-a[0],t=(f-a[0])/len
 return a.slice(1).map((v,k)=>{
  const diff=(u,w)=>(w[k+1]-u[k+1])/(w[0]-u[0])
  const vel=(u,w,z)=>{if(!u||!z)return 0
   const m=diff(u,w),n=diff(w,z)
   return m*n<=0?0:2*m*n/(m+n)}
  return r(v+(b[k+1]-v)*spacing(t,'smooth')+len*t*(1-t)*((1-t)*vel(list[j-2],a,b)-t*vel(a,b,list[j+1])))
 })
}
const cuff=p('M-90 -50Q-39 -57 -3 -44Q15 -28 9 36Q-30 51 -90 50Q-111 4 -90 -50Z',u('coat'))+
 p('M-64 -52Q-87 -15 -69 50L-45 49Q-63 0 -42 -51Z',gold)+
 l('M-74 -51Q-96 -5 -78 50',gold,5)+l('M-90 -50Q-39 -57 -3 -44M-90 50Q-30 51 7 39',ink,4)+o(-3,0,22,42,dark,5)
export const swatKey=f=>f>=242&&f<=306||f>=460&&f<=496?f:242
export const nearKey=f=>f>=460&&f<=497?f:460
export function limb(f,lean,near=false){
 const [x,y,a,ex,ey]=route(near?left:right,f)
 const rot=a*Math.PI/180
 const sx=near?282:673+lean,sy=near?616:593
 const root='M'+sx+' '+sy+' Q'+r((sx+ex)/2+(near?-30:9))+' '+r((sy+ey)/2-21)+' '+ex+' '+ey
 const arm='M'+ex+' '+ey+' Q'+r(x-78*Math.cos(rot))+' '+r(y-78*Math.sin(rot))+' '+r(x-41*Math.cos(rot))+' '+r(y-41*Math.sin(rot))
 const sleeve=l(root,ink,129)+l(arm,ink,110)+l(root,u('coat'),118)+l(arm,navy,99)+l('M'+(ex-33)+' '+(ey-31)+'q30 -30 68 -14',dark,3)
 const paw=pawAt(f,near)
 const shadow=fade(r(Math.min(.6,Math.max(0,(y-651)/120))),o(x+42,761,111,11,'#440d1c'))
 return {sleeve,front:shadow+at(x,y,cuff+paw,a)}
}

// M106 reuses the approved paw exposures without the independent elbow path.
export { route, right, left }
export function pawAt(f, near) {
  return (near ? jolt[Math.max(460,f-1)] : jolt[f]) ?? swat[f] ?? swat[242]
}
