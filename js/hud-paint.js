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
