"""Optional calibration for the small, indexed OpenToonz preview.
Read fully rendered PNG samples. Fit one stable RGBA palette per column.
The movie, the full-color projects and the stills do not use these palettes.
"""
import argparse
import json
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree

LAYERS=['Workshop','Clock','Ama','Light']

def fit(folder,name,samples=10000):
    from PIL import Image
    rng=np.random.default_rng(4103)
    data=[]
    for p in sorted(folder.glob(name+'.*.png')):
        with Image.open(p) as im:
            rgba=np.asarray(im.convert('RGBA')).reshape(-1,4)
        pixels=rgba[rgba[:,3]>0]
        if len(pixels):
            data.append(pixels[rng.choice(len(pixels),min(len(pixels),samples),replace=False)])
    colors,counts=np.unique(np.vstack(data).astype(np.float64),axis=0,return_counts=True)
    alpha=colors[:,3:]/255
    # Predict compositing error against a range of bright and dark colors.
    # Channels are centered on the mean backdrop. Keep coverage separate.
    points=(colors-[128,128,128,0])*[1,1.16,.94,.85]
    points[:,:3]*=alpha
    weights=counts.astype(float)
    def average(ids):
        return np.average(points[ids],0,weights[ids])
    def box(ids):
        mean=average(ids)
        variance=np.sum((points[ids]-mean)**2*weights[ids,None],0)
        return (float(variance.sum()),ids,int(variance.argmax()),mean)
    boxes=[box(np.arange(len(points)))]
    while len(boxes)<255:
        idx=max(range(len(boxes)),key=lambda i:boxes[i][0])
        _,ids,axis,center=boxes.pop(idx)
        mask=points[ids,axis]<center[axis]
        if mask.all() or not mask.any():raise RuntimeError('Add more source colors.')
        boxes.extend([box(ids[mask]),box(ids[~mask])])
    centroids=np.vstack([v[3] for v in boxes])
    for _ in range(12):
        near=cKDTree(centroids).query(points)[1]
        count=np.bincount(near,weights,minlength=len(centroids))
        for k in range(4):
            sums=np.bincount(near,weights*points[:,k],minlength=len(centroids))
            np.divide(sums,count,out=centroids[:,k],where=count>0)
    values=centroids/[1,1.16,.94,.85]
    values[:,:3]=128+values[:,:3]*255/values[:,3:]
    values[values[:,3]>=253,3]=255
    table=np.clip(np.rint(values),0,255).astype(int).tolist()
    table.sort(key=lambda v:(v[3],sum(v[:3])))
    print(name,len(colors),'colors sampled')
    return [[0,0,0,0]]+table

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('inputs',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    table={name:fit(args.inputs,name) for name in LAYERS}
    with args.output.open('x') as f:json.dump(table,f,separators=(',',':'))
