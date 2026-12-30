import {add,mix,Y} from '../space'
import {type Pen,ring,group,strip} from './ink'

/** The grip closes on the stem between the finger pads. The bowl
 * stays upright when the wrist tilts or the camera changes. */
export function cup(g:Pen){
  const {v,c,area,line,brush,dot}=g,{get,pt}=v
  if(v.job.prop!=='cup')return ''
  const palm=mix(get('leftMiddle'),get('leftF33'),.556)
  const center=add(palm,[0,0,1],.024)
  const at=(n:number)=>add(center,Y,n)
  const bowl=(n:number,w:number)=>ring(v,at(n),[1,0,0],[0,0,1],w,w)
  const a=bowl(.588,.232),b=bowl(.217,.087),rim=bowl(.53,.235),foot=bowl(-.315,.17)
  const u=strip(pt(at(.292)),pt(at(-.321)))
  let out=area(foot.full(),c.brass,1.63)
  out+=area([u.at(1,-10),u.at(.855,-3.224),u.at(.21,-3.434),u.at(0,-10.291),u.at(0,10.152),
    u.at(.225,3.383),u.at(.858,3.188),u.at(1,10.638)],c.brass,1.633)
  out+=area([...a.arc(),rim.section(1),b.section(1),...b.arc(1,0).slice(1),rim.section(0)],c.dark,1.857,.841)
  out+=area([...a.arc(),...rim.arc(1,0)],c.brass,1.073,.462)
  if(v.eye[1]>0)out+=area(a.full(),c.cream,1.348)
  if(c.detail){
    out+=line(bowl(.312,.158).arc(),1.923,c.flat?c.brass:c.ink)
    out+=brush([rim.section(.287),bowl(.451,.212).section(.262),bowl(.362,.177).section(.328)],1.473,c.flat?c.cream:c.ink)
    for(const t of [.16,.36,.56,.76])out+=dot(bowl(.412,.201).section(t),1.965,c.flat?c.brass:c.ink)
    out+=dot(pt(at(.194)),5.522,c.brass,1.177,3.8)
  }
  return group('cup',out)
}
