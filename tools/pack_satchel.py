"""Bake the two Meshy satchels onto one indexed skin (NumPy, OpenImageIO).
Usage: python tools/pack_satchel.py Anchorbound.glb CaptainsTreasure.glb
Run offline only. Coordinates in the output are right, away from spine, up.
"""
import struct, json, sys, tempfile
import numpy as np
import OpenImageIO as oi
from pathlib import Path
def read(path):
    data=Path(path).read_bytes()
    length=struct.unpack_from('<I',data,12)[0]
    doc=json.loads(data[20:20+length])
    def view(i):
        b=doc['bufferViews'][i]
        k=length+28+b.get('byteOffset',0)
        return memoryview(data)[k:k+b['byteLength']]
    def attr(i):
        a=doc['accessors'][i]
        return np.frombuffer(view(a['bufferView']),{5126:'<f4',5125:'<u4'}[a['componentType']]).reshape(a['count'],-1)
    p=doc['meshes'][0]['primitives'][0]
    v,uv,n=[attr(p['attributes'][k]) for k in ['POSITION','TEXCOORD_0','NORMAL']]
    img=doc['images'][doc['textures'][doc['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
    with tempfile.TemporaryDirectory() as tmp:
        f=Path(tmp)/'color.jpg'
        f.write_bytes(view(img['bufferView']))
        tex=oi.ImageInput.open(str(f))
        raw=tex.read_image(format=oi.UINT8)[:,:,:3]
        tex.close()
    h,w,_=raw.shape
    colors=raw[np.int32(uv[:,1]*h)%h,np.int32(uv[:,0]*w)%w]
    return v,n,colors,attr(p['indices']).reshape(-1,3)

OUT = Path(__file__).resolve().parents[1] / "img"
W, H = 512, 384
# Align bottom seam, belt, prong, clasp, anchor medallion and collar.
CLOSED = [-.945, -.78, -.648, -.42, -.36, -.20, -.04, .08, .184, .407, .625, .75]
OPEN = [-.946, -.8, -.649, -.431, -.365, -.247, -.129, -.081, .025, .185, .342, .433]
COURSES = [0, .08, .16, .288, .334, .416, .498, .54, .62, .779, .923, 1.]

def surface(path, full):
    v,n,color,faces=read(path)
    print(path, len(v), 'vertices,', len(faces), 'triangles')
    x,z,y=v.T
    r,g,b=color.T.astype(float)
    marks=OPEN if full else CLOSED
    keep=(z>=marks[0]) & (z<=marks[-1])
    if full:
        # Keep the mouth open. No coins, gems or hanging rope baked
        # into the leather. Replace the lanyard with an independent loop.
        keep &= ~((z>.34) & (r>154) & (g>95))
        keep &= ~((x>.54)&(y>.24)&(z>-.343)&(z<.29)&(r>88)&(g>52))
    x,z,y,c=x[keep],z[keep],y[keep],color[keep]
    scale=1.28 if full else 1.77
    theta=np.arctan2(x,y*scale)
    u=(((theta/np.pi+1)*.5*W).astype(int))%W
    t=np.minimum(H-1,(np.interp(z,marks,COURSES)*H).astype(int))
    radius=np.hypot(x,y*scale)
    # Keep only the outer skin on each ray. Fill undersampled texels
    # across the vertical seam too. No source index is shared across GLBs.
    index=t*W+u
    depth=np.zeros(W*H)
    np.maximum.at(depth,index,radius)
    outer=np.abs(radius-depth[index])<.021
    counts=np.bincount(index[outer],minlength=W*H)
    rows=[]
    for channel in [radius,*c.T]:
        sums=np.bincount(index[outer],channel[outer],minlength=W*H)
        rows.append(sums/np.maximum(counts,1))
    field=np.stack(rows,axis=1).reshape(H,W,4)
    for i in range(32):
        missing=field[:,:,0]==0
        if not missing.any():
            break
        neighbours=sum(np.roll(field,j,axis=axis) for axis in (0,1) for j in (-1,1))
        weight=sum(np.roll(~missing,j,axis=axis).astype(float) for axis in (0,1) for j in (-1,1))
        field[missing]=neighbours[missing]/np.maximum(1,weight[missing,None])
    assert np.all(field[:,:,0]>0)
    # Smooth the geometry alone. Preserve the stitches in the colour bake.
    depth=field[:,:,0]
    for i in range(9):
        pad=np.pad(depth,((1,1),(0,0)),mode='edge')
        depth=(depth*2+pad[2:]+pad[:-2]+np.roll(depth,1,1)+np.roll(depth,-1,1))/6
    cols=np.arange(0,W,8)
    rows=np.linspace(0,H-1,49).round().astype(int)
    a=(cols/W*2-1)*np.pi
    dist=depth[rows[:,None],cols]
    levels=np.interp(rows/(H-1),COURSES,marks)
    px=dist*np.sin(a)*(.306 if full else .224)
    py=(dist*np.cos(a)/scale+(.79 if full else .526))*(.282 if full else .185)
    pz=np.broadcast_to((levels[:,None]-marks[-1])*(.318 if full else .218),px.shape)
    return np.stack((px,py,pz),axis=2),field[:,:,1:]

def pack(empty,treasure):
    closed,flat=surface(empty,False)
    open_,round_=surface(treasure,True)
    # Retain Anchorbound's stitched back panel and Captain's buckle,
    # anchor and wraparound belt. A single UV set avoids a texture swap.
    u=np.abs(np.arange(W)/W-.5)
    v=np.arange(H)[:,None]/H
    # Fill the cut under the rope with the corresponding left gusset.
    round_[:,308:392]=round_[:,203:119:-1]
    open_[:,39:49]=open_[:,25:15:-1]*[-1,1,1]
    blend=np.clip((u-.22)*10,0,1)*np.clip((v-.29)*19,0,1)
    leather=round_*(1-blend[:,:,None])+flat*blend[:,:,None]
    atlas=oi.ImageOutput.create(str(OUT/'satchel.png'))
    atlas.open(str(OUT/'satchel.png'),oi.ImageSpec(W,H,3,oi.UINT8))
    atlas.write_image(np.uint8(leather))
    atlas.close()
    verts=np.concatenate((closed,open_),axis=2)
    assert verts.shape==(49,64,6) and np.abs(verts).max()<.99
    np.rint(verts*32767).astype('<i2').tofile(OUT/'satchel.bin')

if __name__=='__main__':
    pack(*sys.argv[1:])
