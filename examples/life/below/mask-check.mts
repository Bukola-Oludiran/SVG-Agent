/** Use the engine's own SVG groups and explicit paint attributes. In the
 * ID pass this part is white, everything else black. Apply all transforms,
 * clip paths and occluders. Alpha gives the combined silhouette. */
import {type Inspection,type Probe,verifyDrawing} from '../../../src/construction/camera-depth.ts'
import {type P,range} from '../../../src/construction/space.ts'
import {type Turning,wall} from '../../../src/construction/clockwork/round.ts'
import {raster} from '../return/drawing.mts'
import {doc,shove,group,path} from '../station/style.mts'
import {clockSize} from './shot-depth.mts'

const token=/<g\b[^>]*>|<\/g>|(?:fill|stroke)="(?!none")[^"]*"/g
function idPass(art:string,name:string){
  const active=[false]
  let found=false
  const flat=art.replace(token,tag=>{
    if(tag==='</g>')active.pop()
    else if(tag.startsWith('<g')){
      const hit=tag.includes('data-part="'+name+'"')
      active.push(hit||!!active.at(-1))
      found||=hit
    }else return tag.split('=')[0]+'="'+(active.at(-1)?'#ffffff':'#000000')+'"'
    return tag
  })
  return {flat,found}
}

function proof(art:string,name:string){
  const {flat,found}=idPass(art,name)
  const {width,height,pixels}=raster(doc(flat),960)
  const ink=new Uint8Array(pixels.length)
  for(let i=0;i<ink.length;i+=4)ink[i+3]=Math.round(pixels[i+3]!*pixels[i]!/255)
  const parts=found?{[name]:{width,height,pixels:ink}}:{}
  return {silhouette:{width,height,pixels},parts}
}

export function checkPart(at:Inspection,art:string,probe:Probe){
  verifyDrawing(at,proof(art,probe.name),[probe])
}

/** Use the ideal swept wall with the *other* parts still in place to
 * find unblocked test sites, including both ends of the cylinder. */
function sites(v:Turning,art:string){
  const drum=group('casing',path(wall(v,clockSize),'#fff'))
  const expected=art.replace(/<g data-part="casing">[\s\S]*?<\/g>/,drum)
  const mask=proof(expected,'casing').parts.casing
  if(!mask)return []
  const sample=range(13,i=>v.centre+(i-6)*.18)
  const points=sample.flatMap(a=>[-156,-102,-75,-42,3].map(z=>v.circle(clockSize.r,a,z)))
  return points.filter(([x,y])=>{
    if(x<0||x>=1920||y<0||y>=1080)return false
    const i=Math.floor(y*mask.height/1080)*mask.width+Math.floor(x*mask.width/1920)
    return mask.pixels[4*i+3]!>246
  })
}

export function checkWall(view:Turning,art:string,at:Inspection){
  const name='casing'
  if(view.level)return false
  if(!art.includes('data-part="casing"'))throw Error([at.shot,at.part,at.frame,'missing casing'].join(' / '))
  const visible=sites(view,art).map(pixel=>({name,pixel,visible:true}))
  if(!visible.length)return false
  verifyDrawing(at,proof(art,name),visible)
  return true
}

export function checkHub(at:Inspection,art:string,site:{name:string,point:P}){
  const pixel:P=[960+3.6*site.point[0],540+3.6*site.point[1]]
  checkPart(at,shove(960,540,art,0,3.6),{name:site.name,visible:true,pixel})
}
