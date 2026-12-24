import {visibleShots} from "./battle.js";
import {shotColor} from "./combat-light.js";
import {Container,Mesh,MeshGeometry,Shader,Texture,WebGLRenderer} from "./vendor/pixi-8.6.6.js";
import {DM_X,DM_H,DM_W,DM_CENTER,DM_TIMBER,DM_PLATFORMS,DM_LANDING} from "./map.js";
import {STONE_PERIOD} from "./temple.js";
import {SPRITES} from "./draw.js";

// Encode a tangent-space normal once per slab tile.
// Use wrapped neighbours so the lighting also tiles at the edge of the paving.
function stoneNormals(image){
  const tile=document.createElement("canvas");
  const w=tile.width=image.width,h=tile.height=image.height;
  const c=tile.getContext("2d",{willReadFrequently:true});
  c.drawImage(image,0,0);
  const pixels=c.getImageData(0,0,w,h),rgba=pixels.data;
  const height=new Uint8Array(w*h);
  for(let i=0;i<height.length;i++)height[i]=(rgba[4*i]+2*rgba[4*i+1]+rgba[4*i+2])/4;
  for(let y=0;y<h;y++){
    const up=((y+h-2)%h)*w,down=((y+2)%h)*w;
    for(let x=0;x<w;x++){
      const i=y*w+x;
      const dx=(height[y*w+(x+w-2)%w]-height[y*w+(x+2)%w])*.013;
      const dy=(height[up+x]-height[down+x])*.017;
      const k=127/Math.sqrt(1+dx*dx+dy*dy);
      rgba[i*4]=128+k*dx;rgba[i*4+1]=128+k*dy;
      rgba[i*4+2]=128+k;rgba[i*4+3]=255;
    }
  }
  c.putImageData(pixels,0,0);
  const tex=Texture.from(tile,true);
  tex.source.addressMode="repeat";
  tex.source.autoGenerateMipmaps=true;
  return tex;
}

// The emissive fittings are static. Isolate their bright pixels once, then
// modulate the two blurred radii in the shader instead of blurring the HUD.
function lampBloom(room){
  const source=document.createElement("canvas"),blur=document.createElement("canvas");
  const w=source.width=blur.width=Math.ceil(DM_W/5),h=source.height=blur.height=Math.ceil(DM_H/5);
  const c=source.getContext("2d",{willReadFrequently:true});
  c.drawImage(room,0,0,w,h);
  const frame=c.getImageData(0,0,w,h),data=frame.data;
  for(let i=0;i<data.length;i+=4){
    const brightness=Math.min(data[i],data[i+1]*1.4);
    data[i+3]*=Math.max(0,(brightness-145)/110);
  }
  c.putImageData(frame,0,0);
  const b=blur.getContext("2d");
  b.globalCompositeOperation="lighter";
  for(const r of [3,10]){
    b.filter="blur("+r+"px)";
    b.drawImage(source,0,0);
  }
  return Texture.from(blur,true);
}

const vertex=`#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 uv;
void main(){
  uv=aUV;
  gl_Position=vec4(aPosition,0.,1.);
}`;

// Light in world coordinates. Only the nearest of each mirrored group can
// contribute at this radius. No screen-sized blur or per-light render passes.
const fragment=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform sampler2D uDeck;
uniform sampler2D uNormal;
uniform sampler2D uBloom;
uniform vec4 uView;
uniform vec4 uShip;
uniform vec4 uLight;
uniform vec4 uLayout;
uniform vec4 uLanding;
uniform float uPeriod;
uniform float uStairInset;
uniform vec4 uRay0,uRay1,uRay2,uRay3;
uniform vec4 uTint0,uTint1,uTint2,uTint3;

// A finite luminous segment trails each shot. The tip is always at the
// authoritative projectile location, never out in front of the hitbox.
vec3 castLight(vec2 p,vec3 n,vec4 ray,vec4 tint){
  if(tint.a==0.)return vec3(0.);
  vec2 rel=p-ray.xy;
  if(max(abs(rel.x),abs(rel.y))>236.)return vec3(0.);
  float k=clamp(-dot(rel,ray.zw)/max(1.,dot(ray.zw,ray.zw)),0.,1.);
  vec2 offset=rel+ray.zw*k;
  float falloff=max(0.,1.-dot(offset,offset)*tint.a);
  vec3 direction=normalize(vec3(-offset,42.));
  float glint=pow(max(0.,dot(n,normalize(direction+vec3(0.,.26,1.)))),12.);
  return tint.rgb*falloff*falloff*(1.-k*.78)*(.12+.26*glint);
}

