// Keep these sources with the coordinator. Authors receive only the rendered PNG.
import { Resvg } from '@resvg/resvg-js'
import { writeFileSync,mkdirSync } from 'node:fs'
import { join } from 'node:path'
const navy='#19233f',gold='#ffb64d',cream='#fff1cb',sea='#61d2bb',red='#e64c45',dark='#364265'
const path=(d,c,w=5)=>'<path d="'+d+'" fill="'+c+'" stroke="'+navy+'" stroke-width="'+w+'"/>'
const oval=(x,y,a,b,c,w=0)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+c+'" stroke="'+navy+'" stroke-width="'+w+'"/>'
const dot=(x,y,r,c,w)=>oval(x,y,r,r,c,w)
const box=(x,y,w,h,r,c,s=5)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+navy+'" stroke-width="'+s+'"/>'
const both=f=>[-1,1].map(f).join('')
const meter=oval(160,277,117,12,'#91b8b9')+both(s=>box(143+80*s,247,34,29,7,dark))+
  box(34,53,252,208,35,'#31758b',6)+box(33,43,254,202,34,sea,6)+
  box(48,60,224,144,25,navy)+box(54,69,212,132,20,cream,0)+
  Array.from({length:13},(_,i)=>'<g transform="rotate('+((i-6)*10)+' 160 175)">'+box(157.5,82,5,i%3?10:17,2,i>9?red:navy,0)+'</g>').join('')+
  path('M153 172L159 108Q160 105 161 108L167 172Z',red,3)+dot(160,175,14,navy)+dot(160,175,8,gold)+
  both(s=>dot(160+97*s,223,6,'#fff1cb',3))+box(116,214,88,17,8,navy,0)+
  [0,1,2,3,4].map(i=>dot(132+i*14,222,4,i<3?sea:dark)).join('')
const owl=oval(160,280,101,13,'#91b8b9')+path('M79 266Q74 184 160 184Q246 184 241 266Q160 305 79 266Z',dark,6)+
  path('M198 226Q260 195 289 248L257 242L261 266L188 247Z',red)+
  path('M79 204Q149 182 246 208Q258 236 222 249Q146 273 78 239Q61 218 79 204Z',red,6)+
  path('M66 116Q40 95 49 40L103 65Q148 31 215 63L270 39Q277 87 255 113Q299 241 160 239Q22 242 66 116Z',dark,6)+
  path('M64 116Q102 65 160 112Q210 65 256 116Q276 200 160 225Q44 200 64 116Z',gold,0)+
  both(s=>{const x=160+52*s;return dot(x,145,43,navy)+dot(x,145,36,cream)+dot(x,145,22,navy)+dot(x-6,137,7,'white')+dot(x+8,152,3,sea)})+
  path('M142 174Q160 162 178 174L160 195Z',red,4)+
  both(s=>oval(160+s*72,190,12,5,red))+
  path('M54 99Q54 35 151 34Q253 33 266 99Q155 58 54 99Z',sea)+
  path('M50 84Q160 42 270 84L268 106Q160 72 52 106Z',sea)+
  dot(160,78,21,navy)+path('M143 77L155 76L160 62L165 76L177 77L166 84L160 94L154 84Z',gold,0)
const folder=process.argv[2]
mkdirSync(folder)
for(const [name,body] of Object.entries({meter,owl})){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320" stroke-linejoin="round">'+box(0,0,320,320,0,'#cce8df',0)+body+'</svg>'
  writeFileSync(join(folder,name+'.png'),new Resvg(svg).render().asPng(),{flag:'wx'})
}
