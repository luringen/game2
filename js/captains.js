import {contact,drawModel} from "./model-art.js";
import {rigFor,profiles} from "./captain-motion.js";
const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;

layout(location=4) in vec4 bone;
layout(location=5) in vec4 weight;
uniform mat4 joints[61];
uniform vec2 view;
out vec3 n;
out vec2 tex;
out vec3 world;
uniform vec2 storm;

void main(){
  mat4 skin=mat4(0.);
  for(int i=0;i<4;i++) skin+=joints[int(bone[i])]*weight[i];
  vec3 p=(skin*vec4(position/16384.,1.)).xyz;
  vec3 side=vec3(view.y,-view.x,0.), forward=vec3(-view.x,-view.y,0.);
  vec3 up=vec3(0.,0.,1.);
  mat3 cam=transpose(mat3(side,.875*up-.484*forward,.484*up+.875*forward));
  vec3 norm=mat3(skin)*normal;
  if(storm.y>0.){
    float w=1.-smoothstep(-.86,-.27,position.z/16384.);
    float twist=w*(.46*sin(storm.x*2.3)+.19*sin(storm.x*3.1+w*3.));
    mat2 spin=mat2(cos(twist),sin(twist),-sin(twist),cos(twist));
    p.xy=spin*p.xy;norm.xy=spin*norm.xy;
  }
  vec3 q=cam*p;
  gl_Position=vec4(q.x/2.5,q.y/2.5,-q.z/4.,1.);
  world=q;n=cam*norm;tex=uv;
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 n;
in vec2 tex;
in vec3 world;
uniform bool materials;
uniform sampler2D normalMap,metalMap;

uniform sampler2D skinMap;
uniform vec2 light;
out vec4 result;
void main(){
  vec3 N=normalize(n);
  vec3 base=texture(skinMap,tex).rgb;
  if(materials){
    // Reconstruct tangent space from UV derivatives, including mirrored islands.
    vec3 dp=dFdx(world),dq=dFdy(world);
    vec2 du=dFdx(tex),dv=dFdy(tex);
    vec3 a=cross(dq,N),b=cross(N,dp);
    vec3 T=a*du.x+b*dv.x,B=a*du.y+b*dv.y;
    float scale=inversesqrt(max(1.e-12,max(dot(T,T),dot(B,B))));
    vec3 detail=texture(normalMap,tex).xyz*2.-1.;
    N=normalize(N+.47*scale*(T*detail.x-B*detail.y));
  }
  float key=dot(N,normalize(vec3(-.44,.68,.65)));
  float rim=pow(1.-abs(N.z),2.);
  vec3 lit=base*(.55+.72*smoothstep(-.6,.85,key));
  if(materials){
    vec2 rm=texture(metalMap,tex).gb;
    float glint=pow(max(0.,dot(N,normalize(vec3(-.32,.44,1.)))),mix(50.,7.,rm.x));
    lit+=base*.08+mix(vec3(.045),base*.43,rm.y)*glint;
  }
  lit+=rim*vec3(.18,.22,.46)*(.55+.45*N.y);
  lit*=mix(.53,1.,smoothstep(.0,.32,abs(N.z)));
  lit+=mix(vec3(.53,.19,1.),vec3(.03,.34,.33),step(base.r,base.g))*light.y*max(0.,base.b-base.r)*1.6;
  result=vec4(mix(lit,vec3(1.,.86,.8),light.x*.7),1.);
}`;
const bytes=str=>Uint8Array.from(atob(str),ch=>ch.charCodeAt(0));
// Two depth slices let the back half of each orbit disappear into the sculpt.
function vortex(c,t,hover,power,front){
  c.save();
  c.translate(0,-8-hover*27.3);
  c.globalCompositeOperation="lighter";
  for(let i=0;i<16;i++){
    const a=t*(2.4+i%3*.35)+i*2.4,depth=Math.sin(a);
    if((depth>0)!==front)continue;
    const h=(i*7%16)/16,r=18-11*h;
    const x=r*Math.cos(a),y=8+18*h+depth*4;
    c.globalAlpha=.34+.19*Math.sin(3*t+i)+.14*power;
    c.fillStyle=i%2?"#b76aff":"#e7caff";
    c.fillRect(x,y,.76,.76);
    if(i%5!==0)continue;
    c.beginPath();
    for(let j=0;j<=10;j++){
      const b=a-j*.057;
      c.lineTo(r*Math.cos(b),8+18*h+4*Math.sin(b)+j*.18+.55*Math.sin(17*t+j*9));
    }
    c.strokeStyle="#9346ff77";c.lineWidth=1.5;c.stroke();
    c.strokeStyle="#e1aeff";c.lineWidth=.42;c.stroke();
  }
  c.restore();
}
// Project each boot's sole with the same basis as the vertex shader, but
// keep the shadow on the ground during the swing and Groundbreaker.
function sole(c,pose,i,x,a){
  const y=-.2,z=-.95;
  const px=pose[i]*x+pose[i+4]*y+pose[i+8]*z+pose[i+12];
  const py=pose[i+1]*x+pose[i+5]*y+pose[i+9]*z+pose[i+13];
  const height=Math.max(0,pose[i+2]*x+pose[i+6]*y+pose[i+10]*z+pose[i+14]-z);
  const s=Math.sin(a),d=Math.cos(a);
  const u=(s*px-d*py)*31.2,v=(.484*(d*px+s*py)-.875*z)*31.2-8;
  contact(c,u,v,10+3*Math.abs(d),5.5,.94*Math.exp(-10*height));
}
export async function makeCaptain(hero,game){
  const profile=profiles[hero],ghost=profile.locomotion==="ground";
  const data=await (await fetch("img/"+hero+".json")).json();
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=384;
  const gl=canvas.getContext("webgl2",{antialias:true,alpha:true});
  if(!gl)throw Error("WebGL2 unavailable");
  const program=gl.createProgram();
  for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const sh=gl.createShader(kind);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  const parts=await Promise.all(data.parts.map(async part=>{
    const files=part.maps?[part.maps.color,part.maps.normal,part.maps.metal]:[part.name+".png"];
    const textures=await Promise.all(files.map(async file=>{
      const img=new Image();img.src="img/"+file;await img.decode();
      const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.generateMipmap(gl.TEXTURE_2D);
      return texture;
    }));
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const index=bytes(part.indices);
    for(const [type,raw] of [[gl.ARRAY_BUFFER,bytes(part.vertices)],[gl.ELEMENT_ARRAY_BUFFER,index]]){
      gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,raw,gl.STATIC_DRAW);
    }
    function attr(i,n,type,unit,offset){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,unit,24,offset);
    }
    attr(0,3,gl.SHORT,false,0);attr(1,3,gl.BYTE,true,6);attr(2,2,gl.UNSIGNED_SHORT,true,10);
    attr(4,4,gl.UNSIGNED_BYTE,false,14);attr(5,4,gl.UNSIGNED_BYTE,true,18);
    return {vao,textures,count:index.length/2,weapon:part.name.endsWith("-weapon")};
  }));

  const move=rigFor(data.anchors,profile);
  const keys=Object.keys(data.anchors);
  const [joints,view,light]=["joints[0]","view","light"].map(k=>gl.getUniformLocation(program,k));
  const storm=gl.getUniformLocation(program,"storm");
  const materials=gl.getUniformLocation(program,"materials");
  gl.uniform1i(gl.getUniformLocation(program,"normalMap"),1);
  gl.uniform1i(gl.getUniformLocation(program,"metalMap"),2);
  let replacement;
  canvas.addEventListener("webglcontextlost",e=>e.preventDefault());
  canvas.addEventListener("webglcontextrestored",async()=>{replacement=await makeCaptain(hero,game)});
  return (c,f,t,sky,flash)=>{
    if(replacement)return replacement(c,f,t,sky,flash);
    const a=f.visualAim??f.angle;
    const {pose,power,tip,leap,hover}=move(f,t,a);
    gl.uniformMatrix4fv(joints,false,pose);
    gl.uniform2f(view,Math.cos(a),Math.sin(a));
    gl.uniform2f(light,flash||0,power);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    for(const p of parts){
      if(f.unarmed&&p.weapon)continue;
      gl.uniform2f(storm,game.calm?0:t,!ghost&&!p.weapon?1:0);
      gl.uniform1i(materials,p.textures.length===3);
      gl.bindVertexArray(p.vao);
      for(let i=0;i<3;i++){
        gl.activeTexture(gl.TEXTURE0+i);
        gl.bindTexture(gl.TEXTURE_2D,p.textures[i]||p.textures[0]);
      }
      gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,0);
    }
    c.save();
    c.imageSmoothingEnabled=true;
    c.imageSmoothingQuality="high";

    c.scale(1.2,1.2);
    if(ghost&&!leap&&!f.airborne&&f.seat==null){
      for(const foot of ["LeftFoot","RightFoot"])
        sole(c,pose,keys.indexOf(foot)*16,data.anchors[foot][0],a);
    }
    c.translate(0,-29*leap);
    if(!ghost)vortex(c,game.calm?0:t,hover,power,false);
    drawModel(c,canvas,-78,-86,156);
    if(!ghost)vortex(c,game.calm?0:t,hover,power,true);
    c.restore();
    tip.y-=29*1.2*leap;
    return tip;
  };
}
