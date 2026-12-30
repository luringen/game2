import {linkAsync} from "./captain-pass.js";
import {capacity} from "./blood.js";
import {RISE} from "./quay-geometry.js";

// Terrain has already been resolved. Use its depth (and its chart-space
// projection) without putting red into the bloom buffer or the shadow map.
// Each instance is a streak of fluid or one of nine painted landing marks.
const vertex=`#version 300 es
layout(location=0) in vec4 origin; // chart xy, elevation above feet, birth
layout(location=1) in vec4 path;   // chart displacement, gravity arc, life
layout(location=2) in vec4 shape;  // radius, stretch, angle, spin
layout(location=3) in vec4 paint;  // atlas cell (-1 for fluid), opacity, seed, floor
layout(location=4) in vec3 light;
uniform vec4 view;
uniform vec4 scene; // clock, rise, depth divisor, floor bias
uniform bool pit;
uniform bool modelMap;
out vec2 uv;
flat out vec4 tint;
flat out vec3 reflection;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  float t=clamp((scene.x-origin.w)/path.w,0.,1.);
  float z=paint.w,h=0.,opacity=paint.y;
  vec2 p=origin.xy;
  float turn=shape.z;
  vec2 dim=vec2(shape.y,1.)*shape.x;
  bool mark=paint.x>=0.;
  if(mark){
    dim*=.7+.3*smoothstep(0.,.012,t);
    opacity*=smoothstep(0.,.006,t)*(1.-smoothstep(.48,1.,t));
  }else{
    // Exact ballistic solution parameterised by time to ground. Velocity
    // controls both the length and heading of the fluid, even at the apex.
    p+=t*path.xy;
    h=(1.-t)*(origin.z+path.z*t);
    vec2 v=path.xy-vec2(0.,scene.y*(path.z*(1.-2.*t)-origin.z));
    turn+=atan(v.y,v.x)+shape.w*t;
    dim.x*=clamp(length(v)/path.w/290.,.75,1.52);
    if(paint.x< -1.5)dim.x*=1.+.62*sin(3.14159*smoothstep(0.,.68,t));
    dim*=1.-.24*t;
    opacity*=1.-smoothstep(.71,1.,t);
  }
  float c=cos(turn),s=sin(turn);
  vec2 offset=mat2(c,s,-s,c)*(q*dim);
  if(mark){
    offset.y*=.82;
    z+=dot(path.xy,offset);
    p+=offset;
  }
  vec2 screen=p-vec2(0.,scene.y*h)+(mark?vec2(0.):offset);
  float depth=pit?.046-(p.y/1600.-1.)*.16-(h+scene.w)/1600.:
    -((p.y+z*scene.y-view.y)*scene.y+z+h+scene.w)/scene.z;
  if(modelMap){
    screen.y-=z;
    depth=-(p.y+z+h+scene.w)/12000.;
  }
  gl_Position=vec4((screen-view.xy)/view.zw*vec2(2.,-2.)+vec2(-1.,1.),depth,1.);
  uv=q;
  reflection=light;
  tint=vec4(paint.x,opacity,paint.z,t);
}`;

const fragment=`#version 300 es
precision highp float;
uniform sampler2D atlas;
in vec2 uv;
flat in vec4 tint;
flat in vec3 reflection;
out vec4 color;
const vec3 dark=vec3(66,13,25)/255.;
const vec3 deep=vec3(130,28,50)/255.;
const vec3 fresh=vec3(184,45,64)/255.;
const vec3 glint=vec3(217,81,88)/255.;
void main(){
  float a=tint.y;
  vec3 rgb;
  if(tint.x>=0.){
    vec2 cell=vec2(mod(tint.x,3.),floor(tint.x/3.));
    vec4 ink=texture(atlas,(cell+.5+uv*.478)/3.);
    a*=ink.a*(1.-smoothstep(.89,1.,max(abs(uv.x),abs(uv.y))));
    float wet=1.-smoothstep(.02,.63,tint.w);
    rgb=mix(dark,deep,.20+.43*wet+.16*tint.z);
    rgb=mix(rgb,fresh,clamp((ink.r-.28)*(.67+.6*wet),0.,.68));
    rgb+=ink.g*wet*vec3(.11,.055,.06);
    rgb+=reflection*(.025+.085*wet*ink.r);
  }else{
    // Taper the trailing edge, bank the specular shoulder and vary the
    // profile per bead. Analytic edges remain soft below one screen pixel.
    vec2 q=uv;
    q.y+=(tint.z-.5)*.51*(1.-q.x*q.x);
    if(tint.x< -1.5){
      q.y+=.32*(1.-q.x*q.x);
      q.y*=1.+smoothstep(.15,.55,tint.w)*(.52+.28*sin(q.x*12.+tint.z*7.));
    }
    q.y/=max(.18,.69+(.12+.28*tint.z)*q.x);
    float d=length(q);
    float aa=clamp(fwidth(d)*.69,.035,.43);
    a*=1.-smoothstep(.92-aa,.92+aa,d);
    rgb=mix(deep,fresh,.25+.75*tint.z);
    rgb=mix(rgb,dark,.51*smoothstep(.35,1.,d)+.2*tint.w);
    vec2 light=q-vec2(.24,-.31);
    rgb=mix(rgb,glint+.14*reflection,.89*exp(-7.*dot(light,light)));
  }
  color=vec4(rgb*a,a);
}`;

