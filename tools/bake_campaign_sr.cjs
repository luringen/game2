// Offline Campaign material bake. Use the same named originals directory
// as pack_coast.mjs, plus tidewatch.png, smugglers.png and standard.png.
const fs=require("node:fs");
const {join}=require("node:path");
const {chromium}=require("playwright-core");

// Learn oriented 2x subpixel prediction filters from an octave of each
// painting. Fit luminance residuals, not colours. A flat patch stays flat.
async function reconstruct({src,size,cell,lossless=false}){
  const image=new Image();
  image.src=src;
  await image.decode();
  const n=image.width;
  if(n!==image.height||n%2||size>2*n)throw Error("Expected an even square source");
  function surface(w){
    const c=document.createElement("canvas");
    c.width=c.height=w;
    const ctx=c.getContext("2d",{willReadFrequently:true});
    ctx.imageSmoothingQuality="high";
    return ctx;
  }
  const original=surface(n);
  original.drawImage(image,0,0);
  const pixels=original.getImageData(0,0,n,n).data;
  const luma=new Float32Array(n*n),half=new Float32Array(n*n/4);
  for(let i=0;i<luma.length;i++){
    const k=4*i;
    luma[i]=.26*pixels[k]+.65*pixels[k+1]+.09*pixels[k+2];
  }
  const m=n/2;
  for(let y=0;y<m;y++)for(let x=0;x<m;x++){
    const k=2*(y*n+x);
    half[y*m+x]=.25*(luma[k]+luma[k+1]+luma[k+n]+luma[k+n+1]);
  }
  // Eight edge directions, three gradient strengths and four phases.
  const filters=Array.from({length:24},()=>new Float64Array(8*12));
  const f=new Float64Array(8);
  function patch(data,i,w){
    const c=data[i];
    f[0]=data[i-w-1]-c;f[1]=data[i-w]-c;f[2]=data[i-w+1]-c;
    f[3]=data[i-1]-c;f[4]=data[i+1]-c;
    f[5]=data[i+w-1]-c;f[6]=data[i+w]-c;f[7]=data[i+w+1]-c;
    const dx=f[4]-f[3],dy=f[6]-f[1],energy=dx*dx+dy*dy;
    const bin=Math.round(Math.atan2(dy,dx)*8/Math.PI)&7;
    return filters[bin+(energy<72?0:energy<1600?8:16)];
  }
  const phase=[0,1,n,n+1];
  for(let y=1;y<m-1;y++)for(let x=1;x<m-1;x++){
    const i=y*m+x,k=2*(y*n+x);
    if(pixels[k*4+3]<252)continue;
    const a=patch(half,i,m);
    for(let j=0;j<8;j++){
      for(let t=0;t<8;t++)a[j*12+t]+=f[j]*f[t];
      for(let t=0;t<4;t++)a[j*12+8+t]+=f[j]*(luma[k+phase[t]]-half[i]);
    }
  }
  for(const a of filters){
    for(let i=0;i<8;i++)a[i*13]+=300+260e-5*a[i*13];
    for(let i=0;i<8;i++){
      const pivot=a[i*13];
      for(let k=i;k<12;k++)a[i*12+k]/=pivot;
      for(let j=0;j<8;j++)if(i!==j){
        const weight=a[j*12+i];
        for(let k=i;k<12;k++)a[j*12+k]-=weight*a[i*12+k];
      }
    }
  }
  const high=surface(n*2);
  high.drawImage(image,0,0,n*2,n*2);
  const out=high.getImageData(0,0,n*2,n*2),rgb=out.data;
  const offsets=[0,4,8*n,8*n+4];
  let correction=0,samples=0;
  for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
    const i=y*n+x;
    if(pixels[i*4+3]<252)continue;
    const a=patch(luma,i,n);
    let lo=0,hi=0;
    for(let j=0;j<8;j++){lo=Math.min(lo,f[j]);hi=Math.max(hi,f[j])}
    for(let t=0;t<4;t++){
      const k=(y*2*n+x)*8+offsets[t];
      if(rgb[k+3]<251)continue;
      let fit=0;
      for(let j=0;j<8;j++)fit+=f[j]*a[j*12+8+t];
      const predicted=luma[i]+Math.min(hi,Math.max(lo,fit));
      const delta=predicted-(.26*rgb[k]+.65*rgb[k+1]+.09*rgb[k+2]);
      const detail=.71*Math.max(-13,Math.min(13,delta));
      for(let j=0;j<3;j++)rgb[k+j]+=detail;
      correction+=detail*detail;samples++;
    }
  }
  high.putImageData(out,0,0);
  const final=size===n*2?high:surface(size);
  if(final!==high)final.drawImage(high.canvas,0,0,size,size);
  // Fit each kind of stone or wood separately, before assembling the
  // four isolated 2K cells. No regression samples cross a material seam.
  const rms=Math.sqrt(correction/samples);
  if(cell!==undefined){
    if(!cell)window.sheet=surface(size*2);
    window.sheet.drawImage(final.canvas,cell%2*size,(cell>>1)*size);
    if(cell<3)return {n,rms};
  }
  const atlas=window.sheet||final;
  return {n,rms,url:atlas.canvas.toDataURL(lossless?"image/png":"image/webp",.975)};
}

