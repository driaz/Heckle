"""Closed ring surfaces. Units follow the turnaround, with the soles at z=0."""
from math import cos, sin, pi, copysign
from random import Random
import bpy
from mathutils import Vector as V
from coat import uv

SCALE = 1.8/670
X, Y, Z = V((1,0,0)), V((0,1,0)), V((0,0,1))


def power(t, exponent):
    return copysign(abs(t)**exponent, t)


def materials(atlas):
    result = {}
    for name, rough, metal in [('Satin', .78, 0), ('Glass', .24, 0), ('Hardware', .32, .52)]:
        material = bpy.data.materials.new(name)
        material.use_nodes = True
        tree = material.node_tree
        shader = tree.nodes.get('Principled BSDF')
        shader.inputs['Roughness'].default_value = rough
        shader.inputs['Metallic'].default_value = metal
        image = tree.nodes.new('ShaderNodeTexImage')
        image.image = atlas
        tree.links.new(image.outputs['Color'], shader.inputs['Base Color'])
        result[name] = material
    return result


def finish(mesh, mats):
    data = bpy.data.meshes.new(mesh.name)
    data.from_pydata(mesh.vertices, [], mesh.faces)
    data.update()
    if data.validate():
        raise ValueError(f'Bad topology in {mesh.name}')
    layer = data.uv_layers.new(name='Coat')
    layer.data.foreach_set('uv', mesh.coords)
    for key in mesh.slots:
        data.materials.append(mats[key])
    data.polygons.foreach_set('material_index', mesh.indices)
    data.polygons.foreach_set('use_smooth', [True]*len(mesh.faces))
    if mesh.fur_normals:
        # Across a lock only a few pixels wide, lighting should follow the
        # coat, not the sharp angle between the sides of the lock.
        normals = [(0,0,0)]*len(mesh.vertices)
        for index, normal in mesh.fur_normals.items():
            normals[index] = normal
        data.normals_split_custom_set_from_vertices(normals)
    obj = bpy.data.objects.new(mesh.name, data)
    bpy.context.collection.objects.link(obj)
    data.calc_loop_triangles()
    return len(data.loop_triangles)


class Part:
    """One eventual rig component, with a separate UV seam per surface."""
    def __init__(self, name, mirror=1):
        self.name = name
        self.mirror = mirror
        self.vertices, self.faces, self.coords = [], [], []
        self.slots, self.indices = [], []
        self.fur_normals = {}

    def rings(self, tile, sides, rows, sample, glass=False):
        slot = 'Hardware' if tile in ('gold','brass') else 'Glass' if glass else 'Satin'
        if slot not in self.slots:
            self.slots.append(slot)
        material = self.slots.index(slot)
        base = len(self.vertices)
        points = [V(sample((i/sides-.5)*2*pi, j)) for j in range(rows) for i in range(sides)]
        # Determine orientation once for each closed shell, before reflecting.
        centre = sum(points[:sides], V())/sides
        normal = (points[0]-centre).cross(points[1]-centre)
        axis = sum(points[sides:2*sides], V())/sides - centre
        reverse = normal.dot(axis)*self.mirror < 0
        self.vertices.extend((x*SCALE*self.mirror, y*SCALE, z*SCALE) for x,y,z in points)

        def face(corners):
            if reverse:
                corners = corners[::-1]
            self.faces.append(tuple(base + j*sides + i%sides for i,j in corners))
            self.indices.append(material)
            for i,j in corners:
                self.coords.extend(uv(tile, i/sides, j/(rows-1)))

        for j in range(rows-1):
            for i in range(sides):
                face([(i,j),(i+1,j),(i+1,j+1),(i,j+1)])
        # Map the flat ends into the end rows without sampling adjacent tiles.
        for j, order in [(0, -1), (rows-1, 1)]:
            ids = range(sides) if order > 0 else reversed(range(sides))
            face([(i,j) for i in ids])

        # A short nap breaks up the silhouette where the coat is longest.
        # Sample the underlying UVs so every tuft follows the painted bands.
        if tile in ('tail', 'bib') or self.name.startswith(('Arm.', 'Leg.')):
            self.nap(tile, sample, rows, material)

    def nap(self, tile, sample, rows, material):
        rng = Random(self.name)
        brush = tile == 'tail'
        direction = -1 if tile == 'bib' or self.name.startswith('Leg.') else 1
        count = 1100 if brush else 340 if tile == 'bib' else 110
        for _ in range(count):
            a = rng.uniform(-pi+.12,pi-.12)
            j = rng.randrange(1,rows-2)
            f = rng.random()
            def at(angle, t):
                return V(sample(angle,j)).lerp(V(sample(angle,j+1)),t)
            root = at(a,f)
            along = (at(a,1)-at(a,0)).normalized()
            across = (at(a+.01,f)-at(a-.01,f)).normalized()
            normal = across.cross(along).normalized()
            length = rng.uniform(8,15) if brush else rng.uniform(5,9)
            half = rng.uniform(.17,.3)*length
            tip = root+along*(length*direction)+normal*length*.21+across*rng.uniform(-2,2)
            points = [root-across*half-normal*1.3, root+normal*.5,
                      root+across*half-normal*1.3, tip]
            base = len(self.vertices)
            self.vertices.extend((p.x*SCALE*self.mirror,p.y*SCALE,p.z*SCALE) for p in points)
            for k in range(4):
                n = (normal+across*((k-1)*.12 if k < 3 else 0)).normalized()
                self.fur_normals[base+k] = (self.mirror*n.x,n.y,n.z)
            u, v = .5+a/(2*pi), (j+f)/(rows-1)
            coords = [(u-.005,v),(u,v),(u+.005,v),(u,v+.024*direction)]
            for tri in [(0,1,3),(1,2,3),(2,0,3),(2,1,0)]:
                if direction*self.mirror < 0:
                    tri = tri[::-1]
                self.faces.append(tuple(base+k for k in tri))
                self.indices.append(material)
                for k in tri:
                    self.coords.extend(uv(tile,*coords[k]))

    def loft(self, tile, rows, sides=20, origin=(0,0,0), axes=(X,Y,Z), exponent=1):
        """Each row contains height, half-width, depth and optional x/y offsets."""
        x, y, z = axes
        def point(a, j):
            h, w, d, dx, dy = (*rows[j], 0, 0)[:5]
            return V(origin) + z*h + x*(dx + w*power(sin(a),exponent)) + y*(dy-d*power(cos(a),exponent))
        self.rings(tile, sides, len(rows), point)

    def oval(self, tile, center, radii, sides=16, steps=9, axes=(X,Y,Z), glass=False):
        x, y, z = (a*r for a,r in zip(axes,radii))
        def point(a, j):
            t = (j/steps-.5)*(pi-.014)
            return V(center) + cos(t)*(x*sin(a)-y*cos(a)) + z*sin(t)
        self.rings(tile, sides, steps+1, point, glass)

    def sweep(self, tile, path, sides=10, guide=Y):
        """Sweep an elliptical profile along a curved spine with a fixed up guide."""
        points = [V(p[:3]) for p in path]
        frames = []
        for j,p in enumerate(points):
            tangent = (points[min(j+1,len(points)-1)] - points[max(0,j-1)]).normalized()
            x = guide.cross(tangent).normalized()
            y = tangent.cross(x)
            frames.append((p,x*path[j][3],y*path[j][-1]))
        def point(a, j):
            p, x, y = frames[j]
            return p + x*sin(a) - y*cos(a)
        self.rings(tile, sides, len(path), point)
