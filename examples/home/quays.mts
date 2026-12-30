import {type Lens,type V3,unproject,project} from '../../src/film/projection.ts'
import {type Pt,group,fill,spot,grad,at,alpha,line,trans,n,weight,span,spline,mask} from './pen.mts'
import {paint,haze,random} from './horizon.mts'
export const view:Lens={principal:[958,704],position:[0,0,0],pitch:0,yaw:0,roll:0,focal:1730,near:90}
export const townPaint=[
 grad('glass-river',['e08c6e','ffca89','a16272','5f4a6c']),
 grad('chimney',['9f5a6b','6c4565','3b345b'],[.43,0,.62,1]),
 grad('roof',['975066','b56864','854868','4a3460'],[1,0,.42,.88]),
 grad('distant-bronze',['502e55','79445c','ae5569','e98b68','875066'],[1,.5,0,.29]),
 grad('clinker',['824166','604166','37345c']),
 grad('mist',['ffea9c','dc8670','774762'],[.41,.31,.49,.9]),
].join('')
const houseColors=[
 ['#c47877','#f8b477','#ae6876','#995177','#fde5a5'],
 ['#9c5b72','#da7e6c','#815471','#864a66','#ffe6a1'],
 ['#653e62','#b26260','#534166','#482f56','#ffc372'],
 ['#482d55','#954a53','#453259','#302747','#ffbb68']
]
const polygon=(a:Pt[])=>'M'+a.map(at).join('L')+'Z'
/** Plot the close corner on the camera ray. The top of each storey
 * and the window rows converge toward the same pair of points. */
