import {textureSource} from "./pbr-materials.js";
import {cabin} from "./cabin.js";
import {shipBounds as bounds} from "./ship.js";
import {bindLounge} from "./lounge-atlas.js";
import {bakeShipLight} from "./lounge-light.js";
import {visibleShots} from "./battle.js";
import {shotColor} from "./combat-light.js";
import {link,linkAsync} from "./captain-pass.js";
import {makeBloodPass} from "./blood-pass.js";
import {buildQuay,RISE,shipRaster} from "./quay-geometry.js";
import {panRaster} from "./world-raster.js";
import {makeTileLight} from "./harbor-grade.js";
import {bindMesh} from "./ship-battery.js";
import {vertex,fragment,shadowVertex,shadowFragment} from "./quay-shaders.js";

// Project the actual sculpture once, before batching reorders the triangles.
// Only restore its silhouette over actors standing behind the pedestal.
function krakenLayer({vertices,indices,bowEnd}){
  const [cx,cy]=cabin.ship.kraken;
  const left=cx-224,top=cy-400,size=448;
  const mask=document.createElement("canvas"),layer=document.createElement("canvas");
  mask.width=mask.height=layer.width=layer.height=size*2;
  const ink=mask.getContext("2d"),paint=layer.getContext("2d");
  ink.setTransform(2,0,0,2,-2*left,-2*top);
  ink.lineWidth=.65;
  // A thin stroke closes subpixel seams between adjoining triangles.
  for(let i=0;i<bowEnd;i+=3){
    ink.beginPath();
    for(let j=0;j<3;j++){
      const v=indices[i+j]*13;
      ink.lineTo(vertices[v],vertices[v+1]-RISE*vertices[v+2]);
    }
    ink.closePath();ink.fill();ink.stroke();
  }
  return (ctx,f)=>{
    if(f.y>=cy||f.y<top-100||Math.abs(f.x-cx)>320)return;
    const m=ctx.getTransform();
    paint.globalCompositeOperation="copy";
    paint.drawImage(ctx.canvas,left*m.a+m.e,top*m.d+m.f,size*m.a,size*m.d,0,0,layer.width,layer.height);
    paint.globalCompositeOperation="destination-in";
    paint.drawImage(mask,0,0);
    return ()=>{
      ctx.save();
      ctx.globalAlpha=.94;
      ctx.drawImage(layer,left,top,size,size);
      ctx.restore();
    };
  };
}


const load=path=>textureSource("img/"+path);

// A static sun-depth atlas is shared across camera moves. Waves, emissive
// highlights and ship motion stay live; their small sway uses the rest shadow.
function bakeSun(gl,draw,extent){
  const atlas=gl.createTexture(),size=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  gl.activeTexture(gl.TEXTURE5);
  gl.bindTexture(gl.TEXTURE_2D,atlas);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size);
  const option=(key,value)=>gl.texParameteri(gl.TEXTURE_2D,key,value);
  option(gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  option(gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  option(gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  option(gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  const fbo=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,atlas,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Quay shadow atlas");
  const caster=link(gl,shadowVertex,shadowFragment);
  gl.useProgram(caster);
  gl.uniform4fv(gl.getUniformLocation(caster,"extent"),extent);
  gl.viewport(0,0,size,size);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.1,2);
  draw();
  gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.deleteFramebuffer(fbo);
  gl.deleteProgram(caster);
  return atlas;
}

function lanternGlow(){
  const c=document.createElement("canvas");
  c.width=c.height=128;
  const ctx=c.getContext("2d"),color=ctx.createRadialGradient(64,64,0,64,64,64);
  color.addColorStop(0,"#ffee9dff");color.addColorStop(.14,"#ff98257a");
  color.addColorStop(.45,"#ff730123");color.addColorStop(1,"#ff691300");
  ctx.fillStyle=color;ctx.fillRect(0,0,128,128);
  return c;
}

// Bake static, CPU-heavy lobby assets off the input/render thread.
// Keep the original sources until success so older browsers can fall back.
async function bakeLobby(kit){
  const {library}=kit;
  if(!globalThis.Worker||!globalThis.OffscreenCanvas||!globalThis.createImageBitmap)return;
  let worker;
  try{
    worker=new Worker(new URL("./lobby-bake.js",import.meta.url),{type:"module"});
    return await new Promise((resolve,reject)=>{
      worker.onerror=e=>{e.preventDefault();reject(Error(e.message))};
      worker.onmessageerror=reject;
      worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
      worker.postMessage({images:library.images,layers:library.layers,props:kit.props});
    });
  }catch(error){console.warn("Using main-thread lobby bake",error)}
  finally{worker?.terminate()}
}

export async function makeQuay(){
  const canvas=document.createElement("canvas");
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true});
  if(!gl)throw Error("WebGL2 required for the quay");
  const dispose=()=>gl.getExtension("WEBGL_lose_context")?.loseContext();
  try{
    const [main,bindShip,{wick,images},{kit,baked},poster]=await Promise.all([
      linkAsync(gl,vertex,fragment),
      import("./ship-pass.js").then(m=>m.prepareShipPass(gl)),
      fetch("img/wick.json").then(r=>r.json()).then(async wick=>({
        wick,images:await Promise.all(["temple/paving.webp","combat/oak.png","temple/cavern.webp",
          ...wick.parts.map(p=>p.maps.color),"temple/slate.png","dreadwake.webp"].map(load))
      })),
      import("./ship-materials.js").then(async m=>{
        const kit=await m.readKit();
        return {kit,baked:await bakeLobby(kit)};
      }),
      load("ship/moonrise.webp")
    ]);
    if(baked)kit.library.packed=baked.packed;
    const world=initialize(canvas,gl,images,wick,dispose,main,baked,poster);
    await new Promise(resolve=>requestAnimationFrame(resolve));
    world.ship=bindShip(kit);
    world.blood=await makeBloodPass(gl,main).catch(e=>console.warn("Blood effects unavailable",e));
    world.lightTerrain=await makeTileLight(gl,main).catch(e=>{
      console.warn("Using original terrain colours",e);
    });
    await new Promise(resolve=>requestAnimationFrame(resolve));
    return world;
  }catch(error){dispose();throw error}
}

