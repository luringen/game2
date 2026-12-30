// Run from the repository root with playwright-core and local Chrome.
// Each surface has its own mip chain. The gates use 2K and the world uses 4K.
const fs=require("node:fs");
const {chromium}=require("playwright-core");
const {reconstruct}=require("./bake_campaign_sr.cjs");

// Find two repeats along each axis and join the paintings in the overlap.
// The parquet's cut edges are intentionally outside the retained period.
async function periodic({src,parquet,slate}){
  const image=new Image();image.src=src;await image.decode();
  const c=document.createElement("canvas"),n=c.width=c.height=image.width;
  const ctx=c.getContext("2d");ctx.drawImage(image,0,0);
  const a=ctx.getImageData(0,0,n,n).data;
  function period(dx,dy){
    let best=Infinity,span;
    for(let d=slate?955:1024;d<=(parquet?1090:1148);d++){
      let loss=0,count=0;
      for(let y=10;y<n-d*dy-10;y+=2)for(let x=10;x<n-d*dx-10;x+=2){
        const i=4*(y*n+x),j=i+4*d*(dy*n+dx);
        loss+=Math.abs(a[i]-a[j])+Math.abs(a[i+1]-a[j+1]);
        count++;
      }
      if(loss/count<best){best=loss/count;span=d}
    }
    return span;
  }
  const w=period(1,0),h=period(0,1);
  function weight(d){
    const t=Math.max(0,Math.min(1,.5-d/104));
    return t*t*(3-2*t);
  }
  const out=ctx.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*((y+Math.floor((n-h)/2))*n+x+Math.floor((n-w)/2));
    const u=weight(Math.min(x,w-x)),v=weight(Math.min(y,h-y));
    const dx=u?(x<w/2?w:-w):0,dy=v?(y<h/2?h:-h):0;
    for(let j=0;j<4;j++){
      const p=i+j,q=p+dy*4*n;
      out.data[4*(y*w+x)+j]=(1-v)*(a[p]*(1-u)+a[p+dx*4]*u)+v*(a[q]*(1-u)+a[q+dx*4]*u);
    }
  }
  for(let i=3;i<out.data.length;i+=4)if(out.data[i]!==255)throw Error("Hole in tile");
  const size=Math.max(w,h)+(Math.max(w,h)%2);
  c.width=w;c.height=h;ctx.putImageData(out,0,0);
  const tile=document.createElement("canvas");tile.width=tile.height=size;
  tile.getContext("2d").drawImage(c,0,0,size,size);
  return {src:tile.toDataURL(),w,h,size};
}

// Tangent-space slopes at three scales, sampled over repeat boundaries.
// Blue is perceptual roughness. Leave the normal and roughness channels linear.
async function surfaceMap(src){
  const image=new Image();image.src=src;await image.decode();
  const c=document.createElement("canvas"),n=c.width=c.height=image.width;
  const ctx=c.getContext("2d");ctx.drawImage(image,0,0);
  const a=ctx.getImageData(0,0,n,n).data;
  const result=ctx.createImageData(n,n),out=result.data;
  const h=new Float32Array(n*n);
  for(let i=0;i<h.length;i++){
    const l=(a[4*i]+2*a[4*i+1]+a[4*i+2])/1020;
    h[i]=Math.pow((l+.055)/1.055,2.4);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x;
    let dx=0,dy=0,curvature=0;
    for(const step of [3,11,30]){
      const l=h[y*n+((x-step)&(n-1))],r=h[y*n+((x+step)&(n-1))];
      const u=h[((y-step)&(n-1))*n+x],d=h[((y+step)&(n-1))*n+x];
      const weight=11/Math.sqrt(step);
      dx+=(l-r)*weight;dy+=(u-d)*weight;
      curvature+=(l+r+u+d-4*h[i])*weight;
    }
    const s=127/Math.hypot(dx,dy,1);
    out[4*i]=128+s*dx;out[4*i+1]=128+s*dy;
    out[4*i+2]=255*Math.max(.27,Math.min(.88,.63-.72*h[i]+.19*curvature));
    out[4*i+3]=255;
  }
  ctx.putImageData(result,0,0);
  return c.toDataURL("image/webp",.98);
}

