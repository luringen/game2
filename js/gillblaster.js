import {blend,closeLoop,decode,matrix,multiply,rotate,sample,turn,worldPose} from "./skin.js";
import {tideclawRig} from "./tideclaw.js";
import {campaign} from "./campaign-rules.js";
import {linkAsync} from "./captain-pass.js";
import {bodySample,recordGuard} from "./blood-pose.js";

const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)};
const bytes=data=>Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));

// The imported quick draw points an ordinary pistol down the forearm.
// Gizmo's barrel is part of the hand, at an angle to the wrist. Register
// its rim in bind space and level it with the enemy's aim on release.
const bore=[-.46,-.865,-.21],rim=[-.792,-.394,-.345];
const pivot=[.15,.25,-.95],height=1.96;
function levelBarrel(q,t){
  const [x,y,z]=rotate(q,bore);
  const lift=.18*Math.sin(Math.PI*Math.min(1,Math.max(0,t/.14)));
  const a=Math.sin(lift),b=Math.cos(lift);
  const fix=[y*a+z*b,-x*a,-x*b,Math.hypot(x,y,z)-y*b+z*a];
  const length=Math.hypot(...fix);
  const aimed=[];
  multiply(aimed,fix.map(n=>n/length),q);
  blend(q,aimed,ease((t+.26)/.18)*(1-ease((t-.12)/.19)));
}

// Same bind pivot, facing, camera pitch and foot offset as the crew atlas.
export function muzzle(f){
  const [x,y,z]=f.muzzle,angle=Math.PI/2-f.meshAngle;
  const c=Math.cos(angle),s=Math.sin(angle);
  return [c*x-s*y,.17-Math.cos(1.095)*(s*x+c*y)-Math.sin(1.095)*z];
}

