"""Print measurements only. Never edits or paints a drawing.

M145 shows a relatively balanced plate. M146 and M147 show alternatives on
the same subject. Use distance between examples to set broad tolerances.
Compare ink inside a subject, not a whole white sheet. Edge continuity and
legibility of internal marks after reduction carry more weight than area.
"""
from pathlib import Path
from scipy.ndimage import label, minimum_filter, maximum_filter, distance_transform_edt, binary_erosion
from statistics import mean
from hashlib import sha256
import numpy as np
from PIL import Image
import json,sys,math

src=Path(__file__).resolve().parent
reference=json.loads((src/'reference.json').read_text())['print']
language={
 'cut':{
   'narrow':'Hold back most shadows. Begin inside the far plane.',
   'middle':'Join the planes that turn away from the key.',
   'broad':'Start the black just before the surface turns away. Join adjacent half tones.'},
 'material':{
   'plain':'Treat the costume and the objects as white plaster.',
   'local':'Carry some of the local darks into the black design.',
   'rich':'Connect dark materials. Leave small white reflections on the lit sides.'},
 'line':{
   'even':'Use a regular pen for the outer and inner edges.',
   'fine':'Give the silhouette a narrow stroke and taper the interior lines.',
   'brush':'Change pressure around the outside. Keep the interior strokes delicate.',
   'poster':'Use a heavy outer contour for reduction. Ease off along the lit edge.'},
 'feather':{
   'none':'Keep the boundary of each shadow clean.',
   'few':'Leave open gaps between tapered strokes along the shadow edge.',
   'dense':'Add a close row of tapered marks at the edge of the black.'}}
start={'cut':'middle','material':'local','line':'even','feather':'none'}
def write(path,q):path.write_text(json.dumps(q,separators=(',',':'),allow_nan=False)+'\n')
def match(value,kind,which='large'):
    target=reference['145'][which][kind]
    heavy=reference['146'][which][kind]
    light=reference['147'][which][kind]
    scale=max(.075,abs(heavy-target),abs(light-target))
    return math.exp(-.5*((value-target)/scale)**2)
def unit(x):return min(1,max(0,x))
def score(folder):
    data=json.loads((folder/'manifest.json').read_text())
    def read(prefix,size,hashes):
        path=folder/(prefix.replace('/','-')+'-'+str(size)+'.png')
        assert sha256(path.read_bytes()).hexdigest()==hashes[int(size==116)]
        with Image.open(path) as image:return np.asarray(image)[:,:,0].copy()
    def field(size):
        mask=read('mask',size,data['mask'])<128
        assert np.sum(mask)>40
        boundary=mask&~binary_erosion(mask,np.ones((3,3)))
        original=read('clean',384,data['original'])
        # Sample source marks inside the silhouette on the large plate.
        # Read local contrast at their coordinates in both prints.
        interior=binary_erosion(read('mask',384,data['mask'])<128,iterations=4)
        y,x=np.nonzero((original<205)&interior)
        coords=((y+.5)*size/384).astype(int),((x+.5)*size/384).astype(int)
        return mask,boundary,coords
    proofs={size:field(size) for size in [384,116]}
    def measure(prefix,hashes):
        metrics=[]
        for size in proofs:
            mask,boundary,details=proofs[size]
            a=read(prefix,size,hashes)
            b=a<128
            total=max(1,int(b.sum()))
            area=float(b[mask].mean())
            # One output pixel can be a large share of the reduced contour.
            # Allow one pixel of motion in either direction.
            low=minimum_filter(a,3)
            near=float(np.minimum(1,(255.-low[boundary])/150).mean())
            n=7 if size==384 else 3
            local=maximum_filter(a,n)-minimum_filter(a,n)
            legible=float(np.minimum(1,local[details].astype(float)/155).mean()) if len(details[0]) else near
            islands,_=label(b,np.ones((3,3)))
            sizes=np.bincount(islands.ravel())[1:]
            dust=float(sizes[sizes<=max(1,(size*.005)**2)].sum()/total)
            metrics.append((area,near,legible,dust))
        d=distance_transform_edt(read(prefix,384,hashes)<128)
        thickness=d[d>0]
        core=float(np.mean(thickness>=.009*384)) if len(thickness) else 0.
        fine=float(np.mean(thickness<=.0045*384)) if len(thickness) else 0.
        (large,rim,lines,dust),(small,edge,detail,dust2)=metrics
        contour=.35*rim+.65*edge
        detailRead=.46*lines+.54*detail
        stable=unit(1-abs(small-large)/max(.09,large))
        hierarchy=.55*match(core,'core')+.45*match(fine,'fine')
        coverage=.5*match(large,'field')+.5*match(small,'field','small')
        clean=unit(1-4*(dust+dust2))
        soft=.22*contour+.23*detailRead+.14*stable+.19*hierarchy+.13*coverage+.09*clean
        hard=int(edge>.82 and detail>.5 and max(dust,dust2)<.055 and small<.63)
        return dict(soft=soft,hard=hard,area=large,small=small,contour=contour,detail=detailRead,
            stable=stable,clean=clean,core=core,fine=fine,coverage=coverage,hierarchy=hierarchy)
    assert len(data['options'])==108
    return dict(id=data['id'],family=data['family'],novel=data['novel'],hash=data['hash'],key=data['key'],
          manifest=sha256((folder/'manifest.json').read_bytes()).hexdigest(),
          clean=measure('clean',data['original']),options={k:measure(k,v) for k,v in data['options'].items()})
def main():
    split,root=sys.argv[1:3]
    path=Path(root)
    assert (path/'freeze.json').exists()==(split=='test')
    target=path/(split+'.json')
    assert not target.exists()
    rows=[]
    for f in sorted((path/'proofs').glob(split+'-*')):
        if not (f/'manifest.json').is_file():continue
        cache=f/'metrics.json'
        version=sha256(Path(__file__).read_bytes()+(f/'manifest.json').read_bytes()).hexdigest()
        prior=json.loads(cache.read_text()) if cache.is_file() else {}
        if prior.get('version')==version:
            row=prior['row']
        else:
            row=score(f)
            write(cache,{'version':version,'row':row})
        rows.append(row)
        print(row['id'],round(row['clean']['soft'],4),round(row['options']['/'.join(start.values())]['soft'],4),flush=True)
    count={'pilot':3,'train':24,'validation':12,'test':20}[split]
    if len(rows)!=count:
        print('Scored',len(rows),'of',count,'proof sets. Run again once all are ready.')
        return
    if split=='train':write(path/'rules.json',dict(kind='ink',seed=start,weights={k:list(v) for k,v in language.items()},language=language))
    print('Mean from outline',mean(x['clean']['soft'] for x in rows),'and from first ink',mean(x['options']['/'.join(start.values())]['soft'] for x in rows))
    write(target,rows)
if __name__=='__main__':main()
