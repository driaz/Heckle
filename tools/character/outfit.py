"""Separate torso, brush, kerchief, limbs and leatherwork."""
from math import sin, cos, pi
from forms import Part, V, X, Y, Z, power


def body():
    torso = Part('Body')
    torso.loft('bib', [(231,10,14),(237,34,36),(248,53,48),(266,64,56),
                       (289,64,60),(316,59,56),(346,54,49),(372,53,45),
                       (399,55,45),(414,47,41),(425,35,35),(450,32,32)], 32)
    brush = Part('Brush')
    # Tilt the successive sections from vertical at the root to horizontal.
    # The brush is broadest just below its rounded, honey-coloured tip.
    path = [(0,30,289,24),(-8,50,279,30),(-18,72,270,34),(-29,93,268,39),
            (-40,113,271,43),(-52,131,279,46),(-64,146,293,50),(-76,159,311,54),
            (-87,170,332,59),(-96,179,354,63),(-104,188,375,68),(-111,196,395,73),
            (-118,204,415,76),(-124,211,433,77),(-130,218,449,73),
            (-136,225,464,65),(-140,230,476,53),(-143,234,485,40),
            (-146,238,491,23),(-147,240,494,3)]
    brush.sweep('tail', path, 36, X)
    return [torso,brush]


def kerchief():
    cloth = Part('Neckerchief')
    def drape(a,j):
        v = j/12
        # A narrow, rounded point on the chest, drawn up taut at the knot.
        c = max(0,cos(a))
        bottom = 413 - 67*max(0,1-abs(a)/1.34)**1.23
        top = 441 - 12*c + 3*sin(a*2)
        r = 53+6*sin(pi*v) - 4*v + 2.3*sin(12*v+2*a)*sin(pi*v)
        if j == 0:
            r -= 3
        return (sin(a)*r, -cos(a)*(r+10*c*(1-v)+3*c), bottom*(1-v)+top*v)
    cloth.rings('scarf', 56, 13, drape)
    cloth.oval('knot', (0,58,429),(18,17,16), 16, 8)
    cloth.oval('red', (0,61,429),(9,17,16.5), 14, 8)
    for side in [-1,1]:
        cloth.sweep('red', [(side*10,62,428,8,6),(side*26,68,427,16,9),
                            (side*44,74,426,18,11),(side*64,83,424,12,6),
                            (side*84,90,425,1)], 12)
    cloth.sweep('rust', [(6,60,426,8),(18,73,408,14),(36,82,394,11),
                         (55,85,385,.8)], 10)
    return cloth


def arm(side, suffix):
    limb = Part('Arm.'+suffix,side)
    limb.sweep('coat', [(37,1,409,15),(49,0,400,24),(65,0,385,24),
                        (83,0,368,22),(101,0,351,23),(122,0,333,24),
                        (142,0,316,23)], 20)
    glove = Part('Glove.'+suffix,side)
    # Local z points down the arm. The palms turn in a little.
    along = V((.743,0,-.669))
    up = V((.669,0,.743))
    across = up*.73+Y*.683
    normal = -up*.683+Y*.73
    axes = (up,Y,along)
    wrist = V((133,0,324))
    glove.loft('cuff', [(-18,25,25),(-17,30,30),(-14,32,32),(-11,32,32),
                         (10,32,32),(13,32,32),(16,30,30),(17,24,24)], 24, wrist, axes)
    # The buckle faces up and out, visible both from the front and the side.
    outside = up*.84-Y*.543
    tangent = up*.543+Y*.84
    for tile, offset, w, depth in [('leather',28,22,6),('gold',33,18,4),('gold',36,15,2)]:
        glove.loft(tile, [(0,w-2,10),(1,w,12),(depth-1,w,12),(depth,w-2,10)],
                   16, wrist+outside*offset, (tangent,along,outside), .4)
    for s in [-1,1]:
        glove.oval('brass', wrist+outside*38+tangent*(s*11), (2,2,2), 8, 4)
    palm = V((164,0,293))
    glove.oval('glove',palm,(40,23,39),20,10,(across,normal,along))
    # Three softly curled fingers and a lower, opposed thumb.
    for i, (dx, dy, dz, length) in enumerate([
        (20,18,-2,56),(5,0,-15,66),(-13,-17,-24,58)]):
        root = palm + V((dx,dy,dz))
        aim = V((.85-.18*i,.43-.29*i,-.64-.12*i)).normalized()
        def finger(t, radius):
            p = root + aim*(length*t) + V((-4*t*t,-5*t*t,-2*t*t))
            return (*p,radius)
        glove.sweep('glove', [finger(t,r) for t,r in [
            (-.24,13),(.1,14.5),(.58,13),(.8,12.6),(.91,10),(.98,6),(1,1.5)]], 12)
    glove.sweep('glove',[(151,-9,300,16),(141,-21,285,16),(137,-30,267,14),
                         (135,-36,251,12.5),(134,-37,244,9),(133,-38,241,3)], 12)
    return [limb,glove]


