// Packed Mixamo clips share a rest-relative quaternion palette in captain space.
const mix=(a,b,k)=>a+(b-a)*k;
export function multiply(out,left,right){
  // Both operands can alias out. Read all components before writing.
  const x=left[0],y=left[1],z=left[2],w=left[3];
  const a=right[0],b=right[1],c=right[2],d=right[3];
  out[0]=w*a+x*d+y*c-z*b;out[1]=w*b+y*d+z*a-x*c;
  out[2]=w*c+z*d+x*b-y*a;out[3]=w*d-x*a-y*b-z*c;
}

export function turn(q,yaw,pitch,roll){
  // Pre-multiply in the authored Y, X, Z order, without allocating three
  // temporary quaternion arrays per joint. Keep each write for float rigs.
  if(roll){
    const s=Math.sin(roll*.5),c=Math.cos(roll*.5),x=q[0],y=q[1];
    q[0]=s*q[2]+c*x;q[1]=s*q[3]+c*y;q[2]=c*q[2]-s*x;q[3]=c*q[3]-s*y;
  }
  if(pitch){
    const s=Math.sin(pitch*.5),c=Math.cos(pitch*.5),x=q[0],y=q[1];
    q[0]=s*q[3]+c*x;q[1]=c*y-s*q[2];q[2]=c*q[2]+s*y;q[3]=c*q[3]-s*x;
  }
  if(yaw){
    const s=Math.sin(yaw*.5),c=Math.cos(yaw*.5),x=q[0],z=q[2];
    q[0]=c*x-s*q[1];q[1]=c*q[1]+s*x;q[2]=s*q[3]+c*z;q[3]=c*q[3]-s*z;
  }
}

export function rotate(q,v,out=[]){
  const x=q[0],y=q[1],z=q[2],w=q[3],a=v[0],b=v[1],c=v[2];
  const i=2*(y*c-z*b),j=2*(z*a-x*c),k=2*(x*b-y*a);
  out[0]=a+w*i+y*k-z*j;out[1]=b+w*j+z*i-x*k;out[2]=c+w*k+x*j-y*i;
  return out;
}

export function unpackBytes(encoded){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded);
  const raw=atob(encoded),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}

export function decode(encoded,count){
  const bytes=unpackBytes(encoded);
  const frames=[],stride=12+8*count;
  for(let offset=0;offset<bytes.length;offset+=stride){
    const root=new Float32Array(bytes.buffer,offset,3);
    const packed=new Int16Array(bytes.buffer,offset+12,count*4);
    const rot=new Float32Array(packed.length);
    for(let i=0;i<packed.length;i++)rot[i]=packed[i]/32767;
    frames.push({root,rot});
  }
  return frames;
}

// Blend local rotations in a common quaternion hemisphere. This avoids
// matrix shear in the elbows and shoulders and keeps the loop seam smooth.
export function sample(out,clip,phase,weight,loop=true){
  if(weight<=0)return;
  const u=(loop?phase-Math.floor(phase):Math.min(1,Math.max(0,phase)))*(clip.length-1);
  const index=Math.min(clip.length-2,Math.floor(u));
  const a=clip[index],b=clip[index+1],k=u-index;
  for(let j=0;j<3;j++)out.root[j]=mix(out.root[j],mix(a.root[j],b.root[j],k),weight);
  const A=a.rot,B=b.rot;
  for(let i=0;i<A.length;i+=4){
    const d=A[i]*B[i]+A[i+1]*B[i+1]+A[i+2]*B[i+2]+A[i+3]*B[i+3]<0?-k:k;
    const q=out.rot[i/4];
    let x=A[i]*(1-k)+B[i]*d,y=A[i+1]*(1-k)+B[i+1]*d;
    let z=A[i+2]*(1-k)+B[i+2]*d,w=A[i+3]*(1-k)+B[i+3]*d;
    if(weight<1){
      const m=x*q[0]+y*q[1]+z*q[2]+w*q[3]<0?-weight:weight;
      x=q[0]*(1-weight)+x*m;y=q[1]*(1-weight)+y*m;
      z=q[2]*(1-weight)+z*m;w=q[3]*(1-weight)+w*m;
    }
    const inv=1/Math.sqrt(x*x+y*y+z*z+w*w);
    q[0]=x*inv;q[1]=y*inv;q[2]=z*inv;q[3]=w*inv;
  }
}

export function matrix(out,i,q,origin,p){
  const x=q[0],y=q[1],z=q[2],w=q[3],a=origin[0],b=origin[1],c=origin[2];
  out[i]=1-2*(y*y+z*z);out[i+1]=2*(x*y+z*w);out[i+2]=2*(x*z-y*w);
  out[i+4]=2*(x*y-z*w);out[i+5]=1-2*(x*x+z*z);out[i+6]=2*(y*z+x*w);
  out[i+8]=2*(x*z+y*w);out[i+9]=2*(y*z-x*w);out[i+10]=1-2*(x*x+y*y);
  for(let j=0;j<3;j++)out[i+12+j]=p[j]-a*out[i+j]-b*out[i+4+j]-c*out[i+8+j];
  out[i+15]=1;
}