(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try{
    if(process.argv.length===2||process.argv.slice(2).includes("routes"))require("./model_routes.cjs").writePlan();
    const assets=["parquet","admiralty","lumen","cooper","basalt","salon","biomes","reefs","ocean","leaves","slate","orrery","crest","haven"];
    const {portalAssets}=await import("../js/model-materials.js");
    assets.push(...portalAssets);
    const {walls,retained}=await import("../js/model-wall-atlas.js");
    for(const name of assets){
      if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue;
      const p=await browser.newPage();
      const painting=name==="slate"?"flagstone":name==="biomes"?"glade":name;
      const png=fs.readFileSync("art/model-map/"+painting+".png");
      let src="data:image/png;base64,"+png.toString("base64"),n=png.readUInt32BE(16);
      if(walls[name]){
        // Retain the original art at source resolution. Keep the spines
        // on the right and the crosspieces below the original.
        n=2048;
        const cells=Object.values(walls[name]);
        const pictures={[name]:src};
        for(const [id] of cells){
          pictures[id]??="data:image/png;base64,"+fs.readFileSync("art/model-map/"+id+".png").toString("base64");
        }
        src=await p.evaluate(async ({name,n,cells,pictures,original})=>{
          const c=document.createElement("canvas");c.width=c.height=n;
          const ctx=c.getContext("2d");ctx.imageSmoothingQuality="high";
          for(const [id,url] of Object.entries(pictures)){
            const im=new Image();im.src=url;await im.decode();
            if(id===name){
              if(im.width!==1254||im.height!==1254)throw Error("Invalid Model Map source size");
              if(original)ctx.drawImage(im,...original,...original);
            }
            for(const [source,crop,target,outline] of cells){
              if(source!==id)continue;
              if(crop[0]+crop[2]>im.width||crop[1]+crop[3]>im.height)throw Error("Invalid crop for "+id);
              // Adjacent silhouettes can share transparent corners in a sheet.
              if(outline){
                ctx.save();
                ctx.translate(target[0],target[1]);
                ctx.scale(target[2]/crop[2],target[3]/crop[3]);
                ctx.translate(-crop[0],-crop[1]);
                ctx.beginPath();
                for(const [x,y] of outline)ctx.lineTo(x,y);
                ctx.clip();
                ctx.drawImage(im,0,0);
                ctx.restore();
              }else ctx.drawImage(im,...crop,...target);
            }
          }
          return c.toDataURL();
        },{name,n,cells,pictures,original:retained[name]});
      }
      if(name==="crest"){
        // Keep both original paintings at 1:1 in the master atlas.
        n=2048;
        const flag="data:image/png;base64,"+fs.readFileSync("art/model-map/smuggler.png").toString("base64");
        const ornaments="data:image/png;base64,"+fs.readFileSync("art/model-map/portal.png").toString("base64");
        const palms="data:image/png;base64,"+fs.readFileSync("img/harbor/Emerald_Palms.png").toString("base64");
        const sedge="data:image/png;base64,"+fs.readFileSync("art/model-map/sedge.png").toString("base64");
        src=await p.evaluate(async ({src,flag,n,ornaments,palms,sedge})=>{
          const c=document.createElement("canvas");c.width=c.height=n;
          for(const [url,x,y] of [[src,300,32],[flag,32,1200]]){
            const im=new Image();im.src=url;await im.decode();
            c.getContext("2d").drawImage(im,x,y);
          }
          // The two unused gutters take four isolated ornaments and four
          // fronds. Keep the existing crest and fence coordinates unchanged.
          const ctx=c.getContext("2d");ctx.imageSmoothingQuality="high";
          for(const [url,x] of [[ornaments,16],[palms,1764]]){
            const im=new Image();im.src=url;await im.decode();
            const half=im.width/2;
            for(let i=0;i<4;i++){
              const y=32+284*i;
              ctx.drawImage(im,(i%2)*half,(i>>1)*half,half,half,x,y,268,268);
              // Reject the palm sheet's light matte before mip filtering.
              if(url===palms){
                const rgba=ctx.getImageData(x,y,268,268),d=rgba.data;
                for(let j=0;j<d.length;j+=4){
                  const blue=d[j+2],yellow=Math.max(d[j],d[j+1])-blue;
                  d[j+3]*=1-Math.min(1,Math.max(0,(blue-74-.22*yellow)/39));
                }
                ctx.putImageData(rgba,x,y);
              }
            }
          }
          // Use the unreferenced second palm slot for both meadow fringes.
          const fringe=new Image();fringe.src=sedge;await fringe.decode();
          ctx.clearRect(1764,316,268,268);
          ctx.drawImage(fringe,1764,316,268,268);
          return c.toDataURL();
        },{src,flag,n,ornaments,palms,sedge});
      }
      if(["parquet","basalt","ocean","slate"].includes(name)){
        const tile=await p.evaluate(periodic,{src,parquet:name==="parquet",slate:name==="slate"});
        console.log("Matched period",tile.w,tile.h);src=tile.src;n=tile.size;
      }
      if(name==="biomes"){
        // Pack full paintings at native size, then train once on the master.
        const cells=[src,...["rime","loam","indigo"].map(id=>
          "data:image/png;base64,"+fs.readFileSync("art/model-map/"+id+".png").toString("base64"))];
        src=await p.evaluate(async ({cells,n})=>{
          const c=document.createElement("canvas"),ctx=c.getContext("2d");
          c.width=c.height=n*2;
          for(const [i,url] of cells.entries()){
            const im=new Image();im.src=url;await im.decode();
            if(im.width!==n||im.height!==n)throw Error("Invalid biome cell "+i);
            ctx.drawImage(im,(i%2)*n,(i>>1)*n);
          }
          return c.toDataURL();
        },{cells,n});
        n*=2;
      }
      const size=portalAssets.includes(name)?2048:4096;
      const pass=n>=size/2?{url:src,rms:null}:await p.evaluate(reconstruct,{src,size:2*n,lossless:true});
      const {url,rms}=await p.evaluate(reconstruct,{src:pass.url,size});
      if(!url.startsWith("data:image/webp")||!(rms>0)||(pass.rms!==null&&pass.rms<=0))throw Error(name);
      const data=Buffer.from(url.split(",")[1],"base64");
      fs.writeFileSync("img/model-map/"+name+".webp",data);
      console.log(name,n,data.length,pass.rms,rms);
      await p.close();
    }
    if(process.argv.length===2||process.argv.slice(2).some(n=>n==="slate"||n==="relief")){
      const p=await browser.newPage();
      const src="data:image/webp;base64,"+fs.readFileSync("img/model-map/slate.webp").toString("base64");
      const map=await p.evaluate(surfaceMap,src);
      const data=Buffer.from(map.split(",")[1],"base64");
      fs.writeFileSync("img/model-map/relief.webp",data);
      console.log("relief",data.length);
      await p.close();
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
