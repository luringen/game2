import {link} from "./captain-pass.js";
import {trial} from "./trial-layout.js";
import {outputTransform} from "./pbr-shading.js";
import {visibleShots} from "./battle.js";
import {shotColor} from "./combat-light.js";

const {unit,walls,pillars,lamps}=trial;
const W=trial.width/unit,H=trial.height/unit;

// The upper atlas holds the clean arena. The lower strip holds six panels
// and four obelisks from the original painting in the same orthographic view.
// Keep the projected silhouettes for the fallback and character occlusion.
function architecture(){
  const vertices=[],pieces=[];
  // A full viewport behind the geometry, even on wider displays.
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]])vertices.push(u,v,-1,0,0);
  function surface(left,top,u,v,width,height){
    const path=new Path2D();
    pieces.push({left,top,u,v,width,height,path});
    function triangle(a,b,c){
      for(const [x,y,z] of [a,b,c])vertices.push(x,y,z,x-left+u,y-z-top+v);
      // One winding prevents holes where the pedestal and shaft overlap.
      const ax=a[0],ay=a[1]-a[2],bx=b[0],by=b[1]-b[2],cx=c[0],cy=c[1]-c[2];
      if((bx-ax)*(cy-ay)<(by-ay)*(cx-ax))return;
      path.moveTo(ax,ay);path.lineTo(bx,by);path.lineTo(cx,cy);path.closePath();
    }
    function solid(base,cap){
      for(let i=0;i<base.length;i++){
        const j=(i+1)%base.length;
        triangle(cap[i],cap[j],base[j]);triangle(cap[i],base[j],base[i]);
        if(i>0&&j)triangle(cap[0],cap[i],cap[j]);
      }
    }
    const ring=(x,y,r,z)=>[[x,y-r*.55,z],[x+r,y,z],[x,y+r*.55,z],[x-r,y,z]];
    function post(x,y,h,r,stepped){
      const cross=(size,z)=>ring(x,y,r*size,z);
      solid(cross(1,0),cross(1,7));
      solid(cross(.73,5),cross(.69,h-5));
      if(stepped)solid(cross(.68,h-4),cross(.66,h));
      else solid(cross(1,h-6),cross(1,h));
    }
    return {solid,post};
  }
  for(const [i,[x,y,h,u,v,k]] of walls.entries()){
    const s=surface(x-26,Math.min(y-h,v-k)-24,i*192,952,192,176);
    const scale=9/Math.hypot(u-x,v-y),dx=(y-v)*scale,dy=(u-x)*scale;
    const rect=(a,b)=>[[x-dx,y-dy,a],[u-dx,v-dy,b],[u+dx,v+dy,b],[x+dx,y+dy,a]];
    s.solid(rect(0,0),rect(h-2,k-2));
    s.post(x,y,h,19,false);s.post(u,v,k,19,false);
  }
  for(const [i,[x,y,h,r]] of pillars.entries()){
    const s=surface(x-48,y-h-23,1152+i*96,952,96,164);
    s.post(x,y,h,r,true);
  }
  return {vertices:new Float32Array(vertices),pieces};
}

