"""Build the four original character skins. Run with NumPy (Blender's bundled
Python works) after reduce_oracle.py. Arguments: GLB directory, oracle.npz.
"""
from legend_maps import ATLAS, NAMES, OUT, source
import base64
import json
import sys
import numpy as np

BONES = ("Hips Chest Head LeftArm LeftForeArm LeftHand RightArm RightForeArm RightHand "
         "LeftUpLeg LeftLeg LeftFoot RightUpLeg RightLeg RightFoot LeftWing LeftTip "
         "RightWing RightTip Tail TailEnd Blade Book Orb Train").split()


def read(g, f, base, index):
    a = g['accessors'][index]
    view = g['bufferViews'][a['bufferView']]
    dtype = {5121:'u1',5123:'u2',5125:'u4',5126:'f4'}[a['componentType']]
    f.seek(base+view.get('byteOffset',0)+a.get('byteOffset',0))
    width = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    return np.fromfile(f,dtype,count=width*a['count']).reshape(-1,width)


def b64(buf):
    return base64.b64encode(buf.tobytes()).decode()


def authored(hero, ids, weights):
    # Remap the source deform bones (including twist, fingers and toes)
    # onto a common, small, rest-relative palette. Preserve blended weights.
    mapping = np.zeros(150,dtype=np.uint8)
    if hero=='drake':
        mapping[4:8]=19
        mapping[8:11]=20
        mapping[11:19]=1
        mapping[19]=2
        for start,k in [(20,3),(45,6)]:
            mapping[start:start+3]=k
            mapping[start+3:start+5]=k+1
            mapping[start+5:start+25]=k+2
        for start,k in [(70,9),(76,12)]:
            mapping[start:start+6]=[k,k+1,k+2,k+2,k+1,k]
        for start,k in [(82,15),(91,17)]:
            mapping[start:start+4]=k
            mapping[start+4:start+9]=k+1
    else:
        mapping[56:61]=1
        mapping[61:77]=2
        mapping[77:85]=[1,3,4,4,4,4,4,4]
        mapping[85:106]=5
        mapping[106:109]=3
        mapping[109:114]=[1,6,6,6,6]
        mapping[114:120]=7
        mapping[120:]=8
        mapping[4:28]=9
        mapping[6:20]=11
        mapping[20:25]=10
        mapping[28:52]=12
        mapping[33:49]=14
        mapping[49:52]=13
    return mapping[ids], weights


def posed(hero, mesh, coords):
    x,y,z = coords.T
    joints = np.ones((len(x),4),dtype=np.uint8)
    w = np.zeros(joints.shape)
    w[:,0]=1
    if hero=='kalestra' and mesh in (3,4,5):
        joints[:,0]={2:24,3:22,4:22,5:23}[mesh]
    elif hero in ('aelthira','kalestra'):
        oracle=hero=='aelthira'
        def smooth(x,lo,hi):
            t=np.clip((x-lo)/(hi-lo),0,1)
            return t*t*(3-2*t)
        # Bind the long gowns to a trailing pivot, with a soft waist.
        hem=1-smooth(z,-.62,.08)
        head=smooth(z,.4,.61)
        arm=smooth(abs(x-.09 if oracle else x),.19,.33)*smooth(z,-.23,-.04)
        if mesh==2 and not oracle:
            skirt=(z<.11)&((y>.18)|(abs(x)>.54)|(z<-.06)|(abs(x)<.23))
            arm=np.where(skirt,0,arm)
        if oracle:
            # Hand, shaft and finial travel together.
            staff=(x>.305)&(y<np.where(z<-.6,-.39,-.33))
            arm=np.where(staff,1,arm)
        joints[:]=[1,2,24,3]
        joints[x<0,3]=6
        w[:,0]=(1-hem)*(1-head)*(1-arm)
        w[:,1]=head*(1-arm)
        w[:,2]=hem*(1-arm)
        w[:,3]=arm
    return joints, w


