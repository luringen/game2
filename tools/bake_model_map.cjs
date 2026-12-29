// Run from the repository root with playwright-core and local Chrome.
// Each surface has its own 4096-square output and its own mip chain.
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

(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try{
    const assets=["parquet","admiralty","lumen","cooper","marble","basalt","salon","biomes","reefs","ocean","garden","leaves","slate","orrery","crest","haven"];
    for(const name of assets){
      if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue;
      const p=await browser.newPage();
      const png=fs.readFileSync("art/model-map/"+name+".png");
      let src="data:image/png;base64,"+png.toString("base64"),n=png.readUInt32BE(16);
      if(name==="crest"){
        // Keep both original paintings at 1:1 in the master atlas.
        n=2048;
        const flag="data:image/png;base64,"+fs.readFileSync("art/model-map/smuggler.png").toString("base64");
        src=await p.evaluate(async ({src,flag,n})=>{
          const c=document.createElement("canvas");c.width=c.height=n;
          for(const [url,x,y] of [[src,300,32],[flag,32,1200]]){
            const im=new Image();im.src=url;await im.decode();
            c.getContext("2d").drawImage(im,x,y);
          }
          return c.toDataURL();
        },{src,flag,n});
      }
      if(["parquet","marble","basalt","ocean","slate"].includes(name)){
        const tile=await p.evaluate(periodic,{src,parquet:name==="parquet",slate:name==="slate"});
        console.log("Matched period",tile.w,tile.h);src=tile.src;n=tile.size;
      }
      const pass=n===2048?{url:src,rms:null}:await p.evaluate(reconstruct,{src,size:2*n,lossless:true});
      const {url,rms}=await p.evaluate(reconstruct,{src:pass.url,size:4096});
      if(!url.startsWith("data:image/webp")||!(rms>0)||(pass.rms!==null&&pass.rms<=0))throw Error(name);
      const data=Buffer.from(url.split(",")[1],"base64");
      fs.writeFileSync("img/model-map/"+name+".webp",data);
      console.log(name,n,data.length,pass.rms,rms);
      await p.close();
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
