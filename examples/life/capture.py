"""Read numerical landmarks and evaluated surfaces from real MPFB bodies.
Run inside an isolated Blender Python environment, with the extension
available under the user_default repository. No rendering or .blend saves.
"""
from pathlib import Path
from hashlib import sha256
import sys,json,os,time,zipfile
import numpy as np
import bpy,addon_utils
from mathutils import Matrix
here=Path(__file__).resolve().parent
base=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]).resolve()
out.mkdir(exist_ok=True,parents=True)
if not os.environ.get('BLENDER_USER_RESOURCES'):
    raise RuntimeError('Specify a dedicated BLENDER_USER_RESOURCES folder.')
bpy.context.preferences.system.use_online_access=False
def fail(e):raise e
addon_utils.enable('io_anim_bvh',default_set=True,handle_error=fail)
pkg=addon_utils.enable('bl_ext.user_default.mpfb',default_set=True,handle_error=fail)
from bl_ext.user_default.mpfb.services import HumanService,TargetService,AnimationService
from bl_ext.user_default.mpfb.entities.objectproperties import HumanObjectProperties
print('Versions',bpy.app.version_string,pkg.VERSION)
builds=json.loads((here/'builds.json').read_text())
packs=['makehuman_system_poses','poses01','poses02']
poses={}
for pack in packs:
    with zipfile.ZipFile(base/(pack+'.zip')) as z:
        entries=json.loads(z.read('packs/'+pack+'.json'))
        for path in sorted(z.namelist()):
            if not path.lower().endswith('.bvh'):continue
            key=Path(path).stem
            meta=entries[key]
            if meta['license']!='CC0' or key in poses:raise ValueError(key)
            raw=z.read(path)
            p=base/'poses'/pack/Path(path).name
            p.parent.mkdir(exist_ok=True,parents=True)
            if p.exists():
                if p.read_bytes()!=raw:raise ValueError(p)
            else:p.write_bytes(raw)
            poses[key]=dict(pack=pack,file=p.name,author=meta['author'],license=meta['license'],sha256=sha256(raw).hexdigest())
if not (out/'poses.json').exists():(out/'poses.json').write_text(json.dumps(poses,indent=2))
if poses!=json.loads((out/'poses.json').read_text()):raise ValueError('Mismatched pose sources.')
def human(spec):
    mesh=HumanService.create_human(feet_on_ground=False)
    for k,n in zip(['gender','age','weight','muscle','height','proportions'],spec['sample'],strict=True):
        HumanObjectProperties.set_value(k,n,entity_reference=mesh)
    TargetService.reapply_macro_details(mesh)
    def control(path,value):
        if not value:return
        f=Path(pkg.__file__).parent/'data/targets'/(path+('-incr' if value>0 else '-decr')+'.target.gz')
        TargetService.load_target(mesh,str(f),weight=abs(value))
    control('hip/hip-scale-horiz',spec.get('hip'))
    control('hip/hip-scale-depth',spec.get('depth'))
    for s in ['l','r']:
        control('legs/'+s+'-upperleg-fat',spec.get('thigh'))
        for part,tag in [('leg','legs'),('arm','arms')]:
            control(tag+'/'+s+'-lower'+part+'-scale-vert',spec.get('limb'))
    bpy.context.view_layer.update()
    rig=HumanService.add_builtin_rig(mesh,'default')
    bpy.context.view_layer.update()
    return mesh,rig
def space(arr):
    return np.asarray(arr,dtype=np.float32)[...,[0,2,1]]*np.array([1.,1.,-1.],np.float32)
def grab(body,rig,groups=False):
    bpy.context.view_layer.update()
    world=rig.matrix_world
    joints=space([(world@b.head,world@b.tail) for b in rig.pose.bones])
    obj=body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    verts=np.empty(len(obj.data.vertices)*3,np.float32)
    obj.data.vertices.foreach_get('co',verts)
    mat=np.asarray(obj.matrix_world,dtype=np.float32)
    v=space(verts.reshape(-1,3)@mat[:3,:3].T+mat[:3,3])
    if v.shape!=(13380,3) or not np.isfinite(v).all() or not np.isfinite(joints).all():raise ValueError(v.shape)
    if groups:
        names=[b.name for b in rig.pose.bones]
        lookup={g.index:names.index(g.name) for g in obj.vertex_groups if g.name in names}
        wt=np.zeros((len(v),len(names)),np.float32)
        for vertex in obj.data.vertices:
            for g in vertex.groups:
                if g.group in lookup:wt[vertex.index,lookup[g.group]]=g.weight
        obj.data.calc_loop_triangles()
        tri=np.empty(len(obj.data.loop_triangles)*3,np.int32)
        obj.data.loop_triangles.foreach_get('vertices',tri)
        return names,v,joints,wt,tri.reshape(-1,3)
    return v,joints
def pose(body,rig,name):
    path=base/'poses'/poses[name]['pack']/poses[name]['file']
    for b in rig.pose.bones:b.matrix_basis=Matrix.Identity(4)
    bpy.context.scene.frame_set(1)
    AnimationService.import_bvh_file_as_pose(rig,str(path))
    return grab(body,rig)
def extract(which,keys):
    start=time.time()
    folder=out/which
    folder.mkdir()
    body,rig=human(builds[which])
    names,vertices,joints,weights,triangles=grab(body,rig,True)
    print('Body',which,'size',np.ptp(vertices,axis=0),'bones',len(names),'unweighted',np.sum(weights.sum(axis=1)<.5))
    np.savez_compressed(folder/'rest.npz',bones=names,xyz=vertices,joints=joints,weights=weights,triangles=triangles)
    for i,name in enumerate(keys):
        v,j=pose(body,rig,name)
        np.savez(folder/(name+'.npz'),xyz=v,joints=j)
        if i==0:first=(v,j)
    v,j=pose(body,rig,keys[0])
    err=max(np.abs(v-first[0]).max(),np.abs(j-first[1]).max())
    print('Captured',which,len(keys),'repeat error',float(err),round(time.time()-start,1),'sec')
    if err>1e-5:raise RuntimeError('Pose changed with order')
    for obj in [body,rig]:bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.orphans_purge(do_recursive=True)
if __name__=='__main__':
    table=json.loads(Path(sys.argv[3]).read_text()) if sys.argv[3]!='scan' else {'scan':sorted(poses)}
    for who,keys in table.items():extract(who,keys)
