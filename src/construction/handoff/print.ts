/** The common depth pass lets one finger cover the stem while another
 * curls behind it. No actor or key layer changes drawing order. */
import {type P,type V,range} from '../space'
import {type Basis,type Aim} from '../life/model'
import {group,curve} from '../life/ink'
import {type PlateView,exposure,shell,type Piece} from '../life/head-depth'
import {trace,deposit,connect,draw} from '../life/head-trace'
import {type Drawing,type Surface,loft,Pigment as D,reverse,unit} from './geometry'
const ink='#21152d'
const table=[
 'none','b76042:8c3837 893943:70293b 562039 df8452 ffc678',
 '57304a:30233f 34213a 201931 89516a cb7566',
 'ffb03f:ce662e be5731 773338 ffe48b fffddc',
 'ae4e33 833137 4a2034 e58839 ffe494',
 '217a94:153069 16385f 171d41 3fc9cd caffee',
 'fff1bf f9bf6e c76539 fffde5 ffffff',
 'f04c3a:a61a39 a71c35 541734 ff8050 ffd17d',
 '7e3843:4a1c35 56223c 32162d ae5250 ffae68',
 'ff995c ce3d35 7a1f37 ffc66e ffedd9',
 '2c1c34 201834 170f28 5a2f50 c4686b',
 '159896:095372 135069 172044 40cbb5 bbfbe1',
 'fff2c7:ed9b51 dc7a48 a64340 fffbea ffffff',
 'ffd1a2 ce7947 8b3944 fff4b1 ffffff',
 'da805b:b45348 ad4e49 7e3040 ffa877 ffe39d',
 '571e30 401329 261126 873138 dc6769',
 'ffce60 ce7130 a34431 ffec9f ffffe9',
 '76344b:4a2846 58243d 301732 a84c50 ffaf69',
 'f6b858 b9593b 732035 ffe998 ffffcb',
 'c9423a 922139 551a37 ff7744 ffa470',
 'd38541 ae4f35 6e283c ffB645 ffeda1'
].map(r=>r.split(' '))
const names='air skin glove gold patina enamel dial scarlet leather piping black teal linen pearl nail seam bright-gold panel binding sleeve button'.split(' ')
const metal=(m:D)=>m===D.Gold||m===D.Patina||m===D.GoldLight||m===D.LeatherGold||m===D.Gem||m===D.Binding
type Finish=Aim['pass']
type PrintOptions={scale?:number,pass?:Finish,prefix?:string,weight?:number,sun?:V,wash?:[number,number,number]}
function palette(pass:Finish,prefix:string,top:number,bottom:number,mid=0){
  const defs:string[]=[]
  const color=(m:D,t:number)=>{
    if(pass==='silhouette')return ink
    if(pass==='ink'||pass==='shadows')return t===2?'#a9a2b2':t===1?'#d4d1d9':'#fffcf5'
    if(pass==='lines'||pass==='structure')return '#fffcf5'
    if(t===5)return m===D.Skin?'#ffb968':m===D.Glove?'#f88a63':'#ffe39b'
    if(t===6)return m===D.Skin?'#d4656c':'#9a85b6'
    const row=table[m]!,a=(row[t]??row[0]!).split(':')
    if(a.length===1||pass==='flat'||pass==='form')return '#'+a[0]!
    const id=prefix+'-'+m+'-'+t
    defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${mid-6}" y1="${top}" x2="${mid+14}" y2="${bottom}"><stop stop-color="#${a[0]}"/><stop offset="1" stop-color="#${a[1]}"/></linearGradient>`)
    return `url(#${id})`
  }
  return {defs,color}
}
function assembly(src:Drawing,view:Basis){
  const pieces:Piece[]=[],index:Surface[]=[],dyes=[0],ids=[0]
  for(const [j,s] of src.surfaces.entries()){
    const {xyz,faces,parts}=loft(s)
    const q=shell({xyz,faces},s.name,view,p=>reverse(view,p))
    const bands=s.bands??[s.material]
    if(s.bands)q.parts=Uint16Array.from(parts)
    q.surfaces=bands.map((m,i)=>({name:s.name+'-'+i,paint:String(m)}))
    pieces.push(q)
    index.push(s)
    for(const m of bands){ids.push(j+1);dyes.push(m)}
  }
  return {pieces,index,dyes,ids}
}
function paintPath(d:string,fill:string,width:number,line:string){
  if(!d)return ''
  return `<path d="${d}" fill="${fill}"${width>0?' stroke="'+line+'" stroke-width="'+width.toFixed(3)+'"':''}/>`
}
function pen(ps:P[],w:number,colour:string){
  if(ps.length<=2||ps[0]===ps.at(-1))return paintPath(curve(ps,false),'none',w,colour)
  const n=ps.length-1
  const edge=(sign:number)=>ps.map(([x,y],i):P=>{
    const a=ps[Math.max(0,i-1)]!,b=ps[Math.min(n,i+1)]!
    const u=b[0]-a[0],v=b[1]-a[1],k=(.07+.455*Math.max(0,Math.sin(Math.PI*(i/n)))**.55)*w*sign/(Math.hypot(u,v)||1)
    return [x-v*k,y+u*k]
  })
  return paintPath(curve([...edge(1),...edge(-1).reverse()],true,.72),colour,0,colour)
}
export function trails(src:Drawing,view:Basis,b:PlateView,weight:number,mono:boolean){
  let lines=''
  const {w,h,scale,depth,ox,oy}=b
  for(const line of src.lines){
    let ps:P[]=[]
    const flush=()=>{if(ps.length>1)lines+=pen(ps,line.width*weight,mono?ink:line.colour);ps=[]}
    for(const p of line.points){
      const [x,y,z]=reverse(view,p)
      const i=Math.round(ox+x*scale),j=Math.round(oy-y*scale)
      if(i>0&&j>0&&i<w&&j<h&&Math.abs(depth[i+w*j]!-z)<.0058)ps.push([100*x,-100*y])
      else flush()
    }
    flush()
  }
  return group('creases',lines)
}

