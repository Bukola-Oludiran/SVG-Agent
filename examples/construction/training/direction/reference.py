"""Optional. Measure the supplied edition locally. No page pixels enter the training bundle.
Run python3 reference.py <local.pdf>. Printed page = PDF page + 3.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from math import degrees,atan2,hypot
from PIL import Image
import sys,json
import numpy as np
from scipy.ndimage import distance_transform_edt, label

# Manual readings at the displayed widths. Left/right refer to the two drawings on the page.
# Pairs are page coordinates in the same units, not body proportions.
reads=[
    (61,'run',574, ((134,405),(175,282)),((319,405),(449,332))),
    (62,'recoil',574, ((142,281),(198,161)),((383,240),(507,222))),
]
# Distance across the two ankles and from skull center to basin center.
stance=[(64,'point',626, ((106,334),(176,337),(131,186),(130,89)),
                        ((197,387),(447,385),(319,199),(315,55)))]
regions={
    145: [(47,520,1171,1084),(494,1091,1165,1426)],
    146: [(66,530,1168,1083),(501,1103,1164,1435)],
    147: [(59,529,1168,1080),(508,1096,1168,1427)],
}

def marks(a,H):
    # Analyze the print, excluding the frame, captions and most lettering. Use only scalar summaries.
    b=a<128
    inside=distance_transform_edt(b)
    near=distance_transform_edt(~b)<.052*H
    islands,n=label(b,np.ones((3,3)))
    sizes=np.bincount(islands.ravel())[1:]
    return {k:round(float(v),5) for k,v in dict(
        field=b.mean(),local=b.sum()/near.sum(),core=(inside>=.009*H).sum()/b.sum(),
        fine=((inside>.01)&(inside<=.0045*H)).sum()/b.sum(),flecks=sizes[sizes<(.009*H)**2].sum()/b.sum(),
        connected=max(sizes)/b.sum()).items()}

def analyze(book):
    out={'coordinateSystem':'PDF pages, native 1228 by 1600 scan. Approximate manual readings.',
         'actions':[],'print':{}}
    for n,kind,width,p,q in reads:
        def lean(ab):
            (x,y),(u,v)=ab
            return round(degrees(atan2(abs(u-x),abs(y-v))),2)
        out['actions'].append(dict(pdf=n,task=kind,measure='skull to pelvis departure from vertical in degrees',plain=lean(p),emphatic=lean(q)))
    for n,kind,width,p,q in stance:
        def spread(pair):
            (a,b),(c,d),(x,y),(u,v)=pair
            return round(hypot(a-c,b-d)/hypot(x-u,y-v),3)
        out['actions'].append(dict(pdf=n,task=kind,measure='ankle span divided by pelvis to skull distance',plain=spread(p),emphatic=spread(q)))
    with TemporaryDirectory() as td:
        for n,rects in regions.items():
            run(['pdfimages','-f',str(n),'-l',str(n),'-j',book,str(Path(td)/'page')],check=True)
            with Image.open(Path(td)/'page-000.jpg') as page:
                if page.size!=(1228,1600): raise ValueError('This scan has a different scale. Re-measure the page first.')
                a=np.asarray(page)[:,:,1]
                out['print'][str(n)]={}
                for tag,(x,y,u,v) in zip(['large','small'],rects):
                    h=v-y
                    margin=round(h*.028)
                    stats=marks(a[y+round(.21*h):v-margin,x+margin:u-margin],h)
                    out['print'][str(n)][tag]=stats
    return out

if __name__=='__main__':
    print(json.dumps(analyze(sys.argv[1]),indent=2))

