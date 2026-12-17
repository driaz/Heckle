"""Skinning guides in the Meshy file's bind space (+Y up, +Z forward)."""

from collections import defaultdict
from math import dist

HIPS = 'mixamorig:Hips'
HEAD = 'mixamorig:Head'

# Sacrum to brush. The last point is the end of the last bone.
GUIDE = [(.032, .767,  .166), (-.071, .759,  .073), (-.204, .791, -.014),
         (-.332, .899, -.112), (-.432, 1.047, -.231), (-.508, 1.193, -.405),
         (-.561, 1.336, -.601)]
TAIL = [f'RustyTail{i+1}' for i in range(len(GUIDE)-1)]


def ramp(x, low, high):
    t = max(0, min(1, (x-low)/(high-low)))
    return t*t*(3-2*t)


def blend(original, target, amount):
    weights = defaultdict(float)
    for bone, w in original.items():
        weights[bone] += w*(1-amount)
    for bone, w in target.items():
        weights[bone] += w*amount
    # One four-influence set in the source. Keep that layout in the GLB.
    keep = sorted(weights.items(), key=lambda pair: -pair[1])[:4]
    total = sum(w for _, w in keep)
    return {bone: w/total for bone, w in keep if w > 0}


def tail_weights(point, original):
    x, y, z = point
    # Project onto the curved centre line and cross-fade about each joint.
    nearest = float('inf')
    for i, (a, b) in enumerate(zip(GUIDE, GUIDE[1:])):
        direction = [v-u for u, v in zip(a, b)]
        t = sum((p-u)*d for p, u, d in zip(point, a, direction))/dist(a, b)**2
        t = min(1, max(0, t))
        distance = dist(point, [u+t*d for u, d in zip(a, direction)])
        if distance < nearest:
            nearest, along = distance, i+t
    # A wide, pelvis-only collar isolates the attachment from thigh motion.
    joints = [HIPS] + TAIL
    s = min(len(TAIL), along+.15)
    i = min(int(s), len(TAIL)-1)
    w = ramp(s-i, 0, 1)
    target = {joints[i]: 1-w, joints[i+1]: w}
    mask = ramp(y, .52, .675) * (1-ramp(y, .81, .99))
    mask *= 1-ramp(abs(x-.045), .13, .24)
    mask *= 1-ramp(z, .19, .33)
    # Above the root keep the spine's bend, below it keep the thigh's.
    return blend(original, target, max(mask, 1-ramp(z, .15, .207)))


def glove_weights(point, side, fingers):
    x, y, z = point
    prefix = 'mixamorig:' + side
    # The wrist axis is diagonal in the A pose. The leather strap, studs
    # and palm must bend together, even across disconnected surfaces.
    outward = x-.475 if side == 'Left' else -.349-x
    palm = ramp(.47*outward + .88*(.888-y) + .25*(z-.327), -.14, .127)
    weights = {prefix+'ForeArm': 1-palm, prefix+'Hand': palm}
    for name, influence in fingers.items():
        amount = .38*palm*influence
        weights[prefix+'Hand'] -= amount
        weights[name] = amount
    return blend({}, weights, 1)


def paint(points, triangles, original):
    # Traverse connected surfaces across UV seams, without welding the asset.
    neighbours = defaultdict(set)
    for a, b, c in triangles:
        for i, j in ((a,b), (b,c), (c,a)):
            neighbours[points[i]].add(points[j])
            neighbours[points[j]].add(points[i])
    painted = {}
    transition = []
    for seed in neighbours:
        if seed in painted:
            continue
        island = {seed}
        stack = [seed]
        while stack:
            for adjacent in neighbours[stack.pop()]:
                if adjacent not in island:
                    island.add(adjacent)
                    stack.append(adjacent)
        low, high = min(p[1] for p in island), max(p[1] for p in island)
        side = 'Left' if seed[0] > .06 else 'Right'
        if .55 < low and high < 1:
            # Spread each digit's curl along the surface and favour the palm
            # over large, conflicting end-joint rotations on shared leather.
            fingers = {}
            for p in island:
                curl = defaultdict(float)
                for name, weight in original[p].items():
                    if 'Hand' in name and name[-1].isdigit():
                        curl[name[:-1]+'1'] += weight
                fingers[p] = curl
            for _ in range(6):
                smooth = {}
                for p in island:
                    avg = defaultdict(float)
                    for q in neighbours[p]:
                        for name, w in fingers[q].items():
                            avg[name] += w/len(neighbours[p])
                    smooth[p] = avg
                fingers = smooth
            for p in island:
                painted[p] = glove_weights(p, side, fingers[p])
            continue

        for p in island:
            x, y, z = p
            w = original[p]
            if high > 1.8:  # Continuous torso, limbs, head and tail
                if .48 < y < 1.235 and z > .165:
                    transition.append(p)
                if z < .055 or (z < .33 and .52 < y < 1.1 and (z < .21 or abs(x-.045) < .24)):
                    w = tail_weights(p, w)
                elif y > 1.11:
                    w = blend(w, {HEAD: 1}, ramp(y, 1.145, 1.235))
                elif abs(x-.062) > .29 and y > .76:
                    arm = 'Left' if x > .062 else 'Right'
                    w = blend(w, {'mixamorig:'+arm+'ForeArm': 1},
                              ramp(abs(x-.062), .29, .405))
            elif low > 1.4:  # Separate eye shells
                w = {HEAD: 1}
            elif high < .45:  # Boot uppers and detached hardware
                prefix = 'mixamorig:'+side
                shin = .85*ramp(y, .095, .435)
                toe = .8*ramp(z, .37, .67)*(1-shin)
                w = {prefix+'Leg': shin, prefix+'Foot': (1-shin)*(1-toe),
                     prefix+'ToeBase': (1-shin)*toe}
            else:  # Kerchief and knot sit on the collar, clear of the arms.
                neck = .42*ramp(y, 1.09, 1.26)
                chest = ramp(y, .96, 1.105)
                w = {'mixamorig:Spine1': 1-chest, 'mixamorig:Spine2': chest-neck,
                     'mixamorig:Neck': neck}
            painted[p] = w
    # Relax across the transition bands, including duplicate UV vertices.
    for _ in range(3):
        updates = {}
        for p in transition:
            avg = defaultdict(float)
            for q in neighbours[p]:
                for name, w in painted[q].items():
                    avg[name] += w/len(neighbours[p])
            updates[p] = blend(painted[p], avg, .58)
        painted.update(updates)
    return painted
