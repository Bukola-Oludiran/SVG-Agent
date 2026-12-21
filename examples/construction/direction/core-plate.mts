import {model} from './maps.mts'
import {oru} from './angles.mts'
import {type V} from '../../../src/construction/space'
import {frame,archSolid,barrel,pair,banner,footer,writePlate,bar,rule,small,type,dotAt,line,book,ink,quiet,blue,red,faint} from './atlas.mts'
import {resolve} from 'node:path'
const out=resolve(process.argv[2]||'out/face-study')
const shut=model(oru(0,0,'plain')).f,open=model(oru(-36,8,'laugh')).f
const c=shut.core
const id='04 Before the lips'
let a=banner('04','Before the lips','Start with a half-cylinder between the nose and the chin.',
   'Fit two horseshoes inside it. Leave both open at the back.')
a+=small(64,224,'01   /   THE SHELL')+small(642,224,'02   /   FROM ABOVE')+small(1216,224,'03   /   TOGETHER')
a+=rule([604,207],[604,663])+rule([1177,207],[1177,663])
const cyl=frame(323,415,1142,-36,28,[0,-.317,c.center+.065])
a+=barrel(cyl,c,true)
a+=type(64,620,'One curved surface',28,ink,400,book)+type(64,655,'The center faces forward. The sides turn away.',21,quiet)
for(const h of [true,false]){
 const x=h?760:1022
 const f=frame(x,412,705,0,87,[0,-.315,.264])
 a+=rule([x,272],[x,565],faint,1.4,'6 7')
 a+=f.curve(t=>c.barrel(t,.515),'#beaa98',1.95,'5 6')
 a+=archSolid(f,c,h)
 a+=small(x,580,h?'UPPER':'LOWER',h?red:blue,'middle')
}
a+=type(642,620,'Two horseshoes',28,ink,400,book)+type(642,655,'The lower row fits just inside the upper row.',21,quiet)
const nested=frame(1472,410,1110,-36,27,[0,-.31,.254])
a+=barrel(nested,c,false,true)+pair(nested,c)
a+=type(1216,620,'The closed bite',28,ink,400,book)+type(1216,655,'The front teeth sit behind the curved wall.',21,quiet)
a+=bar(64,700,1736,ink,1.8)+small(64,751,'04   /   FOLLOW THE LOWER ROW')+small(1736,751,'ONE OPENING    ·    THREE VIEWS',blue,'end')
a+=type(64,793,'The skull holds the upper row. The lower row and chin move together as the jaw opens.',24,quiet)
const visible=open.core
for(const [index,az] of [0,-36,-90].entries()){
 const x=[282,797,1450][index]!,azimuth=az
 const side=az===-90
 const v=frame(x,side?982:974,side?634:1127,azimuth,side?0:7,[0,side?-.305:-.337,side?.14:.245])
 if(side){
   const f=open.motor.joint(-1),pivot=open.motor.turn(f)
   const body:V[]=[f,[0,shut.bone.corner[1],shut.bone.corner[2]],shut.motor.seat,shut.motor.face,c.lower.edge(.5)]
   const jaw=body.map(open.motor.turn)
   a+=line(body.map(v.at),'#a1a3aa',2.1,'none','8 7')+line(jaw.map(v.at),blue,2.8)
   a+=line([v.at(body[2]!),v.at(jaw[2]!)],blue,1.7,'none','4 5')
   a+=dotAt(v.at(f),ink,6)+dotAt(v.at(pivot),blue,5)
   const [fx,fy]=v.at(pivot)
   a+=type(fx+21,fy+6,'Jaw joint',19,blue,600)
   a+=dotAt(v.at(jaw[2]!),blue,5.3)
   const [u,v0]=v.at(jaw[2]!)
   a+=type(u+15,v0+8,'Chin',19,blue,600)
 }else{
   a+=barrel(v,visible)
 }
 a+=archSolid(v,c,false,true)+pair(v,visible)
 const top=visible.upper.at(.5),bottom=visible.lower.at(.5)
 a+=rule(v.at(top),v.at(bottom),quiet,1.55,'4 5')+dotAt(v.at(top),red,5)+dotAt(v.at(bottom),blue,5)
 a+=small(x,1170,['FRONT','36° TURN','PROFILE'][index]!,ink,'middle')
}
a+=footer('The dots follow the front teeth. The dashed lower row shows its closed position. The lips are hidden throughout.')
writePlate(out,id,'Oru · half-cylinder and two dental arches without lips',a)
