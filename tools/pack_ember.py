"""Blender -b -P tools/pack_ember.py -- Emberclaw_texture.glb"""
import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import pack_violet as baker

ramp=baker.ramp
anchors=dict(Spine=[0,0,.01],Head=[0,0,.44],Hair=[-.22,0,.55],
             Scarf=[0,.18,-.34],Hips=[0,0,-.15],Coat=[0,0,-.2])
for side,s in [('Right',-1),('Left',1)]:
    for key,p in dict(Arm=[s*.30,-.10,.31],ForeArm=[s*.45,-.155,.08],
                      Hand=[s*.55,-.24,-.12],Fingers=[s*.55,-.305,-.21],
                      UpLeg=[s*.20,0,-.21],Leg=[s*.27,-.055,-.54],Foot=[s*.32,0,-.82]).items():
        anchors[side+key]=p

def skin(x,y,z):
    x-=.12
    i=6 if x<0 else 13
    r=abs(x)
    if z>.405:
        head=ramp(.405,.535,z)
        ribbon=ramp(.235,.46,-x)*ramp(.68,.56,z)
        return [(1,head*(1-ribbon)),(2,head*ribbon)]
    if x<-.36 and y>.04 and z>-.74:
        return [(3,ramp(.33,.63,-x)),(4,1-ramp(.33,.63,-x))]
    if z>-.36 and r>.22 and y<.04:
        lower=ramp(.28,-.03,z)
        arm=ramp(.22+.11*lower,.355+.078*lower,r)*ramp(.407,.28,z)
        arm*=ramp(.04,-.09,y)*ramp(-.36,-.31,z)
        elbow=ramp(.17,.015,z)
        hand=ramp(-.04,-.15,z)
        if arm>.01:return [(i,arm*(1-elbow)),(i+1,arm*(elbow-hand)),(i+2,arm*hand)]
    if z<.01:
        leg=ramp(-.19,-.4,z)
        knee=ramp(-.45,-.66,z)
        boot=ramp(-.72,-.83,z)
        if boot:return [(i+5,1-boot),(i+6,boot)]
        flap=max(ramp(-.205,-.31,y),ramp(.175,.06,r))*ramp(-.695,-.55,z)*ramp(-.11,-.26,z)
        if z<-.4:return [(5,flap),(i+4,(1-knee)*(1-flap)),(i+5,knee*(1-flap))]
        return [(5,flap),(4,(1-flap)*(1-leg)*ramp(.01,-.14,z)),(i+4,(1-flap)*leg)]
    return []

def encode(v,n,uv,weapon):
    data=baker.vertex(v,n,uv,weapon)
    return (int((v.x-.12)*16384)).to_bytes(2,'little',signed=True)+data[2:]

baker.anchors=anchors
baker.skin=skin
body=baker.pack(sys.argv[-1],"ember-body",62000,2048,encode)
(baker.out/"ember.json").write_text(json.dumps(dict(parts=[body],anchors=anchors),separators=(",",":")))
