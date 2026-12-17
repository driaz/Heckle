"""Closed ring surfaces. Units follow the turnaround, with the soles at z=0."""
from math import cos, sin, pi, copysign, sqrt
from random import Random
import bpy
from mathutils import Vector as V
from coat import uv

SCALE = 1.8/670
X, Y, Z = V((1,0,0)), V((0,1,0)), V((0,0,1))


def power(t, exponent):
    return copysign(abs(t)**exponent, t)


def materials(atlases):
    colour, normals = atlases
    result = {}
    for name, rough, metal in [('Coat', .74, 0), ('Leather', .57, 0), ('Glass', .23, 0), ('Hardware', .32, .52)]:
        material = bpy.data.materials.new(name)
        material.use_nodes = True
        tree = material.node_tree
        shader = tree.nodes.get('Principled BSDF')
        shader.inputs['Roughness'].default_value = rough
        shader.inputs['Metallic'].default_value = metal
        image = tree.nodes.new('ShaderNodeTexImage')
        image.image = colour
        tree.links.new(image.outputs['Color'], shader.inputs['Base Color'])
        if name in ('Coat','Leather'):
            fibres = tree.nodes.new('ShaderNodeTexImage')
            fibres.image = normals
            normal = tree.nodes.new('ShaderNodeNormalMap')
            tree.links.new(fibres.outputs['Color'], normal.inputs['Color'])
            tree.links.new(normal.outputs['Normal'], shader.inputs['Normal'])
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
        self.rng = Random(self.name)

    def rings(self, tile, sides, rows, sample, glass=False, fringe=0):
        if tile in ('gold','brass'):
            slot = 'Hardware'
        elif glass or tile == 'nose':
            slot = 'Glass'
        elif self.name.startswith(('Boot.','Glove.')):
            slot = 'Leather'
        else:
            slot = 'Coat'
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

        if fringe:
            self.nap(tile, sample, rows, material, fringe)

    def nap(self, tile, sample, rows, material, count):
        """Three triangles per curved wisp. Follow the surface and its UVs."""
        rng = self.rng
        direction = -1 if tile in ('bib','face') or self.name.startswith('Leg.') else 1
        def at(a,v):
            row = min(rows-2, int(v*(rows-1)))
            return V(sample(a,row)).lerp(V(sample(a,row+1)),v*(rows-1)-row)
        for _ in range(count):
            a = rng.uniform(-pi+.045,pi-.045)
            v = rng.uniform(.07,.93)
            if tile == 'face' and abs(a) < 1.02:
                # Leave the eyelids, muzzle and brow arches unobstructed.
                a += 1.02 if a > 0 else -1.02
            if tile == 'tail':
                v = rng.uniform(.19,.975)
                length = rng.uniform(8,17)*(1.25 if v>.72 else 1)
            elif tile == 'ear':
                length = rng.uniform(5,10)
            elif tile in ('coat','ivory') and self.name.startswith(('Head','Expression')):
                length = rng.uniform(6,13)
                v = rng.uniform(.44,.982)
            else:
                length = rng.uniform(4,9)
            root = at(a,v)
            du = (at(a+.01,v)-at(a-.01,v))*50
            dv = (at(a,v+.005)-at(a,v-.005))*100
            across, along = du.normalized(), dv.normalized()
            normal = across.cross(along).normalized()
            cheek = tile == 'face' and .18<v<.47 and abs(a)<2.67
            if cheek:
                length = rng.uniform(7,15)
            half = min(length*rng.uniform(.095,.21),du.length*.23)
            if half < .18:
                continue
            advance = min(length/max(1,dv.length),.14)*direction
            end = max(.001,min(.999,v+advance))
            bend = across*rng.uniform(-.23,.23)*length
            mid = at(a,v*.42+end*.58) + normal*(length*.115) + bend*.36
            tip = at(a,end)+normal*(length*.22)+bend
            tip += along*(length*direction-(end-v)*dv.length)*.66
            if cheek:
                # Brush away from the muzzle and toward the nape.
                flow = across*(1 if a>0 else -1)-along*.25
                across = flow.cross(normal).normalized()*direction
                mid = root+flow*(length*.6)+normal*1.2
                tip = root+flow*length+normal*3.5+along*rng.uniform(-2,2)
            if tile == 'tail' and v > .71:
                # Trailing guard hairs continue beyond the turn of the tip.
                tip += V((-.44,.81,.38))*((v-.71)*length*1.5)
            base = len(self.vertices)
            width = min(.006,half/(2*pi*max(1,du.length)))
            u = .5+a/(2*pi)
            rows_uv = [(root-normal*.92,v,1),(mid,v*.42+end*.58,.61),(tip,end,0)]
            coords = []
            for p,t,scale in rows_uv:
                for k in ([-scale,scale] if scale else [0]):
                    q = p+across*(k*half)
                    self.vertices.append((q.x*SCALE*self.mirror,q.y*SCALE,q.z*SCALE))
                    n = (normal+across*(k*.16)+along*(.14*direction*(1-scale))).normalized()
                    self.fur_normals[len(self.vertices)-1] = (self.mirror*n.x,n.y,n.z)
                    coords.append(uv(tile,u+k*width,t))
            for tri in [(0,1,3),(0,3,2),(2,3,4)]:
                if direction*self.mirror < 0:
                    tri = tri[::-1]
                self.faces.append(tuple(base+k for k in tri))
                self.indices.append(material)
                for k in tri:
                    self.coords.extend(coords[k])

    def lock(self, tile, controls, width, depth, fringe=64, steps=10):
        """A bent lock with a full belly and a few shallow longitudinal ridges."""
        p,q,r,s = map(V,controls)
        phase = self.rng.uniform(0,2*pi)
        frames = []
        for j in range(steps+1):
            t = j/steps
            c = 1-t
            point = p*c**3 + 3*q*t*c*c + 3*r*t*t*c + s*t**3
            tangent = ((q-p)*c*c + 2*(r-q)*c*t + (s-r)*t*t).normalized()
            x = Y.cross(tangent).normalized()
            y = tangent.cross(x)
            radius = (.53+.65*sin(pi*(t+.06)))*sqrt(max(.001,1-t**2))
            frames.append((point,x*radius*width,y*radius*depth))
        def surface(a,j):
            point,x,y = frames[j]
            lobe = 1+.043*cos(5*a+phase+j*.095)+.024*sin(8*a-phase)
            return point + lobe*(x*sin(a)-y*cos(a))
        self.rings(tile,16,steps+1,surface,fringe=fringe)

    def loft(self, tile, rows, sides=20, origin=(0,0,0), axes=(X,Y,Z), exponent=1, fringe=0):
        """Each row contains height, half-width, depth and optional x/y offsets."""
        x, y, z = axes
        def point(a, j):
            h, w, d, dx, dy = (*rows[j], 0, 0)[:5]
            return V(origin) + z*h + x*(dx + w*power(sin(a),exponent)) + y*(dy-d*power(cos(a),exponent))
        self.rings(tile, sides, len(rows), point, fringe=fringe)

    def oval(self, tile, center, radii, sides=16, steps=9, axes=(X,Y,Z), glass=False):
        x, y, z = (a*r for a,r in zip(axes,radii))
        def point(a, j):
            t = (j/steps-.5)*(pi-.014)
            return V(center) + cos(t)*(x*sin(a)-y*cos(a)) + z*sin(t)
        self.rings(tile, sides, steps+1, point, glass)

    def sweep(self, tile, path, sides=10, guide=Y, fringe=0):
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
        self.rings(tile, sides, len(path), point, fringe=fringe)
