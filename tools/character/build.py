"""Build the static GLB and render the four reference views in one Blender run."""
import json
from math import sin, cos, radians
from pathlib import Path
import struct
import sys
from time import time_ns

import bpy
from mathutils import Vector
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT/'assets'/'character'
SHOTS = ROOT/'shots'
STAMP = time_ns()
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True

from coat import make_atlas
from forms import SCALE, finish, materials
from outfit import outfit
from portrait import head


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUT.mkdir(parents=True, exist_ok=True)
    SHOTS.mkdir(exist_ok=True)
    bpy.context.scene.render.image_settings.quality = 97
    mats = materials(make_atlas(OUT))
    counts = {p.name: finish(p,mats) for p in head()+outfit()}
    print('Triangles by part:', counts, flush=True)
    if sum(counts.values()) > 80000:
        raise ValueError('Triangle budget exceeded')
    path = OUT/'main_char.glb'
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB',
                              export_image_format='AUTO', export_animations=False,
                              export_cameras=False, export_lights=False)
    with path.open('rb') as f:
        size = struct.unpack('<I',f.read(20)[12:16])[0]
        gltf = json.loads(f.read(size))
    primitives = [p for mesh in gltf['meshes'] for p in mesh['primitives']]
    total = sum(gltf['accessors'][p['indices']]['count']//3 for p in primitives)
    assert total <= 80000 and 'skins' not in gltf and 'animations' not in gltf
    assert {i['mimeType'] for i in gltf['images']} == {'image/jpeg','image/png'}
    assert all('bufferView' in i for i in gltf['images'])
    coat = next(m for m in gltf['materials'] if m['name'] == 'Coat')
    assert 'normalTexture' in coat
    print(f'{path}: {total} triangles, {len(primitives)} primitives, '
          f'{path.stat().st_size} bytes', flush=True)


def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


def studio(scene):
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 16
    scene.cycles.max_bounces = 4
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.exposure = -.62
    scene.world = bpy.data.worlds.new('Softbox')
    scene.world.color = (.54,.55,.60)
    for name, pos, watts, size, tint in [
        ('Key', (3,-4,5), 455, 3.2, (1,.88,.72)),
        ('Fill', (-4,-2,3), 270, 3.5, (.78,.88,1)),
        ('Rim', (1,2.4,3.9), 540, 2.4, (1,.82,.60)),
    ]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        lamp = bpy.context.object
        lamp.name = name
        lamp.data.energy = watts
        lamp.data.size = size
        lamp.data.color = tint
        aim(lamp,(0,0,1))
    bpy.ops.mesh.primitive_plane_add(size=20)
    bpy.context.object.is_shadow_catcher = True


def turnaround():
    scene = bpy.context.scene
    studio(scene)
    width, height = 732, 1040
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '16'
    board = np.ones((height, width*4, 4), dtype=np.float32)
    # Offset each aim point across the frame to give the brush room.
    for i,(name, yaw, offset) in enumerate([
        ('front', 0, 0), ('quarter', 33, -49), ('side', 90, -86), ('back', 180, 0)
    ]):
        a = radians(yaw)
        right = Vector((cos(a),-sin(a),0))
        target = Vector((0,0,335))*SCALE+right*(offset*SCALE)
        bpy.ops.object.camera_add(location=target+Vector((-sin(a)*6,-cos(a)*6,.15)))
        camera = bpy.context.object
        camera.name = name
        camera.data.type = 'ORTHO'
        camera.data.ortho_scale = 788*SCALE
        aim(camera,target)
        scene.camera = camera
        frame = SHOTS/f'char-{STAMP}-{name}.png'
        scene.render.filepath = str(frame)
        bpy.ops.render.render(write_still=True)
        image = bpy.data.images.load(str(frame))
        pixels = np.empty(width*height*4, dtype=np.float32)
        image.pixels.foreach_get(pixels)
        pixels = pixels.reshape(height,width,4)
        background = np.array([.71,.70,.69])
        # Blender reads 16-bit PNGs into a linear, premultiplied buffer.
        alpha = pixels[:,:,3:4]
        # Feather only ground shadows at the four frame boundaries.
        margin = np.minimum(np.arange(width), np.arange(width)[::-1])
        fade = np.clip(margin/112, 0, 1)[None,:,None]
        composite = pixels[:,:,:3] + background*(1-alpha)
        fade = np.maximum(fade, np.clip((alpha[:120]-.4)*2,0,1))
        composite[:120] = background+(composite[:120]-background)*fade
        board[:,i*width:(i+1)*width,:3] = composite
        bpy.data.images.remove(image)
    sheet = bpy.data.images.new('Turnaround', width=width*4, height=height, alpha=False, float_buffer=True)
    sheet.pixels.foreach_set(board.ravel())
    sheet.filepath_raw = str(SHOTS/f'char-{STAMP}-turnaround.jpg')
    scene.view_settings.exposure = 0
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = 97
    sheet.save_render(sheet.filepath_raw, scene=scene)
    print('Sheet:', sheet.filepath_raw, flush=True)


build()
turnaround()
