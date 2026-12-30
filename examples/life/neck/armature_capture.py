"""Make separate measured cards for the catalog. Never use these in
the blind evaluation. Use the same two arguments as probe.py."""
from pathlib import Path
import json,sys
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
import capture as cap
from extra import add_packs
from armature import attach_neck
def read(p):return json.loads(p.read_text())
def main():
    add_packs()
    if cap.poses!={**read(here.parent/'sources.json'),**read(here.parent/'sources-extra.json')}:
        raise ValueError('Unexpected pose library')
    cards=read(here.parent/'inputs.json')
    actors=sorted(set(k.split('--')[0] for k in cards))
    checked=0
    for actor in actors:
        mesh,rig=cap.human(cap.builds[actor])
        folder=cap.out/'measured'/actor
        folder.mkdir(parents=True,exist_ok=True)
        keys=sorted(k for k in cards if k.startswith(actor+'--'))
        for i,key in enumerate(keys):
            name=key.split('--')[1]
            cap.pose(mesh,rig,name)
            source=cards[key]
            out=attach_neck(rig,source)
            assert 'neckLinks' not in source and out['points']==source['points']
            if i==0:
                try:attach_neck(rig,cards[keys[1]])
                except ValueError:checked+=1
                else:raise AssertionError('Wrong pose accepted.')
            file=folder/(name+'.json')
            if file.exists():assert read(file)==out
            else:file.write_text(json.dumps(out,separators=(',',':'),allow_nan=False)+'\n')
        print('Measured',actor,len(keys),flush=True)
        for obj in (mesh,rig):cap.bpy.data.objects.remove(obj,do_unlink=True)
        cap.bpy.data.orphans_purge(do_recursive=True)
    assert checked==4 and len(cards)==256
    print('Pose mismatch checks',checked,flush=True)
if __name__=='__main__':main()
