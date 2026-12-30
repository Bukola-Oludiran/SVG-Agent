"""A print test, independent of the LBS error. Compare the visible
body contour at the shoulder with both garment silhouettes. This is a
gap measure, not an ideal tailoring target. Both garments have ease."""
import sys,zlib,json
from pathlib import Path
import numpy as np
import cv2
from fit import domain,read
from evaluate import regions,pose_path
cv2.setNumThreads(1)
def image(v,f,shoulder,size,unit,angles):
    a,e=np.deg2rad(angles)
    right=np.array([np.cos(a),0,-np.sin(a)])
    down=np.array([np.sin(e)*np.sin(a),-np.cos(e),np.sin(e)*np.cos(a)])
    xy=np.stack([v@right,v@down],1)*unit+size*.5-.5
    pixel=np.rint(xy*16).astype('int32')
    visible=np.all((xy>0)&(xy<size-1),axis=1)
    fish=visible[f].any(1)
    pair=pixel[f]
    # The entire projected body occludes the shoulder. Exclude sample
    # points where a second body region has the same contour pixel.
    pose=np.zeros((size,size),'uint8')
    near=np.zeros_like(pose)
    for points in pair[fish&~shoulder]:cv2.fillConvexPoly(pose,points,1,shift=4)
    for points in pair[fish&shoulder]:cv2.fillConvexPoly(near,points,1,shift=4)
    allpoints=pose|near
    part=(allpoints-cv2.erode(allpoints,cv2.getStructuringElement(cv2.MORPH_CROSS,(3,3))))&near&(1-pose)
    part[:8]=0;part[:,:8]=0;part[-8:]=0;part[:,-8:]=0
    return part.astype(bool)
def stats(layer,samples,pixel):
    # Inside gives positive garment ease. A negative gap cuts into the body.
    inside=cv2.distanceTransform(layer,cv2.DIST_L2,5)[samples]
    outside=cv2.distanceTransform(1-layer,cv2.DIST_L2,5)[samples]
    gap=(np.maximum(inside-.5,0)-np.maximum(outside-.5,0))*pixel
    return [float(np.mean(abs(gap))),float(np.mean(gap)),float(np.mean(outside>1.5)*100),
            float(np.mean(np.maximum(-gap,0))),float(np.percentile(abs(gap),90))]
def summary(rows):
    a=np.asarray([r['gap']for r in rows])
    return dict(views=len(a),meanPerView=a.mean(0).tolist(),medianView=np.median(a,0).tolist(),
        fewer=(a[:,0,:]>a[:,1,:]).sum(0).tolist())
def run(root,source,dest):
    R=read(Path(str(source)+'.json'))
    size=R['size'];unit=R['scale']*100
    core=np.load(root/'form/train-01/rest.npz')
    take,f=domain(core)
    region=regions(core,take)[0]['shoulder'][f].sum(1)>=2
    out=[];skipped=[]
    prev=None
    with Path(str(source)+'.z').open('rb')as src:
        for r in R['rows']:
            rows=[np.frombuffer(zlib.decompress(src.read(n)),np.uint8).reshape(size,size)for n in r['bytes']]
            k,act=r['body'],r['key']
            if prev!=(k,act):
                neutral=np.load(root/'data'/k/'rest.npz')
                scale=7.4/float(np.ptp(neutral['xyz'][:,1]))
                inp=np.load(pose_path(root,k,act))
                joints=dict(zip(neutral['bones'].tolist(),inp['joints'][:,0]))
                origin=.5*(joints['upperarm01.L']+joints['upperarm01.R'])
                xyz=(inp['xyz'][take]-origin)*scale
                prev=k,act
            m=image(xyz,f,region,size,unit,r['cam'])
            info=dict(body=k,action=act,view=r['cam'],samples=int(m.sum()))
            if m.sum()<24:
                skipped.append(info)
                continue
            scores=[stats(im,m,100/(unit*7.4)) for im in rows]
            out.append(dict(**info,gap=scores))
            if (len(out)+len(skipped))%224==0:print('Read',len(out)+len(skipped),flush=True)
        assert not src.read()
    builds=sorted(set(r['body']for r in out))
    data=dict(columns=['mean absolute gap','signed gap','% contour pixels outside by >1.5px','negative gap magnitude','p90 absolute gap'],
        measures='Percent of standing height unless noted, equal weight per eligible view. Order classic, fitted.',
        minimum=24,total=len(R['rows']),scale=unit,summary=summary(out),excluded=skipped,
        byBody={k:summary([r for r in out if r['body']==k])for k in builds},rows=out)
    dest.write_text(json.dumps(data,separators=(',',':'))+'\n')
    print('Both',data['summary'])
    for k,x in data['byBody'].items():print(k,np.round(x['meanPerView'],3).tolist())
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
