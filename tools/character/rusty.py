"""./tools/blender.sh rusty — repair the original Meshy rig in one headless pass."""

import json
from math import cos, sin, tau, exp, radians, degrees
from pathlib import Path
import struct
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector
from mathutils.kdtree import KDTree
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCE = ROOT/'ref/meshy/Meshy_AI_Rusty_Trailtail_20261217_animate.glb'
OUTPUT = ROOT/'assets/character/rusty.glb'
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True

from rusty_weights import GUIDE, HEAD, HIPS, TAIL, paint, ramp

# glTF Y-up to Blender Z-up. The source has one mesh in armature space.
TO_BLENDER = Matrix(((1,0,0,0), (0,0,-1,0), (0,1,0,0), (0,0,0,1)))


class RustyGLB:
    """Patch only skin and motion data. Avoid re-encoding the material images,
    re-splitting vertices at seams or resampling the original Mixamo tracks.
    """
    def __init__(self):
        raw = SOURCE.read_bytes()
        size = struct.unpack_from('<I', raw, 12)[0]
        self.doc = json.loads(raw[20:20+size])
        self.data = bytearray(raw[28+size:])
        self.skin, = self.doc['skins']
        self.nodes = self.doc['nodes']
        self.names = [self.nodes[i]['name'] for i in self.skin['joints']]
        self.hips = self.skin['joints'][self.names.index(HIPS)]
        self.primitive, = self.doc['meshes'][0]['primitives']
        self.attrs = self.primitive['attributes']
        assert len(self.names) == 56 and len(self.data) == self.doc['buffers'][0]['byteLength']

    def array(self, index):
        a = self.doc['accessors'][index]
        v = self.doc['bufferViews'][a['bufferView']]
        assert 'byteStride' not in v and not a.get('byteOffset')
        dtype = {5121: 'u1', 5123: '<u2', 5126: '<f4'}[a['componentType']]
        return np.frombuffer(self.data, dtype, count=v['byteLength']//np.dtype(dtype).itemsize,
                             offset=v['byteOffset']).reshape(a['count'], -1).copy()

    def replace(self, index, array):
        a = self.doc['accessors'][index]
        v = self.doc['bufferViews'][a['bufferView']]
        start = v['byteOffset']
        assert array.nbytes == v['byteLength']
        self.data[start:start+array.nbytes] = array.tobytes()
        if 'max' in a:
            a.update(min=array.min(axis=0).tolist(), max=array.max(axis=0).tolist())

    def append(self, array, kind):
        data = np.asarray(array, dtype='<f4')
        views, accessors = self.doc['bufferViews'], self.doc['accessors']
        assert len(self.data) % 4 == 0
        views.append(dict(buffer=0, byteOffset=len(self.data), byteLength=data.nbytes))
        self.data.extend(data.tobytes())
        accessors.append(dict(bufferView=len(views)-1, componentType=5126,
                              count=len(data), type=kind))
        return len(accessors)-1

    def save(self):
        self.doc['buffers'][0]['byteLength'] = len(self.data)
        meta = json.dumps(self.doc, separators=(',', ':')).encode()
        meta += b' ' * (-len(meta) % 4)
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        with OUTPUT.open('wb') as f:
            f.write(struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(self.data), len(meta), b'JSON'))
            f.write(meta)
            f.write(struct.pack('<I4s', len(self.data), b'BIN\0'))
            f.write(self.data)


def xyzw(q):
    return [q.x, q.y, q.z, q.w]


def add_tail(glb, rig):
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bones = rig.data.edit_bones
    parent = bones[HIPS]
    for name, start, end in zip(TAIL, GUIDE, GUIDE[1:]):
        bone = bones.new(name)
        bone.head = TO_BLENDER @ Vector(start)
        bone.tail = TO_BLENDER @ Vector(end)
        bone.parent = parent
        bone.use_connect = parent.name != HIPS
        parent = bone
    bpy.ops.object.mode_set(mode='OBJECT')

    inverse = glb.array(glb.skin['inverseBindMatrices']).tolist()
    parent_id = glb.hips
    parent_bind = Matrix.Translation(Vector(glb.nodes[parent_id]['translation']))
    binds = []
    for name in TAIL:
        bind = TO_BLENDER.transposed() @ rig.data.bones[name].matrix_local
        local = parent_bind.inverted() @ bind
        node_id = len(glb.nodes)
        glb.nodes[parent_id].setdefault('children', []).append(node_id)
        glb.nodes.append(dict(name=name, translation=list(local.translation),
                              rotation=xyzw(local.to_quaternion())))
        glb.names.append(name)
        glb.skin['joints'].append(node_id)
        inverse.append(np.asarray(bind.inverted()).T.ravel().tolist())
        binds.append(bind.to_quaternion())
        parent_id, parent_bind = node_id, bind
    glb.skin['inverseBindMatrices'] = glb.append(inverse, 'MAT4')
    return binds


