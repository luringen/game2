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
out vec3 rest;
uniform vec2 storm;

void main(){
  mat4 skin=mat4(0.);
  for(int i=0;i<4;i++) skin+=joints[int(bone[i])]*weight[i];
  rest=position/16384.;
  vec3 p=(skin*vec4(rest,1.)).xyz;
  vec3 side=vec3(view.y,-view.x,0.), forward=vec3(-view.x,-view.y,0.);
  vec3 up=vec3(0.,0.,1.);
  mat3 cam=transpose(mat3(side,.875*up-.484*forward,.484*up+.875*forward));
  vec3 norm=mat3(skin)*normal;
  if(storm.y==1.){
    float hair=smoothstep(.04,.21,rest.y)*smoothstep(.36,.52,rest.z)*(1.-smoothstep(.57,.74,rest.z));
    float hem=(1.-smoothstep(.0,.18,abs(rest.z+.07)))*smoothstep(.28,.5,length(rest.xy));
    p.z+=hair*.044*sin(storm.x*3.7+rest.x*7.)+hem*.024*sin(storm.x*3.+rest.x*8.);
    p.y+=hair*.03*cos(storm.x*2.8+rest.x*6.);
    float w=1.-smoothstep(-.86,-.27,position.z/16384.);
    float twist=w*(.75*sin(storm.x*2.3)+.28*sin(storm.x*3.1+w*3.));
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
in vec3 rest;
uniform vec2 storm;
uniform bool materials;
uniform sampler2D normalMap,metalMap;

uniform sampler2D skinMap;
uniform vec2 light;
out vec4 result;
// Bind-space masks keep the trim aligned as the coat and hair move.
vec3 rubyFinish(vec3 src,vec3 p,bool weapon){
  float value=dot(src,vec3(.28,.50,.22));
  float blue=src.b-max(src.r,src.g);
  float cool=smoothstep(-.012,.075,blue);
  float gold=smoothstep(.04,.20,src.r-src.b);
  vec3 ruby=vec3(.09,.002,.013)+vec3(1.11,.042,.15)*value
           +vec3(.09,.21,.17)*smoothstep(.59,.96,value);
  if(weapon)return mix(ruby,src,gold);

  float cloth=smoothstep(.01,.115,src.b-src.r);
  vec3 coal=vec3(.018,.021,.029)+vec3(.87,.91,.98)*value;
  float plum=smoothstep(.25,.48,src.r/max(.01,src.b));
  float vortex=(1.-smoothstep(-.25,-.06,p.z))*plum;
  float cuff=smoothstep(.32,.425,abs(p.x))*smoothstep(.07,.17,p.z)*(1.-smoothstep(.29,.38,p.z));
  float sash=1.-smoothstep(.034,.06,abs(p.z-.12));
  float tails=(1.-smoothstep(.08,.14,abs(p.x)))*(1.-smoothstep(.04,.11,p.z));
  float trim=max(max(cuff,sash),tails);
  vec3 fabric=mix(coal,ruby,max(trim,vortex));
  vec3 col=mix(src,fabric,max(cloth,cool));
  float locks=smoothstep(.34,.59,value)*smoothstep(-.09,.025,blue)*smoothstep(.22,.38,p.z);
  vec3 brown=vec3(.074,.023,.009)+vec3(.42,.20,.09)*value*value+
    vec3(.16,.105,.052)*smoothstep(.78,.97,value);
  float backLocks=smoothstep(.08,.15,p.y)*smoothstep(-.245,-.17,p.z)*(1.-smoothstep(.33,.46,p.z));
  locks=max(locks,backLocks*smoothstep(.33,.51,value)*smoothstep(-.09,-.01,blue));
  float curl=smoothstep(.18,.28,p.y)*smoothstep(-.32,-.22,p.z)*smoothstep(.43,.64,value);
  col=mix(col,brown,max(locks,curl));
  float flesh=smoothstep(.48,.73,src.r)*smoothstep(.28,.57,src.b)*
    smoothstep(.005,.075,src.r-src.b)*smoothstep(.14,.20,p.z);
  return mix(col,src*vec3(.83,.69,.58),flesh);
}

void main(){
  vec3 N=normalize(n);
  vec3 base=texture(skinMap,tex).rgb;
  if(materials){
    base=rubyFinish(base,rest,storm.y==2.);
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
  lit+=rim*(materials?vec3(.27,.14,.15):vec3(.18,.22,.46))*(.55+.45*N.y);
  lit*=mix(.53,1.,smoothstep(.0,.32,abs(N.z)));
  if(materials)lit+=vec3(.31,.065,.09)*light.y*max(0.,base.r-base.g);
  else lit+=mix(vec3(.53,.19,1.),vec3(.03,.34,.33),step(base.r,base.g))*light.y*max(0.,base.b-base.r)*1.6;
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
    c.fillStyle=i%2?"#ff4261":"#ffd2a5";
    c.fillRect(x,y,.76,.76);
    if(i%5!==0)continue;
    c.beginPath();
    for(let j=0;j<=10;j++){
      const b=a-j*.057;
      c.lineTo(r*Math.cos(b),8+18*h+4*Math.sin(b)+j*.18+.55*Math.sin(17*t+j*9));
    }
    c.strokeStyle="#fc183f85";c.lineWidth=1.5;c.stroke();
    c.strokeStyle="#ffbec6";c.lineWidth=.42;c.stroke();
  }
  c.restore();
}
// Project along the animated scepter, in the same camera basis as the mesh.
function thunder(c,pose,a,t,power){
  const m=pose.length-16,s=Math.sin(a),d=Math.cos(a);
  const x=pose[m+12]+.47*pose[m+8],y=pose[m+13]+.47*pose[m+9],z=pose[m+14]+.47*pose[m+10];
  const depth=.484*z-.875*(x*d+y*s);
  const dx=s*pose[m+8]-d*pose[m+9],dy=-.484*(d*pose[m+8]+s*pose[m+9])-.875*pose[m+10];
  const surge=Math.pow(.5+.5*Math.sin(6*t+Math.sin(4*t)),4);
  const intensity=.46+.37*surge+.65*power;
  c.save();
  c.translate(31.2*(s*x-d*y),31.2*(-.484*(x*d+y*s)-.875*z)-8);
  c.rotate(Math.atan2(dx,-dy));
  c.globalCompositeOperation="lighter";
  c.globalAlpha*=Math.min(1,intensity*.86)*Math.max(.15,Math.min(1,depth*2+.72));
  const glow=c.createRadialGradient(0,0,1,0,0,13+power*4);
  glow.addColorStop(0,"#ff527755");glow.addColorStop(.48,"#ff153f3d");glow.addColorStop(1,"#ff002200");
  c.fillStyle=glow;c.fillRect(-18,-18,36,36);
  c.beginPath();
  for(const sign of [-1,1]){
    const phase=t*12+sign*3,r=6.9+power*1.6;
    const start=sign>0?-4.5:-1.6;
    c.moveTo(sign*2,start);
    for(let i=1;i<=12;i++){
      const u=i/12,jitter=Math.sin(i*2.7+phase)+.55*Math.sin(i*4.4-phase*1.6);
      const bx=sign*(r*Math.sin(u*3.1)+jitter*1.45),by=start+u*(sign>0?10+4*power:11+4*power)+.44*Math.sin(i*1.75+phase);
      if(sign>0&&i>8&&power<.35)break;
      c.lineTo(bx,by);
      if(i===5&&intensity>.7){
        c.lineTo(bx+sign*3,by+1);c.lineTo(bx+sign*4,by-1.6);
        c.moveTo(bx,by);
      }
    }
  }
  c.lineJoin="round";
  for(const [color,width] of [["#ff144455",1.5],["#ff8597",.66],["#fffbe6",.32]]){
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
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
      gl.uniform2f(storm,game.calm?0:t,ghost?0:p.weapon?2:1);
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
    if(!ghost){
      vortex(c,game.calm?0:t,hover,power,true);
      if(!f.unarmed)thunder(c,pose,a,game.calm?0:t,power);
    }
    c.restore();
    tip.y-=29*1.2*leap;
    return tip;
  };
}
