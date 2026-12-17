"""Expression, cheek fans, swept forelock and cupped ears."""
from math import sin, cos, pi, sqrt, exp
from forms import Part, V, Z


def ear(side, suffix):
    shell = Part('Ear.'+suffix, side)
    # The centre of the opening curls back, leaving a raised dark lip.
    profile = [(526,67,18,17),(534,78,33,23),(545,86,43,27),
               (562,91,49,30),(580,96,48,32),(600,101,44,32),
               (620,106,37,29),(638,111,29,23),(653,116,20,17),
               (665,120,10,10),(669,122,2,2)]
    def point(a, j):
        z, x, w, d = profile[j]
        curl = 1.1*exp(-(a/.43)**2)*sin(pi*j/(len(profile)-1))**.65
        return (x+w*sin(a), 19+.18*(z-596)+d*(curl-cos(a))+.36*w*sin(a), z)
    shell.rings('ear', 44, len(profile), point)
    return shell


def eye(part, side):
    # White and liner are nested domes. The iris follows the white surface.
    horizontal, outward = V((.94,.341,0)), V((.341,-.94,0))
    axes = (horizontal, -outward, Z)
    centre = V((46,-80,522))
    part.oval('liner', centre - outward*3 + Z*1.5, (28.2,18,32), 36, 18, axes)
    part.oval('white', centre, (26.7,18.3,30.2), 36, 18, axes, True)
    def surface(x,z,extra):
        depth = 18.3*sqrt(max(.015, 1-(x/26.7)**2-(z/30.2)**2))
        return centre + x*horizontal + (depth+extra)*outward + z*Z

    def iris(a,j):
        r = .003 + .997*j/9
        return surface(16.3*r*sin(a)-6.5, 21.7*r*-cos(a)-4, .68+1.3*(1-r*r))
    part.rings('iris', 32, 10, iris, True)
    part.oval('glint', surface(-7+7*side,6,2.15), (3.6,1.55,4.3), 12, 6, axes, True)
    # Follow the skull outward so that the brows stay close in profile.
    part.sweep('brow', [(22,-83,562,.65),(25,-84,567,4.5),(32,-82,573,6.4),
                        (40,-78,576,6.7),(49,-72,577,5.9),(58,-66,575,4.1),
                        (66,-59,569,.6)], 12)
    part.sweep('liner', [(19,-87,524,1),(21,-89,539,1.9),(29,-89,548,2.8),
                          (39,-87,553,3.1),(50,-82,554,3),(62,-77,549,2.8),
                          (71,-71,537,2.5),(74,-68,522,1.2)], 8)


def head():
    skull = Part('Head')
    skull.loft('face', [
        (434,3,4,0,-21),(438,45,49,0,-19),(448,77,72,0,-14),
        (462,97,85,0,-9),(483,106,94,0,-5),(502,101,96,0,-2),
        (523,97,94),(544,94,90),(567,87,84),(587,75,73),
        (601,57,58),(610,32,36),(613,2,3)], 52)
    # Swept locks, each with a distinct arc and a taper to a fine point.
    for path in [
        [(-21,-17,597,9),(-25,-18,617,9),(-27,-15,633,5),(-24,-12,648,.5)],
        [(-14,-26,601,12),(-10,-29,625,13),(0,-30,644,10),(15,-28,662,.5)],
        [(0,-23,607,14),(10,-28,627,18),(25,-33,644,15),(36,-36,652,9),(51,-40,659,.4)],
        [(12,-38,603,11),(27,-46,619,15),(44,-49,627,12),(60,-50,627,6),(72,-51,624,.4)],
        [(22,-57,593,8),(34,-62,606,10),(45,-64,608,8),(54,-66,605,5),(61,-67,599,.5)],
    ]:
        skull.sweep('coat',path,12)
    skull.oval('ivory', (0,-77,461), (50,36,24), 28, 12)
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
        # Layer orange and pale locks in the plane of the cheek.
        for x,y,z,dx,dz,r in [
            (80,10,505,49,-3,23),(82,10,489,44,-6,22),(73,14,473,37,-10,19),
            (71,40,497,47,3,20),(68,40,481,43,-5,17),
        ]:
            face.sweep('coat', [(x-19,y,z+4,r,30),(x,y,z,r,36),
                         (x+dx*.54,y,z+dz-4,r*.62,25),(x+dx,y+4,z+dz,.5,1)], 12)
        for x,y,z,dx,dz,r in [(52,-62,481,64,17,17),(57,-53,474,54,8,18),
                              (55,-46,464,44,5,15)]:
            face.sweep('ivory', [(x-28,y-15,z-8,r,13),(x,y,z,r,22),
                         (x+dx*.55,y+13,z+dz*.5,r*.7,16),(x+dx,y+29,z+dz,.45,1)], 12)
        for dx,dy,dz in [(5,0,3),(0,4,-9),(-7,6,-16)]:
            face.sweep('ivory', [(71+dx,-50+dy,481+dz,8,11),(91+dx,-42+dy,486+dz,6,7),
                                 (110+dx,-33+dy,488+dz,.2)], 8)
        face.oval('ivory', (15,-98,475), (27,26,19), 32, 16)
        face.sweep('lip', [(0,-116.4,460,.75),(8,-117,458,1.15),(17,-116,457.8,1.28),
                           (26,-114,460,1.1),(34,-111,465,1.05),(38,-108,470,.32)], 8)
    skull.sweep('lip', [(0,-122.5,477,.44),(0,-118,467,.56),(0,-116.4,460,.48)], 6)
    return parts
