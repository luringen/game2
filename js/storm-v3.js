import {unpackBytes} from "./skin.js";
import {drawModel} from "./model-art.js";
import {Container,Mesh,MeshGeometry,Shader,Texture,WebGLRenderer} from "./vendor/pixi-8.6.6.js";

// Meshy captain in Blender coordinates. The two arm chains share weights
// mirrored across X. The pistol uses the same wrist socket as the muzzle FX.
const vertex=`#version 300 es
precision highp float;
in vec2 aPosition, aUV, aMap;
in vec3 aNormal;
in vec4 aSkin;
uniform vec4 uPose, uAction, uMove, uHand, uCast;
out vec3 normal;
out vec3 surface;
out vec4 gear;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 camera(vec3 p){
  vec2 q=vec2(dot(p.xy,vec2(uPose.y,-uPose.x)),-dot(p.xy,uPose.xy));
  return vec3(q.x,.9*p.z-.435*q.y,.9*q.y+.435*p.z);
}
void main(){
  vec3 p=vec3(aPosition,aUV.x),n=aNormal;
  float t=uPose.z, kick=uAction.x, rush=uAction.z;
  float part=aUV.y;
  surface=vec3(aMap,part);
  gear=aSkin;
  if(part>1.){
    if(uMove.w>0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    if(part==8.)p.y+=min(p.y+1.24,0.)*uAction.y;
    mat2 aim=rot(uHand.x);
    p.xy=aim*(p.xy-vec2(.64,-1.02))+uHand.yz;
    p.z+=uHand.w-.37;
    n.xy=aim*n.xy;
  }else{
    if(aSkin.x>0.){
      mat2 nod=rot(aSkin.x*(-.24+.032*sin(t*2.2)+kick*.07));
      p.yz=nod*(p.yz-vec2(0.,.39))+vec2(0.,.39);
      n.yz=nod*n.yz;
      mat2 turn=rot(-aSkin.x*uMove.z*.1);
      p.xy=turn*p.xy;n.xy=turn*n.xy;
    }
    if(aSkin.y>0.){
      mat2 swirl=rot(.19*aSkin.y*sin(t*2.5+p.z*6.));
      p.xy=swirl*p.xy;n.xy=swirl*n.xy;
      p.y+=aSkin.y*(rush*.24+.044*sin(t*3.+p.z*8.));
      p.z+=.038*aSkin.y*sin(t*3.+p.x*4.);
    }
    if(aSkin.z>0.){
      bool armed=p.x>0.&&uMove.w==0.;
      if(armed){
        mat2 elbow=rot(-.70*aSkin.w);
        p.yz=elbow*(p.yz-vec2(.02,.10))+vec2(.02,.10);
        n.yz=elbow*n.yz;
      }
      float raise=armed?-.67:uCast.y;
      vec3 pivot=vec3(sign(p.x)*.36,.02,.317);
      mat2 lift=rot(raise*aSkin.z);
      mat2 turn=rot((armed?-.39:sign(p.x)*-.18)*aSkin.z);
      p-=pivot;
      p.yz=lift*p.yz;n.yz=lift*n.yz;
      p.xy=turn*p.xy;n.xy=turn*n.xy;
      p+=pivot;
      if(armed){
        p+=aSkin.w*vec3(0.,kick*.12,kick*.084);
        mat2 wrist=rot(uHand.x*aSkin.w);
        vec2 grip=uHand.yz/2.12;
        p.xy=wrist*(p.xy-grip)+grip;
        n.xy=wrist*n.xy;
      }
    }
    p=p*2.12+vec3(0.,0.,.58);
  }
  vec3 v=camera(p);
  v.xy+=uMove.xy*p.z;
  v.y+=uPose.w;
  gl_Position=vec4(v.xy/3.25,-v.z*.19,1.);
  normal=camera(n);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 normal;
in vec3 surface;
in vec4 gear;
uniform vec4 uAction,uLight,uHue;
uniform sampler2D uFront,uRear;
out vec4 result;
void main(){
  vec3 n=normalize(normal);
  vec3 key=normalize(vec3(-.54,.8,.54));
  float d=dot(n,key),rim=pow(1.-abs(n.z),2.);
  vec3 base=surface.z>1.?gear.rgb:(surface.z<.5?texture(uFront,surface.xy).rgb:texture(uRear,surface.xy).rgb);
  vec3 col=base*(vec3(.62,.65,.82)+smoothstep(-.55,.8,d)*vec3(.57,.53,.42));
  float gold=smoothstep(.12,.42,base.r-base.b);
  float h=max(0.,dot(n,normalize(key+vec3(0.,0.,1.))));
  col+=gold*vec3(1.,.83,.56)*(.61*pow(h,32.)+.11*pow(h,5.));
  col+=rim*(vec3(.17,.36,.78)*max(0.,n.x)+uHue.rgb*uLight.z*max(0.,dot(n.xy,uLight.xy)));
  col*=mix(.82,1.,smoothstep(-.65,.3,d))*mix(.56,1.,smoothstep(.0,.32,abs(n.z)));
  if(surface.z>1.&&gear.a==2.)col=base*1.22;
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
    if(uFist.w>0.){
      // GPU sparks spiral out from the animated palm.
      float angle=atan(hand.y,hand.x);
      float sparks=pow(max(0.,cos(angle*7.-uPose.z*13.+r*5.)),18.);
      arc+=uFist.w*(.44*exp(-r*r*6.)+sparks*exp(-26.*abs(r-.55-.07*sin(3.*angle+uPose.z*8.))));
    }
    arc+=uFist.z*(.5*exp(-r*r*5.)+pulse*(.22*exp(-12.*edge)+exp(-68.*edge)));
  }
  vec2 q=uv-uTip.xy;
  float burst=uTip.z<=0.?0.:uTip.z*(exp(-length(q)*5.)+exp(-abs(q.x*q.y)*130.-length(q)*3.));
  float a=clamp(arc+burst,0.,1.);
  result=vec4(mix(vec3(.09,.69,1.),vec3(.95,1.,1.),a)*a,a);
}`;

