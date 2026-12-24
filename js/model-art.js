// One reusable alpha mask for both WebGL renderers. No pixel readback.
let mask,shade;
export function drawModel(ctx,source,x,y,size){
  if(!mask){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=192;
    mask=canvas.getContext("2d");
  }
  mask.clearRect(0,0,192,192);
  mask.drawImage(source,0,0,192,192);
  // Suppress translucent VFX, especially Storm's lightning aura.
  mask.globalCompositeOperation="destination-in";
  mask.drawImage(source,0,0,192,192);
  mask.globalCompositeOperation="source-in";
  mask.fillStyle="#09071bd9";
  mask.fillRect(0,0,192,192);
  mask.globalCompositeOperation="source-over";
  const edge=size*.005;
  ctx.drawImage(mask.canvas,x-edge,y,size,size);
  ctx.drawImage(mask.canvas,x+edge,y,size,size);
  ctx.drawImage(mask.canvas,x,y-edge*.7,size,size);
  ctx.drawImage(mask.canvas,x,y+edge*1.3,size,size);
  ctx.drawImage(source,x,y,size,size);
}

export function contact(ctx,x,y,rx,ry,opacity){
  if(!shade){
    shade=typeof document==="undefined"?new OffscreenCanvas(96,96):document.createElement("canvas");
    shade.width=shade.height=96;
    const c=shade.getContext("2d"),g=c.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,"#050312");
    g.addColorStop(.4,"#050312c0");
    g.addColorStop(1,"#05031200");
    c.fillStyle=g;c.fillRect(0,0,96,96);
  }
  const alpha=ctx.globalAlpha;
  ctx.globalAlpha=alpha*opacity;
  ctx.drawImage(shade,x-rx,y-ry,rx*2,ry*2);
  ctx.globalAlpha=alpha;
}
