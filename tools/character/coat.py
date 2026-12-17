"""Paint a single sRGB atlas from the same ring coordinates as the meshes."""
from math import pi
import bpy
import numpy as np

SIZE = 2048
# Tiles include a gutter for filtering. Coordinates start at the lower left.
TILES = {
    'face': (0, 0, 1344, 512), 'ear': (1344, 0, 704, 512),
    'tail': (0, 512, 1024, 1024), 'bib': (1024, 512, 1024, 608),
    'scarf': (1024, 1120, 1024, 416), 'coat': (0, 1536, 512, 512),
    'ivory': (512, 1536, 384, 512), 'iris': (896, 1536, 384, 512),
    'cuff': (1280, 1536, 768, 192), 'boot': (1280, 1728, 768, 192),
}
SWATCHES = {
    'glove': '704236', 'sole': 'e6bf8c', 'vanilla': 'ffe4bb', 'tread': '74442a',
    'welt': '93372a', 'red': 'c03928', 'knot': 'ac2c20', 'lip': '703619',
    'brow': '51291e', 'liner': '301a18', 'white': 'fffaf0', 'nose': '44231c',
    'gold': 'ffb326', 'brass': 'b85c16', 'glint': 'ffffff', 'thread': 'ffd196',
    'leather': '563228', 'black': '190e0c', 'toast': 'da6818', 'rust': 'a93621',
}
for i, name in enumerate(SWATCHES):
    TILES[name] = (1280 + 76*(i % 10), 1920 + 64*(i // 10), 76, 64)


def uv(tile, u, v):
    x, y, w, h = TILES[tile]
    return ((x+6+u*(w-12))/SIZE, (y+6+v*(h-12))/SIZE)


def mix(a, b, t):
    return a + (b-a)*np.clip(t, 0, 1)[..., None]


def rgb(value):
    return np.array(list(bytes.fromhex(value)), dtype=np.float32)


def edge(t, blur=.015):
    return np.clip(.5+t/blur, 0, 1)


def field(rng, u, v, w, h):
    """Continuous random field that wraps around the UV seam."""
    grid = rng.standard_normal((h, w), dtype=np.float32)
    x, y = u*w, v*h
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    a, b = x-i, y-j
    def row(n):
        return (1-a)*grid[n % h, i % w] + a*grid[n % h, (i+1) % w]
    return row(j)*(1-b) + row(j+1)*b


def paint(name, u, v, rng):
    w, h = TILES[name][2:]
    angle = (u-.5)*2*pi
    front = np.cos(angle)
    grain = rng.normal(size=u.shape)
    if name in SWATCHES:
        strength = 3 if name in ('glove', 'leather', 'red', 'rust') else 1
        return rgb(SWATCHES[name]) + (grain*strength)[..., None]
    if name == 'iris':
        # v measures radius, u travels around the limbus.
        light = np.cos(angle)*.5+.5
        col = mix(rgb('14301f'), rgb('aee435'), light**1.7)
        rays = field(rng, u, v, 145, 3)*18 + grain*2
        col += rays[..., None]
        col = mix(col, rgb('102012'), edge(v-.89, .09))
        return mix(col, rgb('0e100c'), edge(.606-v, .035))
    if name in ('cuff', 'boot'):
        col = rgb('694033' if name == 'cuff' else 'be422e') + (grain*6)[..., None]
        t = np.minimum(v, 1-v)
        col *= (.74+.26*edge(t-.08,.15))[..., None]
        dash = np.cos(2*pi*u*42)
        seam = edge(.009-abs(t-.158),.009)*edge(dash+.43,.12)
        return mix(col, rgb('edb578'), seam*.62)
    if name == 'scarf':
        fold = 1 + .052*np.cos(v*15 + front*3) + .023*np.cos(v*26 + angle*2)
        col = rgb('cd3625')*fold[..., None] + (grain*4)[..., None]
        # Three pairs of lobes meet along the negative-space vein.
        x = abs(angle)*58
        y = (v-.21)*77
        stem = (x < 1.15) & (y > -3) & (y < 11)
        tip = (y > 23) & (y < 49) & (x < (49-y)*.71) & (x < (y-23)*1.08)
        side = (x < 17.5) & (y < 22+x*.72) & (y > 4+.43*x+.035*x*x)
        cut = (x < .94) | ((x < 12) & ((abs(y-13-x*.76) < 1.25) |
                                        (abs(y-23-x*.73) < 1.1)))
        return mix(col, rgb('fff3df'), stem | ((tip | side) & ~cut))

    # Brush the grain along each form. Longer clumps perturb both the fine
    # strokes and the boundaries of the coat markings.
    flow = .006*np.sin(angle*7+v*5) + .003*field(rng,u,v,32,6)
    if name == 'face':
        flow += .042*np.sin(angle*2)*np.exp(-((v-.28)/.35)**2)
    a = u + flow
    locks = field(rng, a, v, w//6, h//27)
    hairs = field(rng, a+.002*locks, v, w//2, h//15)
    flecks = field(rng, a, v, w, h//8)
    texture = locks*6 + hairs*14 + flecks*9 + grain*3
    fringe = hairs*.010 + locks*.012 + flecks*.004
    orange, cream, brown = rgb('f38a1c'), rgb('ffe3b2'), rgb('69311c')
    col = mix(rgb('db6411'), orange, .45+v*.62+locks*.05)
    if name == 'face':
        # The axial profile matches head() from chin to crown.
        x = abs(np.sin(angle))*np.interp(v, np.linspace(0,1,13),
            [3,45,77,97,106,101,97,94,87,75,57,32,2])
        z = np.interp(v, np.linspace(0,1,13),
            [434,438,448,462,483,502,523,544,567,587,601,610,613])
        mask = ((x-48)/34)**2 + ((z-519+.48*(x-47))/30)**2
        brow = ((x-47)/34)**2 + ((z-542+.12*(x-47))/30)**2
        snout = (x/19)**2 + ((z-492)/22)**2
        col = mix(col, brown, edge(1-mask+fringe*4,.18)*edge(front-.1))
        col = mix(col, cream, edge(1-brow+fringe*3,.18)*edge(front-.1))
        col = mix(col, brown, edge(1-snout+fringe*6,.28)*edge(front-.2))
        line = 488 + .16*x + fringe*75 - 65*np.maximum(.48-front, 0)
        col = mix(col, cream, edge(line-z, 3))
    elif name == 'bib':
        width = .84-.16*np.cos(v*6)+.1*v
        col = mix(col, cream, edge(width-abs(angle)+fringe*2, .075))
    elif name == 'tail':
        band = np.cos((v-.188 + fringe*.67 + .013*np.sin(4*angle+10*v))*pi*8.1)
        col = mix(col, brown, edge(band, .28)*edge(.93-v+fringe))
        col = mix(col, rgb('ffbb52'), edge(v-.937+fringe,.05))
    elif name == 'ear':
        rim = v + fringe + .08*np.sin(angle)
        col = mix(col, brown, edge(rim-.33,.09))
        inside = ((v-.49)/.305)**2 + (angle/.56)**2
        col = mix(col, rgb('421c11'), edge(1.58-inside+fringe*4,.36))
        col = mix(col, cream, edge(1-inside+fringe*5,.19))
    elif name == 'ivory':
        col = mix(rgb('efbc82'), cream, .55+v*.7)
    return col + texture[..., None]*np.array([.86,.76,.52])


def make_atlas(folder):
    atlas = np.ones((SIZE, SIZE, 4), dtype=np.float32)
    rng = np.random.default_rng(63)
    for name, (x, y, w, h) in TILES.items():
        j, i = np.mgrid[0:h, 0:w].astype(np.float32)
        u = (i-5.5)/(w-12)
        v = np.clip((j-5.5)/(h-12), 0, 1)
        atlas[y:y+h,x:x+w,:3] = np.clip(paint(name,u,v,rng)/255, 0, 1)
    image = bpy.data.images.new('Brushwork', width=SIZE, height=SIZE, alpha=False)
    image.pixels.foreach_set(atlas.ravel())
    image.filepath_raw = str(folder/'coat.jpg')
    image.file_format = 'JPEG'
    image.save()
    return bpy.data.images.load(image.filepath_raw)
