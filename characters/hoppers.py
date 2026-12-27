"""Inspect both sources or build one hop rig. Run through tools/blender.sh."""
import json
from math import radians
from pathlib import Path
import struct
import sys
from tempfile import TemporaryDirectory

import bpy
from mathutils import Quaternion, Vector
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
import dumpling_back
import grumpy_cube
import puff_coat

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'assets/character'
OUT.mkdir(parents=True, exist_ok=True)


# The December 26 Meshy drop has the filenames swapped.
SOURCES = {'angry_dumpling': 'puffball', 'puffball': 'angry_dumpling',
           'angry_dumpling_sa': 'angry_dumpling_sa', 'grumpy_cube': 'Grumpy_Cube'}


def read(name):
    name = SOURCES[name]
    raw = (ROOT/'ref/meshy'/f'{name}.glb').read_bytes()
    size, = struct.unpack_from('<I', raw, 12)
    doc = json.loads(raw[20:20+size])
    parts = [raw[28+size+v['byteOffset']:28+size+v['byteOffset']+v['byteLength']]
             for v in doc['bufferViews']]

    def array(index):
        a = doc['accessors'][index]
        assert not a.get('byteOffset') and 'byteStride' not in doc['bufferViews'][a['bufferView']]
        dtype = {5125: '<u4', 5126: '<f4'}[a['componentType']]
        return np.frombuffer(parts[a['bufferView']], dtype).reshape(a['count'], -1).copy()

    prim, = doc['meshes'][0]['primitives']
    attrs = {k: array(i) for k, i in prim['attributes'].items()}
    faces = array(prim['indices']).reshape(-1, 3)
    return doc, parts, attrs, faces


def inspect(name):
    doc, parts, attrs, faces = read(name)
    pos = attrs['POSITION']
    print(name, 'from', SOURCES[name]+'.glb', len(faces), 'triangles, bounds', pos.min(0), pos.max(0))
    points, index = np.unique(pos, axis=0, return_inverse=True)
    tri = index.reshape(-1)[faces]
    edges = np.concatenate([tri[:, [i, (i+1)%3]] for i in range(3)])
    _, counts = np.unique(np.sort(edges, axis=1), axis=0, return_counts=True)
    print('boundary edges', sum(counts == 1), 'nonmanifold', sum(counts > 2),
          'repeated directed edges', len(edges)-len(np.unique(edges, axis=0)))
    a, b, c = points[tri].transpose(1, 0, 2)
    cross = np.cross(b-a, c-a)
    print('zero area', sum(np.linalg.norm(cross, axis=1) < 1e-10),
          'opposed normals', sum((cross*attrs['NORMAL'][faces].mean(1)).sum(1) < 0))
    groups = connected(pos, faces)
    components = [np.unique(pos[g], axis=0) for g in groups]
    print(len(components), 'components')
    for group in sorted(components, key=len, reverse=True)[:15]:
        print(len(group), group.min(0).round(3), group.max(0).round(3))
    with TemporaryDirectory(dir=OUT) as temp:
        for i, image in enumerate(doc['images']):
            path = Path(temp)/('map.jpg' if not i else 'map.png')
            path.write_bytes(parts[image['bufferView']])
            tex = bpy.data.images.load(str(path), check_existing=False)
            print(image['mimeType'], tuple(tex.size))
            bpy.data.images.remove(tex)


def connected(pos, faces):
    """Find separate pieces across UV splits without welding the actual mesh."""
    points, index = np.unique(pos, axis=0, return_inverse=True)
    index = index.reshape(-1)
    links = [set() for _ in points]
    for a, b, c in index[faces]:
        links[a].update((b, c))
        links[b].update((a, c))
        links[c].update((a, b))
    remaining = set(range(len(points)))
    groups = []
    while remaining:
        todo = {remaining.pop()}
        group = set()
        while todo:
            group.update(todo)
            todo = set.union(*(links[i] for i in todo)) - group
        remaining -= group
        groups.append(np.isin(index, list(group)))
    return sorted(groups, key=np.sum, reverse=True)


def ramp(x):
    t = np.clip(x, 0, 1)
    return t*t*(3-2*t)


