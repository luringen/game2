import {Container,Mesh,MeshGeometry,Shader,Texture,WebGLRenderer} from "./vendor/pixi-8.6.6.js";

// Rigid skinning for the Blender parts, with continuous bending on cloth and mist.
// World units are converted to the same local space used by drawCharacter.
const vertex=`#version 300 es
precision highp float;
in vec2 aPosition, aUV;
in vec3 aNormal;
in vec4 aTint;
uniform vec4 uPose, uAction, uMove, uHand;
out vec3 normal;
out vec3 detail;
out vec4 pigment;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 camera(vec3 p){
  vec2 q=vec2(dot(p.xy,vec2(uPose.y,-uPose.x)),-dot(p.xy,uPose.xy));
  return vec3(q.x,.9*p.z-.435*q.y,.9*q.y+.435*p.z);
}
void main(){
  vec3 p=vec3(aPosition,aUV.x),n=aNormal;
  int bone=int(aUV.y);
  if(uMove.w>0. && (bone==8||bone==9)){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  if(bone==9)bone=5;
  float t=uPose.z, kick=uAction.x, rush=uAction.z;
  if(bone==6){
    p.xy=rot(.2*sin(t*2.+p.z*2.))*p.xy;
    p.z+=.075*sin(p.x*3.+t*4.)-.07*rush;
    p.y+=rush*.38;
  }else if(bone==1||bone==2){
    if(bone==2){
      p.z+=.068*sin(t*3.+p.x*2.)*abs(p.x);
      p.y+=smoothstep(.35,1.58,-p.x)*(.17*rush+.12*uMove.z);
    }
    p.x*=1.08;
    p.z=.81+(p.z-.81)*1.13;
    mat2 nod=rot(-.225+.028*sin(t*2.2)+kick*.09);
    p.yz=nod*(p.yz-vec2(0.,.81))+vec2(0.,.81);
    n.yz=nod*n.yz;
  }else if(bone==7){
    p.y+=(.09*sin(t*4.+p.x*3.)+.32*rush)*max(0.,.55-p.z);
  }else if(bone==3){
    mat2 swing=rot(.14*sin(t*2.5)+rush*.39);
    p.yz=swing*(p.yz-vec2(0.,.62))+vec2(0.,.62);
    n.yz=swing*n.yz;
  }else if(bone==4||bone==5||bone==8){
    if(bone==8)p.y+=min(p.y+1.24,0.)*uAction.y;
    if(bone==8||bone==5){
      mat2 aim=rot(uHand.x);
      p.xy=aim*(p.xy-vec2(.64,-1.02))+vec2(.64,-1.02);
      n.xy=aim*n.xy;
    }
    float w=bone==4?smoothstep(0.,.92,-p.y):1.;
    p.y+=kick*.32*w;
    p.z+=kick*.19*w;
  }
  vec3 v=camera(p);
  v.xy+=uMove.xy*p.z;
  v.y+=uPose.w;
  gl_Position=vec4(v.xy/3.25,-v.z*.19,1.);
  // Soft occlusion under the brim, cyan spill around eyes, and the belt jewel.
  vec3 local=vec3(abs(aPosition.x),aPosition.y,aUV.x);
  float eye=length(local-vec3(.2,-.62,1.28));
  float shade=bone==1?smoothstep(1.2,1.6,local.z)*(1.-smoothstep(1.6,1.71,local.z)):0.;
  detail=vec3(shade,exp(-eye*7.),exp(-length(local-vec3(0.,-.56,.1))*5.));
  normal=camera(n);
  pigment=aTint;
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 normal;
in vec3 detail;
in vec4 pigment;
uniform vec4 uAction,uLight,uHue;
out vec4 result;
void main(){
  vec3 n=normalize(normal);
  vec3 key=normalize(vec3(-.54,.8,.54));
  float d=dot(n,key),rim=pow(1.-abs(n.z),2.);
  vec3 base=pigment.rgb;
  vec3 col=base*(vec3(.29,.32,.49)+smoothstep(-.4,.86,d)*vec3(.85,.76,.58));
  float h=max(0.,dot(n,normalize(key+vec3(0.,0.,1.))));
  if(pigment.a==1.){
    float band=1.-smoothstep(.0,.21,abs(n.y-.36*n.x-.56));
    col*=.68+.38*smoothstep(-.15,.42,n.y);
    col+=vec3(1.,.83,.56)*(.71*pow(h,32.)+.35*band);
  }
  if(pigment.a==3.)col+=vec3(.09,.36,.78)*(rim+.12);
  col+=rim*(vec3(.26,.57,.99)*max(0.,n.x)+uHue.rgb*uLight.z*max(0.,dot(n.xy,uLight.xy)));
  col*=smoothstep(0.,.25,abs(n.z))*.36+.64;
  col*=1.-.44*detail.x;
  col+=vec3(.04,.44,.88)*(detail.y+.24*detail.z);
  if(pigment.a==2.)col=base*1.22+vec3(.04,.09,.16);
  result=vec4(mix(col,vec3(1.,.91,.73),uAction.w),1.);
}`;

