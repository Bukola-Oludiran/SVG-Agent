"""Constrain the motion fit for ambiguous turns.

If the whole head-to-neck chord follows the skull rigidly, it gives
a very different cue from a skull rotating above a stationary neck.
Score candidate priors with leave-one-action-out predictions and the
validation set. Never read an evaluation action or body here.
"""
from motion import *
from shape import region,rest,rows
def cases(root,kind,k):
    R=[]
    for part in ('train','validation'):
        z,t,g,_=load(root,part)
        rows=read(root/(part+'-inputs.json'))
        r,p=({key:np.array([u[which][key] for u in rows])for key in rows[0][which]}for which in ('r','p'))
        steps=np.diff(np.stack([r[u]for u in ['neck','lower','upper','head']],axis=1),axis=1)
        a=steps.sum(1)
        C=frame(p,'chest','neck','Collar')@T(frame(r,'chest','neck','Collar'))
        b=rot(T(C),p['head']-p['neck'])
        x=features(z,kind)
        if part=='train':
            beta=fit(z,t,kind,k)
            pred=np.zeros_like(t)
            for name in np.unique(g):
                flag=g==name
                pred[flag]=(x[flag]@fit(z[~flag],t[~flag],kind,k)).reshape(-1,3,3)
        else:pred=(x@beta).reshape(-1,3,3)
        R.append((pred,t,z[:,:3],a,b,steps))
    return len(R[0][0]),[np.concatenate([i,j]) for i,j in zip(*R)]
def norm(u):return np.linalg.norm(u,axis=-1)
def main(root,file,fitlog,report,study):
    model=read(file)
    _,kind,k,*_=read(fitlog)['trials'][0]
    cut,(pred,truth,h,a,b,steps)=cases(root,kind,k)
    # Use the true rest surface for this training loss only. The covariance
    # of 514 skin samples measures the blended skin error with a 12x12 form.
    # All non-neck weights are held fixed. No evaluation shape is opened.
    raw=np.load(study/'form/train-01/rest.npz')
    ids,_,mass,_=region(raw)
    ids=ids[mass>=.1]
    names=raw['bones'].tolist()
    joints=['neck01','neck02','neck03']
    weights=raw['weights'][ids][:,[names.index(n)for n in joints]]
    data={}
    def geometry(key):
        who=key.split('--')[0]
        if who not in data:
            xyz,j,_=rest(study/'data'/who)
            offsets=xyz[ids,None]-np.array([j[n][0]for n in joints])
            w=(np.concatenate([offsets,np.ones((len(ids),3,1))],axis=2)*weights[...,None]).reshape(-1,12)
            data[who]=(w.T@w/len(w),np.array([j[n][1]-j[n][0]for n in joints]))
        return data[who]
    cards=[geometry(u['key'])for p in ('train','validation')for u in read(root/(p+'-inputs.json'))]
    cov,ref=[np.array(q)for q in zip(*cards)]
    def cage(M,vec):
        starts=np.zeros_like(vec)
        starts[:,1:]=vec.cumsum(1)[:,:2]
        return np.concatenate([M,starts[...,None]],axis=3).transpose(0,2,1,3).reshape(len(M),3,12),starts[:,1:]
    actual,hidden=cage(exp(truth),rot(exp(truth),ref))
    I=np.eye(3)
    sizes=norm(steps)
    def solve(u):
        # Same compliant closure and minimal swing as neckChain.
        M=exp(u)
        vector=rot(M,steps)
        d=unit(vector)
        R=(I-.8*d[...,None]*d[:,:,None,:])*sizes[...,None,None]
        w=np.linalg.solve(R.sum(1),(b-vector.sum(1))[...,None])[...,0]
        dst=vector+rot(R,w[:,None])
        target=unit(dst)
        axis=np.cross(d,target)
        swing=exp(unit_safe(axis)*np.arctan2(norm(axis),(d*target).sum(-1))[...,None])
        return cage(swing@M,dst)
    def unit_safe(x):return x/np.maximum(1e-12,norm(x)[...,None])
    def score(u):
        res,joints=solve(u)
        d=res-actual
        surface=np.sqrt(np.maximum(0,((d@cov)*d).sum((1,2))))
        e=100*(.8*surface+.2*norm(joints-hidden).mean(1))
        val=e[cut:].mean()
        train=e[:cut].mean()
        tail=np.percentile(e[:cut],90)
        return [round(float(v),7)for v in [.55*train+.30*val+.15*tail,train,val,tail]]
    still=norm(b-a)/norm(a)
    rigid=norm(b-rot(exp(h),a))/norm(a)
    # A turn with opposing transverse travel is less likely to originate
    # at the base. Try attenuating axial twist in that case. A small
    # denominator floor avoids a discontinuity near pure nods.
    side=(b-a)[:,0]/norm(a)
    expected=(rot(exp(h),a)-a)[:,0]/norm(a)
    ratio=np.clip((expected*side+.0025)/(expected**2+.0025),0,1)
    trials=[]
    for yaw in ([.08,.27,.68],[.16,.4,.83],[.27,.55,.82],[.38,.68,.92],[.48,.82,.97]):
        for amount in (0,.25,.5,.75,1):
            bias=pred.copy()
            bias[:,:,1]=pred[:,:,1]*(1-amount)+amount*h[:,1,None]*yaw
            for lock in (.02,.04,.065):
                for whole in (.025,.045,.07,.10):
                    gate=lambda d,k:np.exp(-(d/k)**2)[:,None,None] if k else 0.
                    low=gate(still,lock)
                    high=gate(rigid,whole)
                    for damping in (0,.5,1):
                        proposal=bias.copy()
                        proposal[:,:,1]*=(1.-damping*(1.-ratio[:,None]))
                        guess=((1-high)*proposal+high*h[:,None])*(1-low)
                        trials.append([*score(guess),yaw,amount,lock,whole,damping])
    trials.sort()
    _,_,_,_,yaw,amount,lock,whole,damping=trials[0]
    # For standalone figures without a measurement card, store the
    # mean sagittal link vectors in closed-head-height units.
    _,xyz,_=rows(study,ids,'train')
    points=xyz.mean(0).reshape(-1,3)
    links=np.diff(points[1:5],axis=0)/(points[5,1]-points[9,1])
    links[:,0]=0
    model['links']=links.round(7).tolist()
    model.update(twist=yaw,bias=amount,stationary=lock,rigid=whole,damping=damping)
    file.write_text(json.dumps(model,separators=(',',':'))+'\n')
    note=dict(objective='RMS contribution of three links to 514 blended skin points (80%) and two pivot offsets (20%) in drawing units.',
        columns=['score','action-out mean','validation mean','action-out P90','twist','bias','stationary','rigid','damping'],
        prior=score(pred),trials=trials,sha256=hashlib.sha256(file.read_bytes()).hexdigest())
    report.write_text(json.dumps(note,indent=2)+'\n')
    print(len(trials),'trials, unadjusted',note['prior'],'chosen',trials[0])
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
