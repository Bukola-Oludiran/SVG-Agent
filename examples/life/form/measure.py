"""Separate sparse rest measurements and upper-body observations.
The measurements upstream of each wrist and ankle use only the
same two radii already present in life-pose/v1."""
from pathlib import Path
import numpy as np
import json,sys
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from prepare import plane,unit,selected_edges,rest_radii,skeleton,anchors,dump

def body(path):
    d=np.load(path/'rest.npz')
    names=d['bones'].tolist()
    factor=7.4/float(np.ptp(d['xyz'][:,1]))
    rig=skeleton(names,d['joints'].astype(float)*factor)
    pts=anchors(rig)
    vert=d['xyz'].astype(float)*factor
    mesh=d['triangles']
    edges,ids=np.unique(np.sort(np.stack([mesh[:,[0,1]],mesh[:,[1,2]],mesh[:,[2,0]]],axis=1).reshape(-1,2),axis=1),axis=0,return_inverse=True)
    skin=d['weights']
    def choose(prefixes):
        w=skin[:,[i for i,n in enumerate(names)if n.startswith(prefixes)]].sum(axis=1)
        return edges,ids.reshape(-1,3),w
    def distance(a,b):
        return np.linalg.norm(pts[a]-pts[b])
    low=selected_edges(d)
    # The same sparse information that a clothed figure will supply.
    x=[distance('leftHip','rightHip'),distance('head','top')]
    truth={}
    for group,name,joint in [('Arm','arm','wrist'),('Leg','leg','foot')]:
        a,b,c=(rig[n+'.L'][0] for n in ['upper'+name+'01','lower'+name+'01',joint])
        x.extend([np.linalg.norm(a-b),np.linalg.norm(b-c),*rest_radii(vert,low['left'+group],b,c)])
        outside=choose(('upper'+name+'01.L','upper'+name+'02.L'))
        axis=unit(b-a)
        u=unit(np.cross(axis,[0,0,1]))
        w=np.cross(axis,u)
        angles=np.linspace(0,np.pi,24,endpoint=False)
        views=u*np.cos(angles[:,None])+w*np.sin(angles[:,None])
        truth[name]=[np.ptp(plane(vert,outside,a,b,t)@views.T,axis=0).mean()/2 for t in (.39,.66)]
    center=choose(('spine','pelvis','breast'))
    base=pts['base']
    height=pts['neck'][1]-base[1]
    for i,t in enumerate((.035,.306,.576)):
        cuts=plane(vert,center,base,base+np.array([0,height,0]),t)
        truth[['hips','waist','ribs'][i]]=[np.ptp(cuts[:,k])/2 for k in (0,2)]
    return dict(cues=x,truth=truth)
if __name__=='__main__':
    root=Path(sys.argv[1])
    ref=Path(sys.argv[2])
    roster=json.loads((here/'roster.json').read_text())
    first=json.loads((here.parent/'split.json').read_text())['splits']
    for tag in sys.argv[3:]:
        data={}
        if tag=='test' and not (root/'locked.json').exists():raise ValueError('Fit first.')
        for row in roster[tag].keys():data[row]=body(root/row)
        for row in first[tag]['bodies']:data[row]=body(ref/row)
        dump(root/(tag+'.json'),data)
        print(tag,len(data),flush=True)
