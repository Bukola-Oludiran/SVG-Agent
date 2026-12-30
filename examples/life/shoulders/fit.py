"""Compress an adult MPFB reference population to a shape basis for the drawing tool.
Only rest surfaces enter this fit. Never read an evaluation body while selecting parameters.
Run with Python 3.12, NumPy 1.26. Input paths point to form/ and data/ from the first study.
"""
import json,sys,hashlib
from pathlib import Path
from base64 import b64encode
import numpy as np
def read(path): return json.loads(path.read_text())
def pack(data,kind):return b64encode(np.ascontiguousarray(data,dtype=kind).tobytes()).decode()
def q(x):return np.round(x,8).tolist()
def unpack(head):
    anchors={'base':'spine05','waist':'spine03','spine':'spine02','chest':'spine01','neck':'neck01','head':'head'}
    anchors.update({side+lab:bone+suffix for side,suffix in [('left','.L'),('right','.R')] for lab,bone in
      [('Hip','upperleg01'),('Knee','lowerleg01'),('Ankle','foot'),('Shoulder','upperarm01'),('Elbow','lowerarm01'),
       ('Wrist','wrist'),('Index','finger2-1'),('Pinky','finger5-1'),('Middle','finger3-1'),('Collar','clavicle'),('Scapula','shoulder01'),('Eye','eye'),('Toe','toe2-1'),('Little','toe5-1'),('Big','toe1-1')]})
    pose={k:head[v][0] for k,v in anchors.items()}
    pose['top']=head['head'][1]
    return pose

def card(c,p):
    def d(a,b):return float(np.linalg.norm(p[a]-p[b]))
    # These distances are invariant under flexion of a captured rig. The distance
    # BETWEEN the hip sockets can change, even in poses of the same person.
    return [*c[1:], d('base','leftHip'),d('leftCollar','rightCollar'),d('leftCollar','leftScapula'),
        d('leftScapula','leftShoulder'),d('waist','spine'),d('spine','chest'),d('chest','neck'),
        d('neck','leftCollar'),d('leftEye','rightEye'),d('leftAnkle','leftToe')]

def rest(folder):
    a=np.load(folder/'rest.npz')
    v=a['xyz'].astype(float);j=a['joints'].astype(float);names=a['bones'].tolist()
    s=7.4/np.ptp(v[:,1]);offset=j[names.index('spine05'),0].copy()
    return (v-offset)*s,dict(zip(names,(j-offset)*s)),names
def path_to(form,data,name):
    return form/name if (form/name/'rest.npz').is_file() else data/name
def domain(a):
    w=a['weights']
    names=a['bones'].tolist()
    # Keep a continuous inner suit with openings at wrists, ankles and neck.
    inside=np.array([b.startswith(('spine','clavicle','shoulder','breast','neck','upperarm','lowerarm','pelvis','upperleg','lowerleg')) for b in names])
    active=inside[np.argmax(w,1)]
    tri=a['triangles']
    faces=tri[active[tri].sum(1)>=2]
    take=np.unique(faces)
    idx=np.full(len(active),-1,int);idx[take]=np.arange(len(take))
    return take,idx[faces]
def training(form,data,indices,scope):
    coords=[];keys=[];ids=[]
    for name,row in read(form/(scope+'.json')).items():
        v,j,_=rest(path_to(form,data,name))
        p=unpack(j)
        xyz=np.vstack([list(p.values()),v[indices]])
        keys.append(card(row['cues'],p))
        coords.append(xyz.ravel());ids.append(name)
    return np.array(keys),np.array(coords),list(p),ids
def basis(Y,k):
    avg=Y.mean(0);D=Y-avg
    eig,rows=np.linalg.eigh((D@D.T)/len(Y))
    U=rows[:,-k:][:,::-1]
    # Each principal direction encodes one standard deviation of shape.
    return avg,U.T@D/np.sqrt(len(Y)),U*np.sqrt(len(Y)),eig[::-1]
def report(pred,y,regions):
    e=100*np.linalg.norm((pred-y).reshape(len(y),-1,3),axis=2)/7.4
    return {k:round(float(e[:,m].mean()),5) for k,m in regions.items()}
