import {Resvg} from '@resvg/resvg-js'
import {characterDesign,type Design} from '../../../src/motion/acting/appeal.ts'
import {type Lesson,type Case,values,interval,engine} from './exercises.mts'
/** Each colour stores one region for inspection. No finished shot or
 * external images are supplied to the exercise. */
export function thumbnail(c:Case,r:Design){
 const j=['otter','page','captain','hare','engineer','kite','fox'].indexOf(c.family)
 const size=Math.round(36+c.scale*.27)
 const {emphasis,keep}=characterDesign(size,r)
 const headWidth=32+1.05*j,eye=5.3+.33*c.load+.075*j
 const oval=(x:number,y:number,rx:number,ry:number,col:string)=>
    '<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+col+'"/>'
 const nose='M35 49L12 58L40 65Z'
 const face=oval(56,56,headWidth,34,'#202020')
 const sign=j%2?'M40 30L41 6L66 26Z':'M37 30Q53 -1 87 12L65 35Z'
 let marks=''
 for(let i=0;i<18;i++){
    const cx=45+i%6*6.8,cy=64+Math.floor(i/6)*6
    const sizeOfMark=i%6===0?3.07:.65+.24*((i+j)%4)
    if(keep(2*sizeOfMark*size/100,'decoration'))marks+=oval(cx,cy,sizeOfMark,sizeOfMark,'#00ff00')
 }
 const crest=keep(9*size/100,'identity')?'<path fill="#0000ff" d="'+sign+'"/>':''
 const iris=oval(44,46,eye*emphasis,eye*1.3*emphasis,'#ff0000')
 const graphic='<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 100 100"><g transform="rotate('+c.angle*.48+' 52 52)">'+crest+face+'<path d="'+nose+'" fill="#202020"/>'+marks+iris+'</g></svg>'
 return {size,graphic}
}
export const lesson:Lesson={
 name:'Appeal',kind:'design',files:engine('appeal'),
 teaching:'Vary shape and proportion around an identifying feature. Keep the silhouette distinctive. Test which marks survive the smallest delivery size.',
 metric:'Rasterize original silhouettes with colour-coded masks. Measure the eye and identifying crest as fractions of painted area. Count fragmented marks in the face. This tests readability at small sizes. It cannot measure charm.',
 seed:{focus:'equal',line:'busy'},
 language:{focus:{equal:'Keep the rough proportions.',feature:'Give the main feature a modest size advantage.',oversize:'Make the main feature almost twice as wide.'},line:{busy:'Keep every mark.',reduce:'Preserve the identifying shape. Remove interior decoration that will not read at delivery size.',plain:'Strip the outline and remove all accents.'}},
 exercises:[['otter','page','captain'],['hare','engineer'],['kite','fox']],
 grade(c,r){
   const {graphic,size}=thumbnail(c,r as Design)
   const pixels=new Resvg(graphic).render().pixels
   let area=0,iris=0,crest=0,noise=0,ornaments=0
   for(let i=0;i<pixels.length;i+=4){
      const [a,b,z,w]=[pixels[i],pixels[i+1],pixels[i+2],pixels[i+3]]
      area+=w/255;iris+=Math.max(0,a-b)/255;crest+=Math.max(0,z-b)/255
      const tint=Math.max(0,b-a)/255
      if(tint>.05&&tint<.82)noise++
      ornaments+=tint
   }
   const focus=iris/area,mark=crest/area,busy=noise/area,trim=ornaments/area
   const loss=42*Math.abs(focus-.042)+14*interval(mark,.031,.184)+7*busy+2.1*interval(trim,0,.038)
   return values(Math.exp(-loss),focus>.031&&focus<.057&&mark>.022&&busy<.057,{focus,mark,busy,trim,size})
 }
}
