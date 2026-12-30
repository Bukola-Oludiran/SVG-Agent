/** Interpolate a score from a fresh rest pose. A held beat has zero
 * velocity on either side. Monotone intervals cannot overshoot. */
export type Marks=[number,number][]
export function cue(t:number,...marks:Marks){
  if(t<=marks[0]![0])return marks[0]![1]
  if(t>=marks.at(-1)![0])return marks.at(-1)![1]
  const i=marks.findIndex(p=>p[0]>t)-1
  function velocity(j:number){
    if(j<1||j===marks.length-1)return 0
    const [a,x]=marks[j-1]!,[b,y]=marks[j]!,[c,z]=marks[j+1]!
    const u=(y-x)/(b-a),v=(z-y)/(c-b)
    return u*v<=0?0:2*u*v/(u+v)
  }
  const [a,x]=marks[i]!,[b,y]=marks[i+1]!
  const s=(t-a)/(b-a),u=1-s
  return x+(y-x)*s*s*(1+2*u)+(b-a)*s*u*(u*velocity(i)-s*velocity(i+1))
}
