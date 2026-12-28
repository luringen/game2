"""Pack the supplied Meshy clips for the captain pass, without re-skinning.

python -B tools/pack_sovereign.py "Voidflame_animate (1).glb" "Voidflame_animate (2).glb" Coralbeard_animate.glb
Requires Pillow for WebP encoding. Inputs are Meshy's uniformly sampled
Mixamo exports with rigid bones and a single skinned body.
"""
import base64
import io
import json
import math
import struct
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "img"


def mul(a, b):
    x, y, z, w = a
    i, j, k, l = b
    return (w*i+x*l+y*k-z*j, w*j+y*l+z*i-x*k, w*k+z*l+x*j-y*i, w*l-x*i-y*j-z*k)


def inverse(q):
    x, y, z, w = q
    return -x, -y, -z, w


def transform(p, q, v):
    r = mul(mul(q, (*v, 0)), inverse(q))
    return tuple(p[i]+r[i] for i in range(3))


def axis(v):
    # glTF +Y up, +Z forward -> captain +Z up, -Y forward.
    return v[0], -v[2], v[1], *v[3:]


def point(v):
    return v[0], -v[2], v[1]-.95


def b64(buf):
    return base64.b64encode(buf).decode("ascii")


class Glb:
    def __init__(self, path):
        data = Path(path).read_bytes()
        end = 20 + struct.unpack_from("<I", data, 12)[0]
        self.doc = json.loads(data[20:end])
        self.bin = memoryview(data)[end+8:]

    def view(self, i):
        v = self.doc["bufferViews"][i]
        start = v.get("byteOffset", 0)
        assert "byteStride" not in v
        return self.bin[start:start+v["byteLength"]]

    def read(self, i):
        a = self.doc["accessors"][i]
        width = {"SCALAR":1, "VEC2":2, "VEC3":3, "VEC4":4}[a["type"]]
        fmt = {5121:"B", 5123:"H", 5125:"I", 5126:"f"}[a["componentType"]]
        assert not a.get("byteOffset")
        return list(struct.iter_unpack(f"<{width}{fmt}", self.view(a["bufferView"])))

    def maps(self, name, resolution=2048, normal_size=1024):
        mat = self.doc["materials"][self.doc["meshes"][0]["primitives"][0]["material"]]
        pbr = mat["pbrMetallicRoughness"]
        maps = {}
        for key, ref, size in [("color", pbr["baseColorTexture"],resolution), ("normal",mat["normalTexture"],normal_size),
                               ("metal",pbr["metallicRoughnessTexture"],1024)]:
            src = self.doc["textures"][ref["index"]]["source"]
            image = Image.open(io.BytesIO(self.view(self.doc["images"][src]["bufferView"])))
            image.thumbnail((size, size), Image.Resampling.LANCZOS)
            maps[key] = f"{name}-{key}.webp"
            image.save(OUT / maps[key], quality=94, method=5)
        return maps


def animations(rig, offset_tolerance=1e-5):
    # Rest-relative local quaternions in captain axes.
    clips = {}
    offsets = None
    for animation in rig.doc["animations"]:
        name = animation["name"]
        data = bytearray()
        for frame in rig.frames(name):
            data.extend(struct.pack("<3f", *point(frame[0][0])))
            skin, local_offsets = [], []
            for i, (p, rotation) in enumerate(frame):
                parent = rig.parents[i]
                q = axis(mul(rotation, inverse(rig.rest[i][1])))
                local = mul(inverse(skin[parent]), q) if i else q
                skin.append(q)
                data.extend(struct.pack("<4h", *(round(32767*x/math.hypot(*local)) for x in local)))
                if i:
                    delta = axis(tuple(x-y for x, y in zip(p, frame[parent][0])))
                    local_offsets.append(transform((0,0,0), inverse(skin[parent]), delta))
            # Meshy keys slightly different hip offsets from the bind pose.
            # Verify they are constant before sharing them across frames.
            if offsets is None:
                offsets = local_offsets
            assert all(math.dist(a, b) < offset_tolerance for a, b in zip(offsets, local_offsets))
        clips[name] = b64(data)
    return dict(parents=rig.parents, offsets=[[0,0,0], *offsets], clips=clips, fps=30)