vec3 lantern(vec2 delta,vec3 normal,float phase){
  float d2=dot(delta,delta);
  // Beyond the lantern pool only the diffuse tail is visible. Skip
  // per-pixel half-vector, gloss and flicker in the broad unlit areas.
  float hot=1./(1.+d2*.00043);
  vec3 tail=vec3(1.,.49,.14)*hot*.21;
  if(d2>=115600.)return tail;
  vec3 ray=normalize(vec3(-delta,78.));
  float diffuse=max(0.,dot(normal,ray));
  float gloss=pow(max(0.,dot(normal,normalize(ray+vec3(0.,.35,1.)))),15.);
  float flicker=.95+.05*sin(phase*5.)+.035*sin(phase*11.3);
  float sheen=exp(-abs(delta.x+delta.y*.12)*.034-abs(delta.y)*.009);
  vec3 pool=vec3(1.,.49,.14)*flicker*(hot*(.12+diffuse*.33+gloss*.43)+sheen*.145);
  return mix(pool,tail,smoothstep(78400.,115600.,d2));
}
void main(){
  vec2 p=uView.xy+uv*uView.zw;
  vec2 st=(p-uShip.xy)/uShip.zw;
  if(any(lessThan(st,vec2(0.)))||any(greaterThan(st,vec2(1.)))){outColor=vec4(0.);return;}
  vec4 deck=texture(uDeck,st);
  if(deck.a==0.){outColor=vec4(0.);return;}
  // Recover fine engraving lost to bilinear resampling. Clamp contrast on
  // silhouette edges so the pass cannot create bright rims around cover.
  vec3 adjacent=textureOffset(uDeck,st,ivec2(-1,0)).rgb+textureOffset(uDeck,st,ivec2(1,0)).rgb
               +textureOffset(uDeck,st,ivec2(0,-1)).rgb+textureOffset(uDeck,st,ivec2(0,1)).rgb;
  vec3 detail=clamp(deck.rgb-.25*adjacent,vec3(-.052),vec3(.07));
  deck.rgb=clamp(deck.rgb+detail*1.03,vec3(0.),vec3(deck.a));
  vec2 q=p-uLayout.xy;
  vec2 side=abs(q);
  vec2 lamp=side-uLayout.zw;
  vec2 platform=side-uLight.xy;
  float t=uLight.z;
  vec3 n=normalize(texture(uNormal,(p-uShip.xy)/uPeriod).rgb*2.-1.);
  // Keep the slab relief off the embroidered rug and raised platforms.
  vec2 footprint=abs(platform)-uLanding.xy;
  vec2 steps=footprint+vec2(uStairInset,-uLanding.w);
  float outside=min(max(footprint.x,footprint.y),max(steps.x,steps.y));
  float grain=smoothstep(170.,212.,max(side.x,side.y))*uLight.w*smoothstep(-2.,8.,outside);
  vec3 normal=normalize(mix(vec3(0.,0.,1.),n,grain));
  vec3 rgb=deck.rgb*vec3(1.,.98,.97);
  float lit=dot(normal,normalize(vec3(.4,-.68,.64)));
  rgb*=1.+.84*(lit-.64);
  float phase=t+sign(q.x)*2.1+sign(q.y)*.7;
  vec3 fire=lantern(lamp*sign(q),normal,phase)*.29;
  float ao=smoothstep(0.,6.,outside)*exp(-max(0.,outside)*.043);
  rgb*=1.-.32*ao;
  vec2 bowl=vec2(abs(platform.x)-119.,platform.y+87.);
  fire+=.22*lantern(bowl*sign(q),normal,phase+3.);
  vec3 bloom=texture(uBloom,st).rgb*(.17+.025*sin(phase*4.))*uLight.w;
  vec3 shot=castLight(p,normal,uRay0,uTint0)+castLight(p,normal,uRay1,uTint1)
           +castLight(p,normal,uRay2,uTint2)+castLight(p,normal,uRay3,uTint3);
  rgb+=(fire+bloom+shot)*deck.a;
  outColor=vec4(rgb,deck.a);
}`;

export async function makeDeck(){
  const canvas=document.createElement("canvas");
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,premultipliedAlpha:true});
  if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<Math.max(DM_W,DM_H))throw Error("WebGL2 deck unavailable");
  const renderer=new WebGLRenderer();
  await renderer.init({canvas,context:gl,width:1,height:1,backgroundAlpha:0,antialias:false});
  const stage=new Container();
  const geo=new MeshGeometry({
    positions:new Float32Array([-1,1,1,1,1,-1,-1,-1]),
    uvs:new Float32Array([0,0,1,0,1,1,0,1]),indices:new Uint32Array([0,1,2,0,2,3])
  });
  const view=new Float32Array(4),light=new Float32Array(4);
  const b=DM_TIMBER[0],p=DM_PLATFORMS[0],[cx,cy]=DM_CENTER;
  const layout=new Float32Array([cx,cy,Math.abs(b.y+b.h/2-cx),Math.abs(DM_H-b.x-b.w/2-cy)]);
  light[0]=Math.abs(cx-p.cx);light[1]=Math.abs(cy-p.cy);
  const uniform=value=>({value,type:"vec4<f32>"});
  const shots=Array.from({length:4},()=>({ray:new Float32Array(4),tint:new Float32Array(4)}));
  const sources={};
  shots.forEach(({ray,tint},i)=>{
    sources["uRay"+i]=uniform(ray);
    sources["uTint"+i]=uniform(tint);
  });
  let room,deck,normal,bloom,mesh;
  return (g,x,y,w,h)=>{
    if(gl.isContextLost()||!g.room.temple)return false;
    if(room!==g.room){
      if(mesh){
        stage.removeChild(mesh);
        mesh.shader.destroy();mesh.destroy();
        deck.destroy(true);bloom.destroy(true);
      }
      room=g.room;
      normal??=stoneNormals(SPRITES.paving);
      deck=Texture.from(room,true);
      bloom=lampBloom(room);
      const shader=Shader.from({gl:{vertex,fragment},resources:{
        uDeck:deck.source,uNormal:normal.source,uBloom:bloom.source,
        lights:{...sources,uView:uniform(view),uLight:uniform(light),
          uLanding:uniform(new Float32Array([DM_LANDING.width*.5,DM_LANDING.height*.5,DM_LANDING.lip*.5,DM_LANDING.stairs])),
          uLayout:uniform(layout),uShip:uniform(new Float32Array([DM_X,0,DM_W,DM_H])),
          uStairInset:{value:(DM_LANDING.width-DM_LANDING.gap)*.5,type:"f32"},
          uPeriod:{value:STONE_PERIOD,type:"f32"}}
      }});
      mesh=new Mesh({geometry:geo,shader,texture:deck});stage.addChild(mesh);
    }
    const ratio=Math.min(1,[960,1366,1920,2560][g.detail]/Math.max(g.canvas.width,g.canvas.height));
    const width=Math.max(1,Math.round(g.canvas.width*ratio)),height=Math.max(1,Math.round(g.canvas.height*ratio));
    if(canvas.width!==width||canvas.height!==height)renderer.resize(width,height);
    view[0]=x;view[1]=y;view[2]=w;view[3]=h;
    light[2]=g.calm?0:g.time;light[3]=g.detail===0 ? .34 : 1;
    g.shotLights=g.battle?.shots?.length||g.matter?.lights.length?visibleShots(g):g.bullets;
    let index=0;
    for(const slot of shots)slot.tint[3]=0;
    // Reserve at most two of the existing four light slots for recent strikes.
    if(!g.calm&&g.detail>1)for(let i=(g.heroFX?.length||0)-1;i>=0&&index<2;i--){
      const m=g.heroFX[i],age=g.time-m.start;
      if(age<0||age>=.32||(m.kind!=="thunder"&&m.kind!=="bolt"))continue;
      if(m.x<x-220||m.x>x+w+220||m.y<y-220||m.y>y+h+220)continue;
      const {ray,tint}=shots[index++],gold=m.kind==="bolt",k=(1-age/.32)**2;
      ray[0]=m.x;ray[1]=m.y;ray[2]=ray[3]=0;
      tint[0]=k*(gold?1:.27);tint[1]=k*(gold ? .72 : .85);tint[2]=k*(gold ? .34 : 1);
      tint[3]=1/(m.r*1.65)**2;
    }
    if(!g.calm&&g.detail>0)for(let i=g.shotLights.length-1;i>=0;i--){
      const b=g.shotLights[i],speed=Math.hypot(b.vx,b.vy);
      if(!speed||b.x<x-220||b.x>x+w+220||b.y<y-220||b.y>y+h+220)continue;
      const {ray,tint}=shots[index++],heavy=b.weapon==="sniper";
      const rgb=parseInt(shotColor(b).slice(1),16),scale=(b.radius?1:heavy?110:52)/speed;
      const power=(b.power??1)/255;
      ray[0]=b.x;ray[1]=b.y;ray[2]=b.vx*scale;ray[3]=b.vy*scale;
      tint[0]=(rgb>>16)*power;tint[1]=(rgb>>8&255)*power;tint[2]=(rgb&255)*power;
      tint[3]=1/(b.radius??(heavy?124:81))**2;
      if(index===(g.detail===1?2:4))break;
    }
    mesh.shader.resources.lights.update();
    renderer.render(stage);
    if(!mesh.checked){
      if(gl.getError()!==gl.NO_ERROR)throw Error("Deck shader initialization failed");
      mesh.checked=true;
    }
    g.ctx.drawImage(canvas,x,y,w,h);
    return true;
  };
}