// Store the four closest contributing lights for each 96-unit tile. This
// makes the fragment cost independent of the total perimeter lamp count.
export function lightGrid(lights,width,height,ship=false){
  const w=Math.ceil((width+4096)/96),h=Math.ceil((height+4096)/96);
  const cells=new Uint8Array(w*h*4);
  const best=new Float64Array(cells.length).fill(Infinity);
  for(const [index,[x,y,,k]] of lights.entries()){
    const u=(x+2048)/96,v=(y+2048)/96;
    // Include all tiles within range of the larger sconces and hearth.
    const reach=ship?Math.ceil(265*k/96):3;
    for(let i=Math.max(0,Math.floor(u)-reach);i<Math.min(w,u+reach);i++){
      for(let j=Math.max(0,Math.floor(v)-reach);j<Math.min(h,v+reach);j++){
        let d=((u-i-.5)**2+(v-j-.5)**2)/k**2,id=index+1;
        if(!ship&&d>12)continue;
        for(let q=(i+j*w)*4,n=q+4;q<n;q++){
          if(d>=best[q])continue;
          [d,best[q]]=[best[q],d];
          [id,cells[q]]=[cells[q],id];
        }
      }
    }
  }
  return {cells,w,h};
}

function initialize(canvas,gl,images,wick,dispose,main,baked,poster){
  const loc=k=>gl.getUniformLocation(main,k);
  gl.useProgram(main);
  const samplers=["stone","wood","harbor","body","weapon","depths","artwork","cells"];
  samplers.forEach((name,i)=>{
    gl.uniform1i(loc(name),i);
    if(i===5)return;
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    if(i>=6)return;
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[i]);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  });
  gl.activeTexture(gl.TEXTURE10);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,images.at(-2));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(loc("slate"),10);
  bindLounge(gl,main,images[1],images[0],baked);
  // Only the alternate deck painting is reused on room changes.
  for(let i=0;i<images.length-1;i++)images[i].close();
  let firstHub=baked?.hub;
  baked=null;
  const bind=(unit,filter)=>{
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?filter:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  };
  bindMesh(gl);
  const draw=(a,b)=>{if(b>a)gl.drawElements(gl.TRIANGLES,b-a,gl.UNSIGNED_INT,a*4)};
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const view=loc("view"),time=loc("time"),opacity=loc("opacity"),halo=lanternGlow();
  const broken=loc("broken");
  const flash=loc("flash[0]"),flashColor=loc("flashColor[0]");
  const positions=new Float32Array(16),colors=new Float32Array(12);
  let active,atlas,shipLight,ready=false,lights,statueStart,statueEnd,end,lobbyFrame;
  const world={render,dispose,ship:null,prepareShip,
    prepareForest:()=>import("./forest-pass.js").then(m=>m.prepareForest(gl,main,world.ship,bakeSun,lightGrid)),
    prepareTrial:make=>make(gl),
    preparePit:()=>import("./pit-pass.js").then(m=>m.makePit(gl))};
  async function prepareShip(detail){
    // Complete static shadow passes during loading, before live play.
    if(active!=="hub")upload({kind:"hub"},detail);
    // Drivers may defer shader specialization until the first draw. Prime
    // the real deck pipeline at low resolution, before the doors start moving.
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    world.ship.draw(bounds.minX,bounds.minY,bounds.maxX-bounds.minX,
      bounds.maxY-bounds.minY,0,positions,colors,0,false);
    gl.useProgram(main);
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
    if(fence){
      while(!gl.isContextLost()&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)
        await new Promise(resolve=>requestAnimationFrame(resolve));
      gl.deleteSync(fence);
    }
    if(gl.getError()!==gl.NO_ERROR)throw Error("Ship lighting unavailable");
  }
  function upload(room,detail){
    const isDM=room.kind==="dm";
    const hub=room.kind==="hub"||room.kind==="deck";
    let geometry=room.kind==="hub"&&!room.moored&&firstHub?firstHub:buildQuay(wick,room);
    firstHub=null;
    world.kraken=hub?krakenLayer(geometry.bowIndices?
      {...geometry,indices:geometry.bowIndices}:geometry):null;
    if(hub)geometry=world.ship.attach(geometry,room.kind==="deck",room.moored);
    ({lights,statueStart,statueEnd}=geometry);
    end=geometry.indices.length;
    gl.bufferData(gl.ARRAY_BUFFER,geometry.vertices,gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.indices,gl.STATIC_DRAW);
    const w=hub?bounds.maxX:room.width,h=hub?bounds.maxY:room.height;
    const extent=hub?[(bounds.minX+w)/2,(bounds.minY+h)/2,(w-bounds.minX)/2+380,(h-bounds.minY)/2+310]:isDM?[1340,1220,2360,1770]:[w/2,h/2,w/2+310,h/2+270];
    if(atlas)gl.deleteTexture(atlas);
    if(shipLight)gl.deleteTexture(shipLight);
    const casters=()=>{
      draw(0,geometry.shadowEnd??geometry.oceanStart);
      if(hub)world.ship.castShadows();
    };
    atlas=bakeSun(gl,casters,extent);
    shipLight=hub?bakeShipLight(gl,casters,extent,shadowFragment):null;
    if(hub)world.ship.bake(geometry,extent,detail);
    gl.useProgram(main);
    gl.uniform4fv(loc("extent"),extent);
    gl.uniform1i(loc("arena"),isDM?1:0);
    gl.uniform1i(loc("island"),room.kind==="harbor"?1:0);
    gl.uniform1i(loc("hall"),room.kind==="dm2"?1:0);
    gl.uniform1i(loc("hill"),room.kind==="hill"?1:0);
    if(lights.length>128)throw Error("Exceeded harbor light budget");
    if(lights.length)gl.uniform4fv(loc("lights[0]"),new Float32Array(lights.flat()));
    const grid=lightGrid(lights,w,h,hub);
    bind(7,gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8UI,grid.w,grid.h,0,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,grid.cells);
    bind(6,gl.LINEAR_MIPMAP_LINEAR);
    // The lounge has a physical screen and uses its original full-res source.
    const artwork=room.kind==="hub"&&!room.moored?poster:hub?images.at(-1):room.art;
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,artwork);
    gl.generateMipmap(gl.TEXTURE_2D);
    active=room.moored?"moored":hub?room.kind:room.art;
    ready=false;
  }
  function render(g,c,x,y,w,h,room){
    if(gl.isContextLost())throw Error("World context lost");
    const ship=room.kind==="hub"||room.kind==="deck";
    // Campaign's flagship uses the original hull and cabin, including its
    // own lamp positions. Rebuild shadow maps when crossing that boundary.
    const moored=room.kind==="hub"&&!!g.port;
    if(active!==(moored?"moored":ship?room.kind:room.art))upload(moored?{...room,moored}:room,g.detail);
    const lounge=room.kind==="hub";
    g.deckLamps=lights;
    const cap=lounge?[960,1366,2304,3328]:[960,1366,2048,2880];
    const ratio=Math.min(1,cap[g.detail]/Math.max(g.canvas.width,g.canvas.height));
    let width=Math.max(1,Math.round(g.canvas.width*ratio)),height=Math.max(1,Math.round(g.canvas.height*ratio));
    g.shotLights=g.battle?.shots?.length||g.matter?.lights.length?visibleShots(g):g.bullets||[];
    // Only the quiet lounge can reuse its lit surface. Projectiles and
    // hits need a fresh depth and colour pass on the exact combat frame.
    if(lounge&&!moored){
      const quiet=!g.shotLights.length&&!g.blood?.drops.n&&!g.blood?.marks.n;
      const last=lobbyFrame;
      const raster=panRaster(last?.raster,x,y,w,h,width,height);
      [x,y,w,h,width,height]=raster;
      const tick=Math.floor(g.time*120);
      if(quiet&&ready&&last?.raster===raster&&last.tick===tick&&last.detail===g.detail&&
         last.calm===g.calm&&last.open===g.vaultOpen&&width===canvas.width&&height===canvas.height){
        c.save();c.imageSmoothingEnabled=true;
        c.drawImage(canvas,x,y,w,h);c.restore();
        return true;
      }
      lobbyFrame=quiet?{raster,tick,detail:g.detail,calm:g.calm,open:g.vaultOpen}:null;
    }else{
      lobbyFrame=null;
      if(ship)[x,y,w,h,width,height]=shipRaster(x,y,w,h,width,height);
    }
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height;
    }
    gl.viewport(0,0,width,height);
    const t=g.calm?0:g.time;
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    positions.fill(0);
    if(!g.calm&&g.detail){
      let j=0;
      const [ox,oy]=g.port?g.layout[7].ship:[0,0];
      for(const b of g.shotLights){
        const px=b.x-ox,py=b.y-oy;
        if(px<x-150||px>x+w+150||py<y-150||py>y+h+150)continue;
        const rgb=parseInt(shotColor(b).slice(1),16);
        const k=b.power??1;
        positions.set([px,py,b.radius??(b.weapon==="matter"?185:b.weapon==="sniper"?130:82),1+(b.lens||0)],4*j);
        colors.set([(rgb>>16)*k,((rgb>>8)&255)*k,(rgb&255)*k],3*j);
        if(++j===4)break;
      }
    }
    if(ship){
      world.ship.draw(x,y,w,h,t,positions,colors,g.time,g.vaultOpen,!!g.port,lounge?g.detail:0);
      gl.useProgram(main);
    }else{
      gl.uniform4f(view,x,y,w,h);
      gl.uniform1f(time,t);
      let hidden=0;
      for(let i=0;i<6;i++)if(g.cargo?.[i]===0)hidden|=1<<i;
      gl.uniform1i(broken,hidden);
      gl.uniform4fv(flash,positions);
      gl.uniform3fv(flashColor,colors);
      gl.uniform1f(opacity,1);
      draw(0,statueStart);
      draw(statueEnd,end);
    }
    let fade=1;
    if(statueEnd>statueStart&&x<1070&&x+w>780&&y<920&&y+h>420){
      for(const f of g.fighters){
        if(f.respawn>0||f.hero?.hidden)continue;
        fade=Math.min(fade,Math.max(0,Math.abs(f.x-953)-100,Math.abs(f.y-635)-178)/105);
      }
      if(fade>.005){
        if(fade<1){gl.enable(gl.BLEND);gl.uniform1f(opacity,fade)}
        draw(statueStart,statueEnd);
        gl.disable(gl.BLEND);
      }
    }
    if(!ready){
      if(gl.getError()!==gl.NO_ERROR)throw Error("World draw failed");
      ready=true;
    }
    g.blood?.ground(g,{x,y,w,h,bias:8});
    c.save();
    if(ship)c.imageSmoothingEnabled=true;
    c.drawImage(canvas,x,y,w,h);
    c.globalCompositeOperation="lighter";
    // Lobby luminaires already scatter in the HDR resolve.
    if(!ship)for(const [u,v,z,k] of lights){
      const py=v-z*RISE,r=54*k;
      if((u<0&&z>32&&k<1)||u+r<x||u-r>x+w||py+r<y||py-r>y+h)continue;
      c.globalAlpha=(.81+.08*Math.sin(5.3*t+u))*(z>85&&u>800?fade:1);
      c.drawImage(halo,u-r,py-r,r*2,r*2);
    }
    if(room.kind==="dm"&&g.detail>0){
      // A few windblown embers, confined to the lanterns and waterfall mist.
      for(const [u,v,z,k] of lights){
        const py=v-z*RISE;
        if(k<.73||u<x-20||u>x+w+20||py<y||py>y+h+64)continue;
        for(let i=0;i<3;i++){
          const phase=(t*(.22+.04*i)+i*.35+Math.abs(u)*.031)%1;
          const dx=Math.sin(phase*6+v+i)*6+phase*6;
          c.globalAlpha=.7*Math.sin(phase*Math.PI)*fade;
          c.fillStyle="#ffcc72";
          c.fillRect(u+dx,py-phase*46,1.25,1.55);
        }
      }
    }
    c.restore();
    return true;
  }
  return world;
}