export function printHands(src:Drawing,view:Basis=unit,options:PrintOptions={}){
  const {scale=635,pass='color',weight=1,prefix='exchange'}=options
  const {pieces,index,dyes,ids:part}=assembly(src,view)
  const mask=pass==='silhouette',shade=['color','ink','shadows'].includes(pass)
  const model={pieces,view,sun:options.sun,trails:[],triangles:pieces.reduce((n,p)=>n+p.solid/3,0)}
  const {camera:b,shadow,sun,caster}=exposure(model,scale,shade)
  const {w,n,ids,nx,ny,nz,depth,ox,oy}=b
  const {color,defs}=palette(pass,prefix,...(options.wash??[-52,86,0] as [number,number,number]))
  const base=new Uint8Array(n),tone=new Uint8Array(n)
  const owner=part.map(k=>index[k-1]?.owner)
  const polish=dyes.map(m=>metal(m))
  const hits:Record<string,number>={}
  for(const s of index)hits[s.owner+'-'+s.name]=0
  let u=0,v=0
  const step=1/scale
  const seen=new Uint32Array(index.length+1)
  for(let i=0;i<n;i++){
    if(i%w===0){u=-ox*step;v=(oy-i/w)*step}else u+=step
    const a=ids[i]!
    if(!a)continue
    const m=dyes[a]!
    base[i]=m
    const j=part[a]!
    seen[j]=seen[j]!+1
    if(!shade)continue
    let x=nx[i]!,y=ny[i]!,z=nz[i]!
    const s=(z<0?-1:1)/Math.sqrt(x*x+y*y+z*z+1.e-8)
    x*=s;y*=s;z*=s
    const face=x*sun[0]+y*sun[1]+z*sun[2],spec=x*(sun[0]>0?.29:-.29)+y*.414+z*.86
    const d=depth[i]!,block=shadow(u,v,d)
    const dark=block>Math.max(.0045,1.4/scale)/Math.max(.14,face)&&block>.006&&part[caster(u,v,d)]!==j
    let t=dark?2:face<.078?1:0
    if(polish[a]){
      if(!dark){
        if(spec>.965||face>.942||face<.21&&face>.062)t=3
        if(spec>.992||face>.995)t=4
      }
    }else if(!dark){
      if(face>.884)t=3
      if(m===D.Nail&&spec>.968)t=4
      if(z<.79){
        const t0=x>0?1:-1
        const edge=depth[i+t0*Math.ceil(.006*scale)-w*Math.ceil(.005*scale)]??-Infinity
        if(d-edge>.1&&t0*x+.4*y>.48)t=t0===1?5:6
      }
    }
    tone[i]=t
  }
  for(const [k,a] of index.entries())hits[a.owner+'-'+a.name]!+=seen[k+1]!
  const N=table.length
  const fg=range(N*7,()=>new Map<number,number>())
  const outer=new Map<number,number>(),joins=range(4,()=>new Map<number,number[]>())
  function compare(i:number,j:number,p:number,q:number,a:number,z:number){
    const l=base[i]!,r=base[j]!
    if(!l&&!r)return
    if(l!==r){
      if(!l)deposit(outer,q,z)
      if(!r)deposit(outer,p,a)
      if(mask)return
      if(l>1)deposit(fg[l]!,p,a)
      if(r>1)deposit(fg[r]!,q,z)
    }
    const a1=tone[i]!,a2=tone[j]!
    if(a1!==a2||l!==r){
      if(a1)deposit(fg[l+N*a1]!,p,a)
      if(a2)deposit(fg[r+N*a2]!,q,z)
    }
    const A=ids[i]!,B=ids[j]!
    if(!A||!B||A===B||mask)return
    const x=part[A]!,y=part[B]!
    if(x===y)return
    const ownerA=owner[A]!,ownerB=owner[B]!,gap=Math.abs(depth[i]!-depth[j]!)
    if(ownerA!==ownerB)connect(joins[0]!,p,q)
    else if(ownerA==='key'){
      if(gap>.006||l!==r)connect(joins[2]!,p,q)
    }else if(l!==r){
      if(l===D.Nail||r===D.Nail)connect(joins[3]!,p,q)
      else connect(joins[1]!,p,q)
    }else if(gap>.014||index[x-1]!.ink&&index[y-1]!.ink&&gap>.004){
      connect(joins[0]!,p,q)
    }
  }
  for(let i=w;i<n-w;i++){
    if(!ids[i]&&!ids[i+1]&&!ids[i+w])continue
    compare(i,i+1,i+1,i+w+1,1,3)
    compare(i,i+w,i+w+1,i+w,2,0)
  }
  const silhouette=trace(outer,b,.30,.02)
  let art=paintPath(silhouette,mask?ink:color(D.Skin,0),weight*.545,ink)
  if(!mask){
    for(let m=1;m<N;m++){
      const pigment=trace(fg[m]!,b,metal(m)?.166:.32,.023)
      if(m>1&&!pigment)continue
      const dye=m===1?'':color(m,0)
      let part=paintPath(pigment,dye,.113,dye)
      if(shade)for(let t=1;t<7;t++){
        const q=trace(fg[m+N*t]!,b,metal(m)?.18:.486,metal(m)?.026:.091)
        if(q){const c=color(m,t);part+=paintPath(q,c,.082,c)}
      }
      art+=group(names[m]!,part)
    }
    const mono=pass!=='color'&&pass!=='flat'
    for(const [k,arcs] of joins.entries()){
      const w=[.457,.345,.225,.238][k]!*weight
      const c=mono?ink:[ink,'#36182b','#783132','#873040'][k]!
      for(const arc of draw(arcs,b,k===2?.545:.82,k===2?.221:.317))art+=pen(arc,w,c)
    }
    art+=paintPath(silhouette,'none',weight*.53,ink)
    art+=trails(src,view,b,weight,mono)
  }
  if(defs.length)art='<defs>'+defs.join('')+'</defs>'+art
  const bounds=[-b.ox/scale,-b.oy/scale,b.w/scale,b.h/scale] as const
  return {art:group('hands-and-key',art,'data-model="pad-grip-v1"'),hits,bounds,triangles:model.triangles}
}
