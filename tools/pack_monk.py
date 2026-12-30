"""Pack rig/Dreadwake-Monk.glb after node rig/build.mjs, preserving its mixed frame rates."""
import json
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


if __name__=="__main__":
    pack(Path(sys.argv[1]))
