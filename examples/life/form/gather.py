"""Independent adult rest records for the proportion exercise.
Generate only coordinates. Use the same isolated MPFB setup as capture.py."""
from pathlib import Path
import json,sys
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
import capture as mh
from capture import bpy,np
def gather(name,spec):
    folder=mh.out/name
    folder.mkdir()
    body,rig=mh.human(spec)
    n,v,p,w,t=mh.grab(body,rig,True)
    np.savez_compressed(folder/'rest.npz',bones=n,xyz=v,joints=p,weights=w,triangles=t)
    print('Rest body',name,'vertices',len(v),'bones',len(n),flush=True)
    for obj in [body,rig]:bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)
if __name__=='__main__':
    roster=json.loads((here/'roster.json').read_text())
    for batch in sys.argv[3:]:
        if batch=='test' and not (mh.out/'locked.json').exists():raise ValueError('Finish calibration first')
        for name,spec in roster[batch].items():gather(name,spec)
