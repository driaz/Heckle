"""Round the spiked shell, then grow skinned, combed locks with fine alpha tips."""
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np


def unit(v):
    return v / np.maximum(1e-8, np.linalg.norm(v, axis=-1, keepdims=True))


def ramp(x):
    t = np.clip(x, 0, 1)
    return t*t*(3-2*t)


def coverage(pos):
    x, y, z = pos.T
    brow = ((abs(x)-.106)/.122)**2 + ((y-.041-.31*(abs(x)-.106))/.099)**2
    cheek = ((abs(x)-.21)/.087)**2 + ((y+.06)/.064)**2
    mouth = (x/.091)**2 + ((y+.059)/.049)**2
    return 1-ramp((1.82-np.minimum(np.minimum(brow,cheek),mouth))/1.02)*ramp((z-.19)/.11)


def round_shell(attrs, body):
    # Collapse the spike relief onto a slightly flattened ball. Keep the
    # original UV islands continuous around the sculpted face.
    p = attrs['POSITION'][body]
    radii = np.array([.444,.433,.448])
    center = np.array([-.008,.013,0])
    radial = unit((p-center)/radii)
    m = coverage(p)[:,None]
    # The imported chin has a single pale folded spike just below the lip.
    m = np.maximum(m, (ramp((-p[:,1]-.104)/.026)*ramp((p[:,2]-.38)/.04))[:,None])
    attrs['POSITION'][body] = p*(1-m) + (center+radial*radii)*m
    attrs['NORMAL'][body] = unit(attrs['NORMAL'][body]*(1-m)+unit(radial/radii)*m)


def feather(folder):
    """An embedded tuft of tapering, slightly curled hairs. UV origin at top."""
    rng = np.random.default_rng(6342)
    size = 256
    v, u = np.mgrid[0:size,0:size]/(size-1)
    rgba = np.ones((size,size,4),np.float32)
    alpha = np.zeros_like(v)
    tint = np.zeros_like(v)
    for _ in range(128):
        start = rng.uniform(-.45,.45)
        end = start*.64 + rng.normal(0,.087)
        reach = min(.99, rng.uniform(.56,1.035)-.28*abs(start))
        t = v/reach
        curve = rng.normal(.125,.042)*np.sin(np.pi*t) + .03*np.sin(7*t)
        x = .5 + start*(1-t) + end*t + curve
        radius = rng.uniform(.004,.014)*(1-.94*t)
        hair = ramp((radius-abs(u-x)) * size + .5)*ramp((1-t)*24)
        alpha = np.maximum(alpha,hair)
        tint = tint*(1-hair)+hair*rng.uniform(.69,1)
    rgba[:,:,:3] *= (.96+.04*v+.35*(tint-.84)*alpha)[:,:,None]
    rgba[:,:,3] = alpha*ramp(v*7)*ramp((1-v)*2.4)*ramp(np.minimum(u,1-u)*20)
    image = bpy.data.images.new('Lilac lock', size, size, alpha=True)
    image.pixels.foreach_set(rgba.ravel())
    image.file_format = 'PNG'
    image.filepath_raw = str(folder/'lock.png')
    image.save()
    bpy.data.images.remove(image)
    return (folder/'lock.png').read_bytes()


