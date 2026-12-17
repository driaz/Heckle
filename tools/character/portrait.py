"""Expression, cheek fans, swept forelock and cupped ears."""
from math import sin, cos, pi, sqrt, exp
from forms import Part, V, Z


def ear(side, suffix):
    shell = Part('Ear.'+suffix, side)
    # The centre of the opening curls back, leaving a raised dark lip.
    profile = [(525,70,18,18),(532,78,33,23),(542,85,42,29),
               (555,91,49,34),(569,95,52,36),(583,99,52,37),
               (597,102,49,36),(611,105,45,34),(625,108,40,31),
               (637,111,34,27),(648,114,28,23),(657,117,21,18),
               (664,119,14,12),(668,120,7,7),(669,121,1,1)]
    def point(a, j):
        z, x, w, d = profile[j]
        t = j/(len(profile)-1)
        curl = .94*exp(-(a/.48)**2)*sin(pi*t)**.8
        lip = .105*exp(-((abs(a)-.69)/.2)**2)*sin(pi*t)
        return (x+w*sin(a), 17+.16*(z-596)+d*(curl-cos(a)-lip)+.34*w*sin(a), z)
    shell.rings('ear', 52, len(profile), point, fringe=530)
    return shell


def eye(part, side):
    # White and liner are nested domes. The iris follows the white surface.
    horizontal, outward = V((.94,.341,0)), V((.341,-.94,0))
    axes = (horizontal, -outward, Z)
    centre = V((45,-80,521))
    part.oval('liner', centre - outward*3 + Z*1.5, (28.5,15.5,32), 36, 18, axes)
    part.oval('white', centre, (27.1,15.4,30.2), 36, 18, axes, True)
    def surface(x,z,extra):
        depth = 15.4*sqrt(max(.015, 1-(x/27.1)**2-(z/30.2)**2))
        return centre + x*horizontal + (depth+extra)*outward + z*Z

    def iris(a,j):
        r = .003 + .997*j/9
        return surface(16.8*r*sin(a)-7.3, 21.6*r*-cos(a)-3, .68+1.3*(1-r*r))
    part.rings('iris', 32, 10, iris, True)
    part.oval('glint', surface(-7+7*side,7,2.15), (3.6,1.55,4.3), 12, 6, axes, True)
    # Follow the skull outward so that the brows stay close in profile.
    part.lock('brow', [(23,-86,562),(26,-85,576),(51,-75,585),(68,-57,566)],
              6.3,5.5,fringe=0,steps=14)
    lid = []
    for j in range(21):
        t = pi*(j/20-.5)
        lid.append((*surface(26.7*sin(t),29.8*cos(t),.7), 1.15+1.15*cos(t)))
    part.sweep('liner',lid,10)


def head():
    skull = Part('Head')
    profile = [
        (434,3,4,-21),(438,45,49,-19),(448,77,72,-14),
        (462,97,85,-9),(483,106,94,-5),(502,101,96,-2),
        (523,97,94,0),(544,94,90,0),(567,87,84,0),(587,75,73,0),
        (601,57,58,0),(610,32,36,0),(613,2,3,0)]
    # Subdivide the profile without changing where the markings fall.
    # Sculpt the orange ruff in the same skin as the head. Three soft
    # ridges fan out behind the pale cheek markings and fade at the nape.
    def cheek(a,j):
        i = min(11,j//3)
        t = j/3-i
        p,q,r,s = [V(profile[max(0,min(12,k))]) for k in (i-1,i,i+1,i+2)]
        z,w,d,y = q+.5*t*((r-p)+t*((2*p-5*q+4*r-s)+t*(3*(q-r)+s-p)))
        front = cos(a)
        side = sin(a)
        sweep = 5*front+2*sin(4*front)
        flare = 8*exp(-((z-485)/35)**2)
        for h, width, amount in [(465,9,6),(483,8,10),(500,8,13)]:
            flare += amount*exp(-((z-h-sweep)/width)**2)
        flare *= min(1,max(0,(.78-front)*2.1))
        return ((w+flare)*side, y-(d+flare)*front, z-2.5*front*flare/15)
    skull.rings('face',72,37,cheek,fringe=1720)
    # Stagger the clumps in depth. Their tips bend back over the crown.
    for controls, radius, depth in [
        ([(-22,-6,595),(-27,2,620),(-31,5,632),(-24,8,644)],10,13),
        ([(-15,-17,599),(-18,-17,632),(-7,-14,646),(13,-10,662)],11,15),
        ([(0,-20,601),(6,-27,643),(28,-30,654),(48,-24,657)],16,18),
        ([(11,-35,598),(24,-43,629),(50,-50,638),(70,-49,620)],14,14),
        ([(24,-50,593),(37,-64,611),(52,-67,613),(61,-68,598)],10,10),
        ([(-6,2,600),(13,2,636),(38,4,640),(55,4,639)],12,13),
    ]:
        skull.lock('coat',controls,radius,depth,fringe=115,steps=15)
    skull.oval('muzzle', (0,-77,461), (50,36,24), 28, 12)
    skull.loft('nose', [(474,2,3,0,-122),(477,7,7,0,-123),(483,13,10,0,-124),
                        (490,17,12,0,-124),(496,16,11,0,-123),
                        (500,11,8,0,-122),(501,5,4,0,-121)], 24)
    parts = [skull]
    for side, suffix in [(-1,'L'),(1,'R')]:
        parts.append(ear(side,suffix))
        face = Part('Expression.'+suffix,side)
        parts.append(face)
        eye(face,side)
        face.oval('black', (10,-133.2,486), (3,1.55,2.3), 10, 6)
        # A broad pad carries the colour from the chin to the smaller tufts.
        face.lock('ivory',[(7,-81,472),(49,-88,462),(79,-58,469),(104,-39,484)],
                  23,22,fringe=100)
        for controls,width,depth in [
            ([(18,-79,479),(57,-80,475),(91,-61,492),(113,-35,497)],14,17),
            ([(19,-78,472),(57,-75,470),(84,-55,477),(108,-28,484)],13,18),
            ([(21,-69,460),(58,-67,453),(77,-44,463),(93,-23,468)],12,16),
        ]:
            face.lock('ivory',controls,width,depth,fringe=78)
        face.oval('muzzle', (15,-98,475), (27,26,19), 32, 16)
        face.sweep('lip', [(0,-116.4,460,.52),(8,-117,458,.79),(17,-116,457.8,.92),
                           (26,-114,460,.84),(34,-111,465,1.05),(38,-108,470,.32)], 8)
    skull.sweep('lip', [(0,-122.5,477,.44),(0,-118,467,.56),(0,-116.4,460,.48)], 6)
    return parts
