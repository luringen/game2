import {link} from "./captain-pass.js";
import {trial} from "./trial-layout.js";
import {trialMaterials} from "./trial-materials.js";
import {trialMesh} from "./trial-mesh.js";
import {trialVertex,trialFragment} from "./trial-shaders.js";
import {visibleShots} from "./battle.js";
import {shotColor} from "./combat-light.js";

const {unit,walls,pillars}=trial;
const W=trial.width/unit,H=trial.height/unit,noShots=[];

// Keep the painted chart available for browsers without the shared 3D context.
function chart(art){
  const canvas=document.createElement("canvas");
  canvas.width=W;canvas.height=H;
  const c=canvas.getContext("2d");
  c.drawImage(art,0,0);
  for(const [i,[x,y,h,u,v,k]] of walls.entries()){
    c.drawImage(art,i*192,952,192,176,x-26,Math.min(y-h,v-k)-24,192,176);
  }
  for(const [i,[x,y,h]] of pillars.entries()){
    c.drawImage(art,1152+i*96,952,96,164,x-48,y-h-23,96,164);
  }
  return canvas;
}

function texture(gl,{image,pixels,n,linear,repeat}){
  const tex=gl.createTexture(),target=gl.TEXTURE_2D;
  gl.bindTexture(target,tex);
  const format=linear?gl.RGBA8:gl.SRGB8_ALPHA8;
  if(pixels)gl.texImage2D(target,0,format,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  else gl.texImage2D(target,0,format,gl.RGBA,gl.UNSIGNED_BYTE,image);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
    gl.texParameteri(target,p,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(target);
  return tex;
}

// All three rooms share one WebGL2 context. The game returns directly to
// Campaign after the Trial, so preserve the other renderers' texture slots.
function batch(gl,materials,vertices){
  const main=link(gl,trialVertex,trialFragment),vao=gl.createVertexArray();
  const loc=n=>gl.getUniformLocation(main,n);
  const previous=gl.getParameter(gl.CURRENT_PROGRAM),binding=gl.getParameter(gl.TEXTURE_BINDING_2D);
  const buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING),array=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  const count=vertices.length/10;
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  for(const [slot,n,offset] of [[0,3,0],[1,3,12],[2,2,24],[3,2,32]]){
    gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,n,gl.FLOAT,false,40,offset);
  }
  gl.bindVertexArray(array);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.useProgram(main);
  const textures=Object.entries(materials).map(([name,map],i)=>{
    gl.uniform1i(loc(name),i);
    return texture(gl,map);
  });
  gl.useProgram(previous);gl.bindTexture(gl.TEXTURE_2D,binding);
  const view=loc("view"),pulse=loc("pulse"),lights=loc("shots[0]"),colors=loc("tints[0]");
  const shots=new Float32Array(12),tints=new Float32Array(12),saved=new Array(textures.length);
  return (g,c,x,y,w,h,t)=>{
    const canvas=gl.canvas,screen=g?.canvas??c.canvas;
    const ratio=Math.min(1,[1366,1672,2048,2880][g?.detail??1]/Math.max(screen.width,screen.height));
    const width=Math.round(screen.width*ratio),height=Math.round(screen.height*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    const prev=gl.getParameter(gl.CURRENT_PROGRAM),active=gl.getParameter(gl.ACTIVE_TEXTURE);
    const oldArray=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    for(let i=0;i<textures.length;i++){
      gl.activeTexture(gl.TEXTURE0+i);
      saved[i]=gl.getParameter(gl.TEXTURE_BINDING_2D);
      gl.bindTexture(gl.TEXTURE_2D,textures[i]);
    }
    gl.bindVertexArray(vao);gl.useProgram(main);
    gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(view,x,y,w,h);
    gl.uniform2f(pulse,t,g?.port.phase==="sudden"?1:g?.port.phase==="last"?.55:0);
    tints.fill(0);let i=0;
    if(g?.battle?.shots?.length)for(const s of (g.shotLights=visibleShots(g))){
      shots[i]=s.x/unit;shots[i+1]=s.y/unit;shots[i+2]=unit/(s.radius||142);
      const rgb=parseInt(shotColor(s).slice(1),16);
      tints[i]=(rgb>>16)/255;tints[i+1]=((rgb>>8)&255)/255;tints[i+2]=(rgb&255)/255;
      i+=3;if(i===12)break;
    }else if(g)g.shotLights=noShots;
    gl.uniform3fv(lights,shots);gl.uniform3fv(colors,tints);
    gl.drawArrays(gl.TRIANGLES,0,count);
    g?.blood?.ground(g,{x:x*unit,y:y*unit,w:w*unit,h:h*unit,unit});
    for(let i=0;i<saved.length;i++){
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,saved[i]);
    }
    gl.activeTexture(active);gl.useProgram(prev);gl.bindVertexArray(oldArray);
    c.drawImage(canvas,x,y,w,h);
  };
}

