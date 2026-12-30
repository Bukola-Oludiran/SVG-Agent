/** Local colours belong to the character. Colour breaks depend on light
 * and surface orientation, never an azimuth range or front/back drawing. */
import {captain} from './company'
import type {Apparel} from './wardrobe'
import type {Surface} from './face-mesh'
import type {exposure} from './head-depth'
import type {DrawingStyle} from './ink'

export enum Dye {Air,Skin,Hair,Egg,White,Iris,Pupil,Flash,Lash,Upper,Lower,Gap,Freckle,Brass,Leather,Glass,Band,Black,Coat,Panel,Trim,Silk,Velvet,Sun,Inlay,Shadow,Hand,Nail,Enamel,Metal,Recess,Crest,Cotton,Velour,Pants,LeatherBoot,Heel,Edging,Lace,Count}
export enum Form {Plain,Neck,Skull,Ear,Bridge,Lid,Nose,Hair,Curl,Frame,Gear,Lens,Mouth,Collar,Fabric,Work,Sleeve}
function material({name:k,paint:p}:Surface,skin:string){
  const D=Dye,F=Form
  if(k.startsWith('work:'))return [Number(p),F.Work]
  if(k==='sleeve-left'||k==='sleeve-right')return [D.Silk,F.Sleeve]
  if(k==='jacket')return [D.Coat,F.Fabric]
  if(k==='crimson'||k==='fold')return [D.Panel,F.Collar]
  if(k==='teal')return [D.Velvet,F.Collar]
  if(k==='cream')return [D.Silk,F.Collar]
  if(k==='braid')return [D.Sun,F.Collar]
  if(k==='under')return [D.Shadow,F.Collar]
  if(k==='stone')return [D.Glass,F.Gear]
  if(k==='black')return [D.Black,F.Gear]
  if(k==='air')return [D.Air,F.Plain]
  if(k==='cervical')return [D.Skin,F.Neck]
  if(k==='opening')return [D.Air,F.Plain]
  if(k.endsWith('cranium'))return [D.Skin,F.Skull]
  if(k.endsWith('-ear'))return [D.Skin,F.Ear]
  if(k.endsWith('nose-bridge'))return [D.Skin,F.Bridge]
  if(k.endsWith('-ala'))return [D.Skin,F.Nose]
  if(k.endsWith('-lid'))return [D.Skin,F.Lid]
  if(k.endsWith('-brow')||k.includes('-lash-'))return [D.Lash,F.Plain]
  if(k.endsWith('-eyeball'))return [D.Egg,F.Plain]
  if(k.endsWith('-iris'))return [D.Iris,F.Plain]
  if(k.endsWith('-catch'))return [D.Flash,F.Plain]
  if(k.endsWith('-pupil')||k.includes('-iris-'))return [D.Pupil,F.Plain]
  if(k.includes('teeth')||k.includes('tooth'))return [D.White,F.Mouth]
  if(k.includes('lip-roll'))return [p===skin?D.Skin:k.includes('upper')?D.Upper:D.Lower,F.Mouth]
  if(k.includes('-parted')||k.includes('nostril')||k.includes('tongue'))return [D.Gap,F.Mouth]
  if(k.endsWith('freckles'))return [D.Freckle,F.Plain]
  if(/hair|knot|temple/.test(k))return [D.Hair,F.Hair]
  if(/coil|fringe|roll-/.test(k))return [D.Hair,F.Curl]
  if(k==='band-shell')return [p==='#edaa43'?D.Brass:D.Band,F.Gear]
  if(/-lens-shell|-arm-pipe|bridge-pipe/.test(k))return [D.Brass,F.Frame]
  if(k.includes('optic'))return [D.Glass,F.Lens]
  if(p==='#31415c')return [D.Band,F.Gear]
  if(p==='#4dcde6')return [D.Glass,F.Gear]
  if(p==='#2678b7')return [D.Glass,F.Gear]
  if(p==='#231d35')return [D.Black,F.Gear]
  if(p==='#6f3543')return [D.Leather,F.Gear]
  if(p==='#edaa43'||p==='#be8230')return [D.Brass,F.Gear]
  return [D.Skin,F.Plain]
}
// Each row holds local colour, turning plane, cast, light and glint.
// A pair of colours separated by a space denotes a continuous wash.
const colours=[
  ['none'],
  ['#ee965d #ae493e','#cd6449 #8f3546','#953a43 #582347','#ffb666 #da7957','#ffdb97'],
  ['#482849 #201937','#271735 #15132e','#171330 #170f27','#784568 #362557','#bd6879'],
  ['#fffaf3','#dddaef','#c8b9d6','#fffdf7','#ffffff'],
  ['#fffaf0','#ffdcb5','#ddabc2','#fffefe','#ffffff'],
  ['#ae5124','#7a3635','#512137','#eda733','#ffe692'],
  ['#221734'],
  ['#fffef7'],
  ['#211329'],
  ['#a62b40','#88233e','#63223b','#d7474b','#ff9891'],
  ['#ec575d','#c13b54','#84233f','#ff8d70','#ffc395'],
  ['#441430'],
  ['#7b3239'],
  ['#f7a43d #ce6631','#ae4d2c','#65273b','#ffdc78','#fff8d4'],
  ['#8d3941 #572039','#63243a','#32192e','#bc5550','#fcad64'],
  ['#2488b8 #196992','#29669f #20326c','#223466 #151437','#90efda #3fbeca','#fffde7'],
  ['#159a99 #106a83','#12516a','#193352','#5cd7bf','#ffda80'],
  ['#23182d','#1d1432','#110f20','#57445c','#d09269'],
  ['#f85438 #a41839','#ad1e34 #6c1b3b','#751537 #4b1130','#ff8f55','#ffe698'],
  ['#db3635 #9a1833','#8c1935','#531532','#f66145','#ffae63'],
  ['#30203b','#231629','#180f27','#75536c','#976565'],
  ['#fff6d6 #ffc78c','#ffb669 #d7774e','#ad4836 #893040','#fffce3','#fffefa'],
  ['#167f86 #164363','#15455e','#121e3a','#28b6a7','#5bdbcf'],
  ['#ffb547 #dd702b','#bd4b2a','#853138','#ffef92','#ffffdf'],
  ['#ed6840 #b42238','#85192a','#6e1436','#ffad58','#ffdb91'],
  ['#621b36','#36132f','#230e2d','#932944','#a43840'],
  ['#b75d42','#8b3840','#562039','#df8353','#ffc678'],
  ['#d9805b','#ae4d49','#7e3040','#ffa877','#ffe39d'],
  ['#217a94','#173564','#151f42','#3fcdce','#caffee'],
  ['#ffb43e','#bd582e','#783238','#ffe184','#fffddd'],
  ['#a74a35','#72313a','#492035','#e38a40','#ffea97'],
  ['#ffcd62','#cf6b32','#973d39','#ffefa2','#fffff4'],
  ['#fff0bf','#e9a26c','#ae5351','#fffcea','#ffffff'],
  ['#148383','#104967','#191d40','#40c1af','#c2fff5'],
  ['#343352','#28203c','#171931','#50527a','#ad83a4'],
  ['#784151','#4d293e','#25182e','#ad594e','#fedc80'],
  ['#2d1e36','#21162d','#160f23','#6c4350','#dd7956'],
  ['#176274','#173555','#141c39','#279790','#77dbc9'],
  ['#ecae63','#af5535','#742d36','#fae697','#fffce7']
]
export const tones=8
const ink=['#fff','#d7d4df','#b7b1c1','#fff','#fff']
export function swatches(v:DrawingStyle,mono:boolean,full=false){
  const {ama,job}=v
  const rows=colours.slice()
  if(ama){
    rows[Dye.Skin]=['#c3734c #8e3936','#ac5145 #732c3c','#7e3240 #51213a','#d98a55 #b35440','#ffda9b']
    rows[Dye.Hair]=['#513048 #2a1d33','#341c37 #211631','#21122a','#935065 #58314b','#ac5c65']
    rows[Dye.Coat]=['#178c8b #094669','#13415a #161e45','#141734','#51c7ad','#acefd4']
    rows[Dye.Panel]=['#db9955','#b45334','#873236','#ffebaf','#fff6d3']
    rows[Dye.Inlay]=['#47c7ae #116480','#186278','#1b364e','#8ceac9','#fbffff']
    rows[Dye.Iris]=['#238689','#1b535f','#20304a','#50d899','#b5fcca']
    rows[Dye.Upper]=['#98233a','#751438','#52213c','#b43944','#ee805d']
    rows[Dye.Lower]=['#c34155','#9b324d','#722140','#dc6263','#ffab8a']
    if(full){
      rows[Dye.Hand]=['#c7734e #9d433c','#963944 #732543','#60223c','#ed915b #d6704a','#ffd97a']
      rows[Dye.Silk]=['#fff5d3 #eead7c','#efa366 #b65446','#da7756 #ae5048','#fffada #ffdc9b','#fffefa']
      rows[Dye.Velour]=['#259496 #0d637b','#164d72 #162448','#171b3b','#53cbb8 #1d959c','#c2fff5']
      rows[Dye.Coat]=['#259798 #084060','#175172 #132144','#141631','#68dac1 #1c9793','#beeeda']
      rows[Dye.Skin]=['#ce7649 #953736','#ab4f41 #73263b','#852c3f #4c1837','#e89655 #bf4c38','#ffdc89']
    }
  }
  if(job.actor==='sena')for(const [dye,row] of Object.entries(captain.colours)){
    const index=Dye[dye as keyof typeof Dye]
    if(typeof index!=='number'||index<=Dye.Air||index>=Dye.Count)throw Error('Unknown uniform colour '+dye)
    rows[index]=row
  }
  const prefix='life-'+job.actor+'-'
  const defs:string[]=[]
  function colour(m:number,t:number){
    if(t===6||t===7){
      const cool=t===7
      if(mono)return cool?'#d7d4df':'#ffffff'
      if(m===Dye.Hair)return cool?'#7564af':'#ffb66e'
      if(m===Dye.Skin)return cool?'#b26179':'#ffce79'
      return cool?'#8192cb':'#ffe598'
    }
    if(t===5)return mono?'#b8afbf':ama?'#8e3f3d':'#963a40'
    if(mono){
      if(job.pass==='shadows')return ['#ffffff','#d9d6de','#a59cb3','#ffffff','#ffffff'][t]!
      if(m===Dye.Lash||m===Dye.Pupil||m===Dye.Gap||m===Dye.Freckle)return '#211a2c'
      if(m===Dye.Iris)return '#81758e'
      if(m===Dye.Flash)return '#ffffff'
      if(job.pass==='lines'||job.pass==='structure')return '#ffffff'
      return ink[t]!
    }
    const row=rows[m]!,value=row[t]??row[0]!,pair=value.split(' ')
    if(job.pass==='flat'&&pair.length>1)return m===Dye.Skin?(job.actor==='sena'?'#a4503d':ama?'#a35b42':'#c67550'):pair[1]!
    if(pair.length===1)return value
    const id=prefix+m+'-'+t
    const y=m===Dye.Hair?-81:m===Dye.Glass?-35:m>=Dye.Coat?full?74:42:-42
    defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="-24" y1="${y}" x2="14" y2="${y+(m===Dye.Glass?32:full&&m>=Dye.Coat?179:103)}"><stop stop-color="${pair[0]}"/><stop offset="1" stop-color="${pair[1]}"/></linearGradient>`)
    return `url(#${id})`
  }
  return {defs,colour}
}
export function inks(frame:ReturnType<typeof exposure>,skin:string,shade:boolean,mask:boolean,ama:boolean,cloth?:Apparel){
  const {camera:c,sun,shadow,caster}=frame,{n,w,scale,ox,oy,fields,ids,nx,ny,nz,depth}=c
  const pigment=new Uint8Array(n),tone=new Uint8Array(n),shape=new Uint8Array(n)
  const keys=fields.map(f=>material(f,skin))
  const dyes=Uint8Array.from(keys,k=>k[0]!),forms=Uint8Array.from(keys,k=>k[1]!)
  let y=0,x=0
  const step=1/scale,cut=Math.max(.006,1.85/scale)
  for(let i=0;i<n;i++){
    if(i%w===0){x=-ox*step;y=(oy-i/w)*step}else x+=step
    const j=ids[i]!
    if(!j)continue
    const p=forms[j]!
    let m=dyes[j]!
    if(cloth&&(p===Form.Fabric||p===Form.Sleeve)){
      const {u,w,h,origin,cap,ama,practice}=cloth
      const dx=(x-origin[0])*cap,dy=(y-origin[1])*cap,dz=(depth[i]!-origin[2])*cap
      const side=Math.abs(u[0]*dx+u[1]*dy+u[2]*dz)
      const down=-(h[0]*dx+h[1]*dy+h[2]*dz)
      const f=w[0]*dx+w[1]*dy+w[2]*dz
      const front=f>.085
      const shoulder=side-(ama?.549:.572)-.091*Math.sin(Math.max(0,down)*2.35)
      const chevron=down+side*(front?.47:.38)
      if(cloth.sena){
        // The high point of the placket repeats the station diamond.
        // All coordinates are measured in the rib frame, never on film.
        const arm=p===Form.Sleeve||(!cloth.full&&shoulder>0)
        if(arm){
          m=Dye.Coat
          const rank=down-.64+.26*(side-.84)
          if(rank>0&&rank<.106)m=Dye.Panel
          if(rank>0&&rank<.018||rank>.045&&rank<.058||rank>.088&&rank<.107)m=Dye.Sun
        }else if(front){
          const placket=side-.455+.092*down+.509*Math.max(0,down-.839)
          const pip=Math.abs(side-.605+.16*down)
          if(placket<0)m=side<.014?Dye.Panel:Dye.Band
          if(placket>-.012&&placket<.01)m=Dye.Sun
          if(placket>=.01&&placket<.046)m=Dye.Trim
          if(Math.abs(placket-.055)<.007||pip<.008)m=Dye.Crest
          if(chevron<.35)m=Dye.Panel
          if(Math.abs(chevron-.359)<.013)m=Dye.Sun
        }else{
          const dart=Math.abs(side-.49+.117*down)
          if(chevron<.53)m=Dye.Panel
          if(Math.abs(chevron-.544)<.021)m=Dye.Sun
          else if(Math.abs(chevron-.593)<.009)m=Dye.Brass
          if(dart<.014||side<.009)m=Dye.Trim
          const d=side+Math.abs(down-.658)*.82
          if(d<.151)m=d<.083?Dye.Trim:Dye.Brass
          if(d<.052)m=Dye.Glass
        }
      }else if(cloth.full&&p===Form.Sleeve){
        const {axis,offset}=cloth.axes[fields[j]!.name==='sleeve-left'?0:1]!
        const band=(dx-offset[0])*axis[0]+(dy-offset[1])*axis[1]+(dz-offset[2])*axis[2]+.081
        m=ama?Dye.Silk:Dye.Panel
        if(band>.10&&band<.282)m=ama?Dye.Velvet:Dye.Trim
        if(band>.10&&band<.12||band>.201&&band<.214||band>.261&&band<.282)m=Dye.Sun
      }else if(practice)m=shoulder>0?Dye.Inlay:Dye.Velvet
      else if(!cloth.full&&shoulder>0){
        m=ama?Dye.Silk:Dye.Panel
        const stripe=down-.29+.48*(side-.89)
        if(shoulder<.009)m=Dye.Trim
        else if(shoulder<.022)m=Dye.Sun
        else if(stripe>.022&&stripe<.137)m=ama?Dye.Velvet:Dye.Trim
        if(stripe>0&&stripe<.022||stripe>.09&&stripe<.11||stripe>.13&&stripe<.146)m=Dye.Sun
      }else if(ama){
        const apron=side-.226-.23*(cloth.full?Math.min(1.83,down):down)+.041*Math.cos(down*4)
        if(front&&apron<0)m=Dye.Silk
        else if(front&&apron<.016||Math.abs(chevron-.406)<.011)m=Dye.Sun
        else if(front&&apron<.047||chevron<.394)m=Dye.Velvet
        else if(Math.abs(chevron-.433)<.006)m=Dye.Inlay
      }else{
        if(chevron<.302)m=Dye.Trim
        else if(chevron<.32||chevron>.35&&chevron<.357)m=Dye.Sun
        else if(chevron<.368)m=Dye.Inlay
        if(front&&side<.064)m=side<.004?Dye.Trim:side<.046?Dye.Panel:side<.055?Dye.Sun:Dye.Shadow
      }
    }
    shape[i]=p;pigment[i]=mask?Dye.Skin:m
    if(!shade||m===Dye.Lash||m===Dye.Pupil||m===Dye.Flash||m===Dye.Freckle||m===Dye.Gap)continue
    let a=nx[i]!,b=ny[i]!,d=nz[i]!
    const s=(d<0?-1:1)/Math.sqrt(a*a+b*b+d*d+1e-8)
    a*=s;b*=s;d*=s
    const facing=a*sun[0]+b*sun[1]+d*sun[2]
    const sheen=a*(sun[0]>0?.295:-.295)+b*.394+d*.87
    const contact=shadow(x,y,depth[i]!)
    const occluder=contact>.012?caster(x,y,depth[i]!):0
    const obstacle=forms[occluder]!
    const obscured=contact>cut/Math.max(.069,facing)&&contact>.012
      &&(facing>.04||contact>.218)&&j!==occluder
    let t=obscured?2:facing<.074?1:0
    if(m===Dye.Skin){
      if(!obscured&&facing>.915)t=3
      if(obscured&&obstacle===Form.Frame)t=5
      if(obscured&&p===Form.Neck)t=facing<.044?2:1
      if(!obscured&&sheen>.995&&(p===Form.Nose||p===Form.Bridge))t=4
      if(p===Form.Neck&&t===3)t=0
    }else if(m===Dye.Hair){
      if(!obscured&&facing>.67&&sheen>.71)t=3
      // A narrow break in the wider highlight. Its ends taper with
      // the turn of the hair mass, even on a small curl.
      const across=a+(sun[0]>0?-.30:.30)
      const along=b-.465-.106*across
      if(!obscured&&across*across*13+along*along*319<1&&d>.58)t=4
    }else if(m===Dye.Brass||m===Dye.Sun||m===Dye.Band||m===Dye.Black||m===Dye.Leather){
      if(!obscured&&facing>.48)t=3
      if(!obscured&&sheen>.90)t=4
    }else if(m===Dye.Metal||m===Dye.Enamel||m===Dye.Crest||m===Dye.Recess||m===Dye.Lace){
      const spec=(sun[0]>0?.46:-.46)*a+b*.493+d*.73
      if(!obscured&&facing>.78)t=3
      if(!obscured&&(spec>.946||sheen>.975))t=4
      if(!obscured&&m===Dye.Enamel&&b<-.26)t=3
    }else if(m===Dye.Hand||m===Dye.Nail){
      if(!obscured&&facing>.905)t=3
      if(!obscured&&m===Dye.Nail&&sheen>.956)t=4
    }else if(m>=Dye.Coat){
      t=obscured?2:facing<.08?1:facing>.795?3:0
    }else if(m===Dye.Glass){
      const horizon=b-.108*a-.14*a*a
      t=horizon<-.166?3:horizon>.294?2:horizon>.071?1:0
      const slash=b+.417*a
      if(slash>.085&&slash<.142&&a<.31)t=3
      if(sheen>.995||Math.abs(slash-.176)<.009&&a<.12)t=4
    }else if(m===Dye.Iris)t=b<-.18?3:0
    else if(m===Dye.Lower){if(!obscured&&sheen>.84)t=sheen>.996?4:3}
    else if(m===Dye.Egg||m===Dye.White)t=obscured?1:0
    // Test the adjacent surface toward the warm and cool kickers.
    // A raised lip against its own cheek must not light up like a rim.
    if(m===Dye.Hair||m===Dye.Skin||m>=Dye.Coat){
      const sign=cloth?.full?(sun[0]>0?1:-1):ama?-1:1
      const inner=sign*a>0,k=inner?1:-1
      const rim=k*sign*a*.912+b*.41
      if(rim>.28&&d<.78){
        const radius=scale*(inner?.012:.007)*(m===Dye.Skin?.77:1)*(cloth?.full?1.63:1)
        const dx=sign*k*Math.ceil(radius),dy=Math.ceil(radius*.67)
        const j=i+dx-w*dy
        const fall=depth[i]!-(depth[j]??-Infinity)
        if(!ids[j]||fall>.202&&m!==Dye.Skin) t=inner?6:7
      }
    }
    tone[i]=t
  }
  return {pigment,shape,tone}
}
