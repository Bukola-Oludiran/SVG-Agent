"""Optional source audit of the original Episode 6 Krita art pack."""
import hashlib, io, json, sys
from pathlib import Path
from zipfile import ZipFile
import numpy as np
def expand(data):
    if data[0]==0:return np.frombuffer(data[1:],np.uint8).reshape(64,64,4).transpose(2,0,1)
    assert data[0]==1
    b=bytearray();i=1
    while i<len(data):
        c=data[i];i+=1
        if c<32:
            size=c+1;b.extend(data[i:i+size]);i+=size
        else:
            size=c>>5
            if size==7:size+=data[i];i+=1
            size+=2;offset=((c&31)<<8)+data[i]+1;i+=1
            assert 1<=offset<=len(b)
            if size<=offset:
                pos=len(b)-offset;b.extend(b[pos:pos+size])
            else:b.extend((b[-offset:]*((size+offset-1)//offset))[:size])
        if len(b)>16384:raise ValueError('oversize tile')
    return np.frombuffer(b,np.uint8).reshape(4,64,64)
def plane(a,p):
    key=next(x for x in a.namelist() if x.endswith('/layers/'+p['filename']))
    src=io.BytesIO(a.read(key))
    header=[src.readline() for _ in range(5)]
    assert header[:4]==[b'VERSION 2\n',b'TILEWIDTH 64\n',b'TILEHEIGHT 64\n',b'PIXELSIZE 4\n']
    im=np.zeros((3503,2481,4),np.uint8)
    for _ in range(int(header[-1].split()[1])):
        x,y,fmt,n=src.readline().strip().split(b',');assert fmt==b'LZF'
        x=int(x)+int(p['x']);y=int(y)+int(p['y'])
        block=src.read(int(n));l=max(0,x);r=min(x+64,im.shape[1]);t=max(0,y);b=min(y+64,im.shape[0])
        if l<r and t<b:im[t:b,l:r]=expand(block).transpose(1,2,0)[t-y:b-y,l-x:r-x]
    return im


# This reader accepts only the artist's identified archive. No page,
# tile, trace, lettering or character design is included in the output.
import xml.etree.ElementTree as ET
import cv2
cv2.setNumThreads(1)
SHASUM='35a316abaf89dccf37a0f67ac5743fcb889f2177f7898e135ea68767c887a321'
LAYERS=['char-lock','char-lock','char','color-lock','top1 top2','char','color-char','col-char','char-lock']
def digest(archive):
    with open(archive,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def read(archive,page):
    with ZipFile(archive) as book:
        with ZipFile(io.BytesIO(book.read(f'E06P{page:02}.kra'))) as a:
            names={e.attrib['name']:e.attrib for e in ET.fromstring(a.read('maindoc.xml')).iter() if e.tag.endswith('}layer') and e.attrib['nodetype']=='paintlayer'}
            ink=plane(a,names['ink'])[:,:,3].copy()
            alpha=int(names['ink']['opacity'])/255
            # Character paint may be split over two stacked layers.
            layers=LAYERS[page-1].split()
            area=plane(a,names[layers[0]])
            for name in layers[1:]:
                top=plane(a,names[name])
                use=top[:,:,3]>=128
                area[use]=top[use]
            return ink,alpha,area

def measure(ink,alpha,area):
    # Width across the local normal. Use a structure tensor, a ridge
    # check, and the alpha integral. Reject criss-cross and pooled marks.
    root=ink.astype(np.float32)/255
    gx=cv2.Sobel(root,cv2.CV_32F,1,0)
    gy=cv2.Sobel(root,cv2.CV_32F,0,1)
    box=lambda a:cv2.GaussianBlur(a,(9,9),1.71)
    # Ridge points on a flat top need not be local maxima in the
    # direction of the pen. Include regular points on a second grid.
    v,u=np.where((ink>54)&((ink==cv2.dilate(ink,np.ones((3,3),np.uint8)))|((np.arange(ink.shape[0])[:,None]+np.arange(ink.shape[1]))%3==0)))
    screen=(v>125)&(u>112)&(v<3370)&(u<2369)
    v,u=v[screen],u[screen]
    a,b,c=(box(x)[v,u] for x in (gx*gx,gy*gy,gx*gy))
    turn=.5*np.arctan2(2*c,a-b)
    coherence=np.hypot(2*c,a-b)/(a+b+1e-6)
    dx,dy=np.cos(turn),np.sin(turn)
    def xy(d):
        return v+d*dy,u+d*dx
    def sample(d):
        y,x=xy(d)
        i=x.astype(np.int32);j=y.astype(np.int32)
        return ((root[j,i]*(i+1-x)+root[j,i+1]*(x-i))*(j+1-y)
            +(root[j+1,i]*(i+1-x)+root[j+1,i+1]*(x-i))*(y-j))
    peak=root[v,u]
    good=(coherence>.756)&(peak>=sample(.82))&(peak>=sample(-.82))
    good&=(np.maximum(sample(6),sample(-6))<.137)
    v,u,dx,dy,peak=(x[good] for x in (v,u,dx,dy,peak))
    width=peak.astype(float)
    # Stop each side at the first local minimum that separates two strokes.
    for d in [-1,1]:
        prior=peak;moving=np.ones(len(peak),bool)
        for t in range(1,11):
            cur=sample(.5*d*t)
            moving&=(cur<prior+.079)&(cur>.014)
            width+=.5*moving*cur
            prior=cur
    def paint(d):
        y,x=xy(d)
        return area[np.rint(y).astype(int),np.rint(x).astype(int)].astype(float)
    l,r=paint(-7),paint(7)
    inside=(l[:,3]>213)&(r[:,3]>213)
    edge=((l[:,3]>213)&(r[:,3]<32))|((r[:,3]>213)&(l[:,3]<32))
    down=dy*np.where(l[:,3]>r[:,3],1,-1)
    delta=np.linalg.norm(l[:,:3]-r[:,:3],axis=1)
    def stats(which):
        if not np.any(which):return None
        w=width[which]*alpha
        return dict(count=int(len(w)),q=[round(float(n),5) for n in np.quantile(w,[.1,.25,.5,.75,.9])])
    return dict(outside=stats(edge),up=stats(edge&(down<-.395)),down=stats(edge&(down>.395)),
      turn=stats(inside&(delta>=70)),fine=stats(inside&(delta<30)),inside=stats(inside))
def shadows(ink,area):
    # Sample two flanks in the same colour family across a marked change
    # in value. Reject outlines and shine. This estimates a contrast
    # range. It cannot identify a physical illuminant or a unique cause.
    valid=((area[:,:,3]>224)&(ink<38)).astype(np.uint8)
    inside=cv2.erode(valid,np.ones((7,7),np.uint8))>0
    paint=cv2.GaussianBlur(area[:,:,:3],(7,7),2).astype(np.float32)
    lum=(paint[:,:,2]*.3+paint[:,:,1]*.59+paint[:,:,0]*.11)
    gx=cv2.Sobel(lum,cv2.CV_32F,1,0);gy=cv2.Sobel(lum,cv2.CV_32F,0,1)
    g=np.hypot(gx,gy)
    v,u=np.where((g>46)&inside&(g==cv2.dilate(g,np.ones((5,5),np.uint8))))
    keep=(v>128)&(u>112)&(v<3370)&(u<2369)
    v,u=v[keep],u[keep]
    dx,dy=gx[v,u]/g[v,u],gy[v,u]/g[v,u]
    at=lambda d:(np.rint(v+d*dy).astype(int),np.rint(u+d*dx).astype(int))
    good=np.ones(len(v),bool)
    for d in (-13,-8,-4,0,4,8,13):good&=inside[at(d)]
    light=paint[at(11)]
    dim=paint[at(-11)]
    top=lum[at(11)];base=lum[at(-11)]
    good&=(np.max(light,axis=1)<251)&(top-base>16)&(top>68)&(base>33)
    good&=(np.min(light-dim,axis=1)>-4)
    unit=lambda p:p/(np.linalg.norm(p,axis=1)[:,None]+1e-4)
    good&=np.linalg.norm(unit(dim)-unit(light),axis=1)<.161
    values=(1-base[good]/top[good])
    if not len(values):return None
    return dict(count=int(len(values)),q=[round(float(n),5) for n in np.quantile(values,[.1,.25,.5,.75,.9])])
def examine(archive,n):
    ink,opacity,paint=read(archive,n)
    measures=measure(ink,opacity,paint)
    return dict(page=n,opacity=round(opacity,5),layers=LAYERS[n-1],lines=measures,contrast=shadows(ink,paint))
def main(archive,folder,phase):
    if not __debug__ or digest(archive)!=SHASUM:raise ValueError("Use the original Pepper & Carrot episode 6 archive")
    folder=Path(folder)
    folder.mkdir(exist_ok=True,parents=True)
    for n in {'train':range(1,6),'validation':range(6,8),'test':range(8,10)}[phase]:
        target=folder/('page-%02d.json'%n)
        p=examine(archive,n)
        print(n,[(k,None if not m else (m['count'],m['q'][2])) for k,m in p['lines'].items()],p['contrast'],flush=True)
        with target.open('x') as f:f.write(json.dumps(p,indent=2,allow_nan=False)+'\n')
if __name__=='__main__':main(*sys.argv[1:])

