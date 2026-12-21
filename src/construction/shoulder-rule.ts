/** Given a high neck edge and the shoulder shelf, calculate the
 * normalized outward distance at a vertical station below the skull.
 * Fit in the elevation of the shoulder girdle before projecting it. */
export const shoulderOptions={
   start:{inward:-.13,inset:-.062,vertical:0,soft:.068,sloped:.132,wide:.215},
   spread:{late:.065,close:.15,narrow:.235,third:.334,broad:.437,early:.536,full:.656},
   end:{steep:.573,rise:.677,round:.763,ease:.853,slack:.934,flat:.994},
} as const
export type ShoulderRule={ [K in keyof typeof shoulderOptions]:keyof typeof shoulderOptions[K] }
export const firstShoulder:ShoulderRule={start:'vertical',spread:'third',end:'rise'}
export function shoulderRun(down:number,r:ShoulderRule){
   if(down<=0)return 0
   if(down>=1)return 1
   const value=(u:number,a:number,b:number)=>3*(1-u)*u*((1-u)*a+u*b)+u**3
   let a=0,b=1
   for(let i=0;i<25;i++){
     const v=(a+b)/2
     if(value(v,1/3,shoulderOptions.end[r.end])<down)a=v
     else b=v
   }
   return value((a+b)/2,shoulderOptions.start[r.start],shoulderOptions.spread[r.spread])
}
