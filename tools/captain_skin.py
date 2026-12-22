"""Shared packing of Meshy sculpts with custom bind weights."""
import base64
import struct


def ramp(a,b,x):
    u = min(1,max(0,(x-a)/(b-a)))
    return u*u*(3-2*u)


def bind(body, anchors, skin, *, separate_cuffs=True):
    ids = {label:i for i,label in enumerate(anchors)}
    data = bytearray(base64.b64decode(body["vertices"]))
    neighbors = [set() for _ in range(len(data)//24)]
    for a,b,c in struct.iter_unpack("<3H",base64.b64decode(body["indices"])):
        neighbors[a].update([b,c])
        neighbors[b].update([a,c])
        neighbors[c].update([a,b])
    # Weld UV seams for diffusion only. Respect actual mesh connectivity where
    # the hanging fingers pass very close to the coat and belt.
    weld = {}
    weights = []
    for i in range(len(neighbors)):
        xyz = struct.unpack_from("<3h",data,i*24)
        weld.setdefault(xyz,set()).add(i)
    # Below the elbows each gauntlet is an isolated surface. Flooding along
    # triangles keeps the thumbs and the adjacent loose fabric separate.
    for seam in weld.values():
        if len(seam)>1:
            around = set.union(*(neighbors[i] for i in seam))
            for i in seam:
                neighbors[i] = around
    xyz = [tuple(a/16384 for a in v) for v in struct.iter_unpack("<3h18x",data)]
    cuffs = [i for i,(x,y,z) in enumerate(xyz) if abs(x)>.68 and -.3<z<-.1] if separate_cuffs else []
    sleeve = set(cuffs)
    for i in cuffs:
        for j in neighbors[i]:
            if j not in sleeve and xyz[j][2]<-.02:
                sleeve.add(j)
                cuffs.append(j)
    if separate_cuffs:
        assert 3000 < len(sleeve) < 17000
    for i,position in enumerate(xyz):
        w = {ids[k]:v for k,v in skin(*position,i in sleeve).items() if v>0}
        w[0] = max(0,1-sum(w.values()))
        weights.append(w)
    for _ in range(5):
        result = []
        for i,adj in enumerate(neighbors):
            out = {k:v*.52 for k,v in weights[i].items()}
            for j in adj:
                for k,v in weights[j].items():
                    out[k] = out.get(k,0)+v*.48/len(adj)
            result.append(dict(sorted(out.items(),key=lambda kv:-kv[1])[:4]))
        weights = result
    for i,w in enumerate(weights):
        values = [round(v*255/sum(w.values())) for v in w.values()]
        values[0] += 255-sum(values)
        struct.pack_into("<4B4B",data,i*24+14,*w,*([0]*(4-len(w))),*values,*([0]*(4-len(w))))
    body["vertices"] = base64.b64encode(data).decode()


def encoder(anchors):
    def encode(v,n,uv,weapon):
        return struct.pack("<3h3bx2H4B4Bxx", *(round(a*16384) for a in v),
                           *(round(a*127) for a in n),
                           *(round(max(0,min(1,a))*65535) for a in (uv[0],1-uv[1])),
                           len(anchors) if weapon else 0,0,0,0,255,0,0,0)

    return encode
