"""Bake the optional coat on the existing Tiny rig via ./tools/blender.sh tiny."""
import bpy
import numpy as np


def ramp(x):
    t = np.clip(x, 0, 1)
    return t*t*(3-2*t)


def coat_mask(points):
    # In bind space the face points along +Z. Leave the dark brows, eyes
    # and frown alone, feathering back into the peach around the cheeks.
    x, y, z = points.T
    eyes = ((abs(x)-.215)/.205)**2 + ((y-1.055)/.166)**2
    mouth = (x/.144)**2 + ((y-.886)/.081)**2
    features = ramp((1.38-np.minimum(eyes, mouth))/.48)*ramp((z-.32)/.11)
    return (1-features)*ramp((y-.016)/.065)


def surface_map(points, uv, faces, size):
    """Interpolate bind positions at texel centers, across every UV island."""
    surface = np.zeros((size, size, 3), np.float32)
    pixels = uv*size-.5
    for tri in faces:
        a, b, c = pixels[tri]
        u, v = b-a, c-a
        det = u[0]*v[1]-u[1]*v[0]
        if abs(det) < 1e-6:
            continue
        x0, y0 = np.maximum(np.ceil(np.minimum(np.minimum(a,b),c)).astype(int), 0)
        x1, y1 = np.minimum(np.floor(np.maximum(np.maximum(a,b),c)).astype(int), size-1)
        if x1 < x0 or y1 < y0:
            continue
        j, i = np.mgrid[y0:y1+1, x0:x1+1]
        s = ((i-a[0])*v[1]-(j-a[1])*v[0])/det
        t = ((j-a[1])*u[0]-(i-a[0])*u[1])/det
        inside = (s >= 0) & (t >= 0) & (s+t <= 1)
        p, q, r = points[tri]
        surface[j[inside], i[inside]] = p + s[inside,None]*(q-p) + t[inside,None]*(r-p)
    return surface


def fibres(points):
    # A continuous 3D field avoids changing direction at UV seams. Short
    # wavy locks down the cheeks, swept sideways through the crest.
    rng = np.random.default_rng(6307)
    field = rng.normal(size=(96,96,96)).astype(np.float32)

    def noise(x, y, z):
        a, b, c = [np.floor(v).astype(int) for v in (x,y,z)]
        f, g, h = ramp(x-a), ramp(y-b), ramp(z-c)
        def layer(k):
            return ((1-g)*((1-f)*field[a%96,b%96,k%96]+f*field[(a+1)%96,b%96,k%96])
                    + g*((1-f)*field[a%96,(b+1)%96,k%96]+f*field[(a+1)%96,(b+1)%96,k%96]))
        return layer(c)*(1-h) + layer(c+1)*h

    x, y, z = points.T
    crest = ramp((y-1.48)/.12)
    u = x + .16*x*(y-1) + crest*(y-1.48)*.84
    u += .022*noise(x*8, y*7, z*8) + .004*noise(x*29,y*28,z*29)
    v = z + .017*noise(z*9, y*8, x*9)
    locks = noise(u*35, y*8, v*35)
    strands = noise(u*92, y*19, v*92)
    fine = noise(u*183, y*37, v*183)
    return np.clip(.3*locks + .8*strands + .54*fine, -1.45, 1.45)


def bake(doc, parts, folder, surface):
    size = len(surface)
    valid = surface[:,:,1] > 0
    points = surface[valid]
    mask = np.zeros_like(surface[:,:,0])
    mask[valid] = coat_mask(points)
    grain = np.zeros_like(mask)
    grain[valid] = fibres(points)
    # Pad chart edges for mipmaps without bleeding across the face mask.
    for _ in range(5):
        for d in ((1,0),(-1,0),(0,1),(0,-1)):
            take = ~valid & np.roll(valid, d, (0,1))
            for layer in (grain, mask):
                layer[take] = np.roll(layer, d, (0,1))[take]
            valid |= take
    m = mask[:,:,None]
    mat = doc['materials'][0]
    pbr = mat['pbrMetallicRoughness']
    for kind, tex in [('color',pbr['baseColorTexture']), ('normal',mat['normalTexture']),
                      ('surface',pbr['metallicRoughnessTexture'])]:
        image = doc['images'][doc['textures'][tex['index']]['source']]
        view = image['bufferView']
        path = folder/(kind + ('-coat.jpg' if kind == 'color' else '-coat.png'))
        path.write_bytes(parts[view])
        texture = bpy.data.images.load(str(path), check_existing=False)
        if kind != 'color':
            texture.colorspace_settings.name = 'Non-Color'
        data = np.empty(size*size*4, dtype=np.float32)
        texture.pixels.foreach_get(data)
        rgb = data.reshape(size,size,4)[::-1,:,:3]
        if kind == 'color':
            # Work in linear light. Keep the cheek blush and original shading.
            peach = rgb * [.98,.96,.95]
            tint = peach * (1 + .10*grain[:,:,None])
            rgb[:] = np.clip(rgb*(1-m) + tint*m, 0, 1)
        elif kind == 'normal':
            dy, dx = np.gradient(grain)
            normal = 2*rgb-1
            normal[:,:,0] -= .13*dx*mask
            normal[:,:,1] -= .13*dy*mask
            normal /= np.maximum(1e-6, np.linalg.norm(normal,axis=2,keepdims=True))
            rgb[:] = normal*.5+.5
        else:
            rgb[:,:,1] += (.88-rgb[:,:,1])*mask
            rgb[:,:,2] *= 1-mask
        texture.pixels.foreach_set(data)
        texture.update()
        if kind == 'color':
            scene = bpy.context.scene
            scene.view_settings.view_transform = 'Standard'
            scene.render.image_settings.file_format = 'JPEG'
            scene.render.image_settings.quality = 97
            texture.save_render(str(path), scene=scene)
        else:
            texture.save()
        parts[view] = path.read_bytes()
        bpy.data.images.remove(texture)


