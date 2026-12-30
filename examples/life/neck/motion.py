"""Fit three cumulative neck rotations from head orientation and endpoint displacement.
Use mirrored pairs and leave a whole action out at a time. Train controls on the
training set only. The matrix file comes from probe.py, the input from signals.mts.
"""
import sys,json,hashlib
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
def read(path):return json.loads(path.read_text())
def unit(x):return x/np.linalg.norm(x,axis=-1,keepdims=True)
def frame(P,a,b,c):
    y=unit(P[b]-P[a])
    z=unit(np.cross(P['left'+c]-P['right'+c],y))
    return np.stack([np.cross(y,z),y,z],axis=-1)
def log(M):return Rotation.from_matrix(M.reshape(-1,3,3)).as_rotvec().reshape(*M.shape[:-2],3)
def exp(x):return Rotation.from_rotvec(x.reshape(-1,3)).as_matrix().reshape(*x.shape[:-1],3,3)
def T(m):return m.swapaxes(-1,-2)
def rot(M,v):return np.einsum('...ij,...j->...i',M,v)
def features(z,kind):
    if kind=='head':return z[:,:3]
    if kind=='linear':return z
    n,m=z.shape
    a,b=np.triu_indices(m)
    return np.concatenate([z,z[:,a]*z[:,b]],axis=1)
def load(source,tag):
    rows=read(source/(tag+'-inputs.json'))
    q=np.load(source/(tag+'.npz'))
    assert {u['key'] for u in rows}==set(q)
    M=np.array([q[u['key']] for u in rows])
    r,p=({k:np.array([u[s][k]for u in rows]) for k in rows[0][s]}for s in ('r','p'))
    def align(*names):return frame(p,*names)@T(frame(r,*names))
    C=align('chest','neck','Collar')
    H=align('head','top','Eye')
    h=log(T(C)@H)
    chord=r['head']-r['neck']
    delta=(rot(T(C),p['head']-p['neck'])-chord)/np.linalg.norm(chord,axis=1,keepdims=True)
    targets=log(T(C[:,None])@M[:,1:4])
    # Use true rotations for follow-through estimates. No action or body ID
    # is available to the model. Groups serve only to keep pairs together.
    relative=log(T(M[:,:1])@M[:,1:5])
    group=np.array([u['key'].split('--',1)[1]for u in rows])
    return np.column_stack([h,delta]),targets,group,relative
def fit(z,t,kind,reg):
    # Angular vectors reverse the other two signs in a sagittal reflection.
    rows=np.vstack([z,z*[1,-1,-1,-1,1,1]])
    y=np.vstack([t,t*[1,-1,-1]]).reshape(len(rows),-1)
    x=features(rows,kind)
    return np.linalg.solve(x.T@x+np.eye(x.shape[1])*(reg*len(rows)),x.T@y)
def error(pred,ref):
    angle=np.linalg.norm(log(T(exp(pred))@exp(ref)),axis=2)
    return np.rad2deg(angle)
def main(source,dest,report):
    z,t,g,relative=load(source,'train')
    zv,tv,gv,_=load(source,'validation')
    assert not set(g)&set(gv)
    trials=[]
    for kind in ('head','linear','quadratic'):
        x=features(z,kind)
        for reg in (1e-6,1e-5,3e-5,.0001,.0003,.001,.003,.01,.03,.1):
            blind=np.zeros_like(t)
            for name in np.unique(g):
                test=g==name
                beta=fit(z[~test],t[~test],kind,reg)
                blind[test]=(x[test]@beta).reshape(-1,3,3)
            beta=fit(z,t,kind,reg)
            pred=(features(zv,kind)@beta).reshape(-1,3,3)
            e=error(blind,t)
            v=error(pred,tv)
            score=.55*e.mean()+.30*v.mean()+.15*np.percentile(e,90)
            trials.append((round(float(score),7),kind,reg,float(e.mean()),float(v.mean()),float(np.percentile(e,90))))
    _,kind,reg,*_=min(trials)
    beta=fit(z,t,kind,reg)
    total=relative[:,3:4]
    share=(total*relative[:,:3]).sum(0)/(total*total).sum(0)
    assert (share>=0).all() and (share<=1).all() and (np.diff(share,axis=0)>=0).all()
    model=dict(version=1,features=kind,coefficients=beta.round(9).tolist(),share=share.round(7).tolist())
    dest.write_text(json.dumps(model,separators=(',',':'))+'\n')
    meta=dict(poses=[len(z),len(zv)],actions=[len(np.unique(g)),len(np.unique(gv))],shares=share.tolist(),
        columns=['score','family','ridge','leave action out mean degrees','validation mean degrees','leave action out p90 degrees'],
        note='55% leave-action-out mean, 30% validation mean, 15% leave-action-out P90. Rotation geodesic in degrees, all links.',
        trials=sorted(trials),sha256=hashlib.sha256(dest.read_bytes()).hexdigest())
    report.write_text(json.dumps(meta,indent=2)+'\n')
    print('train / validation',len(t),len(tv),'trials',len(trials),'winner',min(trials))
    print('head alone',min(row for row in trials if row[1]=='head'))
    print('follow weights by link, columns X Y Z',share.round(4).tolist())
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