def repaint(glb, mesh):
    positions = glb.array(glb.attrs['POSITION'])
    points = list(map(tuple, positions.tolist()))
    triangles = glb.array(glb.primitive['indices']).reshape(-1, 3)
    joints = glb.array(glb.attrs['JOINTS_0'])
    weights = glb.array(glb.attrs['WEIGHTS_0'])
    original = {p: {glb.names[j]: float(w) for j, w in zip(js, ws) if w > 0}
                for p, js, ws in zip(points, joints, weights)}
    painted = paint(points, triangles, original)

    # Blender can reorder vertices. Match in rest space, including every
    # copy of a position split by the source UV and tangent seams.
    mesh.vertex_groups.clear()
    groups = {name: mesh.vertex_groups.new(name=name) for name in glb.names}
    tree = KDTree(len(points))
    for i, p in enumerate(points):
        tree.insert(p, i)
    tree.balance()
    lookup = {}
    for v in mesh.data.vertices:
        _, index, distance = tree.find((v.co.x, v.co.z, -v.co.y))
        assert distance < 1e-6
        p = points[index]
        lookup[p] = v.index
        for name, w in painted[p].items():
            if w > 0:
                groups[name].add([v.index], w, 'REPLACE')
    joints.fill(0)
    weights.fill(0)
    for i, p in enumerate(points):
        for k, group in enumerate(mesh.data.vertices[lookup[p]].groups):
            joints[i,k], weights[i,k] = group.group, group.weight
    assert np.allclose(weights.sum(axis=1), 1) and weights.min() >= 0
    assert all(np.any(joints == glb.names.index(name)) for name in TAIL+[HEAD])
    glb.replace(glb.attrs['JOINTS_0'], joints)
    glb.replace(glb.attrs['WEIGHTS_0'], weights)
    return positions, joints, weights


def quaternion(xyzw_values):
    x, y, z, w = xyzw_values
    return Quaternion((w, x, y, z))


