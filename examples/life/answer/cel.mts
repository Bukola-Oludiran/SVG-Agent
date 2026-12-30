/** Full-colour OpenToonz PNGs. Resvg presents premultiplied samples.
 * Write straight alpha for Toonz and add the 120 dpi camera resolution.
 * A vertical predictor keeps the large transparent fields inexpensive. */
import {crc32,deflateSync} from 'node:zlib'
import {Buffer} from 'node:buffer'
type Pixels={width:number,height:number,pixels:Uint8Array}
function chunk(key:string,bytes:Buffer){
  const result=Buffer.allocUnsafe(12+bytes.length)
  result.writeUInt32BE(bytes.length,0)
  result.write(key,4,'ascii')
  bytes.copy(result,8)
  result.writeUInt32BE(crc32(result.subarray(4,-4)),8+bytes.length)
  return result
}
const prefix=Buffer.from('89504e470d0a1a0a','hex')
const dpi=Buffer.alloc(9)
dpi.writeUInt32BE(Math.round(120/.0254),0)
dpi.writeUInt32BE(Math.round(120/.0254),4)
dpi[8]=1
const resolution=chunk('pHYs',dpi),last=chunk('IEND',Buffer.alloc(0))
export function cel({width:w,height:h,pixels:p}:Pixels){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||p.length!==w*h*4)throw Error('Expected an RGBA drawing')
  const header=Buffer.alloc(13)
  header.writeUInt32BE(w,0);header.writeUInt32BE(h,4)
  header[8]=8;header[9]=6
  const stride=w*4,raw=Buffer.allocUnsafe((stride+1)*h),previous=new Int32Array(w)
  let i=0,j=0
  for(let y=0;y<h;y++){
    raw[j++]=2
    for(let x=0;x<w;x++,i+=4){
      const a=p[i+3]!
      const b=previous[x]!
      if(!a&&!b){raw.writeInt32LE(0,j);j+=4;continue}
      const k=a>0?255/a:0
      const r=Math.min(255,Math.round(p[i]!*k))
      const g=Math.min(255,Math.round(p[i+1]!*k))
      const u=Math.min(255,Math.round(p[i+2]!*k))
      raw[j++]=r-(b&255);raw[j++]=g-((b>>8)&255);raw[j++]=u-((b>>16)&255);raw[j++]=a-(b>>>24)
      previous[x]=r|(g<<8)|(u<<16)|(a<<24)
    }
  }
  return Buffer.concat([prefix,chunk('IHDR',header),resolution,chunk('IDAT',deflateSync(raw,{level:4})),last])
}