function geometry(data){
  const decode=s=>unpackBytes(s).buffer;
  const src=new DataView(decode(data.vertices)),count=src.byteLength/18;
  const positions=new Float32Array(count*2),uvs=new Float32Array(count*2);
  const normals=new Float32Array(count*3),skin=new Float32Array(count*4),map=new Float32Array(count*2);
  for(let i=0;i<count;i++){
    const j=i*18,part=src.getUint8(j+9);
    const scale=part>1?8192:16384;
    positions[i*2]=src.getInt16(j,true)/scale;
    positions[i*2+1]=src.getInt16(j+2,true)/scale;
    uvs[i*2]=src.getInt16(j+4,true)/scale;
    uvs[i*2+1]=part;
    map[i*2]=src.getUint16(j+10,true)/65535;
    map[i*2+1]=src.getUint16(j+12,true)/65535;
    for(let k=0;k<3;k++)normals[i*3+k]=src.getInt8(j+6+k)/127;
    for(let k=0;k<4;k++)skin[i*4+k]=src.getUint8(j+14+k)/(part>1&&k===3?1:255);
  }
  const geo=new MeshGeometry({positions,uvs,indices:new Uint16Array(decode(data.indices))});
  geo.addAttribute("aNormal",{buffer:normals,format:"float32x3",stride:12,offset:0});
  geo.addAttribute("aSkin",{buffer:skin,format:"float32x4",stride:16,offset:0});
  geo.addAttribute("aMap",{buffer:map,format:"float32x2",stride:8,offset:0});
  return geo;
}

async function material(url){
  const image=new Image();
  image.src=url;
  await image.decode();
  const texture=Texture.from(image,true);
  texture.source.autoGenerateMipmaps=true;
  return texture;
}