export function blend(q,r,w){
  if(w<=0)return;
  const u=q[0]*r[0]+q[1]*r[1]+q[2]*r[2]+q[3]*r[3]<0?-w:w;
  for(let i=0;i<4;i++)q[i]=q[i]*(1-w)+r[i]*u;
  const inv=1/Math.hypot(q[0],q[1],q[2],q[3]);
  for(let i=0;i<4;i++)q[i]*=inv;
}

// Build masks once from the actual rig. Finger, cloth and weapon helpers
// inherit the branch of their parent regardless of GLB export order.
export function bodyLayers(id,parents){
  const upper=[],lower=[],arms=[],body=[],legs=[];
  for(let i=0;i<parents.length;i++){
    let torso=false,arm=false;
    for(let j=i;j>=0;j=parents[j]){
      if(j===id.LeftShoulder||j===id.RightShoulder)arm=true;
      if(j===id.Spine){torso=true;break}
    }
    (torso?upper:lower).push(i);
    (arm?arms:body).push(i);
    if(!torso&&i!==id.Hips)legs.push(i);
  }
  const inverse=[0,0,0,1],spine=[0,0,0,1];
  // Mix the pelvis first, then express the authored chest orientation in
  // its new frame. Never blend horizontal root travel into simulation XY.
  function overlay(base,action,weight,lowerWeight=0,align=true){
    if(lowerWeight>0){
      base.root[2]=mix(base.root[2],action.root[2],lowerWeight);
      for(const i of lower)blend(base.rot[i],action.rot[i],lowerWeight);
    }
    if(weight<=0)return;
    if(align){
      const hip=base.rot[id.Hips];
      for(let j=0;j<4;j++)inverse[j]=j===3?hip[j]:-hip[j];
      multiply(spine,action.rot[id.Hips],action.rot[id.Spine]);
      multiply(spine,inverse,spine);
    }
    for(const i of upper)blend(base.rot[i],align&&i===id.Spine?spine:action.rot[i],weight);
  }
  return {upper,lower,legs,arms,body,overlay};
}

// Apply the original bind-relative rotations in parent order. The same
// FK path is used to check raw Meshy keys against the GLB off-line.
export function worldPose(local,parents,offsets,out,first=0,end=parents.length){
  // Opt in only for rigs whose positions never escape. Some others keep
  // a socket from the preceding strike, or lend pos entries to an IK solver.
  const positions=out.scratch;
  for(let i=first;i<end;i++){
    const parent=parents[i],q=out.rot[i],p=out.pos[i]=positions?.[i]??[0,0,0];
    if(parent<0){
      for(let j=0;j<3;j++)p[j]=local.root[j];
      for(let j=0;j<4;j++)q[j]=local.rot[i][j];
    }else{
      // Fuse parent rotation and translation here. The generic helpers
      // also accept typed clips and temporary IK vectors of varying shapes.
      const prev=out.rot[parent],r=local.rot[i],v=offsets[i],base=out.pos[parent];
      const x=prev[0],y=prev[1],z=prev[2],w=prev[3];
      const a=r[0],b=r[1],c=r[2],d=r[3];
      q[0]=w*a+x*d+y*c-z*b;q[1]=w*b+y*d+z*a-x*c;
      q[2]=w*c+z*d+x*b-y*a;q[3]=w*d-x*a-y*b-z*c;
      const vx=v[0],vy=v[1],vz=v[2];
      const u=2*(y*vz-z*vy),s=2*(z*vx-x*vz),t=2*(x*vy-y*vx);
      p[0]=vx+w*u+y*t-z*s+base[0];
      p[1]=vy+w*s+z*u-x*t+base[1];
      p[2]=vz+w*t+x*s-y*u+base[2];
    }
  }
}

// Bake the relaxed stance into this rig's decoded idle once. Some Meshy
// idles shift the feet as the chest breathes. Rebase the spine so the
// authored shoulders, hands and weapon retain their world rotations.
export function plantIdle(clip,id,parents){
  const {lower}=bodyLayers(id,parents);
  const a=id.Hips*4,b=id.Spine*4;
  const [x,y,z,w]=clip[0].rot.subarray(a,a+4);
  const inverse=[-x,-y,-z,w],chest=[];
  for(const key of clip){
    const spine=key.rot.subarray(b,b+4);
    multiply(chest,key.rot.subarray(a,a+4),spine);
    multiply(spine,inverse,chest);
    for(const i of lower)for(let k=i*4;k<i*4+4;k++)key.rot[k]=clip[0].rot[k];
    key.root.set(clip[0].root);
  }
  return clip;
}

export function closeLoop(clip){
  const loop=clip.slice(),end=clip.length-1;
  // Distribute the residual seam transform while preserving velocity.
  for(let n=end-2;n<=end;n++){
    const before=clip[n],root=before.root.slice(),rot=before.rot.slice();
    const v=(n-end+3)/3,u=v*v*(3-2*v);
    for(let j=0;j<3;j++)root[j]+=u*(clip[0].root[j]-clip[end].root[j]);
    for(let j=0;j<rot.length;j+=4){
      const q=rot.subarray(j,j+4),start=clip[0].rot.subarray(j,j+4),last=clip[end].rot.subarray(j,j+4);
      const delta=[];
      multiply(delta,start,[-last[0],-last[1],-last[2],last[3]]);
      const fix=[0,0,0,1];
      blend(fix,delta,u);multiply(q,fix,q);
    }
    loop[n]={rot,root};
  }
  return loop;
}