def leg(side,suffix):
    limb = Part('Leg.'+suffix,side)
    limb.loft('coat',[(118,24,25,72),(143,29,30,69),(173,30,31,62),
                      (201,31,33,54),(228,33,34,47),(253,34,35,42),
                      (276,31,30,36),(292,21,21,32)],20)
    return limb


def boot(side,suffix):
    boot = Part('Boot.'+suffix,side)
    origin = V((75,0,0))
    x, y = V((.973,.231,0)), V((-.231,.973,0))
    axes = (x,y,Z)

    def panel(tile, rows, exponent=.77, n=24):
        boot.loft(tile,rows,n,origin,axes,exponent)

    # Sculpted toe spring, raised welt and individual heel/forefoot lugs.
    def outsole(a,j):
        z,w,d = [(8,55,83),(11,58,86),(24,59,87),(28,57,85),(29,53,82)][j]
        toe = max(0,cos(a))
        return origin + x*(w*power(sin(a),.77)) - y*(22+d*power(cos(a),.77)) + Z*(z+toe**5*5)
    boot.rings('sole',32,5,outsole)
    for q,w,d,h in [(-86,40,12,4),(-55,53,12,0),(-23,56,12,0),(17,54,12,0),(45,46,9,0)]:
        panel('sole', [(h,w-3,d-1,0,q),(h+2,w,d,0,q),(15,w,d,0,q)], .44, 12)
    panel('tread', [(1,39,81,0,-20),(3,43,83,0,-20),(13,46,84,0,-20)],.74,20)
    def welt(a,j):
        z,w,d = [(24,56,84),(26,58,87),(31,58,87),(33,54,84)][j]
        return origin + x*(w*power(sin(a),.77)) - y*(22+d*power(cos(a),.77)) + Z*(z+max(0,cos(a))**5*5)
    boot.rings('vanilla',32,4,welt)
    panel('boot', [(32,52,83,0,-22),(38,54,84,0,-22),(54,53,82,0,-21),
                   (67,50,78,0,-19),(76,47,70,0,-13),(85,45,56,0,-5),
                   (101,42,46),(120,42,43),(126,38,39)],.8,32)
    panel('welt', [(86,42,46),(88,46,50),(94,46,50),(96,42,46)])
    panel('boot', [(91,40,43),(94,45,47),(112,45,47),(119,43,45)])
    panel('vanilla', [(113,41,44),(116,46,48),(123,46,48),(129,42,45),
                      (130,37,39),(127,32,33)])
    panel('leather', [(125,34,35),(130,34,35),(134,30,31)])
    # Padded tongue with contrast piping.
    for tile,w,offset,top in [('vanilla',37,0,149),('red',29,-6,138)]:
        panel(tile, [(82,w-8,8,0,-47+offset),(102,w-4,11,0,-47+offset),
                     (top-16,w,11,0,-45+offset),(top-6,w-3,10,0,-43+offset),
                     (top-2,w-12,9,0,-41+offset),(top,7,7,0,-40+offset)],.64,16)
    # Stitched border across the leather tongue.
    for i in range(-4,5):
        px = i*5
        p = origin+x*px-y*61.6+Z*(133-.012*px*px)
        boot.oval('thread',p,(1.48,.66,.56),6,4,axes)
    # Arched toe stripe and instep strap follow the upper across the foot.
    def arch(tile, curve, thickness, width):
        path = [(-a,b,c) for a,b,c in reversed(curve[1:])] + curve
        points = [(*(origin+x*a+y*b+Z*c),thickness,width) for a,b,c in path]
        boot.sweep(tile, points, 12, y)
    arch('vanilla', [(0,-72,80),(14,-72,80),(26,-71,78),(36,-70,74),
                     (43,-68,67),(47,-65,57),(49,-63,45),(49,-62,32)], 5, 9)
    strap = [(0,-60,100),(14,-59,99),(28,-56,96),(38,-51,90),
             (44,-43,83),(48,-35,76),(50,-29,70)]
    arch('welt',strap,6,13)
    arch('red',[(a,b-2,c+2) for a,b,c in strap],5.5,12)
    for s in [-1,1]:
        p = origin+x*(s*41)-y*53+Z*89
        n = (s*x*.68 - y*.52 + Z*.52).normalized()
        tangent = Z.cross(n).normalized()
        for tile,h,r in [('brass',0,14),('gold',3,12),('gold',5,9)]:
            boot.oval(tile,p+n*h,(r,r,4),14,6,(tangent,n.cross(tangent),n))
    return boot


def outfit():
    parts = body()+[kerchief()]
    for side, suffix in [(-1,'L'),(1,'R')]:
        parts += arm(side,suffix) + [leg(side,suffix), boot(side,suffix)]
    return parts
