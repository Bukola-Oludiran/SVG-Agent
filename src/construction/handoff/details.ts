/** Nail beds, palm lines and the glove pattern follow each joint's
 * section coordinates. The far side is removed by the depth pass. */
import {type V,add,sub,norm,range,tau,sample} from '../space'
import {at,Pigment as D,type Drawing,type Surface} from './geometry'
import type {WorkingHand} from './hand'

export function emboss(rows:V[][],u:number,v:number,lift:number){
  const p=at(rows,u,v)
  return add(p,norm(sub(p,at(rows,u,v+.5))),lift)
}

export function finishHand(h:WorkingHand){
  const hand:Drawing={surfaces:[...h.drawing.surfaces],lines:[...h.drawing.lines]}
  const owner=h.actor,glove=owner!=='ama'
  const line=(points:V[],width:number,colour:string)=>hand.lines.push({points,width,colour})
  const crease=glove?'#2b162e':'#732538'
  const hi=glove?'#e59869':'#ec9063'
  for(const {pad,hinges,id} of h.digits){
    const last=hinges.at(-1)!
    const skin=(u:number,v:number,lift=.00036)=>emboss(pad.rows,2*u,v,lift)
    const nail=(x:number,y:number,lift=.0017)=>skin(last+y,.75+x,lift)
    for(const k of hinges.slice(1))for(const v of [.25,.75]){
      const span=v===.25?.182:.145
      for(const i of [0,1])line(sample(20,t=>{
        const a=2*t-1
        return skin(k+.29*a*a+i*(-.54+.09*a),v+a*span*(1-.32*i))
      }),i?.158:.26,crease)
      if(!glove)line(sample(14,t=>skin(k+.21+.144*t*t,v+(t-.5)*span)),.17,hi)
    }
    if(!glove){
      const w=id==='little'?.091:.103
      const sections=[[1.234,.37],[1.32,.71],[1.56,.946],[1.88,1],[2.35,.99],[2.92,.948],[3.181,.87],[3.312,.72],[3.38,.488]]
      const rows=sections.map(([y,r])=>sample(12,t=>{
        const u=2*t-1
        return nail(w*r!*u,y!+.048*u,.00115+.00091*(1-u*u))
      }))
      const patch:Surface={open:true,owner,name:id+'-nail',material:D.Nail,rows}
      hand.surfaces.push(patch)
      line(sample(18,t=>nail((t-.5)*w*1.76,2.948+.154*Math.sin(Math.PI*t))),.286,'#ffdc9a')
      line(sample(16,t=>nail(w*(-.48-.081*Math.sin(t*Math.PI)),1.67+1.044*t)),.36,'#ffe6bc')
    }else{
      const k=hinges[0]!
      for(const a of [.586,.908]){
        const seam=(t:number,v:number)=>skin(k+.335+(last-k+2.282)*t,a+v+.023*Math.sin(t*5))
        line(sample(68,x=>seam(x,0)),.26,'#21162d')
        line(sample(29,x=>seam(.044+.51*x,.013)),.164,'#b56a65')
      }
      line(sample(18,t=>skin(k+.081-.322*Math.sin(Math.PI*t),.567+.39*t)),.27,crease)
      line(sample(18,t=>skin(last+2.312+.29*(t-.4),.581+.316*t)),.242,'#472437')
      if(id!=='thumb')line(sample(19,t=>skin(k+.351+.414*t,.644+.159*t)),.361,'#b9645a')
    }
  }
  const back=h.palm.rows
  const palm=(u:number,v:number,d=.00059)=>emboss(back,u,v,d)
  if(!glove){
    line(sample(46,t=>palm(3.53+1.561*t-.354*Math.sin(Math.PI*t),.119+.279*t)),.301,crease)
    line(sample(27,t=>palm(2.61+1.561*t,.292+.062*Math.sin(Math.PI*t)-.113*t)),.286,'#8a3541')
    line(sample(24,t=>palm(2.88+1.78*t,.289+.065*Math.sin(Math.PI*t)-.112*t)),.217,hi)
    line(sample(23,t=>palm(2.035+3.325*t,.198-.147*Math.sin(t*1.91))),.297,crease)
    line(sample(25,t=>palm(1.55-.17*Math.sin(t*3),.126+.222*t)),.2,crease)
    if(h.spec.tension!==undefined){
      const strength=h.spec.tension
      const sign=h.spec.side==='right'?1:-1
      for(const [j,finger] of [.104,.021,-.029,-.119].entries()){
        const k=sign*finger
        const y=j===3?5.378:j===1?6.38:6.056
        const knuckle=(u:number,lift:number)=>palm(y+.308*Math.sin(Math.PI*u)+lift,.75+k+.033*sign*(u-.5))
        line(sample(18,t=>knuckle(t,0)),.399+.127*strength,'#f29b66')
        line(sample(16,t=>knuckle(.15+t*.85,.59)),.24,'#933641')
        if(j===3)continue
        const route=(t:number,offset:number)=>palm(2.88+(y-3.16)*t,.75+offset*sign+k*(.67+.32*t))
        line(sample(27,t=>route(.201+.773*t,-.007)),.136+.091*strength,'#db7953')
        line(sample(21,t=>route(.421+.565*t,.01)),.174+.065*strength,'#973f38')
      }
    }else line(sample(24,t=>palm(2.79+2.121*t,.761-.092*t)),.248,'#e2845c')
  }else{
    const seam=(t:number,k:number)=>palm(1.85+3.91*t,.756+k*(.079+.036*Math.sin(t*1.647)))
    for(const k of [-1,1]){
      line(sample(48,t=>seam(t,k)),.334,'#20162d')
      for(let i=0;i<8;i++)line(sample(6,t=>seam((i+.14+t*.42)/8,k*.94)),.208,hi)
      line(sample(24,t=>palm(5.311-2.136*t,.754+k*(.073-.047*t))),.272,'#b1636a')
    }
    const arc=(t:number,k:number,d:number)=>palm(3.548+.972*k*Math.cos(t),.754+.055*k*Math.sin(t),d)
    const stages=[[1,.0009],[.844,.0037],[.727,.0037],[.446,.0086],[.027,.0123]]
    const rows=stages.map(([r,z])=>range(32,i=>arc(i*tau/32,r!,z!)))
    hand.surfaces.push({owner,name:'compass',material:D.Binding,rows,bands:[D.Gold,D.Patina,D.Gem,D.Gem,D.GoldLight]})
    for(let i=0;i<4;i++)line(sample(10,t=>arc(i*tau/4,.084+.53*t,.0115-.0036*t)),.328,'#fff1ac')
    const surface=back
    for(const v of [.702,.79])line(sample(21,t=>emboss(surface,1.785+t*.792,v-.025*t,.001)),.3,'#ac6268')
  }
  return hand
}
