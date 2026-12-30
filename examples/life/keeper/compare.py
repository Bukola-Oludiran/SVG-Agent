"""Verify the independent movies, retained frames, sound and acting.
Read only the original and the revised takes. Save a new comparison."""
from pathlib import Path
import argparse,json,subprocess as sp
from finish import frames,hash_file
from xsheet import write_json,SCENES,LEVELS
def read(path):
    return json.loads(path.read_text())
def sound(src):
    return sp.check_output(['ffmpeg','-nostdin','-v','error','-xerror','-i',src,
        '-map','0:a:0','-c:a','copy','-f','hash','-hash','sha256','-']).decode().strip().split('=')[1]
def compare(a,b,out,report):
    evidence=out/'Evidence'
    master=read(evidence/'Master.json')
    first=out/'OpenToonz'
    second=out/'Second Take/OpenToonz'
    proof=read(second/'extras/Retake.json')
    bframes=frames(['-i',b/'Picture.mp4'])
    if len(bframes)!=1080 or len(set(bframes))!=1080:
        raise ValueError('Second take failed decoding')
    event=read(b/'Parent.json')['revision']
    scope={t:s['level'] for s in event['spans'] for t in range(s['first'],s['last']+1)}
    active=[t for t in sorted(scope) if scope[t]!='none']
    decoded=[t for t in range(1,1081) if bframes[t-1]!=master['frameMD5'][t-1]]
    if not set(decoded).issubset(active):raise ValueError('Master change crossed edit boundary')
    lens=[i for i in active if 391<=i<=672]
    if not set(lens).issubset(decoded):raise ValueError('Missing alternate lens')
    encoded=0
    for source,target in zip(read(a/'Segments.json'),read(b/'Segments.json'),strict=True):
        assert source['first']==target['first'] and source['last']==target['last']
        if target['scope']=='none':
            assert source['sha256']==target['sha256']
            encoded+=1
    drawingCount=0
    for t in range(1,1081):
        old=read(a/'Records'/f'{t:04}.json')
        assert old['row']==t and old['pass']=='color' and old['quality']=='detailed'
        assert old['width']==3840 and old['pixel']==1920
        assert set(old['made'])==set(LEVELS)
        if old['actors']:
            assert len(old['actors'])==2 and old['actors'][1]['load']==3
            assert all(actor['right']['wristAngle']<42 for actor in old['actors'])
        if 635<=t<=641 or 330<=t<=334 or 365<=t<=370 or 761<=t<=766:
            assert old['pip']['miss']<1e-7
        drawingCount+=old['totalTrianglesRedrawn']
        if scope[t]=='none':
            assert not (b/'Records'/f'{t:04}.json').exists()
            continue
        new=read(b/'Records'/f'{t:04}.json')
        assert new['quality']=='detailed' and new['pass']=='color'
        assert new['actors'][1]['load']==old['actors'][1]['load']==3
        assert new['cut']==old['cut'] and new['clock']==old['clock']
        if 635<=t<=641:assert new['pip']['miss']<1e-7
        for m,n in zip(new['actors'],old['actors'],strict=True):
            assert m['feet']==n['feet'] and m['phase']==n['phase']
            assert m['wrist']==n['wrist'] and m['head']==n['head']
        assert (new['viewport']!=old['viewport'])==(t in lens)
        if t in lens:
            assert new['rgbaHash']!=old['rgbaHash'] and new['vectorHash']!=old['vectorHash']
    audios=[]
    for name,reportName in [('The Last Minute of Night 4K','Master'),('The Last Minute of Night','HD'),('Second Take','Second')]:
        movie=out/(name+'.mp4')
        audit=read(evidence/(reportName+'.json'))
        assert hash_file(movie)==audit['sha256']
        audios.append(sound(movie))
    assert len(set(audios))==1
    for name in ['inputs/Keeper.wav']+['scenes/'+title+'.tnz' for title in SCENES.values()]:
        assert hash_file(first/name)==hash_file(second/name)
    result=dict(changedFrames=decoded,retakeWindow=active,untouchedFrames=1080-len(active),unchangedSegments=encoded,
       method='Compare the decoded full-resolution frames before HD compression, the native composites, the timed drawings, and the audio packets in all three movies.',
       originalDrawings=1080*len(LEVELS),changedDrawings=proof['drawingsChanged'],unchangedDrawings=proof['drawingsKept'],
       levels=proof['perLevel'],trianglesFirstTake=drawingCount,stationaryWAV=proof['sameSound'],sameAAC=audios[0],protectedScenes=proof['unchangedScenes'])
    native=[read(evidence/p) for p in ('Native.json','Native B.json')]
    assert all(r['unique']==1080 for r in native)
    changed=[x['row'] for x,y in zip(*(r['results'] for r in native),strict=True) if x['sha256']!=y['sha256']]
    if not set(changed).issubset(active) or not set(lens).issubset(changed):
        raise ValueError('Native changes outside expected rows or missing a changed row. '+str(sorted(set(changed)^set(active))))
    result['nativeChangedFrames']=len(changed)
    write_json(report,result)
    print(len(changed),'changed native frames,',len(decoded),'changed master frames,',1080-len(active),'untouched. Same AAC and PCM.')
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for field in ['base','revision','delivery','report']:p.add_argument(field,type=Path)
    opts=p.parse_args()
    compare(opts.base,opts.revision,opts.delivery,opts.report)