function bakeShadows(image){
  const sheet=document.createElement("canvas");
  sheet.width=image.width;sheet.height=image.height;
  const c=sheet.getContext("2d");c.drawImage(image,0,0);
  c.lineCap="round";
  for(const [width,blur,alpha,offset] of [[37,12,.48,6],[23,4,.72,2]]){
    c.globalAlpha=alpha;c.filter="blur("+blur+"px)";c.lineWidth=width;
    c.strokeStyle="#100414";c.beginPath();
    for(const [x,y,,u,v] of walls){c.moveTo(x,y+offset);c.lineTo(u,v+offset)}
    for(const [x,y,,r] of pillars){c.moveTo(x-r*.55,y+offset);c.lineTo(x+r*.55,y+offset)}
    c.stroke();
  }
  return sheet;
}
const vertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec2 st;
out vec2 uv,world;
out float relief;
uniform vec4 view;
void main(){
  if(point.z<0.){
    world=view.xy+point.xy*view.zw;uv=world;relief=-1.;
    gl_Position=vec4((point.xy-.5)*vec2(2.,-2.),.9,1.);
    return;
  }
  world=point.xy; relief=point.z;
  vec2 p=point.xy-vec2(0.,point.z);
  gl_Position=vec4(((p-view.xy)/view.zw-.5)*vec2(2.,-2.),-.00035*point.y-.001*point.z,1.);
  uv=st;
}`;
const fragment=`#version 300 es
precision highp float;
const float gain_exposure=1.;
${outputTransform}
in vec2 uv,world;
in float relief;
uniform sampler2D atlas;
uniform vec2 pulse;
uniform vec3 shots[4],tints[4];
out vec4 color;
void main(){
  vec2 texel=uv;
  float t=pulse.x;
  vec2 d=max(-uv,uv-vec2(1672.,941.));
  bool stage=relief<0.;
  // Do not stretch the last row of the painting across the sky when
  // a local camera follows a pirate into a corner.
  if(stage)texel=clamp(uv,vec2(1.),vec2(1671.,940.));
  vec3 c=texture(atlas,texel/vec2(1672.,1136.)).rgb;
  vec2 p=world-vec2(837.,454.);
  float r=length(p*vec2(.87,1.4));
  float wave=.5+.5*sin(t*2.7-r*.028);
  float emissive=smoothstep(.22,.62,c.r-c.g);
  float ritual=smoothstep(.05,.25,c.b-c.g)*(1.-smoothstep(80.,178.,r));
  vec3 fire=vec3(1.,.05,.012);
  c*=1.+(.3+.59*wave)*emissive+ritual*(.25+1.35*wave);
  c+=fire*(.02+.03*pulse.y)*smoothstep(.15,.55,c.r-c.g);
  c+=vec3(.028,.003,.084)*(1.-smoothstep(0.,175.,r))*wave;
  c+=fire*pulse.y*(.02+.04*wave)*smoothstep(180.,560.,r);
  if(!stage)c*=.71+.30*smoothstep(0.,24.,relief);
  for(int i=0;i<4;i++){
    vec2 delta=(shots[i].xy-world)*shots[i].z;
    float fall=max(0.,1.-dot(delta,delta));
    c+=tints[i]*tints[i]*fall*fall*.25;
  }
  if(stage){
    float edge=max(d.x,d.y);
    float mist=.5+.24*sin(uv.y*.022+sin(.019*uv.x+t*.13))+.24*sin(uv.x*.031-t*.2+uv.y*.008);
    mist+=.10*sin(.081*uv.y+sin(uv.x*.038)+t*.19);
    vec3 sky=vec3(.006,.001,.012)+vec3(.16,.006,.035)*mist*mist;
    c=mix(c,sky,smoothstep(-36.,1.,edge));
    c*=1.-.94*smoothstep(0.,305.,edge);
  }
  color=vec4(display(c),1.);
}`;

// The deck and forest share this context. Save their bindings for the return.
function batch(gl,sheet,vertices){
  const old=gl.getParameter(gl.ARRAY_BUFFER_BINDING),main=link(gl,vertex,fragment);
  const vao=gl.createVertexArray(),texture=gl.createTexture();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  for(const [slot,n,offset] of [[0,3,0],[1,2,12]]){
    gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,n,gl.FLOAT,false,20,offset);
  }
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,old);
  const binding=gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindTexture(gl.TEXTURE_2D,binding);
  const loc=n=>gl.getUniformLocation(main,n);
  const view=loc("view"),pulse=loc("pulse"),lights=loc("shots[0]"),colors=loc("tints[0]");
  const shots=new Float32Array(12),tints=new Float32Array(12);
  return (g,c,x,y,w,h,t)=>{
    const canvas=gl.canvas,ratio=Math.min(1,[1366,1672,2048,2880][g.detail]/Math.max(g.canvas.width,g.canvas.height));
    const width=Math.round(g.canvas.width*ratio),height=Math.round(g.canvas.height*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    const prev=gl.getParameter(gl.CURRENT_PROGRAM),active=gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0);const saved=gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D,texture);gl.bindVertexArray(vao);gl.useProgram(main);
    gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(view,x,y,w,h);
    gl.uniform2f(pulse,t,g.port.phase==="sudden"?1:g.port.phase==="last"?.55:0);
    tints.fill(0);let i=0;
    for(const s of (g.shotLights=g.battle?.shots?.length?visibleShots(g):[])){
      shots.set([s.x/unit,s.y/unit,unit/(s.radius||142)],i);
      const rgb=parseInt(shotColor(s).slice(1),16);
      tints.set([(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255],i);
      i+=3;if(i===12)break;
    }
    gl.uniform3fv(lights,shots);gl.uniform3fv(colors,tints);
    gl.drawArrays(gl.TRIANGLES,0,vertices.length/5);
    gl.bindTexture(gl.TEXTURE_2D,saved);gl.activeTexture(active);gl.useProgram(prev);gl.bindVertexArray(null);
    c.drawImage(canvas,x,y,w,h);
  };
}

function inlay(c,sheet,piece){
  const {path,left,top,u,v,width,height}=piece;
  c.save();c.clip(path);c.drawImage(sheet,u,v,width,height,left,top,width,height);c.restore();
}

function embers(c,t){
  c.save();c.globalCompositeOperation="lighter";
  for(const [x,y] of lamps){
    const glow=c.createRadialGradient(x,y,0,x,y,49);
    glow.addColorStop(0,"#ff650670");glow.addColorStop(1,"#e9270000");
    c.globalAlpha=.78+.15*Math.sin(10*t+x)+.07*Math.sin(t*23+y);
    c.fillStyle=glow;c.fillRect(x-50,y-50,100,100);
    for(let i=0;i<8;i++){
      const u=(t*(.53+i*.06)+i*.618+x*.13)%1;
      c.globalAlpha=Math.sin(u*Math.PI);
      c.fillStyle=i%3?"#ff8b20":"#ffe6ac";
      c.fillRect(x+Math.sin(7*i+x+u*5)*(4+9*u),y-6-44*u,1.3,1.5+u);
    }
  }
  c.restore();
}
export async function makeTrial(gl){
  const art=new Image(),pot=new Image();
  art.src="img/harbor/trial-atlas.webp";pot.src="img/harbor/trial-potion.webp";
  await Promise.all([art.decode(),pot.decode().catch(()=>null)]);
  const {vertices,pieces}=architecture(),sheet=bakeShadows(art);
  let draw;
  if(gl)try{draw=batch(gl,sheet,vertices)}catch(err){console.warn("Trial terrain fallback",err)}
  return {
    pot:pot.naturalWidth?pot:null,
    preview(){
      const canvas=document.createElement("canvas");
      canvas.width=W;canvas.height=H;
      const c=canvas.getContext("2d");
      c.drawImage(sheet,0,0);
      for(const piece of pieces)inlay(c,sheet,piece);
      return canvas;
    },
    render(g,c,x,y,w,h){
      const t=g.calm?0:g.time;
      c.save();c.scale(unit,unit);
      if(draw&&!gl.isContextLost())draw(g,c,x/unit,y/unit,w/unit,h/unit,t);
      else{
        c.fillStyle="#140716";c.fillRect(x/unit,y/unit,w/unit,h/unit);
        c.drawImage(sheet,0,0,W,H,0,0,W,H);
        for(const piece of pieces)inlay(c,sheet,piece);
      }
      if(g.detail)embers(c,t);
      c.restore();
    },
    cover(c,f){
      const x=f.x/unit,y=f.y/unit;
      for(const [i,piece] of pieces.entries()){
        const {left,top,width,height}=piece;
        if(x<left-18||x>left+width+18||y<top-12||y>top+height)continue;
        const [ax,ay,,bx,by]=walls[i]||pillars[i-walls.length];
        const ground=i<walls.length?ay+(by-ay)*Math.min(1,Math.max(0,(x-ax)/(bx-ax))):ay;
        if(y>=ground)continue;
        c.save();c.scale(unit,unit);
        // Keep the outline readable behind a tall column.
        c.globalAlpha=i<walls.length?.46:.34;
        inlay(c,sheet,piece);c.restore();
      }
    }
  };
}
