"""Optional measured controls for a life-pose/v1 card from a matching
MakeHuman default rig in Blender. This adapter only reads pose bones.
It never reads the evaluated mesh or edits the scene."""
from copy import deepcopy
from math import isfinite

def attach_neck(rig,card):
    """Return a new card with both intermediate positions and three lateral
    axes. The cue and rig must already refer to the same body, pose and axes.
    No Blender context or explicit standing height is required."""
    from mathutils import Matrix,Vector
    if card.get('format')!='life-pose/v1':raise ValueError('Expected a life-pose/v1 card')
    bones=rig.pose.bones
    chain=['spine01','neck01','neck02','neck03','head']
    for parent,child in zip(chain,chain[1:]):
        if not bones[child].parent or bones[child].parent.name!=parent:
            raise ValueError('Expected the MPFB default neck chain')
    # The capture frame uses X toward anatomical left, Y up and Z forward.
    world=Matrix(((1,0,0,0),(0,0,1,0),(0,-1,0,0),(0,0,0,1)))@rig.matrix_world
    origin=world@bones['spine05'].head
    start=Vector(card['points']['base'])
    def head(k):return (world@bones[k].head)-origin
    marks={'waist':'spine03','chest':'spine01','neck':'neck01','head':'head',
           'leftEye':'eye.L','rightEye':'eye.R','leftCollar':'clavicle.L','rightCollar':'clavicle.R'}
    source=[head(k)for k in marks.values()]
    target=[Vector(card['points'][k])-start for k in marks]
    denom=sum(u.length_squared for u in source)
    if denom<=1e-12:raise ValueError('Coincident rig landmarks')
    scale=sum(u.dot(v)for u,v in zip(source,target))/denom
    if not isfinite(scale) or scale<=0 or any((u*scale-v).length>.0005 for u,v in zip(source,target)):
        raise ValueError('Use the same pose and body as the capture')
    across=[]
    for name in chain[1:4]:
        bone=bones[name]
        m=(world@bone.matrix@bone.bone.matrix_local.inverted()).to_3x3()
        x=m.col[0].normalized()
        if x.length<.99:raise ValueError('Invalid transverse axis')
        across.append(list(x))
    controls=dict(lower=list(start+head('neck02')*scale),upper=list(start+head('neck03')*scale),across=across)
    out=deepcopy(card)
    out['neckLinks']=controls
    return out
