"""./tools/blender.sh tiny — preserve the Meshy mesh, skin and original sample times."""
import json
from pathlib import Path
import runpy
import struct
from tempfile import TemporaryDirectory

import bpy
from mathutils import Matrix, Quaternion, Vector
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
NAME = 'tiny_troublemaker.glb'
OUTPUT = ROOT/'assets/character'/NAME
raw = (ROOT/'ref/meshy'/NAME).read_bytes()
size, = struct.unpack_from('<I', raw, 12)
doc = json.loads(raw[20:20+size])
views = doc['bufferViews']
parts = [bytearray(raw[28+size+v['byteOffset']:28+size+v['byteOffset']+v['byteLength']])
         for v in views]


def array(index):
    a = doc['accessors'][index]
    view = a['bufferView']
    assert 'byteStride' not in views[view] and not a.get('byteOffset')
    dtype = {5121: 'u1', 5123: '<u2', 5126: '<f4'}[a['componentType']]
    return np.frombuffer(parts[view], dtype).reshape(a['count'], -1)


def ground_walk(clip):
    """Close the cycle, then put the lowest skinned vertex on Y=0 at each key."""
    skin, = doc['skins']
    nodes = doc['nodes']
    bones = skin['joints']
    tracks = {}
    for channel in clip['channels']:
        target = channel['target']
        index = clip['samplers'][channel['sampler']]['output']
        values = array(index)
        # Walking already loops. The alternate take travels forward and has
        # a small residual pose difference. Spread that drift over the cycle.
        values -= np.linspace(0, 1, len(values))[:, None] * (values[-1]-values[0])
        if target['path'] == 'rotation':
            values /= np.linalg.norm(values, axis=1)[:, None]
        values[-1] = values[0]
        tracks[target['node'], target['path']] = values

    attrs = doc['meshes'][0]['primitives'][0]['attributes']
    positions = array(attrs['POSITION'])
    points = np.column_stack((positions, np.ones(len(positions))))
    joints = array(attrs['JOINTS_0'])
    weights = array(attrs['WEIGHTS_0'])
    inverse = array(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    world = np.empty_like(inverse)
    hips = tracks[bones[0], 'translation']

    def pose(i, parent):
        def key(path, default):
            if (i, path) in tracks:
                return tracks[i, path][frame]
            return nodes[i].get(path, default)
        x, y, z, w = key('rotation', (0, 0, 0, 1))
        local = Matrix.LocRotScale(Vector(key('translation', (0, 0, 0))),
                                   Quaternion((w, x, y, z)), Vector(key('scale', (1, 1, 1))))
        transform = parent @ local
        world[bones.index(i)] = transform
        for child in nodes[i].get('children', []):
            pose(child, transform)

    for frame in range(len(hips)):
        pose(bones[0], Matrix.Identity(4))
        rows = (world @ inverse)[:, 1, :]
        heights = np.einsum('vij,vj,vi->v', rows[joints], points, weights)
        hips[frame, 1] -= heights.min()
    for sampler in clip['samplers']:
        a = doc['accessors'][sampler['output']]
        values = array(sampler['output'])
        a.update(min=values.min(axis=0).tolist(), max=values.max(axis=0).tolist())


def dive_clip():
    """Pose the existing skin in Blender's mathutils, in glTF's Y-up space."""
    walk = next(c for c in doc['animations'] if c['name'] == 'Walking')
    rest = {}
    for ch in walk['channels']:
        key = ch['target']
        rest[key['node'], key['path']] = array(walk['samplers'][ch['sampler']]['output'])[2].copy()

    # Take the planted pose as the reference for world-axis rotations.
    bones = doc['skins'][0]['joints']
    parent = {child: i for i in bones for child in doc['nodes'][i].get('children', [])}
    bases = {None: Quaternion()}
    for i in bones:
        x, y, z, w = rest.get((i, 'rotation'), doc['nodes'][i].get('rotation', (0, 0, 0, 1)))
        bases[i] = bases[parent.get(i)] @ Quaternion((w, x, y, z))

    # 60 Hz. Load, push off, pitch forward, skid, then get up again.
    # Frame, body pitch, head counter-pitch, arm spread, thigh, knee.
    keys = [(0, 0, 0, 0, 0, 0), (5, 0, 0, 0, 0, 0),
            (10, 17, -10, 22, -56, 72), (12, 20, -9, 36, -30, 22),
            (21, 66, -19, 109, 8, 32), (30, 92, -31, 98, 3, 42),
            (34, 94, -36, 91, 0, 25), (58, 88, -36, 80, 0, 8),
            (63, 87, -35, 76, 0, 6), (74, 25, -19, 40, -61, 73),
            (79, -4, 2, 9, 4, 0), (83, 0, 0, 0, 0, 0)]
    frames = np.arange(keys[-1][0]+1)
    tracks = {k: np.tile(v, (len(frames), 1)) for k, v in rest.items()}
    for frame in frames:
        a, b = next((a, b) for a, b in zip(keys, keys[1:]) if a[0] <= frame <= b[0])
        t = (frame-a[0])/(b[0]-a[0])
        pitch, head, arms, thigh, knee = np.radians(np.array(a[1:]) +
            (np.array(b[1:])-a[1:])*t*t*(3-2*t))
        for i in bones:
            name = doc['nodes'][i]['name'].split(':')[-1]
            angle = {'Hips': pitch, 'Neck': head, 'LeftUpLeg': thigh, 'RightUpLeg': thigh,
                     'LeftLeg': knee, 'RightLeg': knee}.get(name)
            if name in ('LeftArm', 'RightArm'):
                delta = Quaternion((0, 0, 1), arms if name == 'LeftArm' else -arms)
            elif angle is not None:
                delta = Quaternion((1, 0, 0), angle)
            else:
                continue
            q = bases[parent.get(i)].inverted() @ delta @ bases[i]
            tracks[i, 'rotation'][frame] = (q.x, q.y, q.z, q.w)

    def store(values, kind):
        values = values.astype('<f4')
        index = len(doc['accessors'])
        doc['accessors'].append(dict(bufferView=len(views), count=len(values), type=kind,
                                     componentType=5126, min=values.min(axis=0).tolist(),
                                     max=values.max(axis=0).tolist()))
        views.append(dict(buffer=0))
        parts.append(bytearray(values.tobytes()))
        return index

    clip = dict(name='Dive', channels=[], samplers=[])
    times = store(frames[:, None]/60, 'SCALAR')
    for (i, path), values in tracks.items():
        out = store(values, 'VEC'+str(values.shape[1]))
        clip['channels'].append(dict(sampler=len(clip['samplers']), target=dict(node=i, path=path)))
        clip['samplers'].append(dict(input=times, output=out))
        if i == bones[0] and path == 'translation':
            hips = out
    # Ground each pose on the actual skin before lifting it through the arc.
    ground_walk(clip)
    t = np.clip((frames-12)/18, 0, 1)
    positions = array(hips)
    positions[:, 1] += .64*4*t*(1-t)
    doc['accessors'][hips].update(max=positions.max(axis=0).tolist())
    doc['animations'].append(clip)


def resize_images(folder):
    for image in doc['images']:
        view = image['bufferView']
        color = image['mimeType'] == 'image/jpeg'
        path = folder/('color.jpg' if color else 'data.png')
        path.write_bytes(parts[view])
        texture = bpy.data.images.load(str(path), check_existing=False)
        if not color:
            texture.colorspace_settings.name = 'Non-Color'
        assert tuple(texture.size) == (2048, 2048)
        texture.scale(1024, 1024)
        texture.save()
        parts[view] = path.read_bytes()
        bpy.data.images.remove(texture)


def save(path):
    data = bytearray()
    for view, part in zip(views, parts):
        view.update(byteOffset=len(data), byteLength=len(part))
        data.extend(part)
        data.extend(bytes(-len(data) % 4))
    doc['buffers'][0]['byteLength'] = len(data)
    meta = json.dumps(doc, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    with path.open('wb') as f:
        f.write(struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(data), len(meta), b'JSON'))
        f.write(meta)
        f.write(struct.pack('<I4s', len(data), b'BIN\0'))
        f.write(data)
    print('Wrote', path, path.stat().st_size, 'bytes')


OUTPUT.parent.mkdir(parents=True, exist_ok=True)
for animation in doc['animations']:
    if animation['name'] in ('Walking', 'walking_2'):
        ground_walk(animation)
dive_clip()
with TemporaryDirectory(dir=OUTPUT.parent) as temp:
    resize_images(Path(temp))
    save(OUTPUT)
    fur = runpy.run_path(str(ROOT/'characters/tiny_fur.py'))
    fur['coat'](doc, parts, array, Path(temp))
    save(OUTPUT.with_name('tiny_troublemaker_fur.glb'))