def fit_limbs(glb, clip, tracks):
    """Bake clearance limits at the supplied sample times. The stock motion
    assumes a smaller head, narrower shoes and no tail behind the knees.
    """
    nodes = {n['name']: i for i, n in enumerate(glb.nodes)}
    parents = {c: i for i, node in enumerate(glb.nodes) for c in node.get('children', [])}
    count = len(tracks[glb.hips, 'rotation'])
    changed = set()

    def constrain(node, q):
        tracks[node, 'rotation'][frame] = xyzw(q.normalized())
        changed.add((node, 'rotation'))

    def rotation(node):
        return quaternion(tracks[node, 'rotation'][frame])

    def world_rotation(node):
        local = rotation(node)
        return local if node == glb.hips else world_rotation(parents[node]) @ local

    for side, sign in [('Left', 1), ('Right', -1)]:
        prefix = 'mixamorig:' + side
        arm, elbow, hand, thigh, knee = [nodes[prefix+part] for part in
                                       ('Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg')]
        rest = quaternion(glb.nodes[knee]['rotation'])
        for frame in range(count):
            # Open the stance at the hips. Only the airborne tuck needs
            # more room in the jump. Ease the knee bend on each backswing.
            if clip == 'Running':
                spread = 5
                centre, width, strength = (16.3, 3.7, .235) if sign > 0 else (6.3, 3.4, .36)
                distance = abs(frame-centre)
                distance = min(distance, count-1-distance)
                flex = rotation(knee)
                angle = degrees(2*np.arccos(min(1, abs(flex.dot(rest)))))
                limit = strength * exp(-(distance/width)**2) * np.clip((angle-38)/72, 0, 1)
                constrain(knee, flex.slerp(rest, float(limit)))
            elif clip == 'Walking':
                spread = 8
            elif clip == 'Regular_Jump':
                spread = 18*exp(-((frame-25)/7)**2)
            else:
                spread = 0
            if spread:
                constrain(thigh, Quaternion((0,0,1), radians(sign*spread)) @ rotation(thigh))

            # Swing in the plane between the shoulder-to-wrist direction
            # and the clearance target. Leave forearm and hand keys intact.
            parent = world_rotation(parents[arm])
            wrist = Vector(tracks[elbow, 'translation'][frame])
            wrist += rotation(elbow) @ Vector(tracks[hand, 'translation'][frame])
            wrist = parent @ rotation(arm) @ wrist
            if clip in ('Running', 'Walking'):
                correction = Quaternion(wrist.cross(Vector((sign,0,0))), radians(20))
                if clip == 'Running':
                    correction = Quaternion((1,0,0), radians(4)) @ correction
            elif clip == 'Regular_Jump':
                angle = 29*exp(-((frame-17)/4)**2)
                correction = Quaternion(wrist.cross(Vector((sign,-.4,0))), radians(angle))
            else:
                # Two gestures in Idle_03, first the overhead stretch,
                # then the left hand moving across the chest.
                reach = ramp(wrist.y, -.16, .10)
                if frame < 60:
                    reach *= ramp(frame, 1, 9)*(1-ramp(frame, 52, 60))
                    reach *= 1-ramp(sign*wrist.x, .09, .30)
                    angle = (58 if sign > 0 else 46)*reach
                    correction = Quaternion(wrist.cross(Vector((sign,-.3,0))), radians(angle))
                elif sign > 0:
                    reach *= ramp(frame, 60, 66)*(1-ramp(frame, 116, 127))
                    correction = Quaternion((.62,0,.78), radians(30*reach))
                else:
                    continue
            constrain(arm, parent.inverted() @ correction @ parent @ rotation(arm))
    return changed


