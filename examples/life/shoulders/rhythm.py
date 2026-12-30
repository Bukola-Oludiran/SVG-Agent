"""Estimate shoulder motion from a wrist edit. Fit a *difference*
within each side and build, so captured idle asymmetry survives an edit."""
from pathlib import Path
import json,sys
import numpy as np
from fit import read,q
def unit(x):return x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1e-10)
def space(p):
    y=unit(p['neck']-p['chest'])
    z=unit(np.cross(p['leftCollar']-p['rightCollar'],y))
    return np.stack([np.cross(y,z),y,z],1)
def angles(v):
    x,y,z=v
    return [np.arctan2(y,np.hypot(x,z)),np.arctan2(z,x)]
def polar(ang):
    t=ang[...,:1];a=ang[...,1:2]
    return np.concatenate([np.cos(a)*np.cos(t),np.sin(t),np.sin(a)*np.cos(t)],-1)
def record(p,side,dim):
    G=space(p)
    G[:,0]*=1 if side=='left' else -1
    a,b,c,w=[p[side+k] for k in ['Collar','Scapula','Shoulder','Wrist']]
    x,y,z=np.clip((w-a)@G/dim,-1.45,1.45)
    # No solved elbow, shoulder or hand rotation as an input.
    r=np.sqrt((x-.29)**2+y*y+z*z)
    attrs=[y,z,x,max(y+.25,0),r,y*z,y*y,z*z,x*y,x*z,max(r-.84,0),max(-x,0),z*r]
    h=(b-a)@G;k=(c-b)@G
    return attrs,angles(h)+angles(k),[np.linalg.norm(h),np.linalg.norm(k)]
def batch(root,tag):
    src=root/'bench/v2'/tag/'inputs'
    groups={}
    for f in sorted(src.glob('*.json')):
        name=f.stem.split('--')[0]
        pose=read(f)
        p={k:np.array(t)for k,t in pose['points'].items()}
        for side in ['left','right']:
            groups.setdefault(name+side,[]).append(record(p,side,sum(pose['lengths'][side+'Arm'])))
    return tuple(np.stack([[r[k]for r in g]for g in groups.values()])for k in range(3))
def differences(arr):
    return (arr-arr.mean(axis=1,keepdims=True)).reshape(-1,arr.shape[-1])
def evaluate(batch,m):
    X,U,L=batch
    T=X[...,:len(m)]@m
    Q=(T[:,None]-T[:,:,None])
    # Independent rotations about two connected pivots.
    pred=U[:,:,None]+np.clip(Q,[-.54,-.53,-.95,-.84],[.54,.53,.95,.84])
    true=U[:,None]
    err=0
    for i in [0,1]:
        err=err+L[:,:,None,i:i+1]*(polar(pred[...,2*i:2*i+2])-polar(true[...,2*i:2*i+2]))
    test=~np.eye(X.shape[1],dtype=bool)
    e=np.linalg.norm(err,axis=-1)[:,test].ravel()*100/7.4
    return dict(n=int(len(e)),mean=float(e.mean()),median=float(np.median(e)),p90=float(np.percentile(e,90))),e
def main(root,dest,log):
    tr=batch(root,'train')
    va=batch(root,'validation')
    X,Y=map(differences,tr[:2])
    results=[]
    base=np.zeros((1,4))
    baseline,prior=evaluate(va,base)
    for dim in [2,3,4,5,6,8,10,13]:
        A=X[:,:dim]
        for strength in [.1,1,5,10,25,50,100]:
            beta=np.linalg.solve(A.T@A+np.eye(dim)*strength,A.T@Y)
            score,err=evaluate(va,beta)
            won=int(np.sum(err<prior))
            cost=score['mean']*.78+score['p90']*.22
            results.append(dict(cost=cost,features=dim,penalty=strength,coeff=q(beta),stats=score,better=won))
    best=min(results,key=lambda b:b['cost'])
    print('fixed',baseline)
    print('selected',best)
    dest.write_text(json.dumps(best['coeff'],indent=2)+'\n')
    log.write_text(json.dumps(dict(fixed=baseline,selected=best,all=results),indent=2)+'\n')
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
