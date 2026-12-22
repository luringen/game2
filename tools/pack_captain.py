"""Pack Meshy bind-space GLBs for the shared WebGL captain pass.
Usage: python tools/pack_captain.py tempest body.glb staff.glb (or ghoststep).
"""
import base64
import json
import struct
import sys
from pathlib import Path

hero, body, weapon = sys.argv[1:]
out = Path(__file__).resolve().parents[1] / "img"
anchors = {}


def pack(path, prop):
    raw = Path(path).read_bytes()
    end = 20 + struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20:end])
    mesh, = doc["meshes"]
    part, = mesh["primitives"]
    attrs = part["attributes"]

    def view(i):
        buf = doc["bufferViews"][i]
        start = end + 8 + buf.get("byteOffset", 0)
        return raw[start:start + buf["byteLength"]]

    def rows(i):
        a = doc["accessors"][i]
        fmt = {5121:"B", 5123:"H", 5125:"I", 5126:"f"}[a["componentType"]]
        count = {"SCALAR":1, "VEC2":2, "VEC3":3, "VEC4":4, "MAT4":16}[a["type"]]
        data = view(a["bufferView"])
        stride = doc["bufferViews"][a["bufferView"]].get("byteStride", struct.calcsize("<"+fmt)*count)
        return [struct.unpack_from("<"+fmt*count, data, a.get("byteOffset", 0)+j*stride)
                for j in range(a["count"])]

    pos = rows(attrs["POSITION"])
    lo, hi = min(p[1] for p in pos), max(p[1] for p in pos)
    scale = ((1.38 if hero == "tempest" else 1.16) if prop else 1.96)/(hi-lo)
    center = (hi+lo)/2

    def point(x, y, z):
        return x*scale, -z*scale, (y-center)*scale

    if not prop:
        skin, = doc["skins"]
        weights = rows(attrs["WEIGHTS_0"])
        joints = rows(attrs["JOINTS_0"])
        for idx, m in zip(skin["joints"], rows(skin["inverseBindMatrices"])):
            name = doc["nodes"][idx]["name"].split(":")[-1]
            anchors[name] = point(*[-sum(m[4*k+l]*m[12+l] for l in range(3)) for k in range(3)])
        assert len(anchors) == len(skin["joints"]) < 61
    else:
        joints = [(len(anchors),0,0,0)]*len(pos)
        weights = [(1,0,0,0)]*len(pos)

    vertices = bytearray()
    for p, (x,y,z), (u,v), bones, weight in zip(pos, rows(attrs["NORMAL"]), rows(attrs["TEXCOORD_0"]), joints, weights):
        w = [round(255*t) for t in weight]
        w[w.index(max(w))] += 255-sum(w)
        vertices.extend(struct.pack("<3h3bx2H4B4Bxx", *[round(t*16384) for t in point(*p)],
                                    *[round(t*127) for t in (x,-z,y)],
                                    *[round(max(0,min(1,t))*65535) for t in (u,v)], *bones, *w))
    indices = [i for i, in rows(part["indices"])]
    assert max(indices) < len(pos) <= 65536
    image, = doc["images"]
    assert image["mimeType"] == "image/png"
    name = hero + ("-weapon" if prop else "-body")
    (out / (name+".png")).write_bytes(view(image["bufferView"]))
    print(name, len(indices)//3, "triangles")
    return dict(name=name, vertices=base64.b64encode(vertices).decode(),
                indices=base64.b64encode(struct.pack("<%dH"%len(indices), *indices)).decode())


parts = [pack(body, False), pack(weapon, True)]
(out / (hero+".json")).write_text(json.dumps(dict(parts=parts, anchors=anchors), separators=(",",":")))
