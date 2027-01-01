// The menu and in-game HUD share the same atlas. Only the king row and
// Shadowgem sheets use CPU pixel operations. Do this before the first click.
export function paintTint(canvas,image,kingRow,hue){
  const king=kingRow>=0;
  const w=canvas.width=hue?480:image.width;
  const h=canvas.height=hue?320:king?image.height/6:image.height;
  const pen=canvas.getContext("2d",{willReadFrequently:true});
  if(king)pen.drawImage(image,0,kingRow*h,w,h,0,0,w,h);
  else pen.drawImage(image,0,0,w,h);
  const data=pen.getImageData(0,0,w,h),pixels=data.data;
  for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
    if(king){
      const red=Math.max(0,r-Math.max(g,b));
      const slot=Math.floor((i/4%w)/(w/5)),violet=slot===0||slot===2;
      pixels[i]-=red*(violet?.39:.89);
      pixels[i+1]+=red*(violet?.24:.81);
      pixels[i+2]+=red;
    }else if(hue){
      const base=Math.min(r,g,b),ink=Math.max(r,g,b)-base;
      for(let j=0;j<3;j++)pixels[i+j]=base+hue[j]*ink;
    }else{
      pixels[i]=g;pixels[i+1]=b;pixels[i+2]=.84*r+.16*g;
    }
  }
  pen.putImageData(data,0,0);
  return canvas;
}

if(typeof WorkerGlobalScope!=="undefined"&&self instanceof WorkerGlobalScope){
  self.onmessage=({data:{sheet,bow,row,tones}})=>{
    const images=[[sheet,row],[bow,-1],...tones.map(tone=>[bow,-1,tone])].map(([image,y,hue])=>
      paintTint(new OffscreenCanvas(1,1),image,y,hue).transferToImageBitmap());
    sheet.close();bow.close();
    self.postMessage(images,images);
  };
}