const stride=19;
export async function makeBloodPass(gl,main,atlasUnit=16){
  const image=new Image();
  image.src=new URL("../img/vfx/blood-splats.png",import.meta.url);
  const [program]=await Promise.all([linkAsync(gl,vertex,fragment),image.decode()]);
  const vao=gl.createVertexArray(),buffer=gl.createBuffer(),data=new Float32Array(stride*capacity);
  const loc=k=>gl.getUniformLocation(program,k);
  const view=loc("view"),scene=loc("scene"),pit=loc("pit"),model=loc("modelMap");
  const old=gl.getParameter(gl.ARRAY_BUFFER_BINDING),array=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  const active=gl.getParameter(gl.ACTIVE_TEXTURE),previous=gl.getParameter(gl.CURRENT_PROGRAM);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.STREAM_DRAW);
  for(let i=0;i<5;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,i===4?3:4,gl.FLOAT,false,stride*4,i*16);
    gl.vertexAttribDivisor(i,1);
  }
  // Keep the splat atlas clear of any additional passes (e.g. Model Map gates).
  gl.useProgram(program);
  gl.activeTexture(gl.TEXTURE0+atlasUnit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,5);
  gl.uniform1i(loc("atlas"),atlasUnit);
  gl.activeTexture(active);gl.useProgram(previous);
  gl.bindVertexArray(array);gl.bindBuffer(gl.ARRAY_BUFFER,old);

  let n=0;
  function pack(p,z,dx,dy){
    let i=stride*n++;
    data[i++]=p.x;data[i++]=p.y;data[i++]=p.z;data[i++]=p.born;
    data[i++]=dx;data[i++]=dy;data[i++]=p.arc??0;data[i++]=p.end-p.born;
    data[i++]=p.r;data[i++]=p.aspect;data[i++]=p.angle;data[i++]=p.spin??0;
    data[i++]=p.tile;data[i++]=p.alpha;data[i++]=p.seed;data[i++]=z;
    data[i++]=p.red;data[i++]=p.green;data[i]=p.blue;
  }
  function draw(f){
    if(!n)return;
    gl.useProgram(program);
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,n*stride);
    gl.uniform4f(view,f.x,f.y,f.w,f.h);
    gl.uniform1i(model,!!f.model);
    gl.uniform4f(scene,f.time,f.model?1:f.pit?.43:RISE,Math.max(5000*f.unit,f.h+1500*f.unit),f.bias);
    gl.uniform1i(pit,!!f.pit);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);
    gl.disable(gl.BLEND);gl.depthMask(true);
    gl.bindVertexArray(null);gl.useProgram(main);
    n=0;
  }
  function ground(b,g,f){
    f.time=g.time;f.unit??=1;f.bias??=5;
    const floor=f.floor;
    for(let i=0;i<b.marks.n;i++){
      const d=b.marks.items[i];
      if(d.born>g.time||!b.visible(d.x,d.y,d.r*1.5))continue;
      if(floor&&d.floor==null){
        const {x,y,r}=d;
        d.floor=floor(x,y);
        d.slopeX=(floor(x+r,y)-floor(x-r,y))/(2*r);
        d.slopeY=(floor(x,y+r)-floor(x,y-r))/(2*r);
      }
      pack(d,floor?d.floor:0,floor?d.slopeX:0,floor?d.slopeY:0);
    }
    for(let i=0;i<b.drops.n;i++){
      const p=b.drops.items[i];
      if(!b.visible(p.x,p.y,240+p.z))continue;
      const t=(g.time-p.born)/(p.end-p.born);
      p.floor=floor?floor(p.x+p.dx*t,p.y+p.dy*t):0;
      if(p.front)b.frame=f;
      else pack(p,p.floor,p.dx,p.dy);
    }
    draw(f);
  }

  // Actors are composited between passes. Only clear colour inside the
  // foreground spray's bounds; keep the exact world depth for occlusion.
  function front(b,ctx){
    const f=b.frame,canvas=gl.canvas,W=canvas.width,H=canvas.height;
    b.frame=null;
    let x0=W,y0=H,x1=0,y1=0;
    for(let i=0;i<b.drops.n;i++){
      const p=b.drops.items[i];
      if(!p.front)continue;
      const t=(f.time-p.born)/(p.end-p.born);
      const x=p.x+p.dx*t,y=p.y+p.dy*t-(f.model?p.floor:0)-(f.model?1:f.pit?.43:RISE)*(1-t)*(p.z+p.arc*t);
      if(!b.visible(x,y,40))continue;
      const r=p.r*(p.aspect*(p.tile===-2?2.5:1.55)+1)+2;
      x0=Math.min(x0,(x-r-f.x)*W/f.w);x1=Math.max(x1,(x+r-f.x)*W/f.w);
      y0=Math.min(y0,(y-r-f.y)*H/f.h);y1=Math.max(y1,(y+r-f.y)*H/f.h);
      pack(p,p.floor,p.dx,p.dy);
    }
    const l=Math.max(0,Math.floor(x0)),top=Math.max(0,Math.floor(y0));
    const w=Math.min(W,Math.ceil(x1))-l,h=Math.min(H,Math.ceil(y1))-top;
    if(!n||w<=0||h<=0){n=0;return}
    gl.enable(gl.SCISSOR_TEST);gl.scissor(l,H-top-h,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT);
    draw(f);
    gl.disable(gl.SCISSOR_TEST);
    ctx.drawImage(canvas,l,top,w,h,f.x+l*f.w/W,f.y+top*f.h/H,w*f.w/W,h*f.h/H);
  }
  return {ground,front};
}