def tufts(attrs, faces):
    """Tapered ridges, with the skin weights of the surface beneath them."""
    rng = np.random.default_rng(633)
    pos, normals = attrs['POSITION'], attrs['NORMAL']
    a, b, c = pos[faces].transpose(1,0,2)
    area = np.linalg.norm(np.cross(b-a,c-a), axis=1)
    centers = (a+b+c)/3
    y = centers[:,1]
    area *= (coat_mask(centers) > .99) * np.where(y>1.50, 1.5, np.where(y<.49, .36, 1.0))
    n = 1200
    tri = faces[rng.choice(len(faces), size=n, p=area/area.sum())]
    weights = rng.dirichlet([1,1,1], n)
    def sample(values):
        return np.einsum('ijk,ij->ik',values[tri],weights)
    def unit(v):
        return v/np.maximum(1e-7,np.linalg.norm(v,axis=1,keepdims=True))
    root, normal = sample(pos), unit(sample(normals))
    x, y, z = root.T
    crest = ramp((y-1.49)/.10)
    direction = np.column_stack((.38*x-.94*crest, -1+1.66*crest, .14*z))
    direction += rng.normal(0,.14,(n,3))
    side = unit(np.cross(normal,direction))
    down = unit(np.cross(side,normal))
    length = rng.uniform(.034,.073,(n,1)) * np.where(y[:,None]<.49,.57,1)
    width = side*length*rng.uniform(.11,.21,(n,1))
    base = root - normal*.004
    tip = root + length*(down + normal*rng.uniform(.14,.29,(n,1)))
    ridge = root + length*(.38*down + .14*normal)
    new_pos = np.stack((base-width,base+width,ridge,tip),axis=1)
    new_norm = np.stack([unit(normal+v) for v in [-.12*side,.12*side,.09*down,.18*down]],axis=1)
    # Pick a tiny patch inside the same UV triangle, never across a seam.
    uv = sample(attrs['TEXCOORD_0'])[:,None,:]
    corners = attrs['TEXCOORD_0'][tri]
    new_uv = np.concatenate((.8*uv+.2*corners[:,:2],uv,.8*uv+.2*corners[:,2:]),axis=1)
    anchor = tri[np.arange(n),weights.argmax(axis=1)]
    extra = dict(POSITION=new_pos, NORMAL=new_norm, TEXCOORD_0=new_uv)
    for key in ('JOINTS_0','WEIGHTS_0'):
        extra[key] = np.repeat(attrs[key][anchor],4,axis=0)
    indices = len(pos) + np.arange(n)[:,None,None]*4 + np.array([[0,2,3],[2,1,3]])
    # Face outward on both halves so the double-sided material lights correctly.
    verts = new_pos.reshape(-1,3)[indices-len(pos)]
    a,b,c = verts.transpose(2,0,1,3)
    flip = (np.cross(b-a,c-a)*normal[:,None]).sum(axis=2)<0
    indices[flip] = indices[flip,::-1]
    for key, values in attrs.items():
        attrs[key] = np.concatenate((values,extra[key].reshape(-1,values.shape[1]))).astype(values.dtype)
    return np.concatenate((faces,indices.reshape(-1,3))).astype(faces.dtype)


def coat(doc, parts, array, folder):
    prim = doc['meshes'][0]['primitives'][0]
    attrs = {key: array(index) for key,index in prim['attributes'].items()}
    faces = array(prim['indices']).reshape(-1,3)
    surface = surface_map(attrs['POSITION'], attrs['TEXCOORD_0'], faces, 1024)
    bake(doc, parts, folder, surface)
    faces = tufts(attrs, faces)
    for key,index in list(prim['attributes'].items()) + [('indices', prim['indices'])]:
        a = doc['accessors'][index]
        values = faces.reshape(-1,1) if key == 'indices' else attrs[key]
        parts[a['bufferView']] = values.tobytes()
        a['count'] = len(values)
        if 'min' in a:
            a.update(min=values.min(axis=0).tolist(), max=values.max(axis=0).tolist())
    doc['materials'][0]['name'] = 'Peach coat'
    print('Fur variant:', len(faces), 'triangles')
