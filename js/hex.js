import {shade,folds} from "./hex-bake.js";
import {sculpt,add,sub,mul,cross,unit} from "./hex-mesh.js";

const {sin,cos,hypot,PI}=Math;
const tilt=.19,up=Math.sqrt(1-tilt*tilt);
// Weapon artwork is a depth-tested plane through the palm. Fingers curl
// forward of this plane. The forearm and stock pass behind it on turns.
const gripDepth=a=>sin(a)*14+4;
const X=[1,0,0],Z=[0,0,1],vertical=[0,up,-tilt];
const right=a=>[sin(a),-cos(a)*tilt,-cos(a)*up];
const front=a=>[cos(a),sin(a)*tilt,sin(a)*up];
const clamp=x=>Math.max(0,Math.min(1,x));

export function pose(ids,bones,f,t,targets,step,breath){
  const a=f.visualAim??f.angle,gait=f.gait??(f.moving?1:0),phase=f.stride??t*10;
  const jump=sin(PI*clamp((f.hero?.buff?.[1]||0)/.75));
  const run=f.runWeight||0,land=f.land||0,turn=f.turnLean||0;
  const lean=(f.strafe||0)*1.1+turn,shot=f.kick||0;
  const yaw=a+.68*cos(a);
  const r=right(yaw),v=front(yaw);
  const root=[lean-v[0]*shot,land*3+(f.brace||0)*2+breath*.4,0];
  const local=(x,y,z)=>add(root,add(mul(r,x),add(mul(vertical,y),mul(v,z))));
  function put(name,p,x,y,z){
    const i=ids[name]*16;
    bones.set(x,i);bones.set(y,i+4);bones.set(z,i+8);bones.set(p,i+12);bones[i+15]=1;
  }
  function body(name,yaw,p,roll=0){
    const x=right(yaw),c=cos(roll),s=sin(roll);
    put(name,p,add(mul(x,c),mul(vertical,s)),sub(mul(vertical,c),mul(x,s)),front(yaw));
  }
  // Secondary movement pivots about the attachment, not the model origin.
  function hinged(name,parent,x,y,roll){
    const i=ids[parent]*16;
    const axis=k=>[bones[i+k],bones[i+k+1],bones[i+k+2]];
    const u=axis(0),v=axis(4),c=cos(roll),s=sin(roll);
    const dx=add(mul(u,c),mul(v,s)),dy=sub(mul(v,c),mul(u,s));
    const at=add(axis(12),add(mul(sub(u,dx),x),mul(sub(v,dy),y)));
    put(name,at,dx,dy,axis(8));
  }
  function link(name,start,end,length){
    const y=mul(sub(end,start),1/length);
    const x=unit(cross(y,Math.abs(y[2])>.94*hypot(...y)?X:Z));
    put(name,start,x,y,unit(cross(x,y)));
  }
  const sway=step*.055+turn*.04;
  body("coat",yaw+.12*step,root,sway);
  hinged("vials","coat",-7,1,.045*sin(t*4)+.13*step-.1*turn);
  const neck=add(root,mul(v,run*1.6));
  body("face",yaw,neck,sway*.4);
  body("hat",yaw-.045*turn,neck,sway*.65+.013*breath);
  hinged("gem","hat",-21,-30,.105*sin(3*t)+.18*step-.21*turn);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const drift=.058*sin(t*3+i+s)+.063*step+.048*turn+.065*s*(land-shot);
      hinged("curl"+s+":"+i,"face",s*(2+i*3),-12,drift);
    }
    const lift=(.5+.5*cos(phase+(s<0?PI:0)))**3*gait*(3+run*2);
    const stride=s*sin(phase)*(6+run*2);
    const hip=local(s*5,3,0);
    const foot=add(local(s*8.6,16.3-lift-jump*(4+s*2)-land*3,1),
      [(f.walkX??gait*v[0])*stride,(f.walkY??gait*sin(a))*stride*.4,(f.walkY??gait*sin(a))*stride]);
    const knee=add(mul(add(hip,foot),.5),mul(v,1+lift*.48+land*2+jump*1.6));
    link("thigh"+s,hip,knee,8);link("shin"+s,knee,foot,8);
    body("boot"+s,yaw-s*.26,foot,s*lift*.05);
    const target=targets[s>0?1:0];
    const shoulder=local(s*9.5,-5,0);
    const wrist=target?[target[0],target[1],gripDepth(a)]:
      local(s*18,6+s*step*1.6+breath*.55,-2-s*step*6);
    const elbow=add(mul(add(shoulder,wrist),.5),add(mul(r,s*3),[0,4.7+shot,-2]));
    link("arm"+s,shoulder,elbow,10);
    link("sleeve"+s,elbow,wrist,11);
    const grip=target?target[3]:PI*.5+s*.18+step*.25;
    put("palm"+s,wrist,[cos(grip),sin(grip),0],[-sin(grip),cos(grip),0],Z);
    for(let j=0;j<4;j++){
      const spread=target?(j===0?-.24*shot:0):(j-1.5)*(.16+.055*breath);
      hinged("digit"+s+":"+j,"palm"+s,0,j*1.48-2.1,spread);
    }
  }
}

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 material;
layout(location=3) in float joint;
layout(location=4) in float access;
out float visibility;
uniform float plane;
uniform vec3 cloth;
uniform bool gear;
uniform mat4 bones[40];
out vec3 N,P;
out vec4 M;
void main(){
  if(gear){
    vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
    gl_Position=vec4(p,-plane/100.,1.);
    P=vec3(.5+p*vec2(.5,-.5),0.);
    return;
  }
  mat4 b=bones[int(joint)];
  vec3 local=position;
  // Joint zero contains the coat. Pin the sash and let the hem trail the hips.
  if(joint==0.){
    float hem=smoothstep(3.,14.,local.y);
    local.z-=hem*cloth.x;
    local.x+=hem*(cloth.y+cloth.z*sin(.46*local.z));
  }
  vec3 p=(b*vec4(local,1.)).xyz;
  visibility=access;
  // Inverse transpose for stretched sleeves and shin bones.
  vec3 u=b[0].xyz,v=b[1].xyz,w=b[2].xyz;
  N=normalize(mat3(cross(v,w),cross(w,u),cross(u,v))*normal);
  P=position; M=material;
  gl_Position=vec4(p.x/100.,-p.y/100.,-p.z/100.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 N,P;
in vec4 M;
in float visibility;
uniform vec2 lighting;
uniform bool gear;
uniform sampler2D gun,atlas;
out vec4 result;
void main(){
  if(gear){
    result=texture(gun,P.xy);
    if(result.a<.004)discard;
    return;
  }
  vec3 n=normalize(N);
  if(n.z<0.)n=-n;
  float sun=dot(n,normalize(vec3(-.48,-.85,.56)));
  float rim=pow(1.-clamp(n.z,0.,1.),3.);
  float metal=step(.5,M.a);
  float grain=fract(sin(dot(floor(P*3.),vec3(57.,113.,17.)))*891.4);
  float reflection=max(0.,dot(n,normalize(vec3(-.25,-.51,1.))));
  bool leather=M.r>M.b&&M.r<.48;
  bool skin=M.b>M.r&&M.r>.53;
  vec2 tile=vec2(leather||skin?1.:0.,M.r>M.b?1.:0.);
  vec2 coord=vec2(P.x+.49*P.z,P.y-.32*P.z)/(skin?10.:19.);
  vec2 uv=tile*.5+.02+.46*abs(fract(coord*.5)*2.-1.);
  vec3 paint=texture(atlas,uv).rgb;
  float wear=max(paint.r,paint.b);
  float relief=skin?1.+(wear-.69)*1.6:leather?1.+(wear-.41)*1.8:
    metal>.5?1.+(wear-.83)*1.85:1.+(wear-.45)*1.65;
  vec3 col=M.rgb*clamp(relief,.38,1.52)*(.37+.85*max(sun,0.)+.055*grain);
  col+=vec3(1.,.88,.75)*pow(reflection,16.+32.*metal)*(.17+.62*metal);
  col+=vec3(.18,.48,.86)*sqrt(rim)*max(0.,dot(n,vec3(-.72,-.7,0.)));
  // Warm bounce light, cool edges and contact shadow beneath the brim.
  col+=vec3(.22,.08,.04)*max(0.,n.y)*rim;
  col*=mix(vec3(.29,.22,.38),vec3(1.09,1.08,1.12),visibility);
  col*=smoothstep(-.08,.38,n.z)*.68+.32;
  col+=vec3(.18,.52,.9)*rim*max(-n.x*.8-n.y*.7,0.);
  if(skin)col+=vec3(.22,.07,.29)*pow(reflection,9.);
  if(M.a>1.5)col=M.rgb*(.62+.65*n.z)+vec3(.39,.17,.24)*pow(reflection,6.);
  result=vec4(col*lighting.x+lighting.y,1.);
}`;

function build(canvas,gl){
  const {vertices,indices,joints}=sculpt();
  // The Blender bake shares the vertex order of sculpt(). Apply in joint
  // space before upload, so it follows pose changes without per-frame work.
  if(shade.length===vertices.length/11){
    for(let i=0;i<folds.length;i+=4){
      const offset=folds[i]*11;
      for(let d=0;d<3;d++)vertices[offset+d]+=folds[i+d+1]*.01;
    }
  }
  const ids=Object.fromEntries(joints.map((key,i)=>[key,i]));
  const bones=new Float32Array(joints.length*16);
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  for(const [target,data] of [[gl.ARRAY_BUFFER,vertices],[gl.ELEMENT_ARRAY_BUFFER,indices]]){
    gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,data,gl.STATIC_DRAW);
  }
  for(const [i,n,start] of [[0,3,0],[1,3,3],[2,4,6],[3,1,10]]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,start*4);
  }
  if(shade.length===vertices.length/11){
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,Uint8Array.from(shade,c=>c.charCodeAt(0)),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4,1,gl.UNSIGNED_BYTE,true,0,0);
  }else gl.vertexAttrib1f(4,1);
  const matrices=gl.getUniformLocation(program,"bones[0]"),light=gl.getUniformLocation(program,"lighting");
  const cloth=gl.getUniformLocation(program,"cloth");
  const plane=gl.getUniformLocation(program,"plane"),gear=gl.getUniformLocation(program,"gear");
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.uniform1i(gl.getUniformLocation(program,"atlas"),1);
  gl.activeTexture(gl.TEXTURE1);
  const atlas=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,atlas);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));
  gl.activeTexture(gl.TEXTURE0);
  const image=new Image();
  image.onload=()=>{
    if(!gl.isTexture(atlas))return;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,atlas);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
  };
  image.src="img/hex-materials.png";
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  return (c,f,t,sky,targets,step,breath,weapon)=>{
    if(gl.isContextLost())return false;
    // A close-up can occupy far more pixels than an actor on deck.
    // Allocate the larger buffer only once, without resizing between actors.
    const transform=c.getTransform();
    const scale=hypot(transform.a,transform.b);
    const pixels=scale>3.5?1200:scale>1.8?720:400;
    if(canvas.width<pixels)canvas.width=canvas.height=pixels;
    gl.viewport(0,0,pixels,pixels);
    gl.scissor(0,0,pixels,pixels);
    gl.enable(gl.SCISSOR_TEST);
    pose(ids,bones,f,t,targets,step,breath);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(matrices,false,bones);
    gl.uniform3f(cloth,1.35*(f.forward||0)+.23*breath,
      .83*(f.turnLean||0)-.62*(f.strafe||0),.55*step+.12*sin(3*t));
    gl.uniform2f(light,1-.14*(sky?.strength||0),.44*(f.hitFlash||0));
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
    if(weapon){
      gl.enable(gl.BLEND);
      gl.uniform1i(gear,1);
      gl.uniform1f(plane,gripDepth(f.visualAim??f.angle)+.9);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,weapon);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.uniform1i(gear,0);
      gl.disable(gl.BLEND);
    }
    c.drawImage(canvas,0,canvas.height-pixels,pixels,pixels,-100,-100,200,200);
    return true;
  };
}

let render;
export function drawHex(...args){
  if(render===undefined){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=400;
    const gl=canvas.getContext("webgl2",{alpha:true,antialias:true});
    canvas.addEventListener("webglcontextlost",e=>e.preventDefault());
    canvas.addEventListener("webglcontextrestored",()=>{render=undefined});
    try{render=gl&&build(canvas,gl)}catch(e){console.error(e);render=null}
  }
  return render&&render(...args);
}
