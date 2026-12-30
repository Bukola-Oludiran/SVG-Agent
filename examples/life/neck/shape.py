"""Fit the head seat, three neck links and their shared skin on adult MPFB rest shapes.
Usage: python3 shape.py PATH_TO_STUDY OUTPUT_JSON REPORT_JSON
Input layout is the one used by ../shoulders/fit.py. Test bodies are never read.
"""
import json,sys,hashlib
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'shoulders'))
from fit import pack,q,read,rest,unpack,card,basis,solver,report,path_to

markers={'notch':1524,'throat':797,'underChin':787,'napeBase':858,'nape':854,'occiput':5266,
         'leftMastoid':11884,'rightMastoid':5277,'leftEar':12009,'rightEar':5410,
         'leftAngle':7691,'rightAngle':997,'leftSide':7471,'rightSide':752}
landmarks=['chest','neck','lower','upper','head','top','leftEye','rightEye','jaw','chin','leftCollar','rightCollar',
           'leftScapula','rightScapula','leftShoulder','rightShoulder']
def region(a):
    names=a['bones'].tolist()
    w=a['weights']
    stack=[names.index('neck0'+k)for k in '123']
    neck=w[:,stack].sum(1)
    core=neck>=.10
    t=a['triangles']
    faces=t[core[t].any(1)]
    take=np.unique(faces)
    index=np.full(len(w),-1,int)
    index[take]=np.arange(len(take))
    return take,index[faces],neck[take],np.isin(w[take].argmax(1),stack)
def extra(p):
    def d(a,b):return float(np.linalg.norm(p[a]-p[b]))
    return [d('leftEye','head'),d('leftEye','top')]
def rows(root,ids,tag):
    form=root/'form'
    U=[];Y=[];labels=[]
    for name,row in read(form/(tag+'.json')).items():
        v,j,b=rest(path_to(form,root/'data',name))
        p=unpack(j)
        p.update(lower=j['neck02'][0],upper=j['neck03'][0],jaw=j['jaw'][0],chin=j['jaw'][1])
        Y.append((np.vstack([[p[k]for k in landmarks],v[ids]])-p['neck']).ravel())
        U.append([*card(row['cues'],p),*extra(p)])
        labels.append(name)
    return np.round(U,5),np.array(Y),labels
def regions(neck,main):
    n=len(landmarks)
    return dict(links=[2,3,4],seat=[8,9],skin=n+np.where(neck>=.1)[0],core=n+np.where(main)[0])
def main(root,dest,summary):
    raw=np.load(root/'form/train-01/rest.npz')
    ids,f,neck,dominant=region(raw)
    source=raw['weights'][ids].astype(float)
    names=raw['bones'].tolist()
    # The tiny blend from face controls is carried with the head.
    for i,name in enumerate(names):
        if name.startswith(('risorius','oculi')):
            source[:,names.index('head')]+=source[:,i]
            source[:,i]=0
    active=source.max(0)>.00001
    bones=np.array(names)[active].tolist()
    W=source[:,active]
    it=np.argsort(-W,axis=1)[:,:8]
    weights=np.take_along_axis(W,it,axis=1)
    assert weights.sum(1).min()>.999
    wt=np.rint(255*weights/weights.sum(1,keepdims=True)).astype(int)
    wt[:,0]+=255-wt.sum(1)
    assert wt.min()>=0 and wt.max()<=255
    tag={k:int(np.where(ids==val)[0][0]) for k,val in markers.items()}
    v=raw['xyz'][ids]
    for name,idx in tag.items():
        if name.startswith('left'):
            right=tag['right'+name[4:]]
            assert np.linalg.norm(v[idx]*[-1,1,1]-v[right])<.002,(name,idx,ids[right],v[idx],v[right])
    train,Y,training=rows(root,ids,'train')
    valid,T,validation=rows(root,ids,'validation')
    assert not set(training)&set(validation)
    avg,U,S,var=basis(Y,18)
    zones=regions(neck,dominant)
    trials=[]
    for count in (9,17,19,20,21):
        for k in (.002,.01,.04,.16,.64,2.56,10):
            m,s,beta=solver(train,S,count,k)
            for dims in (4,6,9,12,15,18):
                scores=(valid[:,:count]-m)/s @beta[:,:dims]
                scale=7/np.maximum(7,np.linalg.norm(scores,axis=1))
                y=avg+np.clip(scores*scale[:,None],-4.5,4.5)@U[:dims]
                err=report(y,T,zones)
                cost=.45*err['skin']+.25*err['core']+.2*err['links']+.1*err['seat']
                trials.append((round(cost,8),count,k,dims,err))
    cost,count,k,dims,err=min(trials)
    m,s,beta=solver(train,S[:,:dims],count,k)
    buf=np.array([avg,*U[:dims]])
    units=np.abs(buf).max(1)/32760
    model=dict(version=1,landmarks=landmarks,markers=tag,bones=bones,size=len(ids),faces=pack(f,'<u2'),
       drivers=pack(np.column_stack([it,wt]),'u1'),mean=q(m),deviation=q(s),coefficients=q(beta),
       units=np.round(units,14).tolist(),modes=pack(np.rint(buf/units[:,None]),'<i2'))
    dest.write_text(json.dumps(model,separators=(',',':'))+'\n')
    meta=dict(training=training,validation=validation,vertices=len(ids),triangles=len(f),marks=markers,
        note='Percent of standing height. Score weights 45% shared skin, 25% dominant neck, 20% chain and 10% jaw anchors.',
        fixedMean=report(avg[None],T,zones),winner=min(trials),trials=sorted(trials),captured=float(var[:dims].sum()/var.sum()),
        sha256=hashlib.sha256(dest.read_bytes()).hexdigest())
    summary.write_text(json.dumps(meta,indent=2)+'\n')
    print('Split',len(training),len(validation),'points',len(ids),'faces',len(f),'choices',len(trials),'winner',min(trials))
    print('fixed mean',meta['fixedMean'],'basis',meta['captured'],'bytes',dest.stat().st_size)
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
