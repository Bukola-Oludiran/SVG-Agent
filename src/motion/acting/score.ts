/** Author the event clock in frames. Timing, spacing, curvature and
 * exposures are independent. All distances are in drawing coordinates. */
export type XY=[number,number]
export type Key=[number,number]
export type Station=[number,number,number]
export const clamp01=(t:number)=>Math.min(1,Math.max(0,t))
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export const smooth=(t:number)=>clamp01(t)**2*(3-2*clamp01(t))
export const ramp=(x:number,a:number,b:number)=>smooth((x-a)/(b-a))
export function segment(f:number,keys:readonly (readonly number[])[]){
 if(!Number.isFinite(f)||!keys.length)throw Error('Missing poses or frame')
 const i=keys.findIndex(p=>p[0]!>f)
 if(i===0||i<0){const j=i<0?keys.length-1:0;return {a:j,b:j,t:0}}
 const start=keys[i-1]![0]!,end=keys[i]![0]!
 return {a:i-1,b:i,t:clamp01((f-start)/(end-start))}
}
export function chart(f:number,keys:readonly Key[],ease=0){
 const {a,b,t}=segment(f,keys)
 return lerp(keys[a]![1],keys[b]![1],lerp(t,smooth(t),ease))
}
export function path(f:number,keys:readonly Station[],ease=0,bows:Record<number,number>={}):XY {
 const {a,b,t}=segment(f,keys)
 const [first,x,y]=keys[a]!,[,u,v]=keys[b]!
 const h=lerp(t,smooth(t),ease),q=(bows[first]??0)*4*h*(1-h)
 const d=Math.hypot(u-x,v-y)||1
 return [lerp(x,u,h)-q*(v-y)/d,lerp(y,v,h)+q*(u-x)/d]
}
export function joint(a:XY,b:XY,first:number,second:number,side:1|-1):XY{
 const d=Math.hypot(b[0]-a[0],b[1]-a[1])
 if(![...a,...b,first,second].every(Number.isFinite)||Math.min(first,second,d)<=0||d>first+second+1e-6||d<Math.abs(first-second)-1e-6)
   throw Error('Target outside joint reach '+d)
 const x=(first**2-second**2+d**2)/(2*d),y=Math.sqrt(Math.max(0,first**2-x*x))*side
 const u=(b[0]-a[0])/d,v=(b[1]-a[1])/d
 return [a[0]+x*u-y*v,a[1]+x*v+y*u]
}
export function rotate([x,y]:XY,angle:number):XY{
 const u=angle*Math.PI/180
 return [Math.cos(u)*x-Math.sin(u)*y,Math.sin(u)*x+Math.cos(u)*y]
}
export function offset(a:XY,b:XY):XY{return [a[0]+b[0],a[1]+b[1]]}
export function from(a:XY,b:XY):XY{return [a[0]-b[0],a[1]-b[1]]}
export function times([x,y]:XY,k:number):XY{return [k*x,k*y]}
export function range(a:XY,b:XY){return Math.hypot(a[0]-b[0],a[1]-b[1])}
export function aim(root:XY,tip:XY,turn:number,scale=1){return offset(root,times(rotate(tip,turn),scale))}
/** Hold the shared support as a unit. Blend only outside the contact.
 * Changing the local pose cannot loosen the pin. */
export function approach(p:XY,hit:XY,f:number,[start,touch,leave,end]:[number,number,number,number]):XY{
 if(!(start<touch&&touch<=leave&&leave<end))throw Error('Invalid contact window')
 const w=ramp(f,start,touch)*(1-ramp(f,leave,end))
 return offset(p,times(from(hit,p),w))
}
