import {linkAsync} from "./captain-pass.js";
import {shadowFragment} from "./quay-shaders.js";
import {bakeShipLight} from "./lounge-light.js";
import {shipRaster,RISE} from "./quay-geometry.js";
import {bindMesh} from "./ship-battery.js";
import {bakeLocal} from "./pbr-light.js";
import {plantPixels,groundImages} from "./harbor-sprites.js";
import {visibleShots} from "./battle.js";
import {shotColor} from "./combat-light.js";
import {groundZ} from "./forest-court.js";
import {forestMesh} from "./forest-mesh.js";
import {tidePower} from "./harbor-shrines.js";
import {makeGroves,leaves} from "./forest-groves.js";
import {slateMap,forestVertex,forestFragment} from "./forest-materials.js";
import {bakePaving,pavingSize,pavingLayers,bakeRoad,roadSize} from "./paving.js";

const prepared=new WeakMap(),plantSize=384;
let watchPaint,faults;
async function loadPaint(name){
  const image=new Image();
  image.src="img/harbor/"+name;
  try{await image.decode();return image}
  catch(error){console.warn("Missing Campaign surface",name,error);return null}
}
async function plan(layout){
  if(prepared.has(layout))return;
  const job={};
  prepared.set(layout,job);
  const paint=watchPaint??=loadPaint("watch-materials.png");
  const stone=faults??=loadPaint("faultstone.webp");
  async function ready(data){
    data.paint=await paint;
    data.stone=await stone;
    job.data=data;
  }
  let worker;
  function fallback(){
    worker?.terminate();
    try{ready({mesh:forestMesh(layout),grain:slateMap()})}
    catch(error){job.error=error}
  }
  try{
    if(!globalThis.Worker||!globalThis.OffscreenCanvas||!globalThis.createImageBitmap)return fallback();
    const images=await groundImages(leaves);
    worker=new Worker(new URL("./forest-bake.js",import.meta.url),{type:"module"});
    worker.onmessage=({data})=>{
      if(data.error){console.warn("Using main-thread forest bake",data.error);fallback();return}
      worker.terminate();
      ready(data);
    };
    worker.onerror=e=>{console.warn("Using main-thread forest bake",e.message);e.preventDefault();fallback()};
    worker.onmessageerror=fallback;
    worker.postMessage({layout,images,size:plantSize},images.map(cell=>cell[2]));
  }catch(error){console.warn("Using main-thread forest bake",error);fallback()}
}

// Actors live in a separate pass. Draw their upright foot planes against the
// retained terrain depth, clearing only pixels where the actor is in front.
// The remaining foreground can be composited without a GPU readback.
const planeVertex=`#version 300 es
uniform vec4 view,rect;
uniform float floorZ;
void main(){
  vec2 uv=vec2(gl_VertexID&1,gl_VertexID>>1);
  vec2 p=rect.xy+uv*rect.zw;
  float feet=rect.y+rect.w+floorZ*${RISE};
  float z=(feet-p.y)/${RISE};
  gl_Position=vec4((p-view.xy)/view.zw*vec2(2.,-2.)+vec2(-1.,1.),
    -((feet-view.y)*${RISE}+z)/max(5000.,view.w+1500.),1.);
}`;
const clearFragment=`#version 300 es
precision highp float;
out vec4 color;
void main(){color=vec4(0.);}`;