def parts_of(pos, faces, character):
    body, *pieces = connected(pos, faces)
    masks = {'Squash': body, 'Face': np.zeros(len(pos), bool)}
    for g in pieces:
        x, y, z = pos[g].mean(0)
        side = 'L' if x > 0 else 'R'
        if y < -.28:
            masks['Foot'+side] = g
        elif abs(x) > .28:
            masks['Arm'+side] = g
        else:
            masks['Face'] |= g
    if character == 'grumpy_cube':
        # The left foot is continuous with the original shell.
        assert 'FootL' not in masks
        masks['FootL'] = np.zeros(len(pos), bool)
    assert len(masks) == 6
    return masks


def weights(pos, masks, names, character):
    x, y, z = pos.T
    # The eye inserts and surrounding skin must undergo the same rigid motion.
    if character == 'grumpy_cube':
        face = ramp((.377-abs(x))/.096)*ramp((.28-abs(y-.045))/.106)*ramp((z-.20)/.12)
    elif character == 'angry_dumpling_sa':
        face = ramp((.332-abs(x))/.118)*ramp((.21-abs(y+.037))/.093)*ramp((z-.155)/.092)
    elif character == 'puffball':
        face = ramp((.405-abs(x))/.112)*ramp((.25-abs(y-.012))/.094)*ramp((z-.14)/.12)
    else:
        face = ramp((.31-abs(x-.034))/.093)*ramp((.196-abs(y-.023))/.084)*ramp((z-.075)/.065)
    paint = np.zeros((len(x), len(names)))
    for name, group in masks.items():
        paint[group, names.index(name)] = 1
    torso = masks['Squash']
    paint[torso, names.index('Face')] = face[torso]
    paint[torso, names.index('Squash')] -= face[torso]
    if character == 'grumpy_cube':
        ankle = grumpy_cube.ankle_weights(pos, torso)
        paint[:, names.index('FootL')] = ankle
        paint[:, names.index('Squash')] -= ankle
    if character == 'angry_dumpling':
        # Only the projecting front branches of the shell are arms.
        arm = ramp((abs(x)-.302)/.084)*ramp((z-.078)/.079)*ramp((.009-y)/.084)
        for sign, side in [(1, 'L'), (-1, 'R')]:
            g = torso & (x*sign > 0)
            paint[g, names.index('Arm'+side)] = arm[g]
            paint[g, names.index('Squash')] -= arm[g]
    assert paint.min() >= -1e-6 and np.allclose(paint.sum(1), 1)
    return paint


def skeleton(character, h):
    # glTF +Y up, +Z forward. Parallel Blender bones point up (+Z), so
    # their pose channels are already expressed in glTF local coordinates.
    shoulder, foot = {
        'angry_dumpling': ((.313, h-.056, .183), (.231, .061, .035)),
        'angry_dumpling_sa': ((.342, h-.121, .277), (.267, .056, .129)),
        'grumpy_cube': ((.378, h-.045, .266), (.222, .061, .05)),
        'puffball': ((.338, h-.034, .25), (.186, .071, .021)),
    }[character]
    joints = {'Root': (None, (0, 0, 0)), 'Body': ('Root', (0, h, 0)),
              'Squash': ('Body', (0, h, 0)), 'Face': ('Body', (0, h, .32))}
    for s, side in [(1,'L'), (-1,'R')]:
        for prefix, parent, (x, y, z) in [('Arm','Body',shoulder), ('Foot','Root',foot)]:
            joints[prefix+side] = (parent, (x*s, y, z))
    return joints


def armature(joints, pos, faces, paint):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 60
    rig = bpy.data.objects.new('Hopper', bpy.data.armatures.new('Hopper'))
    scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    bones = rig.data.edit_bones
    for name, (parent, (x, y, z)) in joints.items():
        b = bones.new(name)
        b.head = (x, -z, y)
        b.tail = (x, -z, y+.06)
        if parent:
            b.parent = bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    mesh = bpy.data.meshes.new('Skin')
    mesh.from_pydata((pos[:, [0,2,1]] * [1,-1,1]).tolist(), [], faces.tolist())
    obj = bpy.data.objects.new('Skin', mesh)
    scene.collection.objects.link(obj)
    obj.modifiers.new('Skin', 'ARMATURE').object = rig
    for i, name in enumerate(joints):
        group = obj.vertex_groups.new(name=name)
        group.add(np.flatnonzero(paint[:,i] == 1).tolist(), 1, 'REPLACE')
        for j in np.flatnonzero((paint[:,i] > 0) & (paint[:,i] < 1)):
            group.add([int(j)], float(paint[j,i]), 'REPLACE')
    return rig


