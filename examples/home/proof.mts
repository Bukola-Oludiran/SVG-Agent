/** Inspect the same drawings under flat paint, contour or silhouette.
 * Change presentation only. Exposure IDs and pivots stay on the same clock. */
import {inspectSvg} from '../../src/project/artwork.ts'
import {parseFilm,type FilmProject} from '../../src/film/core.ts'

const color:Record<string,string>={
 skin:'c86542',earshade:'c96642',neck:'b35740',lips:'a73b41',honey:'c27b37',
 muslin:'ffe6ac',sunward:'d87748',seaGlass:'489fa9',steel:'593349',bronze:'91402e',
 gilt:'dfa039',violet:'33203b',enamel:'1dbac5',lake:'13527a',feather:'32c8ce',
 ivory:'ffe39a',fire:'ed7037',iris:'17243c',polish:'e98736',frame:'a95838',
 satin:'d72c2e',ruby:'b9263e',indigo:'272442',amber:'e38b3e','eye-white':'fff1d3',
 hairlight:'241934',midnight:'221932',inlay:'e99539','edge-brass':'ffb955',
}
export type Mode='flat'|'line'|'silhouette'
export function plate(film:FilmProject,mode:Mode){
 const data=structuredClone(film)
 const art=data.projects.study!
 if(art.asset.kind!=='svg')throw Error('Select an SVG drawing')
 const dom=inspectSvg(art.asset.source)
 for(const el of Array.from(dom.root.getElementsByTagName('*'))){
    const id=el.getAttribute('id')
    if(el.getAttribute('data-paint')==='light'||id==='foot-shadow'||id==='heart-spark'){
      el.setAttribute('display','none')
    }
    if(el.tagName==='g'||el.tagName==='defs'||el.tagName==='linearGradient'||el.tagName==='radialGradient')continue
    for(const key of ['fill','stroke']){
       const v=el.getAttribute(key)
       if(!v||v==='none')continue
       const name=/^url\(#([^)]+)\)/.exec(v)?.[1]
       const c=name?'#'+(color[name]??'ca6948'):v
       if(mode==='flat')el.setAttribute(key,c)
       else if(mode==='silhouette')el.setAttribute(key,'#241932')
       else if(key==='stroke')el.setAttribute(key,'#2c1d2c')
       else{
         const dark=['#1c152e','#0d1126','#21142c','#0e0d21','#24162d','#40142c','#713038','#411328','#743138','#6e2332']
         if(dark.includes(c.toLowerCase()))el.setAttribute(key,'#2c1d2c')
         else{
            el.setAttribute(key,'#fff7e6')
            if(!el.getAttribute('stroke')&&name){
              el.setAttribute('stroke','#38242b')
              el.setAttribute('stroke-width','1.5')
            }
         }
       }
    }
 }
 const text=dom.serialize()
 art.asset.source=text
 art.source={kind:'svg',text}
 data.title+=' · '+mode
 data.background=mode==='flat'?'#f5dfb9':'#fff7e6'
 return parseFilm(data)
}
