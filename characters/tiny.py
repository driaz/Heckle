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
with TemporaryDirectory(dir=OUTPUT.parent) as temp:
    resize_images(Path(temp))
    # The original is the tracked baseline. Build it only if absent.
    if not OUTPUT.exists():
        save(OUTPUT)
    fur = runpy.run_path(str(ROOT/'characters/tiny_fur.py'))
    fur['coat'](doc, parts, array, Path(temp))
    save(OUTPUT.with_name('tiny_troublemaker_fur.glb'))
