"""Six planted waddle steps, a high turn in the air and a flat slam."""
from math import cos, pi, radians, sin
from mathutils import Quaternion
import numpy as np

STEPS, BEAT, STRIDE = 6, 18, .27
WALK = STEPS * BEAT
PEAK = 2.8125
LAUNCH, TOP, DROP, LAND, END = WALK+16, WALK+41, WALK+50, WALK+64, WALK+93


def ease(x):
    t = np.clip(x, 0, 1)
    return t*t*(3-2*t)


def ankle_weights(pos, body):
    # Positive X foot shares a narrow join with the belly. Protect the
    # surrounding belly and the sole on opposite sides of that join.
    x, y, z = pos.T
    return body*ease((-.354-y)/.043)*ease((x-.072)/.055)*ease((.245-abs(z-.05))/.066)


def animate(rig, joints, h):
    bones = rig.pose.bones
    # Frame, vertical scale and arm spread in degrees. Keep the crown
    # level at the apex before accelerating into a short, deep impact.
    keys = [(0,1,0), (WALK,1,0), (LAUNCH-5,.80,22), (LAUNCH,1.11,-8),
            (TOP,1,54), (DROP,.96,65), (LAND-1,1.08,35), (LAND,1,32),
            (LAND+3,.716,59), (LAND+7,.76,46), (LAND+14,1.045,-5),
            (LAND+20,.986,3), (END,1,0)]
    for frame in range(END+1):
        (a, sa, aa), (b, sb, ab) = next((u,v) for u,v in zip(keys,keys[1:]) if v[0]>=frame)
        t = ease((frame-a)/(b-a))
        sy, spread = sa+(sb-sa)*t, aa+(ab-aa)*t
        step = min(frame//BEAT, STEPS-1)
        phase = min(frame/BEAT-step, 1.)
        sway = sin(pi*phase)**2 if frame < WALK else 0.
        support = -1 if step%2 == 0 else 1
        roll = -support*radians(13)*sway
        lift = 0.
        if LAUNCH < frame < TOP:
            lift = 1-((TOP-frame)/(TOP-LAUNCH))**2
        elif TOP <= frame <= DROP:
            lift = 1.
        elif DROP < frame < LAND:
            lift = 1-((frame-DROP)/(LAND-DROP))**2
        bones['Root'].location.y = PEAK*lift
        # Pivot around the supporting sole, leaving both feet independent.
        width = sy**-.5
        pivot = support*.222
        bones['Body'].location = (pivot*(1-cos(roll))-h*sin(roll),
                                  (h-.055)*(sy-1)+h*(cos(roll)-1)-pivot*sin(roll),0)
        bones['Body'].rotation_quaternion = Quaternion((0,0,1),roll)
        bones['Squash'].scale = (width,sy,width)
        bones['Face'].location.z = .395*(width-1)
        # Each inside step goes from half a stride ahead to half behind.
        # Start and end at neutral so both feet land square.
        start = .5 if step else 0.
        stop = -.5 if step < STEPS-1 else 0.
        stride = STRIDE*(start+(stop-start)*ease(phase))
        for sign, side in [(1,'L'),(-1,'R')]:
            arm = bones['Arm'+side]
            x,y,z = joints[arm.name][1]
            arm.location = (x*(width-1),(y-h)*(sy-1),z*(width-1))
            planted = sign == support
            swing = (1 if planted else -1)*23*sin(2*pi*phase) if frame < WALK else 0.
            arm.rotation_quaternion = (Quaternion((0,0,1),radians(sign*(spread+13*sway))) @
                                       Quaternion((1,0,0),radians(swing-18*lift)))
            foot = bones['Foot'+side]
            foot.location = (0, (.095*sway if not planted else 0)+.038*lift,
                             stride if planted else -stride)
            foot.rotation_quaternion = Quaternion((1,0,0),radians(9*lift-8*(not planted)*sway))
        for bone in bones:
            for prop in ('location','rotation_quaternion','scale'):
                bone.keyframe_insert(prop, frame=frame)
    rig.animation_data.action.name = 'WaddleSlam'
    return LAUNCH, LAND, END


def frown(attrs, faces, masks):
    """Close the imported mouth recess and seat a dark arc on the face."""
    pos = attrs['POSITION']
    x,y,z = pos.T
    cut = masks['Squash'] & (abs(x-.009)<.085) & (y>-.044) & (z>.369)
    cut &= y < .05-7.8*(x-.009)**2
    remove = cut[faces].any(axis=1)
    keep = faces[~remove]
    # Find the rim in position space across the original UV splits.
    points, first, ids = np.unique(pos, axis=0, return_inverse=True, return_index=True)
    ids = ids.ravel()
    # Only edges also bordering a removed face belong to the patch.
    removed = ids[faces[remove]]
    edges = {(a,b) for tri in removed for a,b in zip(tri,np.roll(tri,-1))}
    chain = {a:b for tri in ids[keep] for a,b in zip(tri,np.roll(tri,1)) if (a,b) in edges}
    ring = []
    i = min(chain)
    while i in chain:
        ring.append(i)
        i = chain.pop(i)
    assert not chain and i == ring[0] and len(ring) == 20
    border = points[ring]
    # Match the surrounding cloth at the rim. Use intact blue fabric from
    # directly below the chin rather than the grey cavity's texture islands.
    center = np.array([.0085,-.009,.3945])
    patch = center + np.linspace(1,.2,5)[:,None,None]*(border-center)
    patch[1:,:,2] = .395 + .036*patch[1:,:,1] - .16*(patch[1:,:,0]-.0085)**2
    patch = patch.reshape(-1,3)
    normals = np.column_stack((.32*(patch[:,0]-.0085),np.full(len(patch),-.036),np.ones(len(patch))))
    # Match normals on both sides, including any split UV vertices.
    normals[:20] = .55*normals[:20] + .45*attrs['NORMAL'][first[ring]]
    normals /= np.linalg.norm(normals,axis=1)[:,None]
    for i,vertex in enumerate(ring):
        attrs['NORMAL'][ids==vertex] = normals[i]
    tris = []
    for row in range(4):
        for j in range(20):
            a,b = row*20+j,row*20+(j+1)%20
            tris.extend([(a,b,b+20),(a,b+20,a+20)])
    # The contour is slightly concave. Triangulate its inner disk in XY.
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    _,_,caps,origin,_,_ = delaunay_2d_cdt(
        [Vector(v[:2]) for v in patch[-20:]], [], [list(range(20))], 1, 1e-7)
    tris.extend(tuple(80+origin[k][0] for k in face) for face in caps)
    a,b,c = patch[np.array(tris)].transpose(1,0,2)
    assert np.all(np.cross(b-a,c-a)[:,2]>0)

    # A tapered elliptical tube overlaps the new cloth slightly. Each
    # section follows the tangent of the drawn frown, with rounded ends.
    u = np.linspace(-1,1,38)
    line = np.column_stack((.0085+.077*u,.022-.055*u*u,.3955-.003*u*u))
    lateral = np.column_stack((.11*u,np.full_like(u,.077),np.zeros_like(u)))
    lateral /= np.linalg.norm(lateral,axis=1)[:,None]
    angle = np.arange(8)*pi/4
    normal = lateral[:,None,:]*np.cos(angle)[None,:,None]
    normal[:,:,2] = np.sin(angle)
    radius = (.0108-.004*u*u)*np.sqrt(np.clip((1-abs(u))*9,0,1))
    tube = line[:,None,:]+radius[:,None,None]*normal
    mouth = np.vstack((line[0],tube[1:-1].reshape(-1,3),line[-1]))
    n = np.vstack((-np.array([.574,.819,0]),normal[1:-1].reshape(-1,3),[.574,-.819,0]))
    start = len(patch)
    for j in range(8):
        a,b = start+1+j,start+1+(j+1)%8
        tris.extend([(start,b,a),(a+280,b+280,start+289)])
        for row in range(35):
            tris.extend([(a,b,b+8),(a,b+8,a+8)])
            a,b = a+8,b+8

    new = np.vstack((patch,mouth))
    uv = np.column_stack((.096+.41*new[:,1]-.04*new[:,0],.819+.405*new[:,0]+.04*new[:,1]))
    additions = dict(POSITION=new,NORMAL=np.vstack((normals,n)),TEXCOORD_0=uv)
    used, remap = np.unique(keep,return_inverse=True)
    for key, arr in attrs.items():
        attrs[key] = np.vstack((arr[used],additions[key].astype(arr.dtype)))
    for key, arr in masks.items():
        masks[key] = np.concatenate((arr[used],np.full(len(new),key=='Face')))
    tint = np.ones_like(attrs['POSITION'])
    tint[-len(mouth):] = [.038,.018,.023]
    attrs['COLOR_0'] = tint
    result = np.vstack((remap.reshape(-1,3),len(used)+np.asarray(tris))).astype(faces.dtype)
    assert len(result) == len(faces)
    return result
