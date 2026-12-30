"""Compare saved OpenToonz output against straight-alpha level composites.
Requires Pillow and NumPy. Read-only except for the new JSON report."""
from pathlib import Path
import argparse, json, hashlib
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import numpy as np

def inspect(n,source,root,sheet):
    frame=None
    for name,seq in sheet['columns'].items():
        with Image.open(root/'inputs'/f'{name}.{seq[n-1]:04}.png') as src:
            if src.mode!='RGBA' or src.size!=(sheet['width'],sheet['height']):
                raise ValueError('Check registered drawing '+name)
            if frame is None:frame=src.copy()
            else:frame.alpha_composite(src)
    if frame.getchannel('A').getextrema()!=(255,255):raise ValueError('Incomplete field at '+str(n))
    with Image.open(source/f'frame.{n:04}.png') as image:
        if image.size!=frame.size:raise ValueError('Native camera size')
        if 'A' in image.getbands() and image.getchannel('A').getextrema()!=(255,255):raise ValueError('Transparent film')
        rgb=image.convert('RGB')
    diff=np.abs(np.asarray(frame.convert('RGB'),dtype=np.int16)-np.asarray(rgb,dtype=np.int16))
    return dict(row=n,mean=float(np.round(np.mean(diff),6)),max=int(diff.max()),
        sha256=hashlib.sha256(rgb.tobytes()).hexdigest())

def verify(root,source,name,destination,jobs):
    sheet=json.loads((root/'extras'/(name+'.json')).read_text())
    if destination.exists():raise FileExistsError(destination)
    numbers=range(1,sheet['frames']+1)
    if len(list(source.glob('frame.*.png')))!=len(numbers):raise ValueError('Incomplete native render')
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        results=[]
        for record in pool.map(lambda n:inspect(n,source,root,sheet),numbers):
            results.append(record)
            if len(results)%100==0:print('Compared',len(results),flush=True)
    counts=len({r['sha256'] for r in results})
    report=dict(source='OpenToonz tcomposer',sheet=name,
        comparison='Absolute 8-bit RGB distance to independent source-over of the eleven registered PNG levels in Xsheet order.',
        rows=len(results),unique=counts,width=sheet['width'],height=sheet['height'],fps=sheet['fps'],
        mean=round(sum(r['mean'] for r in results)/len(results),7),
        worstMean=max(r['mean'] for r in results),maximum=max(r['max'] for r in results))
    print(report,flush=True)
    if report['worstMean']>1.25 or report['maximum']>12:raise ValueError('Check native composite')
    if name=='Keys':
        for i,n in enumerate(sheet['columns']['Oru']):
            if results[i]['sha256']!=results[n-1]['sha256']:raise ValueError('Check held drawing')
        if counts!=len(set(sheet['columns']['Oru'])):raise ValueError('Key count mismatch')
    if name=='Xsheet' and counts!=sheet['frames']:raise ValueError('Repeated picture')
    with destination.open('x') as f:
        json.dump(dict(**report,results=results),f,indent=2)
        f.write('\n')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for label in ['root','frames','output']:p.add_argument(label,type=Path)
    p.add_argument('--sheet',choices=('Xsheet','Keys','Holds'),default='Xsheet')
    p.add_argument('--jobs',type=int,choices=range(1,5),default=2)
    args=p.parse_args()
    verify(args.root,args.frames,args.sheet,args.output,args.jobs)
