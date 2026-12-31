// Offline runtime mip for the shared Model Map / FFA renderer.
// Run after baking the 4K masters. The two portal sheets are already 2K.
const fs=require("node:fs");
const {inflateSync}=require("node:zlib");
const {chromium}=require("playwright-core");
const {encodeField}=require("./model_routes.cjs");

// model_routes.cjs and bake_model_basalt.cjs both emit a single Sub-filtered
// RGBA8 IDAT. Decode those four channels directly. Canvas premultiplication
// would destroy the stone and path data wherever the fourth channel is zero.
function fieldMip(png){
  const n=4096,stride=n*4+1;
  if(png.readUInt32BE(16)!==n||png.readUInt32BE(20)!==n||png.readUInt16BE(24)!==0x0806||
     png.toString("ascii",37,41)!=="IDAT"||png.readUInt32BE(33)!==png.length-57)
    throw Error("Unexpected field format. Rebuild the 4K field with its baker.");
  const raw=inflateSync(png.subarray(41,-16));
  if(raw.length!==n*stride)throw Error("Invalid field size");
  const out=Buffer.alloc(n*n);
  for(let y=0,j=0;y<n;y++){
    const row=y*stride;
    if(raw[row]!==1)throw Error("Expected PNG Sub filter");
    for(let i=row+5;i<row+stride;i++)raw[i]+=raw[i-4];
    if(y%2===0)continue;
    for(let i=row+1;i<row+stride;i+=8){
      for(let k=i;k<i+4;k++)out[j++]=(raw[k]+raw[k+4]+raw[k-stride]+raw[k-stride+4]+2)>>2;
    }
  }
  return encodeField(out,n/2);
}

async function paintingMip(src){
  const img=new Image();
  img.src=src;await img.decode();
  if(img.width!==4096||img.height!==4096)throw Error("Expected 4K painting");
  const c=document.createElement("canvas");
  c.width=c.height=2048;
  const ctx=c.getContext("2d",{willReadFrequently:true});
  // Half-size with coverage-weighted colour at transparent foliage edges.
  ctx.imageSmoothingQuality="high";
  ctx.drawImage(img,0,0,c.width,c.height);
  const data=c.toDataURL("image/webp",.98);
  if(!data.startsWith("data:image/webp"))throw Error("WebP encoding failed");
  return data.split(",")[1];
}

(async()=>{
  const {assets,wallLayers,materialFile}=await import("../js/model-materials.js");
  const dir="img/model-map/";
  fs.mkdirSync(dir+"2k",{recursive:true});
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try{
    const page=await browser.newPage();
    for(const name of [...assets,...wallLayers]){
      const file=materialFile(name),source=fs.readFileSync(dir+file);
      const mip=file.endsWith(".png")?fieldMip(source):Buffer.from(
        await page.evaluate(paintingMip,"data:image/webp;base64,"+source.toString("base64")),"base64");
      fs.writeFileSync(dir+"2k/"+file,mip);
      console.log(file,source.length,mip.length);
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