# Takeoff, landing and peak height in multiples of Dumpling's height.
BOUNDS = [(15, 39, .48), (51, 71, .70), (79, 96, .93)]


def animate(rig, joints, character, h, attack=False):
    puff = character == 'puffball'
    short = character == 'angry_dumpling_sa'
    # Frame, vertical scale, arm spread. Flat feet through compression.
    if attack:
        keys = [(0,1,0), (10,.72,20), (15,1.19,-12), (27,.99,12),
                (39,1.10,8), (43,.68,22), (47,1.035,-4), (49,.76,14),
                (51,1.22,-12), (61,.98,16), (71,1.13,7), (75,.64,24),
                (79,1.25,-12), (87,1,20), (96,1.14,8), (100,.62,25),
                (106,1.08,-6), (111,.975,2), (116,1,0)]
    elif puff:
        launch, land, peak = 11, 45, .66
        keys = [(0,1,0), (7,.84,12), (11,1.115,-7), (21,1.025,17),
                (30,.985,24), (40,1.04,10), (45,1.065,1), (50,.854,15),
                (57,1.037,-3), (64,1,0)]
    else:
        launch, land, peak = 14, 30, .204
        keys = [(0,1,0), (10,.805,13), (14,1.09,-6), (22,1,5),
                (28,1.055,10), (30,1.055,7), (33,.764,18), (39,1.029,-2), (48,1,0)]
    if short and not attack:
        # Match world-space lift at equal height, with a livelier mitten swing.
        peak *= h/.358154
    bones = rig.pose.bones
    for frame in range(keys[-1][0]+1):
        (a, sa, aa), (b, sb, ab) = next((u, v) for u, v in zip(keys, keys[1:]) if v[0] >= frame)
        t = ramp((frame-a)/(b-a))
        sy, spread = sa+(sb-sa)*t, aa+(ab-aa)*t
        if short:
            spread *= 1.42
        width = sy**-.5
        if attack:
            launch, land, lift = next((arc for arc in BOUNDS if frame <= arc[1]), BOUNDS[-1])
            peak = lift*h
        phase = np.clip((frame-launch)/(land-launch), 0, 1)
        air = 4*phase*(1-phase)
        bones['Root'].location.y = peak*air
        bones['Body'].location.y = (h-.038)*(sy-1)
        bones['Body'].rotation_quaternion = Quaternion((1,0,0), radians((7 if puff else -5)*air))
        bones['Squash'].scale = (width, sy, width)
        bones['Face'].location.z = (.38 if puff or short else .285)*(width-1)
        for s, side in [(1,'L'), (-1,'R')]:
            arm = bones['Arm'+side]
            x, y, z = joints[arm.name][1]
            arm.location = (x*(width-1), (y-h)*(sy-1), z*(width-1))
            arm.rotation_quaternion = (Quaternion((0,0,1), radians(s*spread)) @
                                       Quaternion((1,0,0), radians(-air*(14 if puff or short else 9))))
            foot = bones['Foot'+side]
            foot.rotation_quaternion = Quaternion((1,0,0), radians(air*(13 if puff else 6)))
            foot.location.y = air*(.036 if puff else .018)
        for bone in bones:
            for prop in ('location','rotation_quaternion','scale'):
                bone.keyframe_insert(prop, frame=frame)
    rig.animation_data.action.name = 'Bounds' if attack else 'Hop'
    return launch, land, keys[-1][0]