// Segmented plasma around the cloud and a short discharge at the muzzle.
const quad=`#version 300 es
in vec2 aPosition,aUV;
out vec2 uv;
void main(){uv=(aUV*2.-1.)*3.25;gl_Position=vec4(aPosition,0.,1.);}`;
const charge=`#version 300 es
precision highp float;
in vec2 uv;
uniform vec4 uPose,uAction,uTip,uFist;
out vec4 result;
float noise(float k){return fract(sin(k*15.37+floor(uPose.z*13.))*1847.73);}
void main(){
  vec2 p=uv-vec2(0.,uPose.w-.49);
  bool cloud=abs(p.x)<1.42 && abs(p.y-.34*p.x*p.x)<.54;
  vec2 hand=uv-uFist.xy;
  bool gauntlet=max(abs(hand.x),abs(hand.y))<.79 && uFist.z>0.;
  if(!cloud && uTip.z<=0. && !gauntlet)discard;
  float x=p.x, k=x*9., w=smoothstep(.35,1.12,abs(x));
  float y=mix(noise(floor(k)),noise(floor(k)+1.),fract(k))-.5;
  float d=abs(p.y-.34*x*x+.23*y+.11*sin(5.*x+uPose.z*5.));
  float arc=(.23/(1.+18.*d)+1.08*exp(-48.*d))*(1.-smoothstep(1.05,1.39,abs(x)));
  arc*=.51+w*(.5+.45*sin(uPose.z*8.+x))+uAction.z;
  if(gauntlet){
    float r=length(hand);
    float path=atan(hand.y,hand.x)*2.54648;
    float jitter=mix(noise(mod(floor(path),16.)),noise(mod(floor(path)+1.,16.)),fract(path));
    float edge=abs(r-.28-.14*jitter);
    float pulse=.68+.25*sin(uPose.z*5.+path);
    arc+=uFist.z*(.5*exp(-r*r*5.)+pulse*(.22*exp(-12.*edge)+exp(-68.*edge)));
  }
  vec2 q=uv-uTip.xy;
  float burst=uTip.z<=0.?0.:uTip.z*(exp(-length(q)*5.)+exp(-abs(q.x*q.y)*130.-length(q)*3.));
  float a=clamp(arc+burst,0.,1.);
  result=vec4(mix(vec3(.09,.69,1.),vec3(.95,1.,1.),a)*a,a);
}`;

function geometry(data){
  const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer;
  const src=new DataView(decode(data.vertices)),count=src.byteLength/12;
  const positions=new Float32Array(count*2),uvs=new Float32Array(count*2);
  const normals=new Float32Array(count*3),colors=new Float32Array(count*4);
  const palette=data.materials.map(([,hex,finish])=>{
    const v=parseInt(hex,16);
    return [(v>>16)/255,(v>>8&255)/255,(v&255)/255,finish];
  });
  const gunMaterials=new Set(["Leather","Blued steel","Gilded brass","Sapphire"]);
  for(let i=0;i<count;i++){
    const j=i*12;
    positions[i*2]=src.getInt16(j,true)/8192;
    positions[i*2+1]=src.getInt16(j+2,true)/8192;
    uvs[i*2]=src.getInt16(j+4,true)/8192;
    const joint=src.getUint8(j+9),material=src.getUint8(j+10);
    // Keep the entire glove when holstering. The grip and fingers share
    // a Blender joint, so flag complete gun surfaces instead of clipping by Z.
    uvs[i*2+1]=joint===5&&gunMaterials.has(data.materials[material][0])?9:joint;
    for(let k=0;k<3;k++)normals[i*3+k]=src.getInt8(j+6+k)/127;
    colors.set(palette[material],i*4);
  }
  const geo=new MeshGeometry({positions,uvs,indices:new Uint16Array(decode(data.indices))});
  geo.addAttribute("aNormal",{buffer:normals,format:"float32x3",stride:12,offset:0});
  geo.addAttribute("aTint",{buffer:colors,format:"float32x4",stride:16,offset:0});
  return geo;
}

