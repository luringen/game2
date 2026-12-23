import {shipBounds as bounds} from "./ship.js";
import {bindLounge} from "./lounge-atlas.js";
import {bakeShipLight} from "./lounge-light.js";
import {visibleShots} from "./battle.js";
import {shotColor} from "./combat-light.js";
import {link} from "./captain-pass.js";
import {buildQuay,RISE} from "./quay-geometry.js";
import {vertex,fragment,shadowVertex,shadowFragment} from "./quay-shaders.js";

async function load(path){
  const img=new Image();
  img.src="img/"+path;
  await img.decode();
  return img;
}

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

export async function makeQuay(practice=new URLSearchParams(location.search).get("practice")!=="legacy"){
  const wick=await (await fetch("img/wick.json")).json();
  const images=await Promise.all(["temple/paving.webp","combat/oak.png","temple/cavern.webp",
    ...wick.parts.map(p=>p.maps.color),"temple/slate.png","dreadwake.webp"].map(load));
  const canvas=document.createElement("canvas");
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl)throw Error("WebGL2 required for the quay");
  const dispose=()=>gl.getExtension("WEBGL_lose_context")?.loseContext();
  try{
    const world=initialize(canvas,gl,images,wick,dispose);
    if(practice){
      try{
        const {makePractice}=await import("./practice-pass.js");
        world.enablePractice(await makePractice(gl));
      }catch(error){
        console.warn("Practice PBR unavailable, keeping original ship",error);
        dispose();
        return makeQuay(false);
      }
    }
    return world;
  }catch(error){dispose();throw error}
}

