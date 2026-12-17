export const ink='#170e1b',cream='#ffda9f',gold='#ffaf31',wine='#92142a',navy='#0e3344',dark='#072332'
export const round=n=>Math.round(n*10)/10
export const paint=id=>'url(#'+id+')'
export const g=(id,s,attrs='')=>'<g '+(id?'id="'+id+'" data-motion-units="document" ':'')+attrs+'>'+s+'</g>'
export const tr=(t,s)=>g('',s,'transform="'+t+'"')
export const at=(x,y,s,a=0,k=1)=>tr('translate('+x+' '+y+') rotate('+a+') scale('+k+')',s)
export const fade=(o,s)=>g('',s,'opacity="'+o+'"')
export const path=(d,c=ink,w=0,b=ink)=>'<path d="'+d+'" fill="'+c+'" stroke="'+(w?b:'none')+'" stroke-width="'+w+'"/>'
export const line=(d,c=ink,w=4)=>path(d,'none',w,c)
export const oval=(x,y,r,h,c,w=0,b=ink)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+h+'" fill="'+c+'" stroke="'+(w?b:'none')+'" stroke-width="'+w+'"/>'
export const dot=(x,y,r,c,w,b)=>oval(x,y,r,r,c,w,b)
export const box=(x,y,w,h,c,r=0,sw=0,b=ink)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+(sw?b:'none')+'" stroke-width="'+sw+'"/>'
export const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
export const clip=(id,shape,s)=>'<defs><clipPath id="'+id+'">'+shape+'</clipPath></defs>'+g('',s,'clip-path="url(#'+id+')"')
export const grad=(name,cols,angle=0)=>'<linearGradient id="'+name+'" gradientTransform="rotate('+angle+' .5 .5)">'+cols.map((c,i)=>'<stop offset="'+Math.round(100*i/(cols.length-1))+'%" stop-color="'+c+'"/>').join('')+'</linearGradient>'
export const glow=(id,c)=>'<radialGradient id="'+id+'"><stop offset="0" stop-color="'+c+'"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></radialGradient>'
export const spark=(x,y,r,c)=>at(x,y,path('M0 -1Q.08 -.06 .71 0Q.08 .05 0 1Q-.08 .06 -.71 0Q-.08 -.06 0 -1Z',c),0,r)
export const svg=(body,defs='')=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs+'</defs>'+tr('scale(1.14832536)',body)+'</svg>'
