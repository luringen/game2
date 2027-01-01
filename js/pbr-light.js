import {link,linkAsync} from "./captain-pass.js";
import {shadowFragment,mountVertex} from "./quay-shaders.js";
import {atmosphere} from "./mystic-electric.js";

// Convolve the night sky, harbour and cabin lights once per context.
const fullScreen=`#version 300 es
out vec2 st;
void main(){
  st=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*st-1.,0.,1.);
}`;
const convolution=`#version 300 es
precision highp float;
precision highp int;
in vec2 st;
out vec4 result;
uniform int face,level;
uniform sampler2D harbor;
${atmosphere}
const float PI=3.14159265;
vec3 sampleRoom(vec3 d){
  vec2 tex=vec2(atan(d.y,d.x)*.15915494+.5,acos(clamp(d.z,-1.,1.))/PI);
  vec3 c=textureLod(harbor,vec2(tex.x,.12+tex.y*.72),2.6).rgb;
  vec3 sea=mix(pow((c+.055)/1.055,vec3(2.4)),c/12.92,lessThanEqual(c,vec3(.04045)));
  vec3 low=hue_indigo*.42+vec3(.025,.013,.012);
  vec3 sky=(vec3(.081,.111,.26)+1.2*hue_indigo+sea*.43)*gain_moon;
  vec3 env=mix(low,sky,smoothstep(-.4,.58,d.z));
  float arch=smoothstep(.03,.12,d.z)*(1.-smoothstep(.59,.72,d.z));
  float opening=smoothstep(.2,.6,d.y)*arch;
  env+=opening*(hue_teal*.44+sea*1.25);
  float moon=max(0.,dot(d,normalize(vec3(-.72,-.44,.48))));
  env+=vec3(.41,.58,1.)*gain_moon*(.87*pow(moon,6.)+4.*pow(moon,68.));
  env+=hue_violet*arch*pow(max(0.,cos(tex.x*18.85)),8.)*.68;
  env+=hue_gold*gain_lantern*arch*pow(max(0.,cos(tex.x*50.265)),24.)*3.1;
  return env;
}
float radical(int i){
  uint x=uint(i);
  x=((x&0x55u)<<1u)|((x&0xaau)>>1u);
  x=((x&0x33u)<<2u)|((x&0xccu)>>2u);
  return float(((x&15u)<<4u)|(x>>4u))/256.;
}
void main(){
  vec2 q=st*2.-1.;
  vec3 n=normalize(face==0?vec3(1.,-q.y,-q.x):face==1?vec3(-1.,-q.y,q.x):
    face==2?vec3(q.x,1.,q.y):face==3?vec3(q.x,-1.,-q.y):
    face==4?vec3(q.x,-q.y,1.):vec3(-q.x,-q.y,-1.));
  vec3 tx=normalize(cross(abs(n.z)<.999?vec3(0,0,1):vec3(1,0,0),n));
  mat3 basis=mat3(tx,cross(n,tx),n);
  bool lut=level<0,irradiance=level==5;
  float rough=lut?st.y:float(level)*.25,a=rough*rough;
  float nv=lut?st.x:1.;
  vec3 v=vec3(sqrt(max(0.,1.-nv*nv)),0.,nv);
  int count=lut||irradiance?128:level==0?1:64;
  vec3 sum=vec3(0.);float weight=0.;
  for(int i=0;i<128;i++){
    if(i>=count)break;
    float phi=2.*PI*(float(i)+.5)/float(count),u=radical(i);
    float h=irradiance?sqrt(1.-u):sqrt((1.-u)/(1.+(a*a-1.)*u));
    vec3 H=vec3(vec2(cos(phi),sin(phi))*sqrt(max(0.,1.-h*h)),h);
    vec3 l=irradiance?H:reflect(-v,H);
    if(l.z<=0.)continue;
    if(lut){
      float vh=max(0.,dot(v,H));
      float smith=2.*nv*l.z/(l.z*sqrt(nv*nv*(1.-a*a)+a*a)+nv*sqrt(l.z*l.z*(1.-a*a)+a*a));
      float f=pow(1.-clamp(vh,0.,1.),5.);
      sum.xy+=vec2(1.-f,f)*smith*vh/max(.00001,h*nv);
    }else{
      float w=irradiance?1.:l.z;
      sum+=w*sampleRoom(basis*l);weight+=w;
    }
  }
  // Square-root encoded radiance allows HDR samples even on RGBA8-only GPUs.
  result=lut?vec4(sum.xy/float(count),0.,1.):vec4(sqrt(sum/(8.*weight)),1.);
}`;

function check(gl){
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("PBR lighting framebuffer");
}
export const prepareProbe=gl=>linkAsync(gl,fullScreen,convolution);