export async function makeStorm(game){
  const [response,front,rear]=await Promise.all([
    fetch("img/storm-captain.json"),material("img/storm-front.png"),material("img/storm-rear.png")
  ]);
  if(!response.ok)throw Error("Storm mesh unavailable");
  const geo=geometry(await response.json());
  const canvas=document.createElement("canvas");
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,depth:true});
  if(!gl)throw Error("Storm needs WebGL2");
  const renderer=new WebGLRenderer();
  await renderer.init({canvas,context:gl,width:240,height:240,backgroundAlpha:0,antialias:true});
  const stage=new Container();
  const vector=()=>({value:new Float32Array(4),type:"vec4<f32>"});
  const cast=vector(),pose=vector(),action=vector(),move=vector(),hand=vector(),fist=vector(),tip=vector(),light=vector(),hue=vector();
  function layer(geometry,vertex,fragment,values,textures={}){
    const shader=Shader.from({gl:{vertex,fragment},resources:{motion:values,...textures}});
    const mesh=new Mesh({geometry,shader,texture:Texture.WHITE});
    stage.addChild(mesh);
    return mesh;
  }
  const body=layer(geo,vertex,fragment,{uPose:pose,uAction:action,uMove:move,uHand:hand,uCast:cast,uLight:light,uHue:hue},{uFront:front.source,uRear:rear.source});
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

    const c=Math.cos(yaw),s=Math.sin(yaw);
    const age=Math.max(0,t-(f.firedAt??-10)),kick=Math.max(0,1-age/.22)**2;
    const gripX=1.14,gripY=-1.2+.2544*kick,gripZ=.84+.17808*kick;
    // Blend along the short arc even when aim wraps at +/- pi.
    const wristTurn=Math.atan2(Math.sin(yaw-aim),Math.cos(yaw-aim));
    hand.value.set([wristTurn,gripX,gripY,gripZ]);
    const rifle=f.gunSlot==="r"&&t-f.voidAt<1.55&&!(f.swapAt>f.voidAt)?1:0;
    const rush=Math.min(1,Math.abs(f.lunge||0));
    const time=game.calm?0:t,glide=game.calm?0:f.gait||0;
    const hover=.085*Math.sin(time*3)+glide*(.08+.032*Math.sin(time*4.2))-.12*rush-.25;
    const leanX=.12*(f.walkX||0)+.16*c*rush,leanY=-.1*(f.walkY||0)-.12*s*rush;
    const q=Math.min(1,Math.max(0,(t-(f.galeAt??-1))/.46));
    const wrath=f.hero?.wrath||0;
    const raise=game.calm||f.unarmed?0:Math.max(.94*Math.sin(Math.PI*Math.sqrt(q))**2,
      .76*Math.max(0,Math.min(1,wrath*4,(5-wrath)*5)));
    // Let the free arm trail on acceleration and bank into a turn.
    const swing=-.34+.1*Math.sin(time*2.5)+rush*.32-raise+
      glide*(.17+.085*Math.sin(time*4.2-.8))+.12*(f.turnLean||0);
    cast.value.set([raise,swing,0,0]);
    pose.value.set([c,s,time,hover]);
    action.value.set([kick,rifle,rush,flash*.65]);
    move.value.set([leanX,leanY,f.turnLean||0,+!!f.unarmed]);
    const edge=sky?.edge,lit=parseInt(edge?.color?.slice(1)||"75dcff",16);
    light.value.set([edge?.x||0,-(edge?.y||0),edge?.power||.28,0]);
    hue.value.set([(lit>>16)/255,(lit>>8&255)/255,(lit&255)/255,0]);
    const barrel=.964+.744*rifle,z=gripZ+.202;
    const tx=gripX*s-gripY*c+barrel*Math.cos(aim)+leanX*z;
    const ty=.9*z+.435*(gripX*c+gripY*s-barrel*Math.sin(aim))+hover+leanY*z;
    tip.value.set([tx,ty,f.unarmed?0:Math.max(0,1-age/.106)*2,0]);
    // Project the free hand using the same shoulder pivot as the vertex pass.
    const dy=-.08*Math.cos(swing)+.527*Math.sin(swing);
    const fxHand=2.12*(-.36-.36*Math.cos(.18)-dy*Math.sin(.18));
    const fy=2.12*(.02-.36*Math.sin(.18)+dy*Math.cos(.18));
    const fz=.58+2.12*(.317-.08*Math.sin(swing)-.527*Math.cos(swing));
    const depth=-fxHand*c-fy*s;
    fist.value.set([fxHand*s-fy*c+leanX*fz,.9*fz-.435*depth+hover+leanY*fz,
      Math.min(1,Math.max(0,1.1+depth*1.6)),raise]);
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
    if(f.dodgeT>0&&!game.calm){
      const dx=f.x-(f.frameX??f.x),dy=f.y-(f.frameY??f.y),len=Math.hypot(dx,dy);
      if(len>.01){
        ctx.save();
        for(const offset of [48,24]){
          ctx.globalAlpha=(offset===48 ? .09 : .21)*Math.min(1,f.dodgeT*35);
          ctx.drawImage(canvas,-60-offset*dx/len,-60-offset*dy/len,120,120);
        }
        ctx.restore();
      }
    }
    drawModel(ctx,canvas,-60,-60,120);
    return {x:tx*60/3.25,y:-ty*60/3.25};
  };
}