// Let the original world renderer retain its buffers, texture bindings,
// prefiltered sky and material library across island/deck transitions.
export async function prepareForest(gl,main,ship,bakeSun,lightGrid){
  const [program,plane]=await Promise.all([linkAsync(gl,forestVertex,forestFragment),linkAsync(gl,planeVertex,clearFragment)]);
  const planeView=gl.getUniformLocation(plane,"view"),rect=gl.getUniformLocation(plane,"rect");
  const floorZ=gl.getUniformLocation(plane,"floorZ");
  const loc=name=>gl.getUniformLocation(program,name);
  const frame=["view","time","flash[0]","flashColor[0]","loungeQuality","instanced"].map(loc);
  const shots=new Float32Array(16),colors=new Float32Array(12),pulse=new Float32Array(4);
  const flashHeight=loc("flashHeight"),shotZ=new Float32Array(4);
  const tide=loc("tide"),beaconVisible=loc("beaconVisible");
  const tex=gl.TEXTURE_2D,array=gl.TEXTURE_2D_ARRAY;
  const slots=[[0,"soil"],[1,"grain"],[2,"plants",array],[3,"roots"],[4,"brdfTable"],[5,"depths"],
    [6,"glowCells"],[7,"cells"],[8,"paving",array],[9,"zones"],[10,"causeway",array],
    [11,"watchAtlas"],[12,"shipLight"],[13,"roomProbe",gl.TEXTURE_CUBE_MAP],[14,"lampDepth",array],
    [15,"faultstone"]];
  const select=i=>gl.activeTexture(gl.TEXTURE0+i);
  let current,failed=false,release;
  function upload(g,s,base,{mesh,grain,floor,zones,paving,road,plants,paint,stone}){
    const vao=gl.createVertexArray(),textures=[],buffers=[],previous=[];
    const groves=makeGroves(gl,mesh.groves);
    gl.bindVertexArray(vao);
    const before=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    gl.useProgram(program);
    for(const [i,name,target=tex] of slots){
      gl.uniform1i(loc(name),i);
      if(i===13)continue;
      select(i);
      previous.push([i,target,gl.getParameter(target===array?gl.TEXTURE_BINDING_2D_ARRAY:gl.TEXTURE_BINDING_2D)]);
    }
    function dispose(){
      groves.dispose();
      for(const [i,target,texture] of previous){select(i);gl.bindTexture(target,texture)}
      for(const texture of textures)gl.deleteTexture(texture);
      for(const buffer of buffers)gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.bindVertexArray(null);gl.useProgram(main);
      current=release=null;
    }
    release=dispose;
    function create(i,target=tex){
      select(i);
      const texture=gl.createTexture();textures.push(texture);gl.bindTexture(target,texture);
    }
    const w=g.layout[2],h=g.layout[5],extent=[w/2,h/2,w/2+400,h/2+400];
    if(mesh.lights.length>128)throw Error("Forest lantern budget exceeded");
    bindMesh(gl);
    buffers.push(gl.getParameter(gl.ARRAY_BUFFER_BINDING),gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING));
    gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    const elevations=gl.createBuffer();
    buffers.push(elevations);
    gl.bindBuffer(gl.ARRAY_BUFFER,elevations);
    gl.bufferData(gl.ARRAY_BUFFER,mesh.elevation,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(8);
    gl.vertexAttribPointer(8,1,gl.UNSIGNED_BYTE,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,before);

    if(!floor)({ground:floor,zones}=base(s));
    for(const [unit,image] of [[0,floor],[9,zones]]){
      create(unit);
      gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      image.close?.();
      gl.texParameteri(tex,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(tex,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.generateMipmap(tex);
    }
    const af=gl.getExtension("EXT_texture_filter_anisotropic");
    function terrainAtlas(unit,size,layers,pixels){
      create(unit,array);
      gl.texStorage3D(array,1+Math.floor(Math.log2(size)),gl.RGBA8,size,size,layers);
      gl.texSubImage3D(array,0,0,0,0,size,size,layers,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      gl.texParameteri(array,gl.TEXTURE_WRAP_S,gl.REPEAT);
      gl.texParameteri(array,gl.TEXTURE_WRAP_T,gl.REPEAT);
      gl.texParameteri(array,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      if(af)gl.texParameterf(array,af.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.generateMipmap(array);
    }
    terrainAtlas(8,pavingSize,pavingLayers,paving||bakePaving());
    terrainAtlas(10,roadSize,2,road||bakeRoad());
    create(11);
    if(paint)gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,paint);
    else gl.texImage2D(tex,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([99,78,54,255]));
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(tex);
    create(1);
    gl.texImage2D(tex,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,grain);
    gl.generateMipmap(tex);
    create(15);
    const stoneMap=textures.at(-1);
    if(stone)gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,stone);
    else gl.texImage2D(tex,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,grain);
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    if(af)gl.texParameterf(tex,af.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.generateMipmap(tex);
    create(2,array);
    const n=plantSize;
    gl.texStorage3D(array,9,gl.RGBA8,n,n,leaves.length);
    gl.texSubImage3D(array,0,0,0,0,n,n,leaves.length,gl.RGBA,gl.UNSIGNED_BYTE,plants||plantPixels(leaves,n));
    gl.texParameteri(array,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(array,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.generateMipmap(array);

    create(3);
    const roots=mesh.roots;
    gl.texImage2D(tex,0,gl.RG8,roots.width,roots.height,0,gl.RG,gl.UNSIGNED_BYTE,roots.data);
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);

    create(6);
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texImage2D(tex,0,gl.RGBA32F,mesh.glow.width,mesh.glow.height,0,gl.RGBA,gl.FLOAT,mesh.glow.data);
    const grid=lightGrid(mesh.lights,w,h,true);
    create(7);
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texImage2D(tex,0,gl.RGBA8UI,grid.w,grid.h,0,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,grid.cells);
    textures.push(bakeSun(gl,()=>gl.drawElements(gl.TRIANGLES,mesh.shadowEnd,gl.UNSIGNED_INT,0),extent));
    textures.push(bakeShipLight(gl,()=>{
      gl.drawElements(gl.TRIANGLES,mesh.solidEnd,gl.UNSIGNED_INT,0);
      const floorBatch=mesh.batches.at(-1);
      gl.drawElements(gl.TRIANGLES,floorBatch.count,gl.UNSIGNED_INT,floorBatch.start*4);
    },extent,shadowFragment,true));
    textures.push(bakeLocal(gl,mesh,null,g.detail>=2?128:80));
    gl.useProgram(program);
    gl.uniform4fv(loc("extent"),extent);
    gl.uniform3f(loc("court"),s.center[0]*s.S,s.center[1]*s.S,s.S);
    gl.uniform2fv(loc("home"),s.bases[0].court.map((n,i)=>Math.abs(n-s.center[i])));
    gl.uniform1f(loc("exposure"),1.);
    gl.uniform4fv(loc("lights[0]"),new Float32Array(mesh.lights.flat()));
    const beds=mesh.gates.poses.map(([x,y])=>groundZ(g.layout[7],x,y));
    gl.uniform4fv(loc("gateBed"),beds);
    const portals=mesh.gates.poses.map(([x,y,a,b],i)=>
      [x+b*11*s.S,y-a*11*s.S+beds[i]*RISE,21*s.S+beds[i],1]);
    s.meshRunes=s.runes.map(([u,v],i)=>[u,v+beds[i]*RISE/s.S]);
    gl.uniform4fv(loc("gatePose[0]"),new Float32Array(mesh.gates.poses.flat()));
    const beacons=mesh.magic.concat(portals);
    gl.uniform4fv(loc("beacons[0]"),new Float32Array(beacons.flat()));
    s.spores=mesh.spores;
    s.glimmers=mesh.glimmers;
    s.meshLights=mesh.lights.map(([x,y,z,k])=>[x/s.S,y/s.S,26*k,"#ffab50",z/s.S*RISE]);
    for(const [x,y,z] of mesh.magic)s.meshLights.push([x/s.S,y/s.S,27,"#32ffe3",z/s.S*RISE]);
    for(const [x,y,z,r] of mesh.crystals)s.meshLights.push([x,y,Math.abs(r)*.59,r<0?"#ae79fe":"#32ffe3",z*RISE]);
    current={scene:s,vao,batches:mesh.batches,groves,gates:mesh.gates,beacons,stoneMap};
    g.releaseForest=()=>{g.releaseForest=g.forestCover=null;release?.()};
    g.forestCover=(ctx,f,local=false)=>{
      if(!current||f.leap||f.airborne)return;
      const {x,y,w,h,W,H}=current;
      const r=local?53:71,u=f.x-r,v=f.y-116,d=local?146:161;
      if(!g.layout[7].cover.some(([a,b,bw,bh])=>
        Math.abs(f.x-a)<bw/2+r+67&&b+bh/2>f.y&&b-bh/2<f.y+386))return;
      gl.useProgram(plane);
      gl.uniform4f(planeView,x,y,w,h);
      gl.uniform4f(rect,u,v,2*r,d);
      gl.uniform1f(floorZ,groundZ(g.layout[7],f.x,f.y));
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      gl.depthMask(true);
      gl.useProgram(main);
      ctx.save();
      // Only composite a light veil over captains beneath tall cover.
      // The mob pass uses local coordinates and retains its normal depth.
      ctx.globalAlpha*=local?.81:f.isPlayer?.16:.32;
      if(local)ctx.translate(-f.x,-f.y);
      ctx.drawImage(gl.canvas,(u-x)*W/w,(v-y)*H/h,2*r*W/w,d*H/h,u,v,2*r,d);
      ctx.restore();
    };
  }
  function draw(ctx,g,s,left,top,width,height,base){
    if(failed||gl.isContextLost())return false;
    const fresh=current?.scene!==s;
    try{
      if(fresh){
        plan(g.layout);
        const job=prepared.get(g.layout);
        if(job.error)throw job.error;
        if(!job.data)return false;
        release?.();upload(g,s,base,job.data);
        prepared.delete(g.layout);
      }
      const ratio=Math.min(1,[960,1366,2304,3328][g.detail]/Math.max(g.canvas.width,g.canvas.height));
      const [x,y,w,h,W,H]=shipRaster(left*s.S,top*s.S,width*s.S,height*s.S,
        Math.max(1,Math.round(g.canvas.width*ratio)),Math.max(1,Math.round(g.canvas.height*ratio)));
      Object.assign(current,{x,y,w,h,W,H});
      if(gl.canvas.width!==W||gl.canvas.height!==H){gl.canvas.width=W;gl.canvas.height=H}
      gl.viewport(0,0,W,H);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.bindVertexArray(current.vao);gl.useProgram(program);
      gl.uniform1i(frame[4],g.detail);
      // The bloom resolve borrows units 4 and 15 after the terrain pass.
      select(15);gl.bindTexture(tex,current.stoneMap);
      select(4);gl.bindTexture(tex,ship.lut);
      gl.uniform4f(frame[0],x,y,w,h);gl.uniform1f(frame[1],g.calm?0:g.time);
      shots.fill(0);shotZ.fill(0);
      let j=0;
      if(g.detail&&!g.calm)for(const b of visibleShots(g)){
        if(b.x<x-170||b.x>x+w+170||b.y<y-170||b.y>y+h+170)continue;
        const rgb=parseInt(shotColor(b).slice(1),16),k=b.power??1;
        shotZ[j]=groundZ(g.layout[7],b.x,b.y);
        shots.set([b.x,b.y,b.radius??113,1+(b.lens||0)],4*j);
        colors.set([(rgb>>16)*k,(rgb>>8&255)*k,(rgb&255)*k],3*j);
        if(++j===4)break;
      }
      gl.uniform4fv(flashHeight,shotZ);
      gl.uniform4fv(frame[2],shots);gl.uniform3fv(frame[3],colors);
      const gates=current.gates;
      let nearGate=false;
      for(let i=0;i<gates.poses.length;i++){
        const [u,v]=gates.poses[i];
        if(u>x-352&&u<x+w+352&&v>y-352&&v<y+h+580)nearGate=true;
        pulse[i]=g.calm?0:tidePower(g.layout,i,g.time);
      }
      gl.uniform4fv(tide,pulse);
      // No portal or court lighting reaches a watch. Project the entire
      // influence sphere (r² = 80000) before skipping those eight lights.
      const rx=284,ry=rx*Math.hypot(1,RISE);
      gl.uniform1i(beaconVisible,current.beacons.some(([u,v,z])=>
        u>=x-rx&&u<=x+w+rx&&v-z*RISE>=y-ry&&v-z*RISE<=y+h+ry));
      for(const batch of current.batches){
        if(batch.x+batch.w<x||batch.x-batch.w>x+w||batch.y+batch.h<y||batch.y-batch.h>y+h)continue;
        gl.drawElements(gl.TRIANGLES,batch.count,gl.UNSIGNED_INT,batch.start*4);
      }
      if(nearGate)gl.drawElementsInstanced(gl.TRIANGLES,gates.count,gl.UNSIGNED_INT,gates.start*4,gates.poses.length);
      gl.uniform1i(frame[5],1);
      current.groves.draw(x,y,w,h,g.detail);
      gl.uniform1i(frame[5],0);
      gl.bindVertexArray(null);
      ship.bloom(x,y,w,h,true,shots,g.detail);
      gl.useProgram(main);
      if(fresh&&gl.getError()!==gl.NO_ERROR)throw Error("Campaign material upload failed");
      ctx.drawImage(gl.canvas,x/s.S,y/s.S,w/s.S,h/s.S);
      return true;
    }catch(error){
      failed=true;
      g.forestCover=null;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.enable(gl.DEPTH_TEST);
      release?.();
      console.warn("Using chart terrain",error);
      return false;
    }
  }
  draw.plan=plan;
  draw.pending=layout=>!failed&&prepared.has(layout);
  return draw;
}