export function bakeProbe(gl,program){
  const target=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.useProgram(program);
  const set=(name,v)=>gl.uniform1i(gl.getUniformLocation(program,name),v);
  set("harbor",2);
  gl.activeTexture(gl.TEXTURE13);
  const cube=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP,cube);
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP,6,gl.RGBA8,128,128);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  for(let i=0;i<6;i++){
    gl.viewport(0,0,128>>i,128>>i);set("level",i);
    for(let j=0;j<6;j++){
      set("face",j);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+j,cube,i);
      check(gl);gl.drawArrays(gl.TRIANGLES,0,3);
    }
  }
  gl.activeTexture(gl.TEXTURE4);
  const saved=gl.getParameter(gl.TEXTURE_BINDING_2D);
  const lut=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,lut);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RG8,128,128);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  for(const d of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,d,gl.CLAMP_TO_EDGE);
  gl.viewport(0,0,128,128);set("level",-1);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,lut,0);
  check(gl);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(target);gl.deleteProgram(program);
  gl.bindTexture(gl.TEXTURE_2D,saved);
  return {lut,saved};
}

const shadowVS=`#version 300 es
layout(location=0) in vec3 position;
${mountVertex}
uniform vec4 lamp;
uniform int face;
void main(){
  vec3 v=mounted(position)-lamp.xyz;
  vec3 q=face<2?v.yzx:face<4?v.zxy:v;
  float w=(face%2==0?1.:-1.)*q.z;
  gl_Position=vec4(q.xy,w-2.*lamp.w,w);
}`;

// One depth layer per point light with six 128² faces packed 3 × 2.
// Even 128 lights fit within WebGL2's guaranteed array layer count.
// The broad phase bins each caster once, independent of the light count.
export function casterCells(mesh){
  const {indices,vertices}=mesh,groups=new Map();
  for(let i=0;i<(mesh.shadowEnd??mesh.oceanStart);i+=3){
    const a=indices[i]*13,b=indices[i+1]*13,c=indices[i+2]*13,kind=vertices[a+11];
    if(kind===3||kind===5||kind===14||kind===15||kind===16||kind===19)continue;
    const x=(vertices[a]+vertices[b]+vertices[c])/3,y=(vertices[a+1]+vertices[b+1]+vertices[c+1])/3;
    const key=Math.floor(x/192)+Math.floor(y/192)*128;
    let group=groups.get(key);
    if(!group){
      group={x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity,tri:[]};
      groups.set(key,group);
    }
    group.x0=Math.min(group.x0,vertices[a],vertices[b],vertices[c]);
    group.x1=Math.max(group.x1,vertices[a],vertices[b],vertices[c]);
    group.y0=Math.min(group.y0,vertices[a+1],vertices[b+1],vertices[c+1]);
    group.y1=Math.max(group.y1,vertices[a+1],vertices[b+1],vertices[c+1]);
    group.tri.push(indices[i],indices[i+1],indices[i+2]);
  }
  const collected=new Uint32Array(indices.length);
  let start=0;
  for(const g of groups.values()){
    g.start=start;g.count=g.tri.length;
    collected.set(g.tri,start);start+=g.count;delete g.tri;
  }
  return {indices:collected.subarray(0,start),cells:[...groups.values()]};
}

export function bakeLocal(gl,mesh,battery,size=128){
  const program=link(gl,shadowVS,shadowFragment),depth=gl.createTexture();
  const target=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  gl.activeTexture(gl.TEXTURE14);
  const array=gl.TEXTURE_2D_ARRAY;
  gl.bindTexture(array,depth);
  gl.texStorage3D(array,1,gl.DEPTH_COMPONENT16,3*size,2*size,mesh.lights.length);
  gl.texParameteri(array,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(array,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  for(const d of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(array,d,gl.CLAMP_TO_EDGE);
  gl.useProgram(program);
  const prev=gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING),buffer=gl.createBuffer();
  const {indices,cells}=mesh.casters??casterCells(mesh);
  const lamp=gl.getUniformLocation(program,"lamp"),face=gl.getUniformLocation(program,"face");
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);
  for(const [index,[x,y,z,k]] of mesh.lights.entries()){
    const r=265*k;
    const visible=cells.filter(c=>c.x1>=x-r&&c.x0<=x+r&&c.y1>=y-r&&c.y0<=y+r);
    const guns=battery?.select(x-r,y-r,x+r,y+r);
    gl.uniform4f(lamp,x,y,z,24*k);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,depth,0,index);
    check(gl);gl.clear(gl.DEPTH_BUFFER_BIT);
    for(let i=0;i<6;i++){
      gl.viewport((i>>1)*size,(i&1)*size,size,size);
      gl.uniform1i(face,i);
      for(const cell of visible)gl.drawElements(gl.TRIANGLES,cell.count,gl.UNSIGNED_INT,4*cell.start);
      if(guns)battery.draw();
    }
  }
  gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,prev);gl.deleteBuffer(buffer);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(target);gl.deleteProgram(program);
  return depth;
}
