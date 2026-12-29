import {link} from "./captain-pass.js";
import {pit} from "./pit.js";
import {shotColor} from "./combat-light.js";
import {visibleShots} from "./battle.js";

// The GLB is Y-up. X and Z become playable coordinates. Heights only
// displace the projected masonry above the fighting plane.
const vertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform vec4 view;
uniform bool bake;
out vec3 pos,N;
out vec2 tex;
void main(){
  pos=point; N=normal; tex=uv;
  vec2 p=1600.*(point.xz+1.);
  p.y-=bake?0.:.43*(point.y+.046)*1600.;
  gl_Position=vec4(((p-view.xy)/view.zw-.5)*vec2(2.,-2.),-point.y+point.z*-.16,1.);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 pos,N;
in vec2 tex;
uniform sampler2D stone,metal,normalMap,elevation;
uniform float time;
uniform vec4 lights[4];
uniform vec3 colors[4];
out vec4 pixel;
float hill(vec2 p){return texture(elevation,vec2(.5)+vec2(.5,-.5)*p).r*.5-.25;}
void main(){
  vec3 n=normalize(N);
  vec3 u=cross(dFdy(pos),n),v=cross(n,dFdx(pos));
  vec2 dx=dFdx(tex),dy=dFdy(tex);
  vec3 t=u*dx.x+v*dy.x,b=u*dx.y+v*dy.y;
  vec3 norm=texture(normalMap,tex).xyz*2.-1.;
  n=normalize(n+.7*(t*norm.x+b*norm.y)*inversesqrt(max(1.e-15,max(dot(t,t),dot(b,b)))));
  vec3 base=texture(stone,tex).rgb;
  vec2 rm=texture(metal,tex).gb;
  vec2 q=pos.xz+vec2(0.,.029);
  float r=length(q);
  vec3 l=normalize(vec3(-.57,.82,-.42)),eye=normalize(vec3(0.,1.,.43));
  float shade=0.,ao=0.;
  for(int i=1;i<=5;i++){
    float d=.006*float(i*i);
    shade=max(shade,smoothstep(.002,.013+.1*d,hill(pos.xz+d*l.xz)-pos.y-d*l.y));
  }
  for(int i=0;i<6;i++){
    float a=1.0472*float(i);
    vec2 p=vec2(cos(a),sin(a));
    ao+=smoothstep(.004,.03,hill(pos.xz+.022*p)-pos.y)+.65*smoothstep(.012,.068,hill(pos.xz+.061*p)-pos.y);
  }
  // Recover the kiln seams from the original albedo. Their light rolls
  // across stone and metal independently of the direct moonlight.
  float seam=min(abs(q.x),abs(q.y)),rad=abs(r-.158);
  float heat=exp(-19.*min(max(seam,.145-r),rad))*(1.-smoothstep(.63,.78,r));
  float flame=smoothstep(.09,.43,base.r-1.6*base.g);
  float pulse=.82+.10*sin(time*2.7-r*24.)+.08*sin(dot(q,vec2(23.,31.))-time*3.1);
  float shine=pow(max(0.,dot(n,normalize(l+eye))),mix(67.,6.,rm.x));
  vec3 albedo=pow(max(base,vec3(.001)),vec3(1.95));
  vec3 sky=vec3(.25,.45,.95)*(.72+.46*n.y);
  vec3 light=sky+vec3(.66,1.2,2.45)*max(0.,dot(n,l))*(1.-shade*.9);
  vec3 fire=vec3(1.,.173,.024);
  float torch=smoothstep(.56,.78,r)*(.56+.44*cos(16.*atan(q.y,q.x)+.25*sin(time*1.3)));
  light+=fire*(4.8*heat*heat+1.6*torch)*pulse;
  vec3 col=(albedo*light+vec3(.14,.29,.55)*shine*(.07+.42*rm.y)*(1.-shade))*(1.-.083*ao);
  float flow=sin(dot(q,vec2(47.,62.))-time*2.6+sin(dot(q,vec2(75.,48.))+time));
  col+=fire*pulse*(flame*(1.9+flow*.7)+.12*heat*heat*heat+.009*torch);
  col+=vec3(.018,.19,.52)*smoothstep(.04,.18,pos.y)*(.08+.94*max(0.,n.y));
  // Cool magic catches the highest edges of the eight broken barricades.
  col+=vec3(.018,.38,.96)*smoothstep(.014,.092,pos.y)*(1.-smoothstep(.55,.65,r))
       *(.45+.12*flow)*max(0.,n.y);
  for(int i=0;i<4;i++){
    vec2 delta=(pos.xz+1.)*1600.-lights[i].xy;
    float w=max(0.,1.-length(delta)*lights[i].z);
    col+=colors[i]*w*w*(.06+albedo*1.6);
  }
  col=mix(col,vec3(.001,.004,.012),smoothstep(.76,.97,r)*.97);
  pixel=vec4(pow(col/(vec3(.84)+col),vec3(.455)),1.);
}`;

const sky=`#version 300 es
precision highp float;
uniform vec4 view;
uniform float time;
in vec2 uv;
out vec4 color;
float hash(vec2 p){
  vec3 r=fract(p.xyx*vec3(.1031,.103,.0973));
  r+=dot(r,r.yzx+33.33);
  return fract((r.x+r.y)*r.z);
}
float cloud(vec2 v){
  vec2 p=floor(v),q=fract(v);q=q*q*(3.-2.*q);
  return mix(mix(hash(p),hash(p+vec2(1,0)),q.x),mix(hash(p+vec2(0,1)),hash(p+1.),q.x),q.y);
}
void main(){
  vec2 p=(view.xy+view.zw*vec2(uv.x,1.-uv.y)-1600.)/1600.;
  if(dot(p,p)<.65)discard;
  vec2 q=p*5.+vec2(.042,-.028)*time;
  float f=cloud(q)*.55+.28*cloud(q*2.4)+.17*cloud(q*5.2);
  float haze=f*f*exp(-2.2*abs(length(p)-1.));
  float arc=abs(fract(4.*f+q.y*.5)-.5);
  float flash=pow(.5+.5*sin(time*1.7+sin(time*.61)+q.x*.42),15.);
  color=vec4(vec3(.012,.02,.055)+haze*vec3(.12,.31,.52)
    +vec3(.32,.68,1.)*flash*haze*(.45+exp(-85.*arc)),1.);
}`;

async function fetchFile(file){
  const res=await fetch("img/pit/"+file);
  if(!res.ok)throw Error("Missing arena asset: "+file);
  return file.endsWith(".bin")?res.arrayBuffer():createImageBitmap(await res.blob(),{colorSpaceConversion:"none"});
}

export async function makePit(gl){
  const [buffer,...maps]=await Promise.all(["arena.bin","stone.webp","metal.webp","normal.webp"].map(fetchFile));
  const size=new DataView(buffer).getUint32(0,true);
  const {tiles,count}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)));
  const old=gl.getParameter(gl.ARRAY_BUFFER_BINDING),unit=gl.getParameter(gl.ACTIVE_TEXTURE);
  const program=gl.getParameter(gl.CURRENT_PROGRAM),vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(buffer,4+size,count*16),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(buffer,4+size+count*16),gl.STATIC_DRAW);
  for(const [i,n,offset] of [[0,3,0],[1,3,6],[2,2,12]]){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,n,i===2?gl.UNSIGNED_SHORT:gl.SHORT,true,16,offset);
  }
  const main=link(gl,vertex,fragment),loc=k=>gl.getUniformLocation(main,k);
  const clouds=link(gl,`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,.98,1.);
}`,sky);
  const skyView=gl.getUniformLocation(clouds,"view"),skyTime=gl.getUniformLocation(clouds,"time");
  const aniso=gl.getExtension("EXT_texture_filter_anisotropic");
  gl.useProgram(main);
  const saved=[],textures=[];
  for(const [i,key] of ["stone","metal","normalMap","elevation"].entries()){
    gl.uniform1i(loc(key),i);
    gl.activeTexture(gl.TEXTURE0+i);
    saved.push(gl.getParameter(gl.TEXTURE_BINDING_2D));
    textures.push(gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D,textures[i]);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(i===3){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1024,1024,0,gl.RED,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    }else{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,maps[i]);
      gl.generateMipmap(gl.TEXTURE_2D);
      if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      maps[i].close();
    }
  }
  const baker=link(gl,vertex,`#version 300 es