// Keep the imported bind weights and local rotations. Only the server moves
// the feet across the map. All instances share the same decoded takes.
export function gillRig({anchors,skeleton:{parents,offsets,clips,fps}}){
  const bind=Object.values(anchors),names=Object.keys(anchors),count=bind.length;
  const takes={};
  for(const [name,data] of Object.entries(clips)){
    if(name==="Idle_8")continue; // Looks over both shoulders while standing guard.
    const clip=decode(data,count);
    takes[name]=name==="Left_Slash"||name==="Cowboy_Quick_Draw_Shooting"?clip:closeLoop(clip);
  }
  const frame=()=>({rot:bind.map(()=>[0,0,0,1]),root:[0,0,0]});
  const local=frame(),world={...frame(),pos:[]},spine=names.indexOf("Spine"),hand=names.indexOf("RightHand");
  const tip=rim.map((v,i)=>v-bind[hand][i]);
  return (f,time,calm)=>{
    if(f.gillPose&&(f.holdUntil>time||f.fell!=null))return f.gillPose;
    const out=f.gillPose??=new Float32Array(count*16);
    const idle=takes.Idle_5;
    sample(local,idle,f.seed+(calm?0:time*fps/(idle.length-1)),1);
    if(!calm&&!f.blocked&&f.run>0){
      sample(local,takes.Walking,f.step,ease(f.run*2.7));
      const run=f.role==="raider"||f.role==="captain"?takes.Run_03:takes.Running;
      sample(local,run,f.step,ease((f.run-.38)/.52));
    }
    const t=f.actionTime;
    if(t<.36&&!f.blocked){
      const attack=campaign.attacks[campaign.roles[f.role].attack];
      const charge=Math.max(0,1+Math.min(t,0)/attack.windup);
      const gun=f.role==="gunner";
      // The weapon passes the centreline at frame 23 of the cut. Skip
      // the long cowboy standoff and hold the raised pistol on release.
      const clip=gun?takes.Cowboy_Quick_Draw_Shooting:takes.Left_Slash;
      const key=gun?59+17*charge+Math.max(0,t)*fps:
        9+14*charge+Math.max(0,t)*fps;
      sample(local,clip,key/(clip.length-1),ease(charge*2.6)*(1-ease((t-.10)/.26)),false);
    }
    if(f.blocked)turn(local.rot[spine],0,-.28,0);
    worldPose(local,parents,offsets,world);
    f.muzzle=null;
    if(f.role==="gunner"&&t>-.26&&t<.31&&!f.blocked){
      levelBarrel(world.rot[hand],t);
      f.muzzle=rotate(world.rot[hand],tip).map((v,i)=>
        (v+world.pos[hand][i]-pivot[i])/height);
    }
    for(let i=0;i<count;i++)matrix(out,i*16,world.rot[i],bind[i],world.pos[i]);
    return out;
  };
}

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec4 slot;
layout(location=4) in vec4 motion;
layout(location=5) in vec4 outfit;
layout(location=6) in vec4 light;
layout(location=7) in vec3 incident;
layout(location=8) in vec4 joints;
layout(location=9) in vec4 weights;
uniform highp sampler2D bones;
uniform float weaponJoint;
flat out int gear;
uniform vec4 modelSpace;
uniform vec2 grid;
out vec3 N,P;
out vec2 tex,local;
flat out vec3 tint,fill,source;
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
mat4 joint(int i){
  ivec2 at=ivec2(4*i,gl_InstanceID);
  return mat4(texelFetch(bones,at,0),texelFetchOffset(bones,at,0,ivec2(1,0)),
    texelFetchOffset(bones,at,0,ivec2(2,0)),texelFetchOffset(bones,at,0,ivec2(3,0)));
}
void main(){
  gear=int(joints.x>=weaponJoint);
  mat4 skin=joint(int(joints.x))*weights.x;
  for(int i=1;i<4;i++)if(weights[i]>0.)skin+=joint(int(joints[i]))*weights[i];
  vec3 p=((skin*vec4(position/16384.,1.)).xyz-modelSpace.xyz)/modelSpace.w;
  vec3 n=mat3(skin)*normal;
  float upper=smoothstep(.12,.72,p.z);
  mat2 bank=rot(.14*light.w*upper);
  p.xz=bank*p.xz;n.xz=bank*n.xz;
  float fall=motion.w;
  p.z-=.16*sin(fall*3.14159)*upper;
  mat2 lean=rot(1.33*fall-outfit.w*.21*upper);
  p.yz=lean*p.yz;n.yz=lean*n.yz;
  p.z-=.055*fall;
  mat2 turn=rot(1.57079633-slot.z);
  p.xy=turn*p.xy;n.xy=turn*n.xy;
  p.yz=rot(-1.095)*p.yz;n.yz=rot(-1.095)*n.yz;
  N=n;P=p;tex=uv;tint=outfit.rgb;fill=light.rgb;source=incident;
  local=vec2(p.x,p.y-.41)*grid.y;
  gl_Position=vec4(2.*(slot.xy+vec2(.5)+local)/grid.x-1.,-p.z*.48,1.);
}`;

const fragment=`#version 300 es
precision highp float;
uniform sampler2D pigment,detail,finish;
uniform sampler2D gearColor,gearNormal,gearMetal;
uniform bool guard;
flat in int gear;
in vec3 N,P;
in vec2 tex,local;
flat in vec3 tint,fill,source;
out vec4 result;
void main(){
  vec3 base,bump;
  vec2 material;
  if(gear==1){
    base=texture(gearColor,tex).rgb;
    bump=texture(gearNormal,tex).rgb*2.-1.;
    material=texture(gearMetal,tex).gb;
  }else{
    base=texture(pigment,tex).rgb;
    // Southern guards reuse the same rigs. Tint the cool cloth and armour
    // while preserving gold trim, neutral fur and the bow's own material.
    if(guard&&tint.r>.7){
      float cool=smoothstep(.01,.17,max(base.b,base.g)-base.r);
      float value=max(base.g,base.b);
      if(tint.b<.2){
        // Keep the carved shadows in the white armour. Only the bright
        // tips of the painted crests pick up the Ember red.
        float accent=smoothstep(.115,.19,base.g-base.b)*smoothstep(.41,.6,base.g);
        vec3 pearl=vec3(1.02,1.,1.01)*value*(2.25-1.23*value);
        vec3 scarlet=vec3(1.35,.055,.10)*value;
        base=mix(base,mix(pearl,scarlet,accent),cool);
      }else base=mix(base,tint*value,.88*cool);
    }
    bump=texture(detail,tex).rgb*2.-1.;
    material=texture(finish,tex).gb;
  }
  vec3 n=normalize(N),x=cross(dFdy(P),n),y=cross(n,dFdx(P));
  vec2 a=dFdx(tex),b=dFdy(tex);
  vec3 u=x*a.x+y*b.x,v=x*a.y+y*b.y;
  n=normalize(n*bump.z+.64*(bump.x*u+bump.y*v)*inversesqrt(max(1.e-16,max(dot(u,u),dot(v,v)))));
  if(max(abs(local.x),abs(local.y))>.493)discard;
  vec3 L=normalize(vec3(-.48,.78,.62));
  float key=smoothstep(-.28,.86,dot(n,L));
  float rim=pow(1.-clamp(n.z,0.,1.),2.);
  float facing=smoothstep(-.13,.68,dot(n.xy,source.xy));
  float shine=max(0.,dot(n,normalize(L+vec3(0.,0.,1.))));
  vec3 lit=base*(vec3(.46,.51,.61)+vec3(.81,.75,.66)*key);
  lit+=fill*source.z*facing*(.25*base+.065+.41*rim);
  lit+=pow(shine,mix(27.,8.,material.x))*mix(vec3(.067),base*.48,material.y);
  lit+=rim*key*.22*mix(vec3(.66,.93,1.),tint,.55);
  result=vec4(mix(lit,vec3(.048,.054,.062),.73*smoothstep(.61,.98,rim)),1.);
}`;

export const loadGillblaster=()=>loadGuard("gillblaster",gillRig,pivot,height);
export const loadTideclaw=()=>loadGuard("tideclaw",tideclawRig,[0,0,-.95],1.90);

export async function crewAsset(name){
  const watch=["jade","frostguard","lizard","feline"].includes(name);
  const response=await fetch("img/harbor/"+name+".json"+(watch?"?v=rest1":""));
  if(!response.ok)throw Error("Missing rig "+name);
  const asset=await response.json(),{body}=asset;
  const images=await Promise.all(["color","normal","metal"].map(async key=>{
    const image=new Image();
    image.src="img/"+body.maps[key];await image.decode();
    return image;
  }));
  return {asset,images};
}

export async function loadGuard(name,rig,origin,scale,weapon){
  const {asset,images}=await crewAsset(name),{body}=asset;
  const joint=asset.skeleton.parents.length;
  const pose=rig(asset),width=(joint+(weapon?2:0))*4;
  const vertices=bytes(body.vertices),triangles=new Uint16Array(bytes(body.indices).buffer);
  const surface=bodySample(vertices,body);
  // Keep the weapon out of the hit surface. Attach its vertices to the
  // two extra palette entries so each rank still costs one instanced draw.
  let mesh={vertices,triangles};
  if(weapon){
    const gear=weapon.asset.body,extra=bytes(gear.vertices),offset=vertices.length/24;
    if(offset+extra.length/24>65535)throw Error("Crew mesh too large");
    for(let i=14;i<extra.length;i+=24)for(let j=0;j<4;j++)extra[i+j]+=joint;
    const faces=new Uint16Array(bytes(gear.indices).buffer);
    mesh={vertices:new Uint8Array(vertices.length+extra.length),triangles:new Uint16Array(triangles.length+faces.length)};
    mesh.vertices.set(vertices);mesh.vertices.set(extra,vertices.length);
    mesh.triangles.set(triangles);mesh.triangles.set(faces.map(i=>i+offset),triangles.length);
  }
  return async (gl,capacity,shared)=>{
    const program=await linkAsync(gl,vertex,fragment);
    gl.useProgram(program);
    gl.uniform1f(gl.getUniformLocation(program,"weaponJoint"),joint);
    gl.uniform1i(gl.getUniformLocation(program,"guard"),rig!==gillRig&&rig!==tideclawRig);
    gl.uniform4f(gl.getUniformLocation(program,"modelSpace"),...origin,scale);
    const target=gl.TEXTURE_2D,textures=[];
    for(const [i,name] of ["pigment","detail","finish","bones"].entries()){
      gl.activeTexture(gl.TEXTURE0+i);
      textures[i]=gl.createTexture();
      gl.bindTexture(target,textures[i]);
      gl.uniform1i(gl.getUniformLocation(program,name),i);
      if(i<3){
        gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[i]);
        gl.generateMipmap(target);
      }else{
        gl.texStorage2D(target,1,gl.RGBA32F,width,capacity);
        gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
        gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      }
    }
    if(weapon){
      for(const [i,key] of ["gearColor","gearNormal","gearMetal"].entries()){
        const image=weapon.images[i];
        if(!shared.has(image)){
          const texture=gl.createTexture();
          gl.activeTexture(gl.TEXTURE0+4+i);
          gl.bindTexture(target,texture);
          gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
          gl.generateMipmap(target);
          shared.set(image,texture);
        }
        textures.push(shared.get(image));
        gl.uniform1i(gl.getUniformLocation(program,key),4+i);
      }
    }
    // One row of bone matrices per visible monster, one instanced draw.
    const rows=new Float32Array(width*4*capacity);
    function animate(group,g){
      // All rigs draw into one atlas.
      for(let i=0;i<textures.length;i++){
        gl.activeTexture(gl.TEXTURE0+i);
        gl.bindTexture(target,textures[i]);
      }
      for(let i=0;i<group.length;i++){
        const f=group[i],bones=pose(f,g.time,g.calm);
        rows.set(bones,i*width*4);
        if(g.blood?.level&&f.fell==null)recordGuard(f,g.time,surface,bones,origin,scale);
      }
      gl.activeTexture(gl.TEXTURE3);
      gl.texSubImage2D(target,0,0,0,width,group.length,gl.RGBA,gl.FLOAT,rows);
    }
    return {...mesh,program,animate};
  };
}
