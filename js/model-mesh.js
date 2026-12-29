import {makeBloodPass} from "./blood-pass.js";

// Untextured, orthographic WebGL2 terrain. World Y increases south. Positive Z
// projects north by the same amount before the existing camera pitch transform.
const vs=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 shade;
uniform vec4 view;
out vec2 light;
void main(){
  vec2 p=vec2(position.x,position.y-position.z);
  gl_Position=vec4((p-view.xy)*view.zw+vec2(-1.,1.),-(position.y+position.z)/12000.,1.);
  float key=max(0.,dot(normal,normalize(vec3(-.43,-.65,.79))));
  float fill=max(0.,dot(normal,normalize(vec3(.64,.16,.46))));
  light=vec2(shade.x*(.125+.596*key+.187*fill),shade.y);
}`;
const fs=`#version 300 es
precision highp float;
in vec2 light;
out vec4 color;
void main(){
  float g=light.x<.0031308?light.x*12.92:1.055*pow(light.x,1./2.4)-.055;
  color=vec4(vec3(g),light.y);
}`;
const at=([x,y],z)=>[x,y,z];
const mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
const circle=([x,y],r,n=48,phase=0)=>Array.from({length:n},(_,i)=>{
  const a=phase+Math.PI*2*i/n;return [x+r*Math.cos(a),y+r*Math.sin(a)];
});
function rect(x,y,u,v,w){
  const n=w/2/Math.hypot(u-x,v-y),dx=(y-v)*n,dy=(u-x)*n;
  return [[x-dx,y-dy],[u-dx,v-dy],[u+dx,v+dy],[x+dx,y+dy]];
}
function chamfer(x,y,w,b){
  const r=w/2,s=r-b;
  return [[-r,-s],[-s,-r],[s,-r],[r,-s],[r,s],[s,r],[-s,r],[-r,s]].map(([u,v])=>[x+u,y+v]);
}

// Split the outline, holes and stair cuts at every vertex row. This also handles
// concave shorelines and shared edges without a depth bias on the floor.
function slabs(rings,emit){
  const rows=new Set(),edges=[];
  for(const poly of rings){
    let [a,b]=poly.at(-1);
    for(const [x,y] of poly){
      rows.add(y);
      if(y!==b)edges.push([a,b,x,y]);
      a=x;b=y;
    }
  }
  let y0;
  for(const y1 of [...rows].sort((a,b)=>a-b)){
    if(y0!==undefined){
      const cross=[];
      for(const [x,y,u,v] of edges){
        if(Math.min(y,v)>y0||Math.max(y,v)<y1)continue;
        const s=(u-x)/(v-y);
        cross.push([x+s*(y0-y),x+s*(y1-y)]);
      }
      cross.sort(([a,b],[c,d])=>a+b-c-d);
      for(let j=1;j<cross.length;j+=2){
        const [l,b]=cross[j-1],[r,d]=cross[j];
        if(r+d-l-b>.0001)emit([[l,y0],[r,y0],[d,y1],[b,y1]]);
      }
    }
    y0=y1;
  }
}

export function terrainMesh(layout){
  const {model:m,runes,collision}=layout[7],boundary=collision[0].boundary;
  const k=m.k,solid=[],shadow=[],arena=m.planes.at(-1),depth=arena[3];
  function tri(p,q,r,tone=1,opacity=null){
    const [a,b,c]=q.map((v,i)=>v-p[i]),[d,e,f]=r.map((v,i)=>v-p[i]);
    let x=b*f-c*e,y=c*d-a*f,z=a*e-b*d;
    const length=Math.hypot(x,y,z);
    if(length<.00001)return;
    const s=1/length;
    x*=s;y*=s;z*=s;
    const data=opacity?shadow:solid;
    for(let i=0;i<3;i++)data.push(...[p,q,r][i],x,y,z,tone[i]??tone,opacity?opacity[i]:1);
  }
  const quad=(p,q,r,s,t=1)=>{tri(p,q,r,t);tri(p,r,s,t)};
  const floor=(ring,z,t=1)=>slabs([ring],poly=>quad(...poly.map(p=>at(p,z)),t));
  function belt(lo,hi,bottom=1,top=bottom){
    for(let i=0;i<lo.length;i++){
      const j=(i+1)%lo.length;
      tri(lo[i],lo[j],hi[j],[bottom,bottom,top]);
      tri(lo[i],hi[j],hi[i],[bottom,top,top]);
    }
  }
  // Soft contact falloff around the true footprints. Draw after the opaque
  // pass with depth writes disabled, so the penumbra never paints over walls.
  function occlusion(poly,z,w=k*13,strength=.51){
    const rim=poly.map(([x,y],i)=>{
      const [a,b]=poly[(i+1)%poly.length],[c,d]=poly.at(i-1);
      const n=w/Math.hypot(a-c,b-d);
      return [x+(b-d)*n+w*.18,y+(c-a)*n+w*.31];
    });
    let last=poly,alpha=strength;
    for(const [t,next] of [[.28,strength*.46],[1,0]]){
      const edge=poly.map((p,i)=>mix(p,rim[i],t));
      for(let i=0;i<poly.length;i++){
        const j=(i+1)%poly.length;
        const [a,b,c,d]=[last[i],last[j],edge[j],edge[i]].map(p=>at(p,z+.12));
        tri(a,b,c,0,[alpha,alpha,next]);tri(a,c,d,0,[alpha,next,next]);
      }
      last=edge;alpha=next;
    }
  }
  function block(poly,z,h,bevel=k*.94,t=1,shade=true){
    const lo=poly.map(p=>at(p,z)),upper=poly.map(p=>at(p,z+h-bevel));
    const top=poly.map(([x,y],i)=>{
      const [a,b]=poly[(i+1)%poly.length],[c,d]=poly.at(i-1);
      const n=1/Math.hypot(a-c,b-d);
      return [x-(b-d)*n*bevel,y+(a-c)*n*bevel,z+h];
    });
    belt(lo,upper,.39*t,1.05*t);
    belt(upper,top,1.28*t);
    for(let i=2;i<top.length;i++)tri(top[0],top[i-1],top[i],t*1.1);
    if(shade)occlusion(poly,z);
  }
  const cuts=[boundary],inner=[arena[0]];
  for(const [poly,a,b,c] of m.planes.slice(0,-1)){
    if(a)inner.push(poly);
    else cuts.push(poly);
    if(!a&&!b){
      floor(poly,c,c>0?1.12:.9);
      if(c>0){
        // Raised platforms rest on the island, with a sheer face at the door.
        const ring=poly[0][0]>layout[2]/2?[...poly].reverse():poly;
        belt(ring.map(p=>at(p,0)),ring.map(p=>at(p,c)),.42,.97);
      }
      continue;
    }
    const [p,q,r,s]=poly;
    const h=([x,y])=>a*x+b*y+c;
    const n=Math.max(10,Math.ceil(Math.abs(h(q)-h(p))/(2.65*k)));
    const step=(h(q)-h(p))/n;
    for(let i=0;i<n;i++){
      const l=i/n,u=(i+1)/n,z=h(p)+(i+.5)*step;
      const A=mix(p,q,l),B=mix(p,q,u),C=mix(s,r,u),D=mix(s,r,l);
      const points=(a<0||b>0?[A,B,C,D]:[D,C,B,A]).map(t=>at(t,z));
      // Gradient under the nosing of each tread.
      const [v0,v1,v2,v3]=points;
      tri(v0,v1,v2,[.68,1.24,1.24]);tri(v0,v2,v3,[.68,1.24,.68]);
      quad(at(B,z),at(C,z),at(C,z+(i===n-1?.5:1)*step),at(B,z+(i===n-1?.5:1)*step),.72);
      if(!i)quad(at(A,h(p)),at(D,h(p)),at(D,z),at(A,z),.7);
    }
    for(const [start,end] of [[p,q],[s,r]]){
      const rail=rect(...start,...end,k*5.2);
      const lip=rail.map(t=>at(t,h(t)+k*5));
      const base=rail.map(t=>at(t,Math.min(h(p),h(q))-k*5));
      belt(base,lip,.55,1);
      quad(...lip,1.24);
    }
  }
  slabs([...cuts,arena[0]],p=>quad(...p.map(v=>at(v,0))));
  slabs(inner,p=>quad(...p.map(v=>at(v,depth)),.83));
  // Continuous stone skirt below the lowest terrace. Match its top to each
  // exposed shoreline edge, including the two lower stair runs.
  const skirt=[...boundary].reverse();
  function coastHeight([x,y]){
    for(const [poly,a,b,c] of m.planes){
      if(poly.some(p=>Math.hypot(x-p[0],y-p[1])<.01))return a*x+b*y+c;
    }
    return 0;
  }
  const bottom=Math.min(...m.planes.map(([p,a,b,c])=>a||b?0:c))-k*20;
  belt(skirt.map(p=>at(p,bottom)),skirt.map(p=>at(p,coastHeight(p))),.28,.82);
  for(const [x,y,u,v,w,h,z] of m.rails){
    const shape=rect(x,y,u,v,w);
    block(shape,z,h,k*.81,.96);
    if(z===depth)occlusion(shape,0,k*14,.45);
  }
  for(const [arc,w,h] of m.curves){
    const edge=(i,u,z)=>{
      const [x,y]=arc[i],[a,b]=arc[Math.max(0,i-1)],[c,d]=arc[Math.min(arc.length-1,i+1)];
      const s=u/Math.hypot(c-a,d-b);
      return [x+s*(b-d),y+s*(c-a),z];
    };
    const lip=k*.9;
    for(let i=1;i<arc.length;i++){
      const section=j=>[edge(j,-w/2,0),edge(j,-w/2,h-lip),edge(j,-w/2+lip,h),
                         edge(j,w/2-lip,h),edge(j,w/2,h-lip),edge(j,w/2,0)];
      const p=section(i-1),q=section(i);
      for(let j=0;j<5;j++)quad(p[j],q[j],q[j+1],p[j+1],j===2?1.15:j%2?1.25:.85);
      if(i===1)quad(p[0],p[1],p[4],p[5],.8);
      occlusion(rect(...arc[i-1],...arc[i],w),0,w*.7,.42);
    }
  }
  for(const [x,y,w,h,z] of m.posts){
    block(chamfer(x,y,w,w*.1),z,h,k*1.35,1.04);
  }
  for(const [poly,h] of m.spires){
    const center=mix(poly[0],poly[2],.5);
    const ring=poly.map(p=>at(p,k*11)),peak=poly.map(p=>at(mix(p,center,.56),h*.81));
    belt(poly.map(p=>at(p,0)),ring,.43,.84);belt(ring,peak,.82,1.09);
    belt(peak,poly.map(()=>at(center,h)),1.28);
    occlusion(poly,0,k*13,.69);
  }
  function torus(p,r,z,w,n=48){
    // Rounded profile, open centre. No sprites, textures or baked maps.
    const outer=circle(p,r,n);
    let last=outer.map(t=>at(t,z));
    for(let j=0;j<=6;j++){
      const theta=Math.PI*j/6;
      const next=circle(p,r-w*.5*(1-Math.cos(theta)),n).map(t=>at(t,z+w*(.23+.46*Math.sin(theta))));
      belt(last,next,j===0?.52:1.04,1.08);last=next;
    }
    belt(last,circle(p,r-w,n).map(t=>at(t,z)),.82,.4);
    occlusion(outer,z,w*1.4,.48);
  }
  for(const p of runes){
    block(circle(p,k*39),0,k*2,k*1.4);
    torus(p,k*29,k*2,k*4);
  }
  for(const p of m.rings)torus(p,k*32,depth,k*4);
  for(const p of layout[3])torus(p,k*21,0,k*5,4);
  const buffer=new Float32Array(solid.length+shadow.length);
  buffer.set(solid);buffer.set(shadow,solid.length);
  return {buffer,count:solid.length/8};
}

export class ModelRenderer {
  constructor(){
    const canvas=this.canvas=document.createElement("canvas");
    this.gl=canvas.getContext("webgl2",{alpha:true,antialias:true,preserveDrawingBuffer:true});
    canvas.addEventListener("webglcontextlost",e=>e.preventDefault());
    canvas.addEventListener("webglcontextrestored",()=>{this.init();this.upload(this.layout)});
    this.init();
  }
  init(){
    const gl=this.gl,program=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    this.program=program;this.view=gl.getUniformLocation(program,"view");
    gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo=gl.createBuffer());
    for(const [i,n,offset] of [[0,3,0],[1,3,12],[2,2,24]]){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(.115,.115,.115,1);
    this.impacts=null;
    makeBloodPass(gl,program).then(pass=>{
      if(this.program===program)this.impacts=pass;
    }).catch(err=>console.warn("Model Map impacts unavailable",err));
  }
  upload(layout){
    this.layout=layout;
    const {buffer,count}=terrainMesh(layout),gl=this.gl;
    gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW);
    this.solid=count;this.shadows=buffer.length/8-count;
    this.last=null;
  }
  render(width,height,x,y,w,h){
    const c=this.canvas,gl=this.gl;
    if(c.width!==width||c.height!==height){
      c.width=width;c.height=height;gl.viewport(0,0,width,height);this.last=null;
    }
    if(this.last&&this.last[0]===x&&this.last[1]===y&&this.last[2]===w&&this.last[3]===h)return c;
    gl.clearColor(.115,.115,.115,1);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(this.view,x,y,2/w,-2/h);
    gl.drawArrays(gl.TRIANGLES,0,this.solid);
    gl.enable(gl.BLEND);gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,this.solid,this.shadows);
    gl.depthMask(true);gl.disable(gl.BLEND);
    this.last=[x,y,w,h];
    return c;
  }
  dispose(){
    const gl=this.gl;
    gl.deleteBuffer(this.vbo);gl.deleteProgram(this.program);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.canvas.width=this.canvas.height=1;
  }
}
