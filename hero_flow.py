"""Bake bidirectional motion vectors for the Canvas animation rig.
Optional authoring dependency: opencv-python-headless. No runtime dependency.
"""
import base64
import re
from pathlib import Path
import cv2 as cv
import numpy as np

source=Path("js/crew.js").read_text()
bounds={}
images={}
for name in ("front","back","turn","side",""):
    text=source.split('sheet("'+name+'",[')[1].split(']);')[0] if name else source.split('const designs = [')[1].split('];')[0]
    bounds[name]=[tuple(map(int,m)) for m in re.findall(r'(\d+),\s*(\d+),\s*(\d+),\s*(\d+)\]',text)]
    images[name]=cv.imread("img/crew"+("-"+name+".webp" if name else ".png"),cv.IMREAD_UNCHANGED)

def pose(i,j):
    name=["side","","front","","side","turn","back","turn"][j]
    x,y,w,h=bounds[name][i]
    tile=images[name][y:y+h,x:x+w]
    scale=156/max(w,h)
    mat=np.float32([[scale,0,80-w*scale/2],[0,scale,160-h*scale]])
    tile=cv.warpAffine(tile,mat,(160,160))
    if 3<=j<=5:tile=cv.flip(tile,1)
    alpha=tile[:,:,3].astype(np.float32)/255
    gray=cv.cvtColor(tile,cv.COLOR_BGRA2GRAY)
    return cv.GaussianBlur(((gray*.7+65)*alpha).astype(np.uint8),(5,5),1)

def flow(a,b):
    solver=cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
    solver.setFinestScale(0)
    solver.setVariationalRefinementIterations(12)
    field=solver.calc(a,b,None)
    field=cv.GaussianBlur(field,(0,0),5)
    grid=cv.resize(field,(20,20),interpolation=cv.INTER_AREA)
    return np.clip(np.rint(grid*2),-127,127).astype(np.int8).tobytes()

lines=["// Generated with hero_flow.py. 20x20 signed XY vectors per direction pair.","export const motionFields={"]
for i,key in [(0,"rook"),(2,"wick"),(4,"pearl"),(6,"hex")]:
    frames=[pose(i,j) for j in range(8)]
    raw=b"".join(flow(frames[j],frames[(j+d)%8]) for j in range(8) for d in (1,-1))
    lines.append('  '+key+':"'+base64.b64encode(raw).decode()+'",')
Path("js/motion-fields.js").write_text("\n".join(lines+["};",""]))
