// WebGL derivatives and implicit texture LOD operate on 2x2 fragment quads.
// Keep the same neighbours at each world location, even across negative
// origins. One guard pixel at either end covers bilinear sampling.
export function shipRaster(x,y,w,h,width,height,pad=0){
  const dx=w/width,dy=h/height;
  const left=(2*Math.floor(x/(2*dx))-1-pad)*dx,top=(2*Math.floor(y/(2*dy))-1-pad)*dy;
  width+=4+2*pad;height+=4+2*pad;
  return [left,top,width*dx,height*dy,width,height];
}

// Keep a small margin around the live camera. The compositor scrolls the
// world on every frame, even between lighting updates. Zoom, resize and
// sudden camera jumps must always produce a new, fully covered view.
const margin=16;
export function panRaster(previous,x,y,w,h,width,height){
  if(previous){
    const [left,top,spanX,spanY,W,H]=previous;
    const dx=w/width,dy=h/height;
    if(W===width+4+2*margin&&H===height+4+2*margin&&
       Math.abs(spanX-W*dx)<1e-8&&Math.abs(spanY-H*dy)<1e-8&&
       left+dx<=x&&top+dy<=y&&left+spanX-dx>=x+w&&top+spanY-dy>=y+h)return previous;
  }
  return shipRaster(x,y,w,h,width,height,margin);
}