// Store the four closest contributing lights for each 96-unit tile. This
// makes the fragment cost independent of the total perimeter lamp count.
export function lightGrid(lights,width,height){
  const w=Math.ceil((width+4096)/96),h=Math.ceil((height+4096)/96);
  const cells=new Uint8Array(w*h*4);
  const best=new Float64Array(cells.length).fill(Infinity);
  for(const [index,[x,y,,k]] of lights.entries()){
    const u=(x+2048)/96,v=(y+2048)/96;
    for(let i=Math.max(0,Math.floor(u)-3);i<Math.min(w,u+3);i++){
      for(let j=Math.max(0,Math.floor(v)-3);j<Math.min(h,v+3);j++){
        let d=((u-i-.5)**2+(v-j-.5)**2)/k**2,id=index+1;
        if(d>12)continue;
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

function initialize(canvas,gl,images,wick,dispose){
  const main=link(gl,vertex,fragment),loc=k=>gl.getUniformLocation(main,k);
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
  bindLounge(gl,main,images[1],images[0]);
  const bind=(unit,filter)=>{
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?filter:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  };
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  for(const [i,n,offset] of [[0,3,0],[1,3,3],[2,2,6],[3,3,8],[4,2,11]]){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,n,gl.FLOAT,false,52,offset*4);
  }
  const draw=(a,b)=>{if(b>a)gl.drawElements(gl.TRIANGLES,b-a,gl.UNSIGNED_INT,a*4)};
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const view=loc("view"),time=loc("time"),opacity=loc("opacity"),halo=lanternGlow();
  const broken=loc("broken");
  const flash=loc("flash[0]"),flashColor=loc("flashColor[0]");
  const positions=new Float32Array(16),colors=new Float32Array(12);
  let active,atlas,shipLight,ready=false,lights,statueStart,statueEnd,sternEnd,bowEnd,cabinEnd,end;
  let pilot,propStart;
  function upload(room){
    const isDM=room.kind==="dm";
    const hub=room.kind==="hub";
    let geometry=buildQuay(wick,room);
    if(hub&&pilot){
      try{geometry=pilot.attach(geometry)}
      catch(error){console.warn("Invalid practice kit",error);pilot=null}
    }
    ({sternEnd,bowEnd,cabinEnd}=geometry);
    ({lights,statueStart,statueEnd}=geometry);
    end=geometry.indices.length;
    gl.bufferData(gl.ARRAY_BUFFER,geometry.vertices,gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.indices,gl.STATIC_DRAW);
    propStart=geometry.propStart??end;
    const w=hub?bounds.maxX:room.width,h=hub?bounds.maxY:room.height;
    const extent=hub?[(bounds.minX+w)/2,(bounds.minY+h)/2,(w-bounds.minX)/2+380,(h-bounds.minY)/2+310]:isDM?[1340,1220,2360,1770]:[w/2,h/2,w/2+310,h/2+270];
    if(atlas)gl.deleteTexture(atlas);
    if(shipLight)gl.deleteTexture(shipLight);
    const casters=()=>draw(0,geometry.oceanStart);
    atlas=bakeSun(gl,casters,extent);
    shipLight=hub?bakeShipLight(gl,casters,extent,shadowFragment):null;
    if(hub&&pilot){
      const elements=gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
      try{
        pilot.bake(geometry,extent,casters);
        if(gl.getError()!==gl.NO_ERROR)throw Error("Practice lighting unavailable");
      }catch(error){
        console.warn("Keeping original deck",error);
        pilot=null;
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
    }
    gl.useProgram(main);
    gl.uniform1i(loc("shipLight"),hub?12:0);
    gl.uniform4fv(loc("extent"),extent);
    gl.uniform1i(loc("arena"),isDM?1:0);
    gl.uniform1i(loc("island"),room.kind==="harbor"?1:0);
    gl.uniform1i(loc("hall"),room.kind==="dm2"?1:0);
    gl.uniform1i(loc("hill"),room.kind==="hill"?1:0);
    gl.uniform1i(loc("lounge"),room.kind==="hub"?1:0);
    if(lights.length>128)throw Error("Exceeded harbor light budget");
    if(lights.length)gl.uniform4fv(loc("lights[0]"),new Float32Array(lights.flat()));
    const grid=lightGrid(lights,w,h);
    bind(7,gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8UI,grid.w,grid.h,0,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,grid.cells);
    bind(6,gl.LINEAR_MIPMAP_LINEAR);
    // The lounge has a physical screen and uses its original full-res source.
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,hub?images.at(-1):room.art);
    gl.generateMipmap(gl.TEXTURE_2D);
    active=room.art;
    ready=false;
  }
  function render(g,c,x,y,w,h,room){
    if(gl.isContextLost())throw Error("World context lost");
    if(active!==room.art)upload(room);
    const ratio=Math.min(1,[960,1366,2048,2880][g.detail]/Math.max(g.canvas.width,g.canvas.height));
    const width=Math.max(1,Math.round(g.canvas.width*ratio)),height=Math.max(1,Math.round(g.canvas.height*ratio));
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height;
    }
    gl.viewport(0,0,width,height);
    const t=g.calm?0:g.time;
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(view,x,y,w,h);
    gl.uniform1f(time,t);
    let hidden=0;
    for(let i=0;i<6;i++)if(g.cargo?.[i]===0)hidden|=1<<i;
    gl.uniform1i(broken,hidden);
    g.shotLights=g.battle?.shots?.length?visibleShots(g):g.bullets||[];
    positions.fill(0);
    if(!g.calm&&g.detail){
      let j=0;
      for(const b of g.shotLights){
        if(b.x<x-150||b.x>x+w+150||b.y<y-150||b.y>y+h+150)continue;
        const rgb=parseInt(shotColor(b).slice(1),16);
        positions.set([b.x,b.y,b.weapon==="sniper"?130:82,1],4*j);
        colors.set([rgb>>16,(rgb>>8)&255,rgb&255],3*j);
        if(++j===4)break;
      }
    }
    gl.uniform4fv(flash,positions);
    gl.uniform3fv(flashColor,colors);
    gl.uniform1f(opacity,1);
    const trial=room.kind==="hub"&&pilot?.visible(x,y,w,h);
    if(trial&&!pilot.floorOnly)pilot.begin(x,y,w,h,t,hidden,positions,colors);
    if(room.kind==="hub"){
      if(x<835&&x+w>290&&y<930&&y+h>390)draw(0,sternEnd);
      if(x<5090&&x+w>4550&&y<930&&y+h>260)draw(sternEnd,bowEnd);
      if(x<4450&&x+w>900&&y<1370&&y+h>-130)draw(bowEnd,cabinEnd);
      if(trial&&pilot.floorOnly){
        pilot.begin(x,y,w,h,t,hidden,positions,colors);
        pilot.drawDeck(x,y,w,h,width,height);
        pilot.end();
        gl.useProgram(main);
      }
      draw(cabinEnd,statueStart);
    }else draw(0,statueStart);
    draw(statueEnd,trial?end:propStart);
    if(trial&&!pilot.floorOnly){
      pilot.end();
      gl.useProgram(main);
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
    c.drawImage(canvas,x,y,w,h);
    c.save();c.globalCompositeOperation="lighter";
    for(const [u,v,z,k] of lights){
      const py=v-z*RISE,r=54*k;
      if((u<0&&z>32&&k<1)||u+r<x||u-r>x+w||py+r<y||py-r>y+h)continue;
      c.globalAlpha=(room.kind==="hub" ? .79 : 1)*(.81+.08*Math.sin(5.3*t+u))*(z>85&&u>800?fade:1);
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
  return {render,dispose,enablePractice(pass){pilot=pass}};
}