export async function makeStorm(game){
  const response=await fetch("img/storm-v3.json");
  if(!response.ok)throw Error("Storm mesh unavailable");
  const geo=geometry(await response.json());
  const canvas=document.createElement("canvas");
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,depth:true});
  if(!gl)throw Error("Storm needs WebGL2");
  const renderer=new WebGLRenderer();
  await renderer.init({canvas,context:gl,width:240,height:240,backgroundAlpha:0,antialias:true});
  const stage=new Container();
  const vector=()=>({value:new Float32Array(4),type:"vec4<f32>"});
  const pose=vector(),action=vector(),move=vector(),hand=vector(),fist=vector(),tip=vector(),light=vector(),hue=vector();
  function layer(geometry,vertex,fragment,values){
    const shader=Shader.from({gl:{vertex,fragment},resources:{motion:values}});
    const mesh=new Mesh({geometry,shader,texture:Texture.WHITE});
    stage.addChild(mesh);
    return mesh;
  }
  const body=layer(geo,vertex,fragment,{uPose:pose,uAction:action,uMove:move,uHand:hand,uLight:light,uHue:hue});
  body.state.depthTest=true;
  body.state.depthMask=true;
  const fx=layer(new MeshGeometry({positions:new Float32Array([-1,-1,1,-1,1,1,-1,1]),
    uvs:new Float32Array([0,0,1,0,1,1,0,1]),indices:new Uint16Array([0,1,2,0,2,3])}),quad,charge,{uPose:pose,uAction:action,uTip:tip,uFist:fist});
  // Refresh only the character buffer when the quality tier changes.
  let checked=false;
  return (ctx,f,t,sky,flash)=>{
    if(gl.isContextLost())return null;
    const size=[144,192,240,288][game.detail]??240;
    if(canvas.width!==size)renderer.resize(size,size);
    // Keep the torso turn uniform around the full circle. Only the wrist
    // compensates for the foreshortening of a barrel pointed up/down.
    const a=f.visualAim??f.angle;
    const aim=Math.atan2(Math.sin(a)/.435,Math.cos(a));
    const yaw=a+.14*Math.sin(2*a);
    hand.value[0]=yaw-aim;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const age=Math.max(0,t-(f.firedAt??-10)),kick=Math.max(0,1-age/.22)**2;
    const rifle=f.gunSlot==="r"&&t-f.voidAt<1.55&&!(f.swapAt>f.voidAt)?1:0;
    const rush=Math.min(1,Math.abs(f.lunge||0));
    const time=game.calm?0:t,hover=.085*Math.sin(time*3)-.12*rush-.25;
    const leanX=.12*(f.walkX||0)+.16*c*rush,leanY=-.1*(f.walkY||0)-.12*s*rush;
    pose.value.set([c,s,time,hover]);
    action.value.set([kick,rifle,rush,flash*.65]);
    move.value.set([leanX,leanY,f.turnLean||0,+!!f.unarmed]);
    const edge=sky?.edge,lit=parseInt(edge?.color?.slice(1)||"75dcff",16);
    light.value.set([edge?.x||0,-(edge?.y||0),edge?.power||.28,0]);
    hue.value.set([(lit>>16)/255,(lit>>8&255)/255,(lit&255)/255,0]);
    const y=-1.984-.744*rifle+.32*kick,z=.572+.19*kick;
    const tx=.64*s+1.02*c-(y+1.02)*Math.cos(aim)+leanX*z;
    const ty=.9*z+.435*(.64*c-1.02*s+(y+1.02)*Math.sin(aim))+hover+leanY*z;
    tip.value.set([tx,ty,f.unarmed?0:Math.max(0,1-age/.106)*2,0]);
    // Project the centre of the swinging left hand with the same pivot as
    // bone 3. Fade the arc out when the hand passes behind the torso.
    const swing=.14*Math.sin(time*2.5)+rush*.39;
    const fy=-.72*Math.cos(swing)+.56*Math.sin(swing);
    const fz=.62-.72*Math.sin(swing)-.56*Math.cos(swing);
    const depth=1.07*c-fy*s;
    fist.value.set([-1.07*s-fy*c+leanX*fz,.9*fz-.435*depth+hover+leanY*fz,
      Math.min(1,Math.max(0,1.1+depth*1.6)),0]);
    body.shader.resources.motion.update();
    fx.shader.resources.motion.update();
    fx.visible=!game.calm;
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    renderer.render(stage);
    if(!checked){
      if(gl.getError()!==gl.NO_ERROR)throw Error("Storm shader failed");
      checked=true;
    }
    ctx.drawImage(canvas,-60,-60,120,120);
    return {x:tx*60/3.25,y:-ty*60/3.25};
  };
}
