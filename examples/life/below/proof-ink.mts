/** A colour key for turnarounds without lighting. Clip paths still work. */
const swatch:Record<string,string>={
  copper:'#bd603b',iron:'#35466e',rafter:'#853d3e',warmStrip:'#df8243',lacquer:'#117788',edge:'#fbe68e',gold:'#efaa47',
  brass:'#eba84a',fuselage:'#244473',gem:'#51d8cb',ice:'#96f6ed',fresh:'#20bdc2',verre12:'#63cdd0',
  king:'#146484',collar:'#b93344',downy:'#f79b36',glass:'#2e759f',quill:'#136892',
  sunset12:'#c93050',pearl12:'#ffeab7',glass12:'#2dbbb3',vane12:'#a03354'
}
export function withoutLight(art:string){
  return art.replace(/(fill|stroke)="url\(#([^)]+)\)"/g,(_,prop:string,paint:string)=>{
    if(!Object.hasOwn(swatch,paint))throw Error('Missing flat pigment '+paint)
    return prop+'="'+swatch[paint]+'"'
  })
}
export function opaque(art:string){
  return art.replace(/(fill|stroke)="(?!none")[^"]*"/g,'$1="#101632"')
}
