// Rasterize a stationary HUD element once at backing-store resolution.
// Shadow blur and offsets are already in device pixels. Leave a gutter
// around the artwork and blit on whole pixels without a second resample.
export function hudTile(scale,halfWidth,halfHeight,paint){
  const image=document.createElement("canvas");
  const x=Math.ceil(halfWidth*scale)+22,y=Math.ceil(halfHeight*scale)+22;
  image.width=x*2;image.height=y*2;
  // Keep cold path strokes out of the live GPU command buffer.
  const pen=image.getContext("2d",{willReadFrequently:true});
  pen.setTransform(scale,0,0,scale,x,y);
  paint(pen);
  return {image,scale,draw(ctx,left,top,dpr){
    ctx.save();ctx.resetTransform();
    ctx.drawImage(image,Math.round(left*dpr)-x,Math.round(top*dpr)-y);
    ctx.restore();
  }};
}

// The assigned home survives entry into the Trial. Its coral bar has a
// warm rim to distinguish it from the deeper red of opposing captains.
export const homePaint={
  "#10f9df":vertical(["#aeffef","#10f9df","#06d4c2","#00a696","#00776d"]),
  "#ff6250":vertical(["#ffe1ac","#ff9871","#ff6250","#e8432e","#b22e1c"]),
  "#cf83ff":vertical(["#f6dfff","#d99bff","#cf83ff","#993fe4","#6e28ad"]),
  "#ffb728":vertical(["#fff4bd","#ffda62","#ffb728","#eb8c12","#b35a08"])
};
export function baseTint(g){
  const id=g.player?.id??g.netId;
  const port=g.port?.ships.find(row=>row.id===id)?.port;
  return g.layout?.[7]?.bases?.[port]?.color?.toLowerCase();
}

// Both the spell tile and the compact status icon clip this to their own frame.
export function cooldownSweep(c,radius,remaining,color="#01050c78"){
  const start=-Math.PI/2;
  c.beginPath();c.moveTo(0,0);
  c.arc(0,0,radius,start,start+2*Math.PI*Math.max(0,Math.min(1,remaining)));
  c.fillStyle=color;c.fill();
}

// Coordinates are in the local space of the fill. Keep each fixed palette
// separate and let a discarded canvas take its gradients with it.
export function vertical(colors,stops){
  const gradients=new WeakMap();
  return (ctx,y,h)=>{
    let cache=gradients.get(ctx);
    if(!cache)gradients.set(ctx,cache=new Map());
    const key=y+"/"+h;
    let paint=cache.get(key);
    if(!paint){
      paint=ctx.createLinearGradient(0,y,0,y+h);
      for(let i=0;i<colors.length;i++)paint.addColorStop(stops?stops[i]:i/(colors.length-1),colors[i]);
      if(cache.size>=64)cache.clear();
      cache.set(key,paint);
    }
    return paint;
  };
}