module.exports={reconstruct};
if(require.main===module)(async()=>{
  const sources=process.argv[2],ship=process.argv[3]==="lounge";
  const dir=ship?"img/ship/":"img/harbor/";
  if(!sources)throw Error("Pass the original material directory");
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try{
    // Repack only the two channels the ship samples. Avoid decoding the
    // complete 4K Campaign terrain atlas when entering the lounge.
    if(ship){
      const page=await browser.newPage();
      const sheets=["dockyard","rigging"].map(name=>
        "data:image/webp;base64,"+fs.readFileSync("img/harbor/"+name+"-sr.webp").toString("base64"));
      const water=await page.evaluate(async sheets=>{
        const n=2048,canvas=document.createElement("canvas");
        canvas.width=canvas.height=n;
        const ctx=canvas.getContext("2d",{willReadFrequently:true});
        ctx.imageSmoothingQuality="high";
        const data=ctx.createImageData(n,n);
        for(const [i,url] of sheets.entries()){
          const image=new Image();image.src=url;await image.decode();
          const [x,y,w]=i?[1032,1032,1008]:[0,2048,2048];
          ctx.drawImage(image,x,y,w,w,0,0,n,n);
          const pixels=ctx.getImageData(0,0,n,n).data;
          for(let k=0;k<pixels.length;k+=4){
            data.data[k+i]=pixels[k+1];data.data[k+3]=255;
          }
        }
        ctx.putImageData(data,0,0);
        return canvas.toDataURL("image/webp",.98);
      },sheets);
      if(!water.startsWith("data:image/webp"))throw Error("Wake mask packing failed");
      fs.writeFileSync(dir+"wake.webp",Buffer.from(water.split(",")[1],"base64"));
      await page.close();
      if(process.argv[4]==="wake")return;
    }
    const newArt=["tidewatch","smugglers","standard"];
    const jobs={quarry:["flagstones","ashlar","cliff","moss"],dockyard:["timber","hull","sea","soil"],
      rigging:["trim"],windward:["foliage"]};
    for(const name of [...newArt,"old-growth","escarpment","headland"])jobs[name]=[name];
    for(const name of ["tide-slate","tide-turf","tropical-trees","ruin-rock","Dense_Moss","Forest_Detail","Mossy_Rock","Forest_Ground",
                       "Black_Sand","Bent_Grass","Emerald_Cove","cut-slate","ruin-cut",
                       "Corsair_Slate","Corsair_Grass","Emerald_Palms","Emerald_Reef","Corsair_Foundry"])
      jobs[name]=[name];
    // Supply a sheet name to rebuild one material without rewriting the rest.
    const only=ship?null:process.argv[3];
    if(only&&!Object.hasOwn(jobs,only))throw Error("Unknown sheet: "+only);
    for(const [name,inputs] of Object.entries(ship?{"night-oak":["night-oak"],mariner:["mariner"],gilt:["gilt"]}:jobs)){
      if(only&&only!==name)continue;
      const p=await browser.newPage();
      for(const [i,input] of inputs.entries()){
        const path=join(sources,input+".png");
        const src="data:image/png;base64,"+fs.readFileSync(fs.existsSync(path)?path:dir+input+".png").toString("base64");
        const {n,rms,url}=await p.evaluate(reconstruct,{src,size:2048,cell:inputs.length>1?i:undefined});
        if(!(rms>0))throw Error("No detail reconstructed for "+input);
        console.log(input,n,2048,rms.toFixed(3));
        if(i===inputs.length-1){
          if(!url.startsWith("data:image/webp"))throw Error("Material bake failed: "+name);
          fs.writeFileSync(dir+name+(newArt.includes(name)?"":"-sr")+".webp",Buffer.from(url.split(",")[1],"base64"));
        }
      }
      await p.close();
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