precision highp float;
in vec3 pos; out vec4 pixel;
void main(){pixel=vec4(pos.y*2.+.5,0.,0.,1.);}`);
  const target=gl.createFramebuffer(),depth=gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,1024,1024);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,textures[3],0);
  gl.viewport(0,0,1024,1024);
  gl.useProgram(baker);
  gl.uniform1i(gl.getUniformLocation(baker,"bake"),1);
  gl.uniform4f(gl.getUniformLocation(baker,"view"),0,0,pit.width,pit.height);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.drawElements(gl.TRIANGLES,tiles.reduce((s,v)=>s+v[0],0),gl.UNSIGNED_INT,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.deleteFramebuffer(target);gl.deleteRenderbuffer(depth);gl.deleteProgram(baker);
  function bind(list){
    for(let i=0;i<4;i++){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,list[i])}
  }
  bind(saved);
  gl.activeTexture(unit);gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,old);gl.useProgram(program);
  const light=loc("lights[0]"),color=loc("colors[0]"),clock=loc("time"),view=loc("view");
  const lights=new Float32Array(16),colors=new Float32Array(12);
  return (g,c,x,y,w,h)=>{
    const canvas=gl.canvas,ratio=Math.min(1,[960,1366,2048,2880][g.detail]/Math.max(g.canvas.width,g.canvas.height));
    const width=Math.round(g.canvas.width*ratio),height=Math.round(g.canvas.height*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    gl.viewport(0,0,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const time=g.calm?0:g.time;
    if(Math.hypot(Math.abs(x+w*.5-1600)+w*.5,Math.abs(y+h*.5-1600)+h*.5)>1280){
      gl.useProgram(clouds);
      gl.uniform4f(skyView,x,y,w,h);gl.uniform1f(skyTime,time);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    gl.useProgram(main);gl.bindVertexArray(vao);bind(textures);
    gl.uniform1f(clock,time);gl.uniform4f(view,x,y,w,h);
    colors.fill(0);
    let at=0;
    for(const shot of (g.shotLights=g.battle?.shots?.length?visibleShots(g):[])){
      if(shot.x<x-170||shot.y<y-170||shot.x>x+w+170||shot.y>y+h+170)continue;
      const rgb=parseInt(shotColor(shot).slice(1),16);
      lights.set([shot.x,shot.y,1/(shot.radius||130),0],4*at);
      colors.set([(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255],3*at);
      if(++at===4)break;
    }
    gl.uniform4fv(light,lights);gl.uniform3fv(color,colors);
    let offset=0;
    for(const [n,x0,y0,z0,x1,y1,z1] of tiles){
      if((x0+1)*1600<x+w&&(x1+1)*1600>x&&(z0+1-.43*(y1+.046))*1600<y+h&&(z1+1-.43*(y0+.046))*1600>y)
        gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,offset);
      offset+=4*n;
    }
    g.blood?.ground(g,{x,y,w,h,pit:true});
    gl.bindVertexArray(null);bind(saved);gl.activeTexture(unit);gl.useProgram(program);
    c.drawImage(canvas,x,y,w,h);
    if(!g.detail||g.calm)return;
    c.save();c.globalCompositeOperation="lighter";
    for(let i=0;i<152;i++){
      const a=i*2.39996,r=1230+132*Math.sin(i*15.7),phase=(i*.618+time*(.21+.1*Math.sin(i)))%1;
      const px=1600+Math.cos(a)*r+17*Math.sin(time+i),py=1590+Math.sin(a)*r*.91-130*phase;
      if(px<x||px>x+w||py<y||py>y+h)continue;
      c.globalAlpha=.75*Math.sin(Math.PI*phase);
      c.fillStyle=i%4?"#ff924b":"#77ccff";
      c.fillRect(px,py,2,2+3*phase);
    }
    c.restore();
  };
}
