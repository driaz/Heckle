"""Separate torso, brush, kerchief, limbs and leatherwork."""
from math import sin, cos, pi, exp
from forms import Part, V, X, Y, Z, power, SCALE


def body():
    torso = Part('Body')
    torso.loft('bib', [(228,12,17),(234,37,39),(245,55,52),(264,67,60),
                       (289,69,63),(316,65,60),(346,58,53),(372,55,48),
                       (399,57,47),(414,50,43),(425,38,37),(450,34,34)], 36, fringe=470)
    brush = Part('Brush')
    # The sweep ends at the widest section. Beyond it the radius and
    # centre describe a hemisphere, tangent to the sweep at its equator.
    path = [(0,29,291,25),(-7,48,281,30),(-13,67,273,34),(-21,86,269,38),
            (-30,105,269,42),(-40,122,273,45),(-51,137,281,49),(-62,150,294,52),
            (-73,162,310,56),(-83,172,328,60),(-92,181,346,65),(-100,190,365,70),
            (-107,198,383,74),(-113,206,400,78),(-118,214,415,81),
            (-122,222,429,82)]
    frames = []
    for j, row in enumerate(path):
        pos = V(row[:3])
        tangent = (V(path[min(j+1,len(path)-1)][:3])-V(path[max(0,j-1)][:3])).normalized()
        x = X.cross(tangent).normalized()
        frames.append((pos,x,tangent.cross(x),row[3]))
    centre,x,y,radius = frames[-1]
    for k in range(1,10):
        angle = (pi/2-.0006)*k/9
        frames.append((centre+tangent*radius*sin(angle),x,y,radius*cos(angle)))
    def section(a,j):
        pos,x,y,r = frames[j]
        t = j/(len(frames)-1)
        lobe = 1 + (.012*sin(7*a+4*t)+.008*sin(13*a-3*t))*sin(pi*t)
        return pos + r*lobe*(x*sin(a)-y*cos(a)) + Z*(r*.045*sin(2*a)*t)
    brush.rings('tail',48,len(frames),section,fringe=2650)
    return [torso,brush]


def kerchief():
    cloth = Part('Neckerchief')
    def drape(a,j):
        v = j/18
        # A narrow, rounded point on the chest, drawn up taut at the knot.
        c = max(0,cos(a))
        bottom = 413 - 67*max(0,1-abs(a)/1.34)**1.23
        top = 441 - 15*c + 4*sin(a*2)
        r = 55+5*sin(pi*v)-3*v + 3.2*sin(13*v+2*a)*sin(pi*v)
        r += 5*exp(-((v-.89)/.082)**2) + 2.4*cos(18*v-3*a)*sin(pi*v)
        if j == 0:
            r -= 3
        return (sin(a)*r, -cos(a)*(r+11*c*(1-v)+5*c), bottom*(1-v)+top*v)
    cloth.rings('scarf', 64, 19, drape)
    cloth.oval('knot', (0,58,429),(18,17,16), 16, 8)
    cloth.oval('red', (0,61,429),(9,17,16.5), 14, 8)
    for side in [-1,1]:
        cloth.lock('red', [(side*8,61,427),(side*32,73,441),
                           (side*57,78,414),(side*84,91,428)],17,10,fringe=0)
    cloth.sweep('rust', [(6,60,426,8),(18,73,408,14),(36,82,394,11),
                         (55,85,385,.8)], 10)
    return cloth


def arm(side, suffix):
    limb = Part('Arm.'+suffix,side)
    limb.sweep('coat', [(37,1,408,18),(46,1,402,25),(55,1,393,28),
                        (69,2,380,28),(84,3,366,25.5),(98,2,353,27),
                        (111,1,341,28.5),(124,0,330,28),(142,0,315,25)],
               24, fringe=235)
    glove = Part('Glove.'+suffix,side)
    # Local z points down the arm. The palms turn in a little.
    along = V((.743,0,-.669))
    up = V((.669,0,.743))
    across = up*.73+Y*.683
    normal = -up*.683+Y*.73
    axes = (up,Y,along)
    wrist = V((132,0,326))
    glove.loft('cuff', [(-20,27,27),(-19,33,33),(-16,36,36),(-12,36,36),
                         (10,36,36),(14,36,36),(18,34,34),(19,28,28)], 24, wrist, axes)
    # The buckle faces up and out, visible both from the front and the side.
    outside = up*.68-Y*.733
    tangent = up*.733+Y*.68
    for tile, offset, w, depth in [('leather',31,24,7),('gold',37,20,4),('gold',40,16,2.5)]:
        glove.loft(tile, [(0,w-2,10),(1,w,12),(depth-1,w,12),(depth,w-2,10)],
                   16, wrist+outside*offset, (tangent,along,outside), .4)
    for s in [-1,1]:
        glove.oval('brass', wrist+outside*43+tangent*(s*13), (2,2,2), 8, 4)
    palm = V((163,0,294))
    glove.oval('glove',palm,(45,29,42),24,12,(across,normal,along))
    # Three softly curled fingers and a lower, opposed thumb.
    for i, (dx, dy, dz, length) in enumerate([
        (23,20,-1,56),(6,1,-14,65),(-14,-19,-22,58)]):
        root = palm + V((dx,dy,dz))
        aim = V((.86-.205*i,.48-.34*i,-.63-.12*i)).normalized()
        def finger(t, radius):
            p = root + aim*(length*t) + V((-4*t*t,-5*t*t,-2*t*t))
            return (*p,radius)
        glove.sweep('glove', [finger(t,r) for t,r in [
            (-.22,15),(.1,16.7),(.5,15.5),(.74,14.8),(.85,13.6),(.94,10),(.986,5.4),(1,1)]], 16)
    glove.sweep('glove',[(152,-9,303,18),(139,-20,287,18.5),(130,-31,271,16.5),
                         (127,-38,258,15),(126,-39,251,13),(126,-39,246,9),
                         (126,-39,243,3)], 16)
    return [limb,glove]


def leg(side,suffix):
    limb = Part('Leg.'+suffix,side)
    limb.loft('coat',[(119,27,28,75),(140,32,33,72),(162,34,35,68),
                      (180,35,37,63),(199,34,36,57),(217,36,38,51),
                      (239,37,40,45),(256,36,38,41),(275,32,34,38),
                      (293,21,21,33)],24,fringe=280)
    return limb


def boot(side,suffix):
    boot = Part('Boot.'+suffix,side)
    origin = V((79,0,0))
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
    # Scale around the ankle, keeping the soles on the ground. Give the
    # forefoot extra width, with a higher curved toe spring at the front.
    for i,(px,py,pz) in enumerate(boot.vertices):
        local = V((px*side,py,pz))/SCALE-origin
        u, v = x.dot(local), y.dot(local)
        front = max(0,min(1,(-v-28)/80))
        z = local.z*1.077 + 8*front**3
        pos = origin+x*(u*(1.10+.065*front))+y*(v*1.10)+Z*z
        boot.vertices[i] = (pos.x*side*SCALE,pos.y*SCALE,pos.z*SCALE)
    return boot


def outfit():
    parts = body()+[kerchief()]
    for side, suffix in [(-1,'L'),(1,'R')]:
        parts += arm(side,suffix) + [leg(side,suffix), boot(side,suffix)]
    return parts
