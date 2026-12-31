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
