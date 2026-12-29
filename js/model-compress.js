import {compressColor} from "./coast-bc7.js";

self.onmessage=({data:{bitmap,cutout}})=>{
  try{
    const n=bitmap.width,ctx=new OffscreenCanvas(n,n).getContext("2d",{willReadFrequently:true});
    ctx.drawImage(bitmap,0,0);
    const {write,data,levels}=compressColor(n,1,cutout);
    write(ctx.getImageData(0,0,n,n).data,0);
    self.postMessage({data,levels},[data.buffer]);
  }catch(e){self.postMessage({error:e.message})}
  finally{bitmap.close()}
};