function embers(c,t,fires){
  c.save();c.globalCompositeOperation="lighter";
  for(const [x,y] of fires){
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

// Cache a second palette for the island pickup. Only emerald glass changes
// colour, leaving the brass rim, cork and white cross on the same sprite.
function islandPotion(sprite){
  const tile=document.createElement("canvas");
  tile.width=sprite.naturalWidth;tile.height=sprite.naturalHeight;
  const c=tile.getContext("2d");
  c.drawImage(sprite,0,0);
  const pixels=c.getImageData(0,0,tile.width,tile.height),p=pixels.data;
  for(let i=0;i<p.length;i+=4){
    const glass=Math.max(0,p[i+1]-Math.max(p[i],p[i+2]));
    p[i]+=glass*1.35;
    p[i+1]-=glass*1.12;
    p[i+2]+=glass*.09;
  }
  c.putImageData(pixels,0,0);
  return tile;
}

export async function makeTrial(gl){
  const art=new Image(),pot=new Image();
  art.src="img/harbor/trial-atlas.webp";pot.src="img/harbor/trial-potion.webp";
  await Promise.all([art.decode(),pot.decode().catch(()=>null)]);
  let draw,overview,pieces,fires;
  // Include the Judge's crown and the rocks below the south parapet.
  // This rectangle is for the loading chart only, never the player camera.
  const chartBounds={x:-100,y:-88,w:W+200,h:(W+200)*H/W};
  if(gl)try{
    const mesh=trialMesh();
    pieces=mesh.cover;fires=mesh.fires;
    draw=batch(gl,await trialMaterials(art),mesh.vertices);
    // Warm up the same program for both Campaign and the stand-alone mode.
    overview=document.createElement("canvas");
    overview.width=W;overview.height=H;
    const {x,y,w,h}=chartBounds;
    draw(null,overview.getContext("2d"),x,y,w,h,0);
  }catch(err){
    draw=null;
    console.warn("Trial terrain fallback",err);
  }
  if(!draw){
    overview=chart(art);
    Object.assign(chartBounds,{x:0,y:0,w:W,h:H});
  }
  let frame=false,left,top,width,height;
  return {
    pot:pot.naturalWidth?pot:null,
    islandPot:pot.naturalWidth?islandPotion(pot):null,
    gpu:!!draw,
    preview:()=>overview,
    chartPoint:(u,v)=>[(u/unit-chartBounds.x)/chartBounds.w,(v/unit-chartBounds.y)/chartBounds.h],
    render(g,c,x,y,w,h){
      const t=g.calm?0:g.time;
      left=x/unit;top=y/unit;width=w/unit;height=h/unit;
      c.save();c.scale(unit,unit);
      frame=draw&&!gl.isContextLost();
      if(frame){
        draw(g,c,left,top,width,height,t);
        if(g.detail)embers(c,t,fires);
      }else{
        c.fillStyle="#140716";c.fillRect(left,top,width,height);
        c.drawImage(overview,chartBounds.x,chartBounds.y,chartBounds.w,chartBounds.h);
      }
      c.restore();
    },
    cover(c,f){
      if(!frame||f.leap||f.airborne)return;
      const x=f.x/unit,y=f.y/unit;
      for(const piece of pieces){
        const {x:a,y:b,u,v,margin,path}=piece;
        if(x<a-margin-50||x>u+margin+50||y<Math.min(b,v)-piece.height-margin)continue;
        const along=u===a?0:Math.min(1,Math.max(0,(x-a)/(u-a)));
        if(y>=b+(v-b)*along)continue;
        c.save();c.scale(unit,unit);c.clip(path);
        c.globalAlpha*=f.isPlayer?.24:.42;
        c.drawImage(gl.canvas,left,top,width,height);
        c.restore();
      }
    }
  };
}