class Rig(Glb):
    def __init__(self, path):
        super().__init__(path)
        self.ids = self.doc["skins"][0]["joints"]
        nodes = self.doc["nodes"]
        self.names = [nodes[j]["name"].split(":")[-1] for j in self.ids]
        parents = {child: i for i, j in enumerate(self.ids) for child in nodes[j].get("children", [])}
        self.parents = [parents.get(j, -1) for j in self.ids]
        assert self.names[0] == "Hips" and all(0 <= p < i for i, p in enumerate(self.parents) if i)
        self.rest = self.world([nodes[j]["translation"] for j in self.ids],
                               [nodes[j].get("rotation", [0, 0, 0, 1]) for j in self.ids])

    def world(self, positions, rotations):
        result = []
        for i, parent in enumerate(self.parents):
            p, q = positions[i], rotations[i]
            if parent >= 0:
                pos, rot = result[parent]
                p, q = transform(pos, rot, p), mul(rot, q)
            result.append((p, q))
        return result

    def frames(self, name, fixed_lengths=False):
        anim = next(a for a in self.doc["animations"] if a["name"] == name)
        tracks = {}
        for ch in anim["channels"]:
            target, sampler = ch["target"], anim["samplers"][ch["sampler"]]
            values = self.read(sampler["output"])
            times = self.read(sampler["input"])
            assert all(abs(t[0]-i/30) < .0001 for i,t in enumerate(times))
            if target["path"] == "scale":
                assert all(abs(x-1) < .0001 for row in values for x in row)
            tracks[target["node"], target["path"]] = values
        count = len(tracks[self.ids[0],"translation"])
        assert count >= 2 and all(len(values) == count for values in tracks.values())
        for j in self.ids:
            node = self.doc["nodes"][j]
            tracks.setdefault((j,"translation"), [node.get("translation",[0,0,0])]*count)
            tracks.setdefault((j,"rotation"), [node.get("rotation",[0,0,0,1])]*count)
            if fixed_lengths and j != self.ids[0]:
                # Meshy narrows the hip sockets by 0.0078 in these clips.
                # Keep the bind lengths for the common skeleton.
                assert all(math.dist(p,node["translation"]) < .008 for p in tracks[j,"translation"])
        for t in range(count):
            yield self.world([tracks[j,"translation"][t] for j in self.ids],
                             [tracks[j,"rotation"][t] for j in self.ids])

    def clip(self, name, section=None):
        frames = list(self.frames(name, fixed_lengths=True))
        if section:
            frames = frames[slice(*section)]
        packed = bytearray()
        for k, frame in enumerate(frames):
            root = list(axis(frame[0][0]))
            if name == "Standard_Forward_Charge":
                # The game drives the dash. Remove the authored 3.6 m of travel.
                root[1] += (frames[-1][0][0][2]-frames[0][0][0][2])*k/(len(frames)-1)
            packed.extend(struct.pack("<3f", *root))
            skin = []
            for i, (_, rotation) in enumerate(frame):
                # Express the local rotation relative to rest in model axes.
                # FK in the client then only needs the shared bind pivots.
                q = axis(mul(rotation, inverse(self.rest[i][1])))
                parent = self.parents[i]
                local = mul(inverse(skin[parent]), q) if parent >= 0 else q
                skin.append(q)
                packed.extend(struct.pack("<4h", *(round(32767*x/math.hypot(*local)) for x in local)))
        # The charge has a small residual rotation on its final sample.
        # Close the loop after stripping travel, before the client blends clips.
        stride = 12 + 8 * len(self.ids)
        if not section:
            packed[-stride:] = packed[:stride]
        return b64(packed)

    def body(self, name="tempest-body", float_weights=False, resolution=2048, normal_size=1024):
        mesh = self.doc["meshes"][0]["primitives"][0]
        pos, normal, uv, joints, weights = [self.read(mesh["attributes"][k])
            for k in ("POSITION","NORMAL","TEXCOORD_0","JOINTS_0","WEIGHTS_0")]
        faces = self.read(mesh["indices"])
        vertices = bytearray()
        for p, n, tex, js, ws in zip(pos, normal, uv, joints, weights):
            vertices.extend(struct.pack("<3h3bx2H4B", *(round(x*16384) for x in point(p)),
                *(round(x*127) for x in axis(n)), *(round(max(0,min(1,x))*65535) for x in tex),
                *js))
            if float_weights:
                vertices.extend(struct.pack("<2x4f", *ws))
            else:
                weights8 = [round(255*w/sum(ws)) for w in ws]
                weights8[ws.index(max(ws))] += 255-sum(weights8)
                vertices.extend(struct.pack("<4B2x", *weights8))
        wide = len(pos)>65535
        fmt = "<I" if wide else "<H"
        indices = b"".join(struct.pack(fmt, i) for i, in faces)
        part = dict(name=name, vertices=b64(vertices), indices=b64(indices),
                    maps=self.maps(name,resolution,normal_size))
        if wide:
            part["index32"] = True
        if float_weights:
            part["floatWeights"] = True
        return part


def king_tracks(rig):
    # Retarget end effectors, not the untextured 62-bone source mesh.
    # The in-game King's shorter legs and independent gun binding need IK.
    rows = []
    for frame in rig.frames("Running"):
        coords = {name: axis(p) for name, (p, _) in zip(rig.names, frame)}
        def yaw(part):
            a, b = coords["Right"+part], coords["Left"+part]
            return math.atan2(b[1]-a[1], b[0]-a[0])
        row = [coords["Hips"][2], yaw("UpLeg"), yaw("Arm")]
        for side in ("Right", "Left"):
            ankle, toe = coords[side+"Foot"], coords[side+"ToeBase"]
            # The heel lift crosses pi. Unwrap before interpolating samples.
            pitch = math.atan2(ankle[2]-toe[2], ankle[1]-toe[1]) % math.tau
            row.extend([ankle[1], ankle[2], pitch, coords[side+"Hand"][1]])
        rows.append([round(x,5) for x in row])
    return rows


def main(source, relaxed, king):
    rig, idle = Rig(source), Rig(relaxed)
    assert rig.names == idle.names and rig.rest == idle.rest
    anchors = {key: [round(x,7) for x in point(p)] for key, (p, _) in zip(rig.names, rig.rest)}
    clips = dict(idle=idle.clip("Idle_9"), ready=rig.clip("Idle"), walk=rig.clip("Walking"),
                 run=rig.clip("Running"), dash=rig.clip("Standard_Forward_Charge"))
    asset = dict(anchors=anchors, skeleton=dict(parents=rig.parents, clips=clips), parts=[rig.body()])
    (OUT / "tempest.json").write_text(json.dumps(asset,separators=(",",":"))+"\n")
    rows = ",\n".join("  "+json.dumps(row) for row in king_tracks(Rig(king)))
    (ROOT / "js/king-run.js").write_text("// From tools/pack_sovereign.py. Hip Z, hip and shoulder yaw, then right/left\n"
        "// ankle Y/Z, foot pitch and wrist Y at 30 Hz, including the loop boundary.\n"
        "export const kingRun=[\n"+rows+"\n];\n")


if __name__ == "__main__":
    main(*sys.argv[1:])
