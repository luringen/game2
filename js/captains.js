import {contact,drawModel} from "./model-art.js";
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
out float altitude;

void main(){
  mat4 skin=mat4(0.);
  for(int i=0;i<4;i++) skin+=joints[int(bone[i])]*weight[i];
  vec3 p=(skin*vec4(position/16384.,1.)).xyz;
  vec3 side=vec3(view.y,-view.x,0.), forward=vec3(-view.x,-view.y,0.);
  vec3 up=vec3(0.,0.,1.);
  mat3 cam=transpose(mat3(side,.875*up-.484*forward,.484*up+.875*forward));
  altitude=p.z;
  vec3 q=cam*p;
  gl_Position=vec4(q.x/2.5,q.y/2.5,-q.z/4.,1.);
  n=cam*mat3(skin)*normal;tex=uv;
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 n;
in vec2 tex;
in float altitude;
uniform bool veil;

uniform sampler2D skinMap;
uniform vec2 light;
out vec4 result;
void main(){
  if(veil && altitude<-.62)discard;
  vec3 N=normalize(n);
  vec3 base=texture(skinMap,tex).rgb;
  float key=dot(N,normalize(vec3(-.44,.68,.65)));
  float rim=pow(1.-abs(N.z),2.);
  vec3 lit=base*(.55+.72*smoothstep(-.6,.85,key));
  lit+=rim*vec3(.18,.22,.46)*(.55+.45*N.y);
  lit*=mix(.53,1.,smoothstep(.0,.32,abs(N.z)));
  lit+=mix(vec3(.53,.19,1.),vec3(.06,.68,.67),step(base.r,base.g))*light.y*max(0.,base.b-base.r)*1.6;
  result=vec4(mix(lit,vec3(1.,.86,.8),light.x*.7),1.);
}`;
const bytes=str=>Uint8Array.from(atob(str),ch=>ch.charCodeAt(0));
function adjust(pose,group,pivot,yaw,pitch,roll,dx,dy,dz){
  const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch);
  const h=Math.cos(roll),k=Math.sin(roll);
  for(const start of group){
    for(let i=start;i<start+16;i+=4){
      const w=pose[i+3],x=pose[i],y=pose[i+1],z=pose[i+2]-pivot*w;
      const side=h*x+k*z,up=h*z-k*x,front=u*y-v*up;
      pose[i]=c*side-s*front+dx*w;
      pose[i+1]=s*side+c*front+dy*w;
      pose[i+2]=v*y+u*up+(pivot+dz)*w;
    }
  }
}

// Bind-space rotations in Z-up deck coordinates. Apply child rotations first.
function rigFor(anchors,ghost){
  const bones=Object.keys(anchors),weapon=bones.length*16;
  const pose=new Float32Array(weapon+16);
  const group=test=>bones.flatMap((n,i)=>test(n)?[i*16]:[]);
  const body=group(()=>true),chest=group(n=>!/Leg|Foot|Toe|Hips/.test(n));
  const limbs=["Right","Left"].map((name,i)=>{
    const part=s=>group(n=>n.startsWith(name)&&s.test(n));
    return {sign:i?1:-1,name,arm:part(/Arm|Hand/),lower:part(/ForeArm|Hand/),
      leg:part(/Leg|Foot|Toe/),shin:part(/Foot|Toe|^(Left|Right)Leg/),
      fingers:part(/Hand(Index|Middle|Ring|Pinky)/),palm:bones.indexOf(name+"Hand")*16};
  });
  const sword=[weapon],head=group(n=>/Head|Bone_/.test(n));
  function rotate(ids,[x,y,z],yaw,pitch,roll,dx=0,dy=0,dz=0){
    for(const i of ids){pose[i+12]-=x;pose[i+13]-=y}
    adjust(pose,ids,z,yaw,pitch,roll,x+dx,y+dy,dz);
  }
  function point(i,x,y,z){
    return [0,1,2].map(j=>pose[i+j]*x+pose[i+4+j]*y+pose[i+8+j]*z+pose[i+12+j]);
  }
  const origin=[0,0,0];
  return (f,t,a)=>{
    pose.fill(0);
    for(let i=0;i<pose.length;i+=16)pose[i]=pose[i+5]=pose[i+10]=pose[i+15]=1;
    const cast=f.riftCast,slot=cast?.slot,age=t-(cast?.time??-10);
    const wind={a:.25,s:.19,q:.35,e:.5,r:.65}[slot]||.25;
    const hit=age<0?0:Math.sin(Math.PI*Math.min(1,age/(wind+.29)))**2;
    const strike=age<0?0:Math.sin(Math.PI*Math.max(0,Math.min(1,(age-wind+.13)/.37)));
    const kick=Math.max(0,1-Math.abs(t-(f.firedAt??-10))/.25)**2;
    const charge=Math.max(Math.sin(Math.PI*Math.min(1,Math.max(0,(t-(f.galeAt??-10))/.55))),
      Math.min(1,(f.hero?.wrath||0)*2));
    const phase=f.stride||0,g=f.airborne?0:f.gait||0,step=Math.sin(phase)*g;
    const x=f.walkX||0,y=f.walkY||0,c=Math.cos(a),s=Math.sin(a);
    const forward=x*c+y*s,side=x*s-y*c;
    const breath=Math.sin(t*3),roll=(f.turnLean||0)*.11;
    const hover=ghost?0:.075+.039*breath;
    for(const {sign,name,arm,lower,leg,shin,fingers} of limbs){
      const right=sign<0,pass=sign*step,up=Math.max(0,sign*Math.cos(phase))*g;
      if(ghost){
        rotate(shin,anchors[name+"Leg"],0,.46*up,0);
        rotate(leg,anchors[name+"UpLeg"],0,-.36*pass*forward-.24*up,-.19*side*pass,
          .065*side*pass,0,.07*up);
      }else rotate(leg,anchors[name+"UpLeg"],0,.24+.12*g+.05*sign*breath,0);
      const lift=right?(ghost?1.12*hit-.56*strike:.28*kick+.37*charge):
        (ghost?-.22*hit:.7*charge);
      if(right)rotate(fingers,anchors.RightHand,0,0,-1.42,0,0,-.012);
      rotate(lower,anchors[name+"ForeArm"],-sign*(right?.96:.44),0,0);
      rotate(arm,anchors[name+"Arm"],right&&ghost?1.28*strike-.47*hit:0,
        -.19-lift+.19*pass+.04*breath,sign*(right?.99:1.13));
    }
    rotate(head,anchors.Head,0,-.24,0);
    rotate(chest,anchors.Spine,.11*step+(ghost?.56*strike-.31*hit:0),
      .115*g+.18*(f.lunge||0)+.16*strike,roll,0,0,.016*breath);
    rotate(body,origin,0,0,0,.026*step,0,hover-.035*g*Math.abs(Math.cos(phase)));
    const [hx,hy,hz]=anchors.RightHand;
    const [px,py,pz]=point(limbs[0].palm,hx-.044,hy,hz-.05);
    // Shaft origin at the palm. The blade points down in the source GLB.
    rotate(sword,origin,ghost?-.37+1.05*strike:0,ghost?-1.23-hit+1.24*strike:.24+.58*kick,
      ghost?.29:-.21,px,py,pz);
    rotate(sword,origin,0,0,0,...[0,1,2].map(j=>pose[weapon+8+j]*(ghost?-.44:.17)));
    const [tx,ty,tz]=point(weapon,0,0,ghost?-.58:.53);
    return {pose,power:ghost?hit:Math.max(kick,charge),
      tip:{x:(s*tx-c*ty)*37.44,y:(.484*(c*tx+s*ty)-.875*tz)*37.44-9.6}};
  };
}
// Cache a lit volume once, then orbit its lobes in depth order.
let mist;
function stormCloud(c,t,power){
  if(!mist){
    mist=document.createElement("canvas");
    mist.width=mist.height=96;
    const g=mist.getContext("2d"),shade=g.createRadialGradient(35,21,0,48,48,48);
    for(const [u,color] of [[0,"#ce9bff"],[.28,"#9954d5"],[.72,"#502284"],[.88,"#39176693"],[1,"#401d6400"]])
      shade.addColorStop(u,color);
    g.fillStyle=shade;g.fillRect(0,0,96,96);
  }
  c.save();
  const iTime=t*2;
  for(let row=0;row<3;row++){
    const r=6+row*1.25+Math.sin(iTime+row)*.8;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4+t*(1.4-row*.27);
      const x=Math.sin(a)*(5+row*3.5)+3-row*1.5,y=21-row*6+Math.cos(a)*3+Math.sin(a*3)*1.25;
      c.drawImage(mist,x-r,y-r,r*2,r*2);
    }
  }
  c.globalAlpha*=.54+.15*Math.sin(t*7)+.3*power;
  c.lineJoin="round";c.beginPath();
  for(let i=0;i<19;i++){
    const a=i/6+t*3;
    c.lineTo(Math.cos(a)*(21-i*.45),9+i*.84+Math.sin(a)*4+Math.sin(i*37+Math.floor(t*9))*1.6);
  }
  c.strokeStyle="#ac43ff88";c.lineWidth=2;c.stroke();
  c.strokeStyle="#ffeaff";c.lineWidth=.65;c.stroke();c.restore();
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
  const ghost=hero==="ghoststep";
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
    const img=new Image();img.src="img/"+part.name+".png";await img.decode();
    const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.generateMipmap(gl.TEXTURE_2D);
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
    return {vao,texture,count:index.length/2,weapon:part.name.endsWith("-weapon")};
  }));

  const move=rigFor(data.anchors,ghost);
  const keys=Object.keys(data.anchors);
  const [joints,view,light]=["joints[0]","view","light"].map(k=>gl.getUniformLocation(program,k));
  const veil=gl.getUniformLocation(program,"veil");
  let replacement;
  canvas.addEventListener("webglcontextlost",e=>e.preventDefault());
  canvas.addEventListener("webglcontextrestored",async()=>{replacement=await makeCaptain(hero,game)});
  return (c,f,t,sky,flash)=>{
    if(replacement)return replacement(c,f,t,sky,flash);
    const a=f.visualAim??f.angle;
    const {pose,power,tip}=move(f,t,a);
    gl.uniformMatrix4fv(joints,false,pose);
    gl.uniform2f(view,Math.cos(a),Math.sin(a));
    gl.uniform2f(light,flash||0,power);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    for(const p of parts){
      if(f.unarmed&&p.weapon)continue;
      gl.uniform1i(veil,!ghost&&!p.weapon);
      gl.bindVertexArray(p.vao);gl.bindTexture(gl.TEXTURE_2D,p.texture);
      gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,0);
    }
    c.save();
    c.imageSmoothingEnabled=true;
    c.imageSmoothingQuality="high";

    c.scale(1.2,1.2);
    if(ghost&&!f.airborne&&f.seat==null){
      for(const foot of ["LeftFoot","RightFoot"])
        sole(c,pose,keys.indexOf(foot)*16,data.anchors[foot][0],a);
    }
    drawModel(c,canvas,-78,-86,156);
    if(!ghost)stormCloud(c,game.calm?0:t,power);
    c.restore();
    return tip;
  };
}
