"""Prepare sparse cues and separate truth files from MakeHuman data.
Coordinates in right-handed space. X is anatomical left. Y is up.
One unposed height equals 7.4 units. Neither the forearm nor the shin
pose is read to generate that view's input anchor list.
"""
from pathlib import Path
import numpy as np
import json,sys
here=Path(__file__).resolve().parent
sidecodes={'left':'.L','right':'.R'}
def unit(q):return q/np.maximum(1e-9,np.linalg.norm(q,axis=-1,keepdims=True))
def dump(p,obj):
    def shorten(v):
        if isinstance(v,np.ndarray):return shorten(v.tolist())
        if isinstance(v,(list,tuple)):return [shorten(t) for t in v]
        if isinstance(v,dict):return {k:shorten(a)for k,a in v.items()}
        if isinstance(v,(float,np.floating)):return round(float(v),7)
        return v
    with p.open('x') as out:json.dump(shorten(obj),out,separators=(',',':'),allow_nan=False)
def plane(vertices,edges,a,b,t):
    """Exact intersection of lower limb mesh edges with a transverse plane."""
    edges,faces,ownership=edges
    n=unit(b-a)
    target=a+(b-a)*t
    first=vertices[edges[:,0]]-target
    last=vertices[edges[:,1]]-target
    u,v=first@n,last@n
    use=(u<0)!=(v<0)
    alpha=(u[use]/(u[use]-v[use]))[:,None]
    points=first[use]+(last[use]-first[use])*alpha
    weight=ownership[edges[use]]
    strength=weight[:,0]*(1-alpha[:,0])+weight[:,1]*alpha[:,0]
    # A plane can also cut the upper limb or the foot. Follow only
    # the connected ring belonging to this segment, by triangle IDs.
    crossings=use[faces]
    pairs=faces[crossings].reshape(-1,2)
    index=np.full(len(use),-1,dtype=int)
    index[use]=np.arange(len(points))
    graph=[[] for _ in points]
    for i,j in index[pairs].tolist():
        graph[i].append(j)
        graph[j].append(i)
    seen=set()
    islands=[]
    for start in range(len(points)):
        if start in seen:continue
        members=set([start])
        todo=[start]
        while todo:
            for vtx in graph[todo.pop()]:
                if vtx not in members:
                    todo.append(vtx)
                    members.add(vtx)
        seen.update(members)
        ids=list(members)
        if len(ids)>=5:
            islands.append((float(np.mean(strength[ids])),ids))
    if not islands:raise ValueError(('Too few surface hits',len(points),t))
    return points[max(islands)[1]]
def eye(az,el):
    a,e=np.deg2rad([az,el])
    return np.array([np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)])
def skeleton(names,bones):
    return {n:p for n,p in zip(names,bones,strict=True)}
def anchors(d):
    center={'base':d['spine05'][0],'waist':d['spine03'][0],'spine':d['spine02'][0],'chest':d['spine01'][0],
      'neck':d['neck01'][0],'head':d['head'][0],'top':d['head'][1],'chin':d['jaw'][1]}
    for side,z in sidecodes.items():
        for name,bone in dict(Shoulder='upperarm01',Hip='upperleg01',Wrist='wrist',Ankle='foot',
          Big='toe1-1',Toe='toe2-1',Little='toe5-1',Index='finger2-1',Middle='finger3-1',Pinky='finger5-1',
          Eye='eye',Scapula='shoulder01',Collar='clavicle').items():
            center[side+name]=d[bone+z][0]
        for i in range(1,6):
            for k in range(1,4):
                center[side+'F'+str(i)+str(k)]=d[f'finger{i}-{k}'+z][1]
        center[side+'Thumb']=d['finger1-1'+z][0]
        center[side+'Ring']=d['finger4-1'+z][0]
    return center