def ground_clip(glb, tracks, skin):
    # Evaluate boot skinning directly at the clip's original sample times.
    # Correct only pelvis Y. Keep the airborne part of the jump and stride.
    positions, joints, weights = skin
    boots = positions[:,1] < .425
    points = np.column_stack((positions[boots], np.ones(boots.sum())))
    inverse = glb.array(glb.skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    parents = {c: i for i, node in enumerate(glb.nodes) for c in node.get('children', [])}
    root = tracks[glb.hips, 'translation']
    # The boot's arc can cross the floor between otherwise valid keys.
    subdivisions = 4
    heights = np.zeros(((len(root)-1)*subdivisions, len(points)))
    matrices = {}

    def world(node):
        if node not in matrices:
            local = []
            offsets = list(map(Vector, tracks[node,'translation']))
            turns = list(map(quaternion, tracks[node,'rotation']))
            for i in range(len(root)-1):
                for j in range(subdivisions):
                    t = j/subdivisions
                    m = turns[i].slerp(turns[i+1], t).to_matrix().to_4x4()
                    m.translation = offsets[i].lerp(offsets[i+1], t)
                    local.append(np.array(m))
            matrices[node] = np.array(local) if node == glb.hips else world(parents[node]) @ local
        return matrices[node]

    for index in np.unique(joints[boots]):
        influence = np.where(joints[boots] == index, weights[boots], 0).sum(axis=1)
        if influence.any():
            transform = world(glb.skin['joints'][index]) @ inverse[index]
            heights += (transform[:,1,:] @ points.T) * influence
    clearance = heights.min(axis=1)
    # Smooth the correction over neighbouring samples, anticipating each
    # footfall. Use the same lift at both ends of a cyclic track.
    lift = np.maximum(0, .0015-clearance[::subdivisions])
    support = np.maximum(lift, np.maximum(np.roll(lift,1), np.roll(lift,-1))*.60)
    lift = np.maximum(lift, (np.roll(support,1)+2*support+np.roll(support,-1))/4)
    t = np.arange(subdivisions)/subdivisions
    between = lift[:,None]*(1-t) + np.roll(lift,-1)[:,None]*t
    deficit = np.maximum(0, .0015-clearance.reshape(between.shape)-between).max(axis=1)
    lift += np.maximum(deficit, np.roll(deficit,1))
    root[:,1] += np.append(lift, lift[0])
    return lift.max()


def tail_pose(clip, phase, i, hip):
    # In bind-space axes, sweep away from the returning right glove.
    # Stagger pitch and yaw down the brush so the tip follows the root.
    wave = tau*phase - .55*i
    if clip == 'Running':
        swing = -.25 + .19*cos(tau*phase-.55)
        pitch, yaw = .040*sin(2*wave-.6), .035*sin(wave)
    elif clip == 'Walking':
        swing = -.21 + .16*cos(tau*phase-1.20)
        pitch, yaw = .022*sin(2*wave), .031*sin(wave)
    elif clip == 'Idle_03':
        swing = -.12
        pitch, yaw = .027*sin(2*wave+.7), .054*sin(wave)
    else:  # Regular_Jump
        swing = -.20
        pitch, yaw = -.064*sin(wave-1.3), .042*sin(wave)
    # Limit the effect of deep crouches and pelvis twist on the long brush.
    share = (.42, .34, .20, .04, 0, 0)[i]
    counter = Quaternion().slerp(hip.inverted(), share*.55)
    # Lift over the heels in the run. Lower the brush clear of the glove
    # and ears as Rusty leans back during the idle stretch.
    clearance = 0
    if clip == 'Running':
        clearance = (.18, .08, -.14, -.10, 0, 0)[i]
    elif clip == 'Idle_03':
        clearance = (-.12, -.09, 0, 0, 0, 0)[i]
    bend = Quaternion((.74,0,-.67), clearance)
    return counter @ Quaternion((0,1,0), swing*share+yaw) @ Quaternion((1,0,0), pitch) @ bend


def animate(glb, rig, binds, skin):
    for clip in glb.doc['animations']:
        samplers = clip['samplers']
        clock, = {s['input'] for s in samplers}
        outputs = {(c['target']['node'], c['target']['path']): samplers[c['sampler']]['output']
                   for c in clip['channels']}
        tracks = {key: glb.array(index) for key, index in outputs.items()}
        for key in fit_limbs(glb, clip['name'], tracks):
            glb.replace(outputs[key], tracks[key])
        lift = ground_clip(glb, tracks, skin)
        glb.replace(outputs[glb.hips, 'translation'], tracks[glb.hips, 'translation'])
        hips = tracks[glb.hips, 'rotation']
        for i, name in enumerate(TAIL):
            node = glb.skin['joints'][glb.names.index(name)]
            bone = rig.pose.bones[name]
            bone.rotation_mode = 'QUATERNION'
            rest = Quaternion((1,0,0,0)) if i == 0 else binds[i-1]
            samples = []
            for frame, (x,y,z,w) in enumerate(hips):
                delta = tail_pose(clip['name'], frame/(len(hips)-1), i, Quaternion((w,x,y,z)))
                bone.rotation_quaternion = binds[i].inverted() @ delta @ binds[i]
                local = rest.inverted() @ binds[i] @ bone.rotation_quaternion
                samples.append(xyzw(local.normalized()))
            clip['channels'].append(dict(sampler=len(samplers), target=dict(node=node, path='rotation')))
            samplers.append(dict(input=clock, interpolation='LINEAR', output=glb.append(samples, 'VEC4')))
        print(f"{clip['name']}: {len(hips)} samples, max sole lift {lift:.4f}", flush=True)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(SOURCE), merge_vertices=False)
    rig, = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE']
    # The importer may also create mesh objects for bone display shapes.
    mesh = max((o for o in bpy.context.scene.objects if o.type == 'MESH'),
               key=lambda o: len(o.data.vertices))
    glb = RustyGLB()
    assert set(glb.names) <= set(rig.data.bones.keys())
    binds = add_tail(glb, rig)
    skin = repaint(glb, mesh)
    animate(glb, rig, binds, skin)
    glb.save()
    print(f'{OUTPUT}: {len(glb.names)} bones, {OUTPUT.stat().st_size} bytes', flush=True)


build()
