import {bakeCoast,paintSize,paintCount,reliefSize,reliefCount} from "./coast-paint.js";
import {linkAsync} from "./captain-pass.js";
import {shadowFragment} from "./quay-shaders.js";
import {bakeShipLight} from "./lounge-light.js";
import {shipRaster,RISE} from "./quay-geometry.js";
import {bindMesh} from "./ship-battery.js";
import {bakeLocal} from "./pbr-light.js";
import {plantPixels,groundImages,loadScenery} from "./harbor-sprites.js";
import {visibleShots} from "./battle.js";
import {shotColor} from "./combat-light.js";
import {groundZ} from "./forest-court.js";
import {forestMesh} from "./forest-mesh.js";
import {tidePower,archSection} from "./harbor-shrines.js";
import {makeGroves,paintings,gallery} from "./forest-groves.js";
import {slateMap,forestVertex,forestFragment} from "./forest-materials.js";
import {bakePaving,pavingSize,pavingLayers,bakeRoad,roadSize} from "./paving.js";

const prepared=new WeakMap();
async function plan(layout,bc7){
  if(prepared.has(layout))return;
  const job={};
  prepared.set(layout,job);
  let worker;
  async function fallback(){
    worker?.terminate();
    try{
      await loadScenery();
      job.data={mesh:forestMesh(layout),grain:slateMap(),...bakeCoast(bc7)};
    }catch(error){job.error=error}
  }
  try{
    if(!globalThis.Worker||!globalThis.OffscreenCanvas||!globalThis.createImageBitmap)return fallback();
    const images=await groundImages(paintings);
    worker=new Worker(new URL("./forest-bake.js",import.meta.url),{type:"module"});
    worker.onmessage=({data})=>{
      if(data.error){console.warn("Using main-thread forest bake",data.error);fallback();return}
      worker.terminate();
      job.data=data;
    };
    worker.onerror=e=>{console.warn("Using main-thread forest bake",e.message);e.preventDefault();fallback()};
    worker.onmessageerror=fallback;
    worker.postMessage({layout,images,bc7},images.map(cell=>cell[2]));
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
    [11,"pigment",array],[12,"shipLight"],[13,"roomProbe",gl.TEXTURE_CUBE_MAP],[14,"lampDepth",array],
    [15,"coast",array]];
  const select=i=>gl.activeTexture(gl.TEXTURE0+i);
  let current,failed=false,release;
  const bptc=gl.getExtension("EXT_texture_compression_bptc");
  function upload(g,s,base,{mesh,grain,floor,zones,paving,road,plants,pigment,relief,levels}){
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
    function terrainAtlas(unit,size,layers,pixels,mips){
      create(unit,array);
      if(mips){
        const format=bptc.COMPRESSED_RGBA_BPTC_UNORM_EXT;
        gl.texStorage3D(array,mips.length,format,size,size,layers);
        mips.forEach(({d,stride,start},i)=>{
          gl.compressedTexSubImage3D(array,i,0,0,0,d,d,layers,format,pixels.subarray(start,start+stride*layers));
        });
      }else{
        gl.texStorage3D(array,1+Math.floor(Math.log2(size)),gl.RGBA8,size,size,layers);
        gl.texSubImage3D(array,0,0,0,0,size,size,layers,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        gl.generateMipmap(array);
      }
      gl.texParameteri(array,gl.TEXTURE_WRAP_S,gl.REPEAT);
      gl.texParameteri(array,gl.TEXTURE_WRAP_T,gl.REPEAT);
      gl.texParameteri(array,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      if(af)gl.texParameterf(array,af.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
    terrainAtlas(8,pavingSize,pavingLayers,paving||bakePaving());
    terrainAtlas(10,roadSize,2,road||bakeRoad());
    terrainAtlas(11,paintSize,paintCount,pigment,levels);
    terrainAtlas(15,reliefSize,reliefCount,relief);
    create(1);
    gl.texImage2D(tex,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,grain);
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(tex);
    create(2,array);
    const {size:n,pages,rects}=gallery;
    gl.uniform4fv(loc("gallery[0]"),rects.slice(0,-1).flat());
    gl.texStorage3D(array,6,gl.RGBA8,n,n,pages);
    gl.texSubImage3D(array,0,0,0,0,n,n,pages,gl.RGBA,gl.UNSIGNED_BYTE,plants||plantPixels(paintings,gallery));
    gl.texParameteri(array,gl.TEXTURE_MAX_LEVEL,5);
    // Painted panels face the fixed camera. Their most elongated screen
    // footprint needs only 2x, unlike the raking angles on the shore.
    if(af)gl.texParameterf(array,af.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(2,gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.texParameteri(array,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(array,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(array,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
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
    gl.uniform1i(loc("maelstrom"),s.challenge?1:0);
    gl.uniform2f(loc("berth"),s.hero?458:s.challenge?392:606,s.hero?508:s.challenge?417:554);
    gl.uniform3f(loc("court"),s.center[0]*s.S,s.center[1]*s.S,s.S);
    gl.uniform2fv(loc("home"),s.bases[0].court.map((n,i)=>Math.abs(n-s.center[i])));
    gl.uniform1f(loc("exposure"),1.);
    gl.uniform4fv(loc("lights[0]"),new Float32Array(mesh.lights.flat()));
    gl.uniform4iv(loc("courtLamps"),mesh.courtLamps);
    const beds=mesh.gates.poses.map(([x,y])=>groundZ(g.layout[7],x,y));
    gl.uniform4fv(loc("gateBed"),beds);
    const portals=mesh.gates.poses.map(([x,y,a,b],i)=>{
      const [v,z]=archSection(a,-11,21);
      return [x-b*v*s.S,y+a*v*s.S+beds[i]*RISE,z*s.S+beds[i],1];
    });
    s.meshRunes=s.runes.map(([u,v],i)=>[u,v+beds[i]*RISE/s.S]);
    gl.uniform4fv(loc("gatePose[0]"),new Float32Array(mesh.gates.poses.flat()));
    const beacons=mesh.magic.concat(portals);
    gl.uniform4fv(loc("beacons[0]"),new Float32Array(beacons.flat()));
    s.sparks=mesh.sparks;
    s.glimmers=mesh.glimmers;
    s.meshLights=mesh.lights.map(([x,y,z,k],i)=>[x/s.S,y/s.S,26*k,
      mesh.courtLamps.includes(i)?"#4bf0a5":"#ffab50",z/s.S*RISE]);
    for(const [x,y,z] of mesh.magic)s.meshLights.push([x/s.S,y/s.S,27,"#32ffe3",z/s.S*RISE]);
    for(const [x,y,z,r] of mesh.crystals)s.meshLights.push([x,y,Math.abs(r)*.59,r<0?"#ae79fe":"#32ffe3",z*RISE]);
    current={scene:s,vao,batches:mesh.batches,groves,gates:mesh.gates,beacons};
    current.floor=groundZ.bind(null,g.layout[7]);
    g.releaseForest=()=>{g.releaseForest=g.forestCover=null;release?.()};
    g.forestCover=(ctx,f,local=false)=>{
      if(!current||f.leap||f.airborne)return;
      const {x,y,w,h,W,H}=current;
      // Include the ends of the longest swung weapons in the depth test.
      // Extend up from the existing foot plane, never move the receiver.
      const r=local?53:158,d=local?146:219,u=f.x-r,v=f.y+(local?30:45)-d;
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
        plan(g.layout,!!bptc);
        const job=prepared.get(g.layout);
        if(job.error)throw job.error;
        if(!job.data)return false;
        release?.();upload(g,s,base,job.data);
        prepared.delete(g.layout);
      }
      const ratio=Math.min(1,[960,1366,2304,4096][g.detail]/Math.max(g.canvas.width,g.canvas.height));
      const [x,y,w,h,W,H]=shipRaster(left*s.S,top*s.S,width*s.S,height*s.S,
        Math.max(1,Math.round(g.canvas.width*ratio)),Math.max(1,Math.round(g.canvas.height*ratio)));
      Object.assign(current,{x,y,w,h,W,H});
      if(gl.canvas.width!==W||gl.canvas.height!==H){gl.canvas.width=W;gl.canvas.height=H}
      gl.viewport(0,0,W,H);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.bindVertexArray(current.vao);gl.useProgram(program);
      gl.uniform1i(frame[4],g.detail);
      // Bloom binds TEXTURE_2D on 15. The array on that unit stays bound.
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
      // Gameplay effects have priority over the weather.
      if(s.storm&&j<4&&g.detail){
        const {x:u,y:v,power:k}=s.storm;
        shotZ[j]=groundZ(g.layout[7],u*s.S,v*s.S)+95;
        shots.set([u*s.S,v*s.S,585,1],4*j);
        colors.set([95*k,221*k,255*k],3*j);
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
      ship.bloom(x,y,w,h,true,shots,g.detail,true);
      g.blood?.ground(g,{x,y,w,h,floor:current.floor,bias:3*s.S});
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
  draw.plan=layout=>plan(layout,!!bptc);
  draw.pending=layout=>!failed&&prepared.has(layout);
  return draw;
}