def selected_edges(d):
    names=d['bones'].tolist()
    tri=d['triangles']
    weights=d['weights']
    out={}
    for side,z in sidecodes.items():
        for tag,segment,near,far in [('Arm','lowerarm','upperarm02','wrist'),('Leg','lowerleg','upperleg02','foot')]:
            scores=weights[:,[names.index(k+z) for k in [segment+'01',segment+'02',near,far]]].sum(axis=1)
            tris=tri[(scores[tri]>.005).any(axis=1)]
            edges,inv=np.unique(np.sort(np.stack([tris[:,[0,1]],tris[:,[1,2]],tris[:,[2,0]]],axis=1).reshape(-1,2),axis=1),axis=0,return_inverse=True)
            own=weights[:,[names.index(segment+k+z)for k in ('01','02')]].sum(axis=1)
            out[side+tag]=edges,inv.reshape(-1,3),own
    return out
def rest_radii(v,edge,b,c):
    # Two camera-independent tape measures. No interior stations enter the input.
    n=unit(c-b)
    u=unit(np.cross(n,[0,0,1]))
    w=np.cross(n,u)
    a=np.linspace(0,np.pi,24,endpoint=False)
    axes=u*np.cos(a[:,None])+w*np.sin(a[:,None])
    return [np.ptp(plane(v,edge,b,c,t)@axes.T,axis=0).mean()/2 for t in [.065,.935]]
def slices(d,vertices,edges,eyes):
    truth={}
    for side,z in sidecodes.items():
        for tag,j,k in [('Arm','lowerarm01','wrist'),('Leg','lowerleg01','foot')]:
            key=side+tag
            b,c=d[j+z][0],d[k+z][0]
            normal=unit(np.cross(eyes,c-b))
            offsets=[]
            for t in [.25,.5,.75]:
                points=plane(vertices,edges[key],b,c,t)
                width=points@normal.T
                offsets.append(np.stack([width.max(axis=0),-width.min(axis=0)],axis=1))
            truth[key]={'joint':b,'widths':np.stack(offsets,axis=1)}
    return truth
def prepare(src,target,tag):
    spec=json.loads((here/'split.json').read_text())['splits'][tag]
    eyes=np.array([eye(*pair)for pair in spec['cameras']])
    for folder in ('inputs','truth'):(target/tag/folder).mkdir(exist_ok=True,parents=True)
    for body in spec['bodies']:
        d=np.load(src/body/'rest.npz')
        names=d['bones'].tolist()
        factor=7.4/float(np.ptp(d['xyz'][:,1]))
        rest=skeleton(names,d['joints'].astype(float)*factor)
        vertices=d['xyz'].astype(float)*factor
        edge=selected_edges(d)
        lengths={};tape={}
        for side,z in sidecodes.items():
            for part,r,j,k in [('Arm','upperarm01','lowerarm01','wrist'),('Leg','upperleg01','lowerleg01','foot')]:
                a,b,c=[rest[p+z][0] for p in (r,j,k)]
                lengths[side+part]=[np.linalg.norm(a-b),np.linalg.norm(b-c)]
                tape[side+part]=rest_radii(vertices,edge[side+part],b,c)
        print(body,'lengths',np.round([lengths['leftArm'],lengths['leftLeg']],3).ravel(),'radii',np.round([tape['leftArm'],tape['leftLeg']],3).ravel())
        for pose in spec['poses']:
            inp=np.load(src/body/(pose+'.npz'))
            bones=skeleton(names,inp['joints'].astype(float)*factor)
            points=anchors(bones)
            root=points['base'].copy()
            key=body+'--'+pose+'.json'
            fit={'format':'life-pose/v1','points':{k:v-root for k,v in points.items()},'lengths':lengths,'radii':tape}
            ref=slices(bones,inp['xyz'].astype(float)*factor,edge,eyes)
            for part in ref.values():part['joint']=part['joint']-root
            dump(target/tag/'inputs'/key,fit)
            dump(target/tag/'truth'/key,ref)
if __name__=='__main__':
    for tag in sys.argv[3:]:prepare(Path(sys.argv[1]),Path(sys.argv[2]),tag)
