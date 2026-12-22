// Rift-Power, packed by tools/pack_rift.py. One shared depth buffer for all actors.
const names={a:"Heavy Swing",s:"Shockwave",q:"Upheaval",e:"Groundbreaker",r:"Shipbreaker"};
const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec4 paint;
layout(location=4) in vec4 bone;
layout(location=5) in vec4 weight;
uniform mat4 joints[16];
uniform vec4 view;
out vec3 n;
out vec2 tex;
out vec4 dye;
void main(){
  mat4 skin=mat4(0.);
  for(int i=0;i<4;i++) skin+=joints[int(bone[i])]*weight[i];
  vec3 p=(skin*vec4(position/16384.,1.)).xyz;
  // Rock the boots in opposite phases while moving.
  float leg=1.-smoothstep(-.77,-.32,p.z);
  float stepY=view.z*sign(p.x)*leg;
  p.y+=stepY*.19;
  p.z+=max(0.,view.w*sign(p.x))*.105*leg;
  vec3 side=vec3(view.y,-view.x,0.), forward=vec3(-view.x,-view.y,0.);
  vec3 up=vec3(0.,0.,1.);
  mat3 cam=transpose(mat3(side,.875*up-.484*forward,.484*up+.875*forward));
  vec3 q=cam*p;
  gl_Position=vec4(q.x/2.5,q.y/2.5,-q.z/4.,1.);
  n=cam*mat3(skin)*normal;tex=uv;dye=paint;
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 n;
in vec2 tex;
in vec4 dye;
uniform sampler2D skinMap;
uniform vec2 light;
out vec4 result;
void main(){
  vec3 N=normalize(n);
  vec3 base=mix(texture(skinMap,tex).rgb,dye.rgb,dye.a);
  float key=dot(N,normalize(vec3(-.44,.68,.65)));
  float rim=pow(1.-abs(N.z),2.);
  vec3 lit=base*(.72+.52*smoothstep(-.6,.85,key));
  lit+=rim*vec3(.21,.26,.56)*(.55+.45*N.y);
  lit+=vec3(.53,.19,1.)*light.y*max(0.,base.b-base.r)*1.6;
  result=vec4(mix(lit,vec3(1.,.86,.8),light.x*.7),1.);
}`;
const bytes=str=>Uint8Array.from(atob(str),ch=>ch.charCodeAt(0));
export const riftPortrait=new Image();
riftPortrait.src="img/rift-portrait.png";
let render;
export function drawRift(c,f,t,flash){
  // Match Storm's visible height, accounting for the axe clearance in Rift's buffer.
  c.save();
  c.scale(1.2,1.2);
  if(render)render(c,f,t,flash);
  else if(riftPortrait.naturalWidth)c.drawImage(riftPortrait,-33,-48,85,85);
  c.restore();
  return {x:0,y:0};
}
async function load(){
  const data=await (await fetch("img/rift.json")).json();
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=384;
  const gl=canvas.getContext("webgl2",{antialias:true,alpha:true});
  if(!gl)return;
  const program=gl.createProgram();
  for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const sh=gl.createShader(kind);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  const parts=await Promise.all(data.parts.map(async part=>{
    const img=new Image();img.src="img/rift-"+part.name+".png";await img.decode();
    const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.generateMipmap(gl.TEXTURE_2D);
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const index=bytes(part.indices);
    for(const [type,raw] of [[gl.ARRAY_BUFFER,bytes(part.vertices)],[gl.ELEMENT_ARRAY_BUFFER,index]]){
      gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,raw,gl.STATIC_DRAW);
    }
    function attr(i,n,type,unit,offset){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,unit,28,offset);
    }
    attr(0,3,gl.SHORT,false,0);attr(1,3,gl.BYTE,true,6);attr(2,2,gl.UNSIGNED_SHORT,true,10);
    attr(3,4,gl.UNSIGNED_BYTE,true,14);attr(4,4,gl.UNSIGNED_BYTE,false,18);attr(5,4,gl.UNSIGNED_BYTE,true,22);
    return {vao,texture,count:index.length/2,weapon:part.name==="voidcleaver"};
  }));
  const clips={};
  for(const [name,value] of Object.entries(data.clips))clips[name]=new Float32Array(bytes(value).buffer);
  const size=data.joints*16,pose=new Float32Array(size);
  const [joints,view,light]=["joints[0]","view","light"].map(k=>gl.getUniformLocation(program,k));
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();render=null});
  canvas.addEventListener("webglcontextrestored",()=>load().catch(console.warn));
  render=(c,f,t,flash)=>{
    const cast=f.riftCast,age=t-(cast?.time??-10),clip=clips[names[cast?.slot]];
    const acting=clip&&age>=0&&age*60<clip.length/size-1;
    const seq=acting?clip:clips.Idle,frame=acting?age*60:(t*60)%(seq.length/size-1);
    const first=Math.floor(frame)*size,frac=frame%1;
    for(let i=0;i<size;i++)pose[i]=seq[first+i]*(1-frac)+seq[first+size+i]*frac;
    const aim=f.visualAim??f.angle,phase=f.stride||0,gait=acting?0:f.gait||0;
    const blend=acting?Math.min(1,age*18,(seq.length/size-1-frame)/7):0;
    const a=blend?aim+blend*Math.atan2(Math.sin(cast.a-aim),Math.cos(cast.a-aim)):aim;
    gl.uniformMatrix4fv(joints,false,pose);
    gl.uniform4f(view,Math.cos(a),Math.sin(a),Math.sin(phase)*gait,Math.cos(phase)*gait);
    gl.uniform2f(light,flash||0,acting?blend:.08);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    for(const p of parts){
      if(f.unarmed&&p.weapon)continue;
      gl.bindVertexArray(p.vao);gl.bindTexture(gl.TEXTURE_2D,p.texture);
      gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,0);
    }
    c.save();
    c.imageSmoothingEnabled=true;
    c.imageSmoothingQuality="high";
    c.drawImage(canvas,-78,-86,156,156);
    c.restore();
  };
}
export const riftReady=load().catch(e=>console.warn("Rift model unavailable",e));

// Match the server's radii and warning clocks in world units.
const duration={a:.25,q:.35,e:.5,r:.65};
export function riftZone(c,z,mine,elapsed){
  const [,slot,x,y,r,left,a]=z,key=slot.slice(-1),u=Math.max(0,Math.min(1,1-(left-elapsed)/duration[key]));
  const arc=key==="a"?Math.PI*.38:Math.PI;
  c.save();c.translate(x,y);c.rotate(a);
  c.beginPath();c.arc(0,0,r,-arc,arc);if(key==="a")c.lineTo(0,0);c.closePath();
  c.fillStyle=mine?"#9940ff29":"#ff513126";c.fill();
  c.strokeStyle=mine?"#d195ff":"#ff7452";c.lineWidth=2;c.stroke();
  if(key==="r"){
    c.beginPath();c.arc(0,0,140,0,Math.PI*2);c.setLineDash([12,8]);c.stroke();c.setLineDash([]);
  }
  c.lineWidth=4;c.beginPath();c.arc(0,0,r-4,-arc,arc*(2*u-1));c.stroke();
  for(let i=0;i<8;i++){
    const p=(i+.5)*arc/4-arc,d=r*(1-.76*u);
    c.save();c.rotate(p);c.beginPath();c.moveTo(d+6,-4);c.lineTo(d,0);c.lineTo(d+6,4);
    c.lineWidth=1.6;c.stroke();c.restore();
  }
  c.restore();
}
export function fissure(c,x,y,r,angle,key,age){
  const u=Math.min(1,age/.41),arc=key==="a"?Math.PI*.38:Math.PI;
  const front=key==="s",size=front?36:r*(1-(1-u)**3);
  c.save();c.translate(x,y);c.rotate(angle);
  if(front)c.translate(-size,0);
  c.globalAlpha*=1-u*u;
  c.globalCompositeOperation="lighter";
  for(const [color,width] of [["#6e21f457",14],["#bf60f7aa",6],["#ffe9fa",1.7]]){
    const sweep=front?.7:arc;
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    c.arc(0,0,size,-sweep,sweep);c.stroke();
  }
  if(!front){
    for(let i=0;i<13;i++){
      const p=arc*(2*i/13-1);
      c.save();c.rotate(p);c.beginPath();c.moveTo(size*.27,0);
      for(let j=2;j<=6;j++)c.lineTo(size*j/6,Math.sin(j*17+i)*size*.052);
      c.strokeStyle="#b469ffb5";c.lineWidth=2;c.stroke();
      c.fillStyle="#ffcc84";c.fillRect(size,-2,3,4);c.restore();
    }
  }
  c.restore();
}
