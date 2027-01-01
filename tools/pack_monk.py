"""Pack rig/Dreadwake-Monk.glb after node rig/build.mjs, preserving its mixed frame rates."""
import json
import math
import sys
from pathlib import Path
from pack_sovereign import OUT, Rig, animations, point


class Monk(Rig):
    def frames(self, name):
        anim=next(a for a in self.doc["animations"] if a["name"]==name)
        times={k["input"] for k in anim["samplers"]}
        assert len(times)==1
        self.times[name]=[t for t, in self.read(times.pop())]
        tracks={}
        for ch in anim["channels"]:
            key=ch["target"]
            track=anim["samplers"][ch["sampler"]]
            values=self.read(track["output"])
            assert len(values)==len(self.times[name])
            if key["path"]=="scale":
                assert all(abs(n-1)<.0001 for row in values for n in row)
            tracks[key["node"],key["path"]]=values
        for t in range(len(self.times[name])):
            def value(j,path,default):
                if (j,path) in tracks:return tracks[j,path][t]
                return self.doc["nodes"][j].get(path,default)
            yield self.world([value(j,"translation",[0,0,0]) for j in self.ids],
                             [value(j,"rotation",[0,0,0,1]) for j in self.ids])


def pack(source):
    rig=Monk(source)
    rig.times={}
    skeleton=animations(rig,offset_tolerance=.009)
    assert len(rig.names)==67 and len(skeleton["clips"])==28
    skeleton["times"]=rig.times
    del skeleton["fps"]
    data=dict(anchors={name:point(p) for name,(p,_) in zip(rig.names,rig.rest)},
              skeleton=skeleton,parts=[rig.body("monk",resolution=4096,normal_size=4096)])
    (OUT/"monk.json").write_text(json.dumps(data,separators=(",",":"))+"\n",encoding="utf-8",newline="\n")


def add_punches(sources):
    """Append the standalone Meshy takes without re-encoding the existing mesh."""
    path=OUT/"monk.json"
    data=json.loads(path.read_bytes())
    skeleton=data["skeleton"]
    names={"Boxing_Guard_Prep_Straight_Punch", "Punch_Combo"}
    for source in sources:
        rig=Monk(source)
        rig.times={}
        extra=animations(rig,offset_tolerance=.009)
        name,=extra["clips"]
        if (name not in names or rig.names!=list(data["anchors"])
                or rig.parents!=skeleton["parents"]
                or any(math.dist(a,b)>.009 for a,b in zip(extra["offsets"],skeleton["offsets"]))):
            raise ValueError(f"Incompatible Monk take {source}")
        names.remove(name)
        skeleton["clips"][name]=extra["clips"][name]
        skeleton["times"][name]=rig.times[name]
    if names:
        raise ValueError(f"Missing takes {names}")
    path.write_text(json.dumps(data,separators=(",",":"))+"\n",encoding="utf-8",newline="\n")


if __name__=="__main__":
    if sys.argv[1]=="--punches":
        add_punches(map(Path,sys.argv[2:]))
    else:
        pack(Path(sys.argv[1]))
