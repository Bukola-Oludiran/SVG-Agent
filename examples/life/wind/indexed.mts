/** Small proxy levels for the exposure sheet. Resvg returns premultiplied
 * RGBA. Keep a fixed palette through the cut to avoid palette flicker.
 * These indexed PNGs support partial coverage via the tRNS chunk.
 */
import {crc32,deflateSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Buffer} from 'node:buffer'

const table:Record<string,number[][]>=JSON.parse(readFileSync(new URL('preview.json',import.meta.url),'utf8'))
function block(name:string,body:Buffer){
  const b=Buffer.alloc(12+body.length)
  b.writeUInt32BE(body.length,0)
  b.write(name,4,'ascii')
  body.copy(b,8)
  b.writeUInt32BE(crc32(b.subarray(4,b.length-4)),b.length-4)
  return b
}
function column(palette:number[][]){
  if(palette.length!==256||palette[0]?.[3]!==0)throw Error('Check preview palette.')
  const coords=new Float64Array(1024)
  const plte=Buffer.alloc(768),alphas=Buffer.alloc(256)
  for(let i=0;i<256;i++){
    const p=palette[i]!
    const a=alphas[i]=p[3]!
    coords[4*i+3]=.85*a
    for(let j=0;j<3;j++){
      const color=plte[3*i+j]=p[j]!
      coords[4*i+j]=(color-128)*a/255*(j===0?1:j===1?1.16:.94)
    }
  }
  const fixed=[block('PLTE',plte),block('tRNS',alphas)]
  const memo=new Map<number,number>()
  function nearest(key:number){
    const known=memo.get(key)
    if(known!==undefined)return known
    const alpha=key>>>24,shift=128*alpha/255
    const r=(key&255)-shift,g=((key>>>8&255)-shift)*1.16,b=((key>>>16&255)-shift)*.94,a=alpha*.85
    let score=Infinity,index=0
    for(let k=0;k<1024;k+=4){
      const w=coords[k+3]!-a
      if(w*w>score)continue
      const x=coords[k]!-r,y=coords[k+1]!-g,z=coords[k+2]!-b
      const d=x*x+y*y+z*z+w*w
      if(d<score){score=d;index=k>>>2}
    }
    memo.set(key,index)
    return index
  }
  function encode(width:number,height:number,bytes:Uint8Array){
    if(bytes.length!==width*height*4)throw Error('Check proxy dimensions.')
    if(memo.size>330000)memo.clear()
    const img=Buffer.alloc((width+1)*height)
    let j=0,i=0
    for(let y=0;y<height;y++){
      j++
      for(let x=0;x<width;x++,i+=4){
        const a=bytes[i+3]!
        if(a)img[j]=nearest(bytes[i]!|bytes[i+1]!<<8|bytes[i+2]!<<16|a<<24)
        j++
      }
    }
    const header=Buffer.alloc(13)
    header.writeUInt32BE(width,0);header.writeUInt32BE(height,4)
    header[8]=8;header[9]=3
    const dpi=Buffer.alloc(9)
    dpi.writeUInt32BE(4724,0);dpi.writeUInt32BE(4724,4);dpi[8]=1
    return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),block('IHDR',header),block('pHYs',dpi),
      ...fixed,block('IDAT',deflateSync(img,{level:8})),block('IEND',Buffer.alloc(0))])
  }
  return encode
}
const encode=new Map(Object.entries(table).map(([name,p])=>[name,column(p)]))
export function indexed(name:string,im:{width:number,height:number,pixels:Uint8Array}){
  const fn=encode.get(name)
  if(!fn)throw Error('No column palette for '+name)
  return fn(im.width,im.height,im.pixels)
}