def build(hero):
    f, g, start = source(hero)
    order, columns, tile = ATLAS[hero]
    rows = (len(order)+columns-1)//columns
    parts=[]
    vb, ib = [], []
    def flush():
        parts.append(dict(name=hero, maps={k:hero+'-'+k+'.webp' for k in ('color','metal','normal')},
                          vertices=b64(np.vstack(vb)),indices=b64(np.vstack(ib).astype('<u2'))))
        vb.clear()
        ib.clear()
    anchors = [[0.,0.,0.] for _ in BONES]
    def get(index):
        return read(g,f,start,index)
    if hero in ('drake','samurai'):
        inv = get(g['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        raw = np.linalg.inv(inv)[:,:3,3]
        bone_ids = ([3,11,19,21,23,25,46,48,50,70,71,72,76,77,78,83,86,92,95,4,7]
                    if hero=='drake' else [2,57,61,106,80,85,111,115,120,25,20,6,29,49,33])
        for i,j in enumerate(bone_ids):
            anchors[i]=transform(hero,raw[j]).tolist()
        anchors[21]=anchors[8]
    else:
        anchors[0:4]=[[0,0,.03],[0,0,.17],[0,-.08,.54],[.19,0,.39]]
        anchors[5:7]=[[.465,.12,.005],[-.19,0,.39]]
        anchors[8]=[-.434,-.22,.16]
        anchors[22:25]=[[-.48,-.34,.40],[.47,.125,.11],[0,0,.03]]
        if hero=='aelthira':
            anchors[5]=[.43,-.36,.33]
    for i,mesh in enumerate(g['meshes']):
        p=mesh['primitives'][0]
        if p['material'] not in order:
            continue  # Kalestra presentation plane and baked floating streaks
        if hero=='aelthira':
            tmp=np.load(sys.argv[2])
            pos,norm,uv,tri=(tmp[name] for name in ['pos','norm','uv','tri'])
            uv[:,1]=1-uv[:,1]
        else:
            pos,norm,uv=(get(p['attributes'][name]) for name in ('POSITION','NORMAL','TEXCOORD_0'))
            tri=get(p['indices']).reshape(-1,3)
        if hero=='samurai' and i==6:
            # Loose katana: match the grip rather than the scene origin.
            pos=pos[:,[0,2,1]]*[1,-1,1]+np.array(anchors[8])+[0,-.106,0]
            norm=norm[:,[0,2,1]]*[1,-1,1]
        else:
            pos=transform(hero,pos)
            if hero=='samurai':
                norm=norm[:,[0,2,1]]*[1,-1,1]
        if 'JOINTS_0' in p['attributes']:
            joints,w=authored(hero,get(p['attributes']['JOINTS_0']),get(p['attributes']['WEIGHTS_0']))
        else:
            if hero=='kalestra' and i in (3,4):
                tri=tri[pos[tri,2].mean(1)>0]
            joints,w=posed(hero,i,pos)
            if hero=='samurai':
                joints[:,0]=21
        # Some UV islands repeat across atlas tiles. Split at triangle seams.
        u=uv[tri]
        u-=np.floor(u.mean(axis=1,keepdims=True))
        col=order.index(p['material'])
        uv=(np.clip(u.reshape(-1,2),2/tile,1-2/tile)+[col%columns,col//columns])/[columns,rows]
        packed=np.zeros((len(pos),24),dtype=np.uint8)
        assert np.max(np.abs(pos))<2
        packed[:,:6]=np.round(pos*16384).astype('<i2',order='C').view('u1').reshape(-1,6)
        packed[:,6:9]=np.round(norm*127).astype('i1').view('u1')
        packed[:,14:18]=joints
        weight=np.rint(w*255/w.sum(axis=1,keepdims=True)).astype('i4')
        weight[np.arange(len(pos)),w.argmax(axis=1)]+=255-weight.sum(axis=1)
        packed[:,18:22]=weight
        packed=packed[tri.reshape(-1)]
        packed[:,10:14]=np.rint(uv*65535).astype('<u2',order='C').view('u1').reshape(-1,4)
        unique,ids=np.unique(packed.view('V24').ravel(),return_inverse=True)
        if sum(map(len,vb))+len(unique)>65535:
            flush()
        assert len(unique)<=65535
        ib.append(ids.reshape(-1,3)+sum(map(len,vb)))
        vb.append(unique.view('u1').reshape(-1,24))
        if hero=='aelthira':
            break
    flush()
    data=dict(anchors={k:np.round(v,5).tolist() for k,v in zip(BONES,anchors)},parts=parts)
    dest=OUT/(hero+'.json')
    dest.write_text(json.dumps(data,separators=(',',':')))
    print(hero,dest.stat().st_size,len(parts), flush=True)


def transform(hero,p):
    if hero=='samurai':
        return p[..., [0,2,1]]*[.0096,-.0096,.0096]+[0,-.064,-.911]
    if hero=='drake':
        return p*.0108+[0,0,-.95]
    if hero=='kalestra':
        return p*.0108+[.061,.059,-.145]
    return p*.95+[0,0,-.022]


for hero in sys.argv[3:] or NAMES:
    build(hero)
