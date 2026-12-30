import {type P} from '../station/style.mts'
import {at,blink,ease,pulse} from '../station/company.mts'
import {marks} from './answer.mts'
import {locate,type Chick} from './copper.mts'

export const contact:P=[-192,57]
function question(t:number){
  const {question:a,again:b}=marks
  const k=at(t)
  const gap=k([515,272],[536,157],[558,127],[a-10,183],[a-2,48],[a,0],
    [a+5,113],[a+12,82],[b-7,141],[b-2,57],[b,0],[b+5,132],[b+16,97],[647,161])
  const y=k([515,-123],[534,-17],[552,-65],[a-11,-42],[a,0],[a+8,-11],[b-7,-30],[b,0],[b+17,-44],[648,-68])
  return [gap+contact[0],y+contact[1]] as P
}

export function concealed(t:number):Chick{
  const {question:a,again:b,reply:c}=marks
  const look=pulse(t,c,6,19)
  const nod=at(t)([510,14],[537,6],[564,-10],[a,6],[a+6,2],[b-6,-5],[b,4],[b+13,-11],[640,-7],[822,4],[844,6],[c,-11],[c+16,-3],[884,-7])
  return {t,x:0,y:0,size:301,yaw:-9,roll:3,bank:-3,nod,tilt:5,phase:.047*t,fan:.178+.056*Math.sin(t*.091),
    shut:blink(t,527,550,581,606,637,c-8),gape:.162*look,look:-.8-look,fold:1-ease(t,959,1057)}
}

export function ask(t:number){
  return locate(concealed(t),question(t),'bill')
}

export function reaction(t:number,a:number){
  const u=Math.min(a,marks.settle),c=marks.reply
  const k=at(u)
  const x=k([820,144],[842,163],[c,93],[c+9,141],[c+20,102],[marks.settle,121])
  const y=k([821,-38],[846,-3],[c,-31],[c+15,-67],[marks.settle,-90])
  const lift=ease(t,882,938)
  const bird={...concealed(u),t,fan:.176+.154*lift+.072*Math.sin(t*.14),phase:.143*t}
  return locate(bird,[contact[0]+x+7*Math.sin(t*.119),contact[1]+y-26*lift],'bill')
}