def grow(attrs, faces, masks, folder):
    rng = np.random.default_rng(639)
    pos = attrs['POSITION']
    a, b, c = pos[faces].transpose(1,0,2)
    area = np.linalg.norm(np.cross(b-a,c-a), axis=1)
    body = masks['Squash'][faces[:,0]]
    limb = ~(body | masks['Face'][faces[:,0]])
    # Sample by surface area, then anchor each lock to its exact triangle.
    def sample_faces(mask, count):
        prob = area*mask
        return faces[rng.choice(len(faces), count, p=prob/prob.sum())]
    tri = np.concatenate([sample_faces(body, 24700), sample_faces(limb, 6200)])
    bary = rng.dirichlet([1,1,1],len(tri))
    def sample(values):
        return np.einsum('ijk,ij->ik',values[tri],bary)
    p = sample(pos)
    normal = unit(sample(attrs['NORMAL']))
    long = masks['Squash'][tri[:,0]]
    x,y,z = p.T
    mask = np.where(long, coverage(p*.985), 1)
    n = len(p)
    # Fan away from the eyes and part at the crown. At the equator,
    # sweep down over the belly rather than directly out from the ball.
    axis = np.column_stack((x*.9, -.85+1.65*ramp((y-.02)/.24), z*.32-.08))
    # Fringe lies flat against the brow, then flows out over the temples.
    front = long & (z>.24)
    axis[front,0] += x[front]*2.6
    axis[front,1] = np.tanh((y[front]-.022)*13)
    # Comb the nape down from the crown, without an equatorial part.
    back = ramp((.17-z)/.32)
    axis[:,1] = axis[:,1]*(1-back) - back
    axis[:,0] += .22*back*np.sin(14*y+8*x)
    axis[~long] = [0,-1,.15]
    # Neighbouring tufts share a gentle wave, with a few stray fibres.
    wave = np.sin(25*x+12*y-9*z)*np.cos(18*y-14*z)
    axis[:,0] += .32*wave
    axis[:,2] += .22*np.sin(23*y+10*x)
    axis += rng.normal(0,.19,axis.shape)
    side = unit(np.cross(normal,axis))
    flow = unit(np.cross(side,normal))
    lift = rng.uniform(.38,.68,(n,1))
    direction = unit(flow + normal*lift)
    # Roll locks around the shaft so the silhouette stays dense in profile.
    roll = rng.uniform(-.94,.94,(n,1))
    width = side*np.cos(roll)+np.cross(direction,side)*np.sin(roll)
    length = rng.uniform(.078,.131,n)*np.where(long,1,.34)*mask
    length *= .35+.65*ramp((y+.47)/.14)
    span = length[:,None]*width*rng.uniform(.118,.182,(n,1))
    base = p-normal*length[:,None]*.115
    tip = p+direction*length[:,None]
    vertices = np.stack((base-span,base+span,tip+span,tip-span),axis=1)
    keep = (mask>.18) & (vertices[:,:,1].min(1)>-.488)
    keep &= ~long | (coverage(tip)>.56)
    # Avoid side-light seams between cards. Colour varies along the fibre.
    normals = np.stack([normal,normal,unit(normal+.15*flow),unit(normal+.15*flow)],axis=1)
    tint = rng.uniform(.965,1.035,(n,1,1))*np.array([.655,.435,.85])
    tint[~long] *= 1.02
    colors = tint*np.array([.91,.91,1.055,1.055])[None,:,None]
    uv = np.tile([[0,1],[1,1],[1,0],[0,0]],(n,1,1))
    # Mirror some curls so the sweep varies across the coat.
    uv[rng.random(n)<.5,:,0] ^= 1
    data = dict(POSITION=vertices, NORMAL=normals, COLOR_0=colors, TEXCOORD_0=uv)
    data = {k:v[keep].reshape(-1,v.shape[-1]) for k,v in data.items()}
    idx = 4*np.arange(keep.sum())[:,None] + [0,1,2,0,2,3]
    with TemporaryDirectory(dir=folder) as temp:
        image = feather(Path(temp))
    print('Coat', keep.sum(), 'locks,', idx.size//3, 'triangles')
    return data, idx.reshape(-1,3), tri[keep], bary[keep], image


def material(doc, parts, image):
    doc['images'].append(dict(mimeType='image/png', bufferView=len(parts)))
    parts.append(image)
    doc['bufferViews'].append(dict(buffer=0))
    doc['textures'].append(dict(source=len(doc['images'])-1))
    doc['materials'].append(dict(name='Lilac locks', doubleSided=True, alphaMode='MASK',
                                 alphaCutoff=.23, pbrMetallicRoughness=dict(
                                     baseColorTexture=dict(index=len(doc['textures'])-1),
                                     metallicFactor=0, roughnessFactor=1)))
    doc['materials'][0]['normalTexture']['scale'] = .28