def roll_clip(rig, pos, store, airborne=False):
    """Spin around the body center in flight, or roll on the lowest point."""
    root = rig.pose.bones['Root']
    h = float(pos[:,1].max())/2
    frames = 48 if airborne else 72
    scene = bpy.context.scene
    rig.animation_data.action = None
    y,z = pos[:,1],pos[:,2]
    for frame in range(frames+1):
        t = frame/frames
        # Accelerate into four rotations, carrying speed through touchdown.
        angle = 8*np.pi*t*t*(2.35-1.35*t) if airborne else 2*np.pi*frame/frames
        c,s = np.cos(angle),np.sin(angle)
        root.rotation_quaternion = Quaternion((1,0,0),angle)
        lift = h*(1-c)+4.8*h*4*t*(1-t) if airborne else -float((c*y-s*z).min())
        root.location = (0, lift, -h*s)
        for prop in ('rotation_quaternion','location'):
            root.keyframe_insert(prop,frame=frame)
    name = 'Spin' if airborne else 'Roll'
    rig.animation_data.action.name = name
    times = store(np.arange(frames+1)[:,None]/60, 'SCALAR', bounds=True)
    clip = dict(name=name, samplers=[], channels=[])
    locations, rotations = [], []
    for frame in range(frames+1):
        scene.frame_set(frame)
        q = root.rotation_quaternion
        locations.append(list(root.location))
        rotations.append([q.x,q.y,q.z,q.w])
    for path, values in [('translation',locations), ('rotation',rotations)]:
        clip['channels'].append(dict(target=dict(node=1,path=path),sampler=len(clip['samplers'])))
        clip['samplers'].append(dict(input=times,output=store(values,'VEC'+str(len(values[0])))))
    return clip


def export(name, doc, parts, attrs, faces, joints, paint, rig, timing, coat):
    """Write Blender's sampled pose on the original UVs and compressed images."""
    def store(data, kind, component=5126, index=None, bounds=False):
        data = np.asarray(data, dtype={5126:'<f4', 5125:'<u4', 5121:'u1'}[component])
        if index is None:
            index = len(doc['accessors'])
            doc['accessors'].append(dict(bufferView=len(parts)))
            parts.append(None)
            doc['bufferViews'].append(dict(buffer=0))
        accessor = doc['accessors'][index]
        accessor.update(type=kind, count=len(data), componentType=component)
        if bounds or 'min' in accessor:
            accessor.update(min=data.min(0).tolist(), max=data.max(0).tolist())
        parts[accessor['bufferView']] = data.tobytes()
        return index

    prim = doc['meshes'][0]['primitives'][0]
    for k, data in attrs.items():
        prim['attributes'][k] = store(data, 'VEC'+str(data.shape[1]), index=prim['attributes'].get(k))
    store(faces.reshape(-1,1), 'SCALAR', 5125, prim['indices'])
    indices = np.argsort(-paint, axis=1)[:,:4]
    values = np.take_along_axis(paint, indices, axis=1)
    assert np.allclose(values.sum(1), 1)
    prim['attributes'].update(JOINTS_0=store(indices, 'VEC4', 5121),
                              WEIGHTS_0=store(values, 'VEC4'))
    if coat:
        data, triangles, image = coat
        puff_coat.material(doc, parts, image)
        attributes = {k:store(v, 'VEC'+str(v.shape[1]), 5121 if k == 'JOINTS_0' else 5126,
                              bounds=k == 'POSITION') for k,v in data.items()}
        doc['meshes'][0]['primitives'].append(dict(attributes=attributes, material=1,
            indices=store(triangles.reshape(-1,1), 'SCALAR', 5125)))
    nodes = doc['nodes'] = [dict(name=name, mesh=0, skin=0)]
    names = list(joints)
    inverse = []
    for joint, (parent, point) in joints.items():
        offset = Vector(point)
        if parent:
            offset -= Vector(joints[parent][1])
            nodes[1+names.index(parent)].setdefault('children', []).append(len(nodes))
        nodes.append(dict(name=joint, translation=list(offset)))
        mat = np.eye(4)
        mat[:3,3] = -np.array(point)
        inverse.append(mat.T.flatten())
    doc['skins'] = [dict(joints=list(range(1,len(nodes))), skeleton=1,
                         inverseBindMatrices=store(inverse, 'MAT4'))]
    launch, land, end = timing
    doc['scenes'] = [dict(nodes=[0,1], extras=dict(launch=launch/60, land=land/60,
                                                   height=float(np.max(attrs['POSITION'][:,1]))))]
    if name == 'grumpy_cube':
        doc['scenes'][0]['extras'].update(steps=grumpy_cube.STEPS, beat=grumpy_cube.BEAT/60,
                                         stride=grumpy_cube.STRIDE, drop=grumpy_cube.DROP/60)
    doc['animations'] = []
    def sample_action(end):
        clip = dict(name=rig.animation_data.action.name, samplers=[], channels=[])
        doc['animations'].append(clip)
        times = store(np.arange(end+1)[:,None]/60, 'SCALAR', bounds=True)
        tracks = {}
        for frame in range(end+1):
            bpy.context.scene.frame_set(frame)
            for i, bone in enumerate(names, 1):
                loc, q, scale = rig.pose.bones[bone].matrix_basis.decompose()
                loc += Vector(nodes[i]['translation'])
                for path, vector in [('translation', list(loc)), ('rotation', [q.x,q.y,q.z,q.w]),
                                     ('scale', list(scale))]:
                    tracks.setdefault((i,path), []).append(vector)
        for (i, path), data in tracks.items():
            if np.allclose(data, data[0], atol=1e-6):
                continue
            clip['channels'].append(dict(target=dict(node=i, path=path), sampler=len(clip['samplers'])))
            clip['samplers'].append(dict(input=times, output=store(data,'VEC'+str(len(data[0])))))

    sample_action(end)
    if name == 'angry_dumpling_sa':
        rig.animation_data.action = None
        _, _, end = animate(rig, joints, name, doc['scenes'][0]['extras']['height'], attack=True)
        sample_action(end)
        doc['scenes'][0]['extras']['bounds'] = [[a/60,b/60] for a,b,_ in BOUNDS]
    if name == 'puffball':
        assert names[0] == 'Root'
        doc['animations'].append(roll_clip(rig, attrs['POSITION'], store))
        doc['animations'].append(roll_clip(rig, attrs['POSITION'], store, airborne=True))
    binary = bytearray()
    for v, part in zip(doc['bufferViews'], parts):
        v.update(byteOffset=len(binary), byteLength=len(part))
        binary.extend(part)
        binary.extend(bytes(-len(binary)%4))
    doc['buffers'][0]['byteLength'] = len(binary)
    doc['asset']['generator'] = 'Heckle / Blender hoppers'
    meta = json.dumps(doc, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta)%4)
    with (OUT/f'{name}.glb').open('wb') as f:
        f.write(struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(binary), len(meta), b'JSON'))
        f.write(meta)
        f.write(struct.pack('<I4s', len(binary), b'BIN\0'))
        f.write(binary)
    print(name, len(faces), 'triangles', len(doc['animations'][0]['channels']), 'tracks', doc['scenes'])