def solver(X,S,count,k):
    m=X[:,:count].mean(0);std=X[:,:count].std(0)
    A=(X[:,:count]-m)/std
    penalty=k*np.eye(count)
    beta=np.linalg.solve(A.T@A+penalty,A.T@S)
    return m,std,beta
def main(form,data,dest,summary):
    raw=np.load(form/'train-01'/'rest.npz')
    indices,F=domain(raw)
    X,Y,names,train=training(form,data,indices,'train')
    XV,YV,_,valid=training(form,data,indices,'validation')
    assert len(set(train)&set(valid))==0
    mean,U,S,variance=basis(Y,15)
    W=raw['weights'][indices];b=raw['bones'].tolist()
    columns=[i for i,n in enumerate(b) if W[:,i].max()>.004]
    B=[b[i] for i in columns]
    # Top four drivers, quantized and renormalized. Discarding weight after
    # accumulation would contract the shoulder where multiple chains meet.
    src=W[:,columns]
    order=np.argsort(-src,axis=1)[:,:4]
    wt=np.take_along_axis(src,order,axis=1)
    retained=wt.sum(1)
    assert retained.min()>.6
    ww=np.rint(255*wt/retained[:,None]).astype(np.int32)
    ww[:,0]+=255-ww.sum(1)
    assert (ww.sum(1)==255).all() and ww.min()>=0
    n=len(names)
    shoulder=np.isin(np.argmax(W,1),[i for i,k in enumerate(b) if k.startswith(('shoulder','clavicle','upperarm01'))])
    shoulder|=W[:,[i for i,k in enumerate(b) if k.startswith(('shoulder','clavicle'))]].sum(1)>.07
    z=mean.reshape(-1,3)[n:]
    zones={'anchors':np.arange(n),'surface':n+np.arange(len(W)), 'shoulder':n+np.where(shoulder)[0],
           'torso':n+np.where((np.abs(z[:,0])<.63)&(z[:,1]<2.02)&(z[:,1]>.03))[0]}
    trials=[]
    for count in (9,13,17,19):
        for penalty in (.005,.03,.15,.8,4,16):
            m,s,beta=solver(X,S,count,penalty)
            for dims in (5,8,11,15):
                y=mean+((XV[:,:count]-m)/s @ beta[:,:dims]) @ U[:dims]
                errors=report(y,YV,zones)
                cost=.65*errors['shoulder']+.23*errors['surface']+.12*errors['anchors']
                trials.append((round(cost,7),count,penalty,dims,errors))
    best,ct,reg,k,scores=min(trials)
    m,s,beta=solver(X,S[:,:k],ct,reg)
    rows=np.array([mean,*U[:k]])
    scale=np.abs(rows).max(1)/32760
    buf=np.rint(rows/scale[:,None])
    model={'version':1,'landmarks':names,'bones':B,'size':len(indices),'faces':pack(F,'<u2'),
       'drivers':pack(np.column_stack([order,ww]),'u1'),'mean':q(m),'deviation':q(s),'coefficients':q(beta),
       'units':np.round(scale,14).tolist(),'modes':pack(buf,'<i2')}
    dest.write_text(json.dumps(model,separators=(',',':'))+'\n')
    note=dict(training=train,validation=valid,vertices=len(indices),triangles=len(F),anchors=len(names),
       drivers=B,meanWeightRetained=float(retained.mean()),minimumWeightRetained=float(retained.min()),
       validationScore='Mean Euclidean error as percentage of standing height, unposed. Objective weights 65% shoulder, 23% all vertices and 12% anchors.',
       basisVariance=float(variance[:k].sum()/variance.sum()),choices=len(trials),winner=min(trials),
       fixedMean=report(mean[None],YV,zones),sha256=hashlib.sha256(dest.read_bytes()).hexdigest(),trials=sorted(trials))
    summary.write_text(json.dumps(note,indent=2)+'\n')
    print('Training and validation',len(train),len(valid),'vertices',len(indices),'triangles',len(F),'selected',min(trials))
    print('weight retained',note['meanWeightRetained'],'variation',note['basisVariance'],'bytes',dest.stat().st_size)
    print('bones',B)
if __name__=='__main__': main(*map(Path,sys.argv[1:]))
