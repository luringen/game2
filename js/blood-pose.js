// The server silhouette is a conservative union of gait frames. Snap its
// confirmed contact to a vertex of the pose the player actually saw. Keep
// a small stratified sample of the body only, never the prop/weapon passes.
const views=new WeakMap(),poses=new WeakMap();

export function bodySample(vertices,part){
  const step=part.floatWeights?36:part.skin8?32:24;
  const count=Math.min(768,vertices.length/step);
  const bytes=new Uint8Array(count*step);
  for(let i=0;i<count;i++){
    const src=Math.floor((i+.5)*(vertices.length/step)/count)*step;
    bytes.set(vertices.subarray(src,src+step),i*step);
  }
  return {bytes,step,data:new DataView(bytes.buffer)};
}

export function beginPoses(ctx,enabled,t){
  if(!ctx)return;
  if(!enabled){views.delete(ctx);return}
  const v=views.get(ctx)??{};
  v.camera=ctx.getTransform().inverse();
  v.time=t;
  views.set(ctx,v);
}

// Store the pose because the same rig and joint array are shared by all
// players of this class. Only skin the sample when a hit actually arrives.
export function recordPose(ctx,f,screen,body,pose,angle,scale,zoom){
  const view=views.get(ctx);
  if(!view||!body||f.echo||f.fallen||f.previewRim)return;
  let p=poses.get(f);
  if(!p||p.pose.length!==pose.length){
    p={pose:new Float32Array(pose.length)};
    poses.set(f,p);
  }
  p.pose.set(pose);
  p.body=body;p.pixels=37.44*scale/zoom;
  p.pitch=.484;p.up=.875;
  p.c=Math.cos(angle);p.s=Math.sin(angle);p.time=view.time;
  // Remove only the camera. Preserve recoil, leap, facing and body scale.
  const v=view.camera;
  p.a=v.a*screen.a+v.c*screen.b;p.b=v.b*screen.a+v.d*screen.b;
  p.skew=v.a*screen.c+v.c*screen.d;p.d=v.b*screen.c+v.d*screen.d;
  const offset=22*(1-scale)-9.6*scale;
  p.x=v.a*screen.e+v.c*screen.f+v.e-(f.leap??f).x+p.skew*offset;
  p.y=v.b*screen.e+v.d*screen.f+v.f-(f.leap??f).y+p.d*offset;
}

// Each skinned island guard owns its palette already. The monster atlas
// has a different pitch and normalises each rig around its foot pivot.
export function recordGuard(f,time,body,pose,origin,scale){
  let p=poses.get(f);
  if(!p){
    p={a:1,b:0,skew:0,d:1,pitch:Math.cos(1.095),up:Math.sin(1.095)};
    poses.set(f,p);
  }
  const a=f.meshAngle??f.angle;
  p.c=Math.cos(a);p.s=Math.sin(a);p.time=time;
  p.body=body;p.pose=pose;p.pixels=f.height/scale;
  const [x,y,z]=origin;
  p.x=-p.pixels*(p.s*x-p.c*y);
  p.y=f.height*.17+p.pixels*(p.pitch*(p.c*x+p.s*y)+p.up*z)
    -62*Math.sin(Math.PI*(f.air||0)/.75);
}

export function poseContact(f,time,dx,dy){
  const p=poses.get(f);
  if(!p||time<p.time||time-p.time>.25)return null;
  const {pose,body:{step,data,bytes}}=p;
  let nearest=Infinity;
  for(let i=0;i<bytes.length;i+=step){
    const x=data.getInt16(i,true)/16384,y=data.getInt16(i+2,true)/16384,z=data.getInt16(i+4,true)/16384;
    let u=0,v=0,w=0;
    for(let j=0;j<(step===32?8:4);j++){
      const b=i+j+(j>=4?4:0);
      const k=step===36?data.getFloat32(i+20+j*4,true):bytes[b+18]/255;
      if(!k)continue;
      const m=16*bytes[b+14];
      u+=k*(pose[m]*x+pose[m+4]*y+pose[m+8]*z+pose[m+12]);
      v+=k*(pose[m+1]*x+pose[m+5]*y+pose[m+9]*z+pose[m+13]);
      w+=k*(pose[m+2]*x+pose[m+6]*y+pose[m+10]*z+pose[m+14]);
    }
    const a=p.pixels*(p.s*u-p.c*v);
    const b=-p.pixels*(p.pitch*(p.c*u+p.s*v)+p.up*w);
    const sx=p.x+p.a*a+p.skew*b,sy=p.y+p.b*a+p.d*b;
    const distance=(sx-dx)**2+(sy-dy)**2;
    if(distance<nearest){
      nearest=distance;
      p.hitX=sx;p.hitY=sy;
    }
  }
  return nearest<Infinity?p:null;
}