export function corner(lens:Lens,x:number,y:number,depth:number,turn:number){
 const q=unproject(view,[x,y],depth)
 const k=depth/view.focal,c=Math.cos(turn),s=Math.sin(turn)
 function world(a:number,b:number,d:number):V3{
   return [q[0]+k*(c*a-s*d),q[1]+k*b,q[2]+k*(s*a+c*d)]
 }
 const p=(a:number,b:number,d:number)=>project(lens,world(a,b,d)).point
 return {p,world}
}
function house(x:number,y:number,w:number,row:number,id:number,depth:number,lens:Lens,seed:number){
 const rng=random(seed)
 const [shadow,side,edge,roof,gold]=houseColors[row]
 const turn=.29+.52*rng()
 const {p}=corner(lens,x,y,depth,turn)
 const h=(row===0?130:row===1?200:340)+rng()*65
 const l=w*(.62+.43*rng())
 const story=Math.max(13,(row+1)*13),tiers=Math.min(10,Math.ceil(h/story))
 const profile=(id+row)%5
 const height=profile===1?6:(.072+rng()*.29+(profile===2?.19:0))*w
 const face=(a:number,b:number,f:number,g:number,c:string,west=true)=>{
    const point=(u:number,v:number)=>west?p(0,v,u):p(u,v,0)
    return fill(polygon([point(a,b),point(f,b),point(f,g),point(a,g)]),c)
 }
 let shape=''
 shape+=face(0,0,l,h,x<845?shadow:side)
 shape+=face(0,0,w,h,x<845?side:shadow,false)
 if(profile===1||profile===2)shape+=face(0,h*.64,w,h,edge,false)
 shape+=face(0,-.021*w,l,3.7,roof)
 shape+=face(0,-.016*w,w,3.7,roof,false)
 const ltr=x<908
 const a=p(0,-3,l),b=p(0,-3,0),c=p(w,-3,0),r=p(.18*w,-height,l*.42),s=p((profile===2?.27:.86)*w,-height,l*.42)
 shape+=fill(polygon([a,b,r]),ltr?roof:side)+fill(polygon([r,b,c,s]),ltr?edge:roof)
 if(row>0){
   if(profile===1){
     shape+=face(-1,-13,l,-4,edge)
     shape+=face(-1,-13,w,-4,shadow,false)
     shape+=line('M'+at(p(0,-14,l))+'L'+at(p(0,-14,0))+'L'+at(p(w,-14,0)),2.4,side)
 }
 shape+=line('M'+at(ltr?c:a)+'L'+at(ltr?s:r)+'L'+at(ltr?r:s),row===1?1.8:2.9,gold,alpha(.48))
   if(rng()>.51){
      const t=p(.24*w,-.87*height,l*.26),height2=w*(rng()*.29+.16)
      shape+=fill(polygon([[t[0]-5,t[1]],[t[0]-5,t[1]-height2],[t[0]+4,t[1]-height2],[t[0]+4,t[1]]]),shadow)
      shape+=line('M'+at([t[0]-7,t[1]-height2])+'h13',3.3,roof)
   }
 }
 const count=Math.min(7,Math.max(1,Math.round(w/(9.5+row*5.8))))
 for(const west of [true,false]){
   const cols=west?Math.ceil(count*.82):count
   const dx=(west?l:w)/cols
   for(let j=0;j<tiers;j++){
     const top=7.5+j*story
     if(row>1&&rng()>.61)shape+=face(0,top-3.5,cols*dx,top-1.15,edge,west)
     for(let i=0;i<cols;i++){
       if(rng()<(row<2?.72:row===2?.42:.26))continue
       const ao=dx*(i+.28),z=top+story*(profile===1?.25:profile===4?.42:.58)
       const col=rng()<(row<2?.11:.21)?gold:edge
       shape+=face(ao,top,ao+dx*.44,z,col,west)
       if(col===gold&&rng()>.5){
          const center=west?p(0,top+story*.25,ao+.2*dx):p(ao+.2*dx,top+story*.25,0)
          shape+=haze(...center,18,22,'pale',.53)
       }
     }
   }
 }
 return group('quay-'+row+'-'+id,shape)
}
function dome(x:number,y:number,k:number,id:string,lit:boolean){
 const bronze=paint('distant-bronze')
 let d=fill('M-60 350V-6L60 -6V396Z',paint('chimney'))
 d+=fill('M-58 5L-29 9V287L-58 252Z',lit?'#b95f65':'#8a516d')
 d+=fill('M0 9L57 3V315L0 311Z','#613d60')
 for(let i=-2;i<=2;i++){
    const u=i*21
    d+=fill('M'+(u-7)+' 85v-48q7 -24 14 0V85Z','#432e54')
    d+=fill('M'+(u-3)+' 81v-41q3 -15 7 0V81Z',i===0||i===-2?'#ffbe72':'#b16963')
 }
 d+=fill('M-62 -6C-85 -56 -54 -81 -18 -102Q-3 -112 0 -141Q7 -106 26 -96Q83 -61 62 -6Z',bronze)
 d+=fill('M-60 -25Q-68 -78 -11 -103Q-40 -80 -30 -20Z','#e79061',0,'',alpha(.63))
 for(const z of [-57,-36,-16,0,26,48]){
   d+=line('M0 -116Q'+z+' -93 '+z+' -7',3.6,z<0?'#ffc17b':'#563452',alpha(.66))
 }
 for(const [t,w] of [[-8,73],[6,69],[92,73],[105,63],[214,72],[224,68]]){
   d+=line('M-'+w+' '+t+'Q0 '+(t+6)+' '+w+' '+t,9,bronze)
   d+=line('M-'+w+' '+(t-5)+'Q0 '+(t+1)+' '+w+' '+(t-5),2.9,'#ec9c67')
 }
 d+=line('M0 -124V-207',3.3,'#986068')+spot([0,-133],9,'#ca7667',2.8,'#ffc383')
 d+=fill('M0 -211L9 -181L0 -165L-9 -181Z','#fcc26b',2.1,'#aa5c67')
 d+=spot([0,156],44,bronze,4,'#e6906c')+spot([0,156],37,'#553657',4.1,'#502f4d')
 for(let i=0;i<12;i++)d+=spot([Math.cos(Math.PI*i/6)*31,156+Math.sin(Math.PI*i/6)*31],2.6,'#ffa965')
 d+=line('M-18 139L0 156L14 127',4,'#ffc978')
 return group(id,d,trans([x,y],0,k))
}
function ridge(y:number,seed:number,color:string){
 const r=random(seed)
 const points=span(60,t=>{
   const dx=1-Math.sin(Math.PI*t)
   return [t*2060-74,y-dx*148+16*Math.sin(t*61)+49*r()] as Pt
 })
 return fill(spline(points)+ 'V1085H-80Z',color)
}
function spire(x:number,y:number,k:number){
 const posts=fill('M-46 281L-35 -18L-16 -26L-13 -132L13 -132L16 -26L35 -18L46 281Z',paint('clinker'))
 const skirt=fill('M-59 11L-29 -70L-12 -92L-1 -201L12 -90L25 -70L59 11L36 1L0 19L-36 1Z',paint('distant-bronze'))
 const glass=fill('M-24 78L-19 29Q-14 20 -8 29V86ZM11 83L11 30Q18 21 23 31L25 74Z','#ffa55e')
 const rod=line('M0 -251V-195M-28 -79H28M-24 -59H24',3.8,'#694367')
 const trims=spot([0,-198],7.8,'#ffdc78')+line('M-47 15Q0 43 47 15M-53 92Q0 106 53 92',5.3,'#ec9369')
 return group('reed-spire',posts+skirt+rod+glass+trims,trans([x,y],0,k))
}
export function quays(lens=view){
 let city=group('river',boardRiver())
 city+=group('hills',ridge(593,90,'#e38973')+ridge(628,471,'#b76371')+ridge(656,722,'#a96275'),'',alpha(.58))
 const a=random(7743)
 for(let j=0;j<4;j++){
   let houses=''
   const z=[14200,9260,5620,3320][j]
   const size=[35,54,112,153][j]
   const count=Math.ceil(2080/size)+3
   for(let i=0;i<count;i++){
      const x=-40+i*size+(a()-.5)*size*.35
      const valley=Math.sin(x*Math.PI/1920)
      const height=[620,672,778,920][j]-140*(1-valley)-a()*(j<2?64:132)
      houses+=house(x,height,size*(1.12+a()*.62),j,i,z,lens,i*71+j*17+6054)
   }
   const towers=[dome(596,492,.61,'abbey',false)+dome(1014,664,.45,'river-cap',false),dome(1545,626,.69,'overlook',false)+dome(123,552,.56,'court',false),dome(1769,491,.905,'station',true)+spire(83,497,1.07),''][j]
   city+=group('shore-'+j,houses+towers,'',alpha([.31,.51,.78,.94][j]))
 }
 return group('town',city)
}
function boardRiver(){
 return fill('M-5 675H1925V1085H-5Z',paint('glass-river'))
}
