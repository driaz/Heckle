"""Short-arm Dumpling's rear in bind space. Preserve the front and the crest."""
import numpy as np


def ramp(v):
    t = np.clip(v, 0, 1)
    return t*t*(3-2*t)


def unit(v):
    return v/np.maximum(1e-8,np.linalg.norm(v,axis=1,keepdims=True))


def patch(attrs, faces, masks):
    """Replace the overlapping fold shells with one stitched rear panel."""
    from mathutils.geometry import delaunay_2d_cdt
    from mathutils import Vector

    center = np.array([0, -.124, 0])
    radii = np.array([.50,.406,.462])
    pos = attrs['POSITION']
    _,y,z = pos.T
    cut = masks['Squash'] & (z < -.086) & (y > -.094) & (y < .265)
    remove = cut[faces].any(axis=1)
    keep = faces[~remove]
    # Extract the contour at UV-independent positions. Omit open edges
    # belonging only to the discarded interior folds.
    points, first, ids = np.unique(pos, axis=0, return_index=True, return_inverse=True)
    ids = ids.reshape(-1)
    def boundary(tris):
        edges = set()
        for tri in ids[tris]:
            for a,b in zip(tri,np.roll(tri,1)):
                if (b,a) in edges:
                    edges.remove((b,a))
                else:
                    edges.add((a,b))
        return edges
    retained = boundary(keep)
    seam = {(a,b) for a,b in boundary(faces[remove]) if (b,a) in retained}
    chain = dict(seam)
    assert len(chain)==len(seam)
    starts = set(chain)-set(chain.values())
    slits = []
    for end in sorted(set(chain.values())-set(chain)):
        start = min(starts,key=lambda v: np.linalg.norm(points[v]-points[end]))
        assert np.linalg.norm(points[start]-points[end]) < .06
        # Two tucked-under seams continue up the sides. Bridge each
        # lip as far as the undisturbed crown to avoid pinholes.
        a, b = end, start
        visited = set()
        while True:
            assert (a,b) not in visited, "Loop in fold boundary"
            visited.add((a,b))
            left = [i for i,j in retained if j==a and (j,i) not in seam]
            right = [j for i,j in retained if i==b and (j,i) not in seam]
            if len(left)!=1 or len(right)!=1 or left[0]==b or right[0]==a:
                break
            c, d = left[0], right[0]
            if min(points[c,2],points[d,2]) > -.006:
                break
            if np.linalg.norm(points[c]-points[b]) < np.linalg.norm(points[a]-points[d]):
                slits.append((b,c,a))
                a = c
            else:
                slits.append((a,b,d))
                b = d
        chain[end] = start
        starts.remove(start)
    ring = []
    i = min(chain)
    while i in chain:
        ring.append(i)
        i = chain.pop(i)
    assert i == ring[0] and not chain, "Expected one rear contour"
    rim = points[ring]
    axis = np.array([0,.6,-.8])
    up = np.array([0,.8,.6])
    d = unit((rim-center)/radii)
    border = np.column_stack((d[:,0],d@up))/(1+d@axis)[:,None]
    # Relax the cut line in the chart so tucked-under lobes cannot fold
    # over the rim of the replacement panel.
    for _ in range(25):
        border = (np.roll(border,1,axis=0)+2*border+np.roll(border,-1,axis=0))/4
    # A staggered grid in a stereographic chart avoids thin triangles at
    # the crown. Keep the original rim exactly, including the UV splits.
    v,u = np.mgrid[-.68:.68:.023,-1.:1.:.027]
    u[1::2] += .0135
    inside = np.zeros_like(u,dtype=bool)
    clearance = np.full_like(u,np.inf)
    for (x0,y0),(x1,y1) in zip(border,np.roll(border,1,axis=0)):
        if y0 != y1:
            inside ^= ((y0>v)!=(y1>v)) & (u<x0+(v-y0)*(x1-x0)/(y1-y0))
        clearance = np.minimum(clearance,(u-x0)**2+(v-y0)**2)
    # A triangulated disk with B boundary and I interior vertices has
    # B + 2I - 2 triangles. Drop the closest samples to prevent slivers
    # while preserving the original asset's exact triangle count.
    budget = len(faces) - len(keep) - len(slits)
    count = (budget - len(rim) + 2)//2
    assert 0 < count <= inside.sum()
    threshold = np.sort(clearance[inside])[-count]
    inside &= clearance >= threshold
    grid = np.column_stack((u[inside],v[inside]))
    coords = np.vstack((border,grid))
    vertices, _, triangles, origin, _, _ = delaunay_2d_cdt(
        [Vector(p) for p in coords],[],[list(range(len(rim)))],1,1e-7)
    chart = np.array(vertices)
    u,v = chart.T
    r2 = u*u+v*v
    direction = (np.column_stack((2*u,1.6*v,1.2*v))+(1-r2[:,None])*axis)/(1+r2[:,None])
    patch_pos = center + direction*radii
    normals = unit(direction/radii)
    rim_ids = []
    for i, originals in enumerate(origin):
        if originals and originals[0]<len(ring):
            k = originals[0]
            rim_ids.append(i)
            patch_pos[i] = rim[k]
            normals[i] = attrs['NORMAL'][first[ring[k]]]
    assert len(vertices)==len(coords)
    assert len(rim_ids)==len(rim)
    # The rear-facing chart flips the winding of the Blender triangulation.
    tris = np.asarray(triangles,dtype=np.uint32)[:,::-1]
    assert len(tris) == budget
    print('Stitched rear',len(ring),'rim points,',len(slits),'side triangles')
    if slits:
        keep = np.vstack((keep,first[np.array(slits)]))
    # Sample intact dough from the same character's lower back.
    # Mirror a small swatch for continuous grain at the scale of the source.
    chart = chart + .012*np.sin(30*chart[:,::-1])
    uv = np.array([.49,.44]) + np.abs((chart*[.42,.43]+.03)%[.106,.061]-[.053,.0305])-[.026,.015]
    new = dict(POSITION=patch_pos, NORMAL=normals, TEXCOORD_0=uv)
    used, remap = np.unique(keep,return_inverse=True)
    for k, arr in attrs.items():
        attrs[k] = np.concatenate((arr[used],new[k].astype(arr.dtype)))
    for k, arr in masks.items():
        masks[k] = np.concatenate((arr[used], np.full(len(chart),k=='Squash')))
    result = np.vstack((remap.reshape(-1,3),tris+len(used))).astype(faces.dtype)
    # Blend the crown into the cap, keeping the seam duplicates coincident.
    p, index = np.unique(attrs['POSITION'], axis=0, return_inverse=True)
    index = index.ravel()
    f = index[result]
    start = f.ravel()
    end = np.roll(f,1,axis=1).ravel()
    degree = np.maximum(1,np.bincount(start,minlength=len(p)))[:,None]
    influence = np.zeros((len(p),1))
    influence[index[len(used)+np.array(rim_ids)]] = 1
    for _ in range(4):
        np.maximum.at(influence,start,influence[end]*.71)
    # Stop the blend at the side profile. Front vertices remain bit-exact.
    influence *= ramp(-p[:,2:3]/.04)
    for _ in range(18):
        average = np.zeros_like(p)
        np.add.at(average,start,p[end])
        p += influence*(average/degree-p)*.52
    attrs['POSITION'][:] = p[index]
    a,b,c = p[f].transpose(1,0,2)
    normals = np.zeros_like(p)
    cross = np.cross(b-a,c-a)
    for j in range(3):
        np.add.at(normals,f[:,j],cross)
    weight = ramp(influence[index]*2.8)
    old = attrs['NORMAL']
    edited = weight[:,0]>0
    old[edited] = unit((1-weight)*old+weight*unit(normals)[index])[edited]
    # The original mesh has open folds elsewhere. The new panel must
    # have a partner with opposite winding on every edge, even at UV splits.
    panel = f[-len(tris):]
    edges = np.concatenate([f[:, [i, (i+1)%3]] for i in range(3)])
    directed = set(map(tuple, edges))
    assert all((b,a) in directed for tri in panel for a,b in zip(tri, np.roll(tri,-1)))
    return result