def build(name):
    doc, parts, attrs, faces = read(name)
    puff = name == 'puffball'
    pos = attrs['POSITION']
    masks = parts_of(pos, faces, name)
    coat = None
    if name == 'grumpy_cube':
        faces = grumpy_cube.frown(attrs, faces, masks)
        pos = attrs['POSITION']
    if name == 'angry_dumpling_sa':
        faces = dumpling_back.patch(attrs, faces, masks)
        pos = attrs['POSITION']
    if puff:
        puff_coat.round_shell(attrs, masks['Squash'])
        locks, triangles, anchor, bary, image = puff_coat.grow(attrs, faces, masks, OUT)
    h = float(-pos[:,1].min())
    joints = skeleton(name, h)
    paint = weights(pos, masks, list(joints), name)
    if puff:
        locks['POSITION'][:,1] += h
        roots = np.einsum('ijk,ij->ik', paint[anchor], bary)
        ids = np.argsort(-roots, axis=1)[:,:4]
        locks['JOINTS_0'] = np.repeat(ids, 4, axis=0)
        locks['WEIGHTS_0'] = np.repeat(np.take_along_axis(roots,ids,axis=1), 4, axis=0)
        coat = (locks, triangles, image)
    pos[:,1] += h
    rig = armature(joints, pos, faces, paint)
    timing = (grumpy_cube.animate(rig, joints, h) if name == 'grumpy_cube'
              else animate(rig, joints, name, h))
    export(name, doc, parts, attrs, faces, joints, paint, rig, timing, coat)


if __name__ == '__main__':
    if sys.argv[-1] == 'inspect-npcs':
        for name in SOURCES:
            inspect(name)
    else:
        build(sys.argv[-1])
