/** The two feet leave the brass peg and meet the glove in set space.
 * There is no projected attachment or artwork swap on either cut. */
import {type V,add,mul,mix,sub,dist,clamp,cross,norm,turn,X,Y,Z,tau} from '../../../src/construction/space.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {automaton} from '../wind/bird.mts'
import {beat,lift,land,blink} from './timeline.mts'

const rest=automaton(540),ax=turn(X,Y,31)
const crown=rest.center
const launch=add(crown,Y,.037)
export function returnSpring(t:number){
  const travel=rest.travel-(rest.travel-.382)*ease(t,202,246)
  const axle=rest.links[4]![0]!
  const center=add(axle,ax,-travel)
  const reach=travel/4,h=Math.sqrt(rest.length**2-reach**2)
  const links=rest.links.map((_,j)=>[1,-1].map(sign=>add(add(center,ax,j*reach),Y,j%2?sign*h:0)))
  return {...rest,center,links,h,travel}
}
function path(t:number){
  const k=beat(t)
  const speed=(t-lift)/10.9
  const d=.048*(ease(t,lift,212)-ease(t,334,land))
  const flight:V=[
    k([lift,launch[0]],[205,1.324],[222,-.109],[236,-1.876],[246,-2.051],[261,-1.466],[274,-1.404],
      [290,-1.512],[305,-1.474],[320,-1.623],[335,-1.736],[350,-1.714],[land,-1.74]),
    k([lift,launch[1]],[203,7.636],[212,8.074],[225,7.982],[241,7.062],[254,6.923],[269,6.956],
      [282,6.613],[296,6.664],[307,6.752],[319,7.204],[338,6.841],[349,6.437],[land,6.191])+d*Math.sin(tau*speed),
    k([lift,launch[2]],[203,1.52],[218,2.391],[240,2.147],[262,1.911],[288,1.935],[318,2.261],[335,2.144],[land,1.92])]
  return flight
}
export function flight(t:number,pads:[V,V]){
  const k=beat(t)
  const tuck=ease(t,lift,207)-ease(t,330,land-6)
  const flying=ease(t,185,196)-ease(t,land,373)
  const home=ease(t,330,land-4)
  // A landing is an impact. Ease sideways into the mark, but keep
  // descending until the soles actually touch the leather.
  const dt=clamp(land-t,0,24)
  const contactAt=(p:V)=>add(add(p,Y,.047*dt-.00045*dt*dt),X,.007*dt)
  const flap=(delay:number)=>Math.sin(tau*(t-lift+1.4-delay)/10.9)
  const easeOff=t<lift?0:clamp((t-lift)/7)
  const yaw=k([1,31],[81,24],[124,29],[173,34],[199,41],[218,12],[237,-11],[252,-23],[275,0],[318,14],[345,2],[373,-8],[452,-5],[498,-15],[547,8],[600,-3])
  const lean=k([1,0],[26,4],[39,-5],[76,-2],[93,-9],[114,2],[164,1],[181,13],[188,9],[198,-21],[216,3],[229,18],
    [240,8],[250,-10],[273,4],[287,11],[299,-3],[311,-9],[330,3],[344,-10],[352,-12],[358,14],[368,-3],[386,3],[420,0],
    [462,-3],[501,0],[516,18],[521,17],[532,-6],[548,-3],[564,-4],[581,5],[600,1])+flying*flap(.9)*3.8
  const squish=k([171,0],[185,-.119],[190,-.087],[196,.054],[202,0],[land,0],[359,-.089],[369,.025],[378,0],[503,0],[518,-.046],[534,0])
  const centerline=path(t)
  const footCenter=mix(centerline,contactAt(mix(...pads)),home)
  const here=add(footCenter,Y,.387+squish+.0185*Math.sin(t*.102)*(1-easeOff+.43))
  const normal=turn(Z,Y,yaw)
  const axis=turn(turn(X,Y,yaw),normal,lean)
  const up=turn(Y,normal,lean)
  const pos=(x:number,y:number,z=0)=>add(add(add(here,axis,x/100),up,y/100),normal,z/100)
  const toes=([-1,1] as const).map((sign,i)=>{
    const peg=add(launch,ax,sign*.09)
    const off=add(add(centerline,axis,.081*sign+.209*tuck),up,.143*tuck)
    const transition=mix(peg,off,ease(t,lift,lift+4))
    // The center travels in the first four frames too.
    const start=mix(add(add(peg,sub(footCenter,launch)),X,.056*tuck),transition,ease(t,lift,lift+4))
    return mix(start,contactAt(pads[i]!),home)
  })
  const nod=k([1,-3.78],[14,-7],[25,-12],[30,12],[42,0],[54,-2],[76,-19],[87,-22],[95,7],[106,-6],[144,-10],[176,-8],[184,-20],[195,9],[219,-1],
    [244,-16],[267,3],[286,-21],[304,-11],[322,-23],[340,-17],[354,4],[363,-12],[380,4],[410,-2],[435,11],[457,3],[482,18],[501,4],[511,-8],[519,14],[526,4],[535,-13],[553,0],[564,11],[583,-12],[600,-3])
  const look=k([1,-4],[26,-11],[35,0],[79,-22],[104,-16],[169,-5],[210,-4],[248,10],[283,-13],[356,-7],[399,-13],[454,-1],[475,8],[519,-7],[577,-14],[600,-5])
  const headX=turn(axis,up,look),hz=turn(normal,up,look)
  const hx=turn(headX,hz,nod),hy=turn(up,hz,nod)
  const hinge=pos(-20,32,12)
  const head=(x:number,y:number)=>add(add(hinge,hx,x/100),hy,y/100)
  const gape=k([25,0],[31,.94],[35,.13],[40,.54],[45,0],[93,0],[98,.87],[103,0],[112,.63],[119,0],[183,0],[196,.87],[214,0],
    [263,0],[269,.976],[276,.031],[282,.684],[287,0],[351,0],[354,.49],[363,0],[458,0],[466,.72],[473,0],[490,.06],[497,0],
    [551,0],[557,.97],[562,.263],[566,.78],[575,0])
  const fan=k([1,.241],[26,.136],[34,.56],[50,.26],[90,.19],[100,.82],[112,.566],[126,.32],[168,.424],[186,1],[193,.77],[205,.96],
    [239,.853],[264,.76],[280,.821],[322,.91],[352,1],[368,.753],[384,.304],[401,.31],[426,.204],[503,.27],[519,.53],[534,.275],[562,.515],[579,.216],[600,.262])
  const shut=blink(t,16,77,131,185,244,283,364,415,518,573)
  const feather=(i:number,far:boolean)=>{
    const s=far?-1:1
    const stroke=flap(.168*i+(far?.608:0))
    const angle=(far?-11:8)-22+fan*26+i*(3.6+fan*8.88)+(far?8:0)
    const folded=turn(axis,normal,angle)
    const brake=ease(t,333,350)-ease(t,355,373)
    const open=turn(axis,normal,9+8.1*i+stroke*(47+i*1.1)*(1-.67*brake)+brake*14+(far?11:0))
    const along=norm(mix(folded,open,flying))
    const width=cross(normal,along)
    const fold=(7+16*brake+11*(1-flying))*ease(t,323,343)+19*(ease(t,239,265)-ease(t,333,345))
    const chord=turn(along,width,-s*((16+fan*(30-i*1.7))*(1-.53*flying)+fold))
    const root=pos(6+i*1.44,-3+i*1.56,s*(11+(far?7-i:i)*.91))
    const span=(.475+.306*fan+.044*i)*(far?.832:1)*(1+.111*flying)
    return {root,chord:mul(chord,span),width:mul(width,.644),tip:add(root,chord,span*1.12)}
  }
  const tail=k([1,0],[90,1],[178,2],[195,24],[215,15],[244,-16],[284,-5],[320,8],[345,-4],[358,-15],[370,6],[393,0],[515,11],[549,0])+flying*flap(2.8)*9
  const contact=t>=land?Math.max(...pads.map((p,i)=>dist(p,toes[i]!))):undefined
  return {t,here,normal,axis,up,pos,footCenter,toes,tuck,yaw,lean,nod,gape,fan,flap,flying,tail,shut,look,feather,
    hinge,hx,hy,eye:head(-11,1),beak:head(-61,-11),brooch:pos(11,1,26),contact}
}
export type Bird=ReturnType<typeof flight>
