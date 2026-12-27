// Offline packaging of painted materials and transparent scenery. Provide a directory
// of named PNG originals and playwright-core on NODE_PATH. No DCC runtime.
// node tools/pack_coast.mjs path/to/originals [--groves]
import {createRequire} from "node:module";
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const groves=process.argv.includes("--groves");
const names=groves?["old-growth","escarpment","headland","spire-cedars"]:["flagstones","ashlar","cliff","moss","timber","hull","sea","soil","trim","foliage"];
const browser=await chromium.launch({channel:"chrome",headless:true});
try{
  const page=await browser.newPage();
  page.on("console",m=>console.log(m.text()));
  const files=names.map(name=>"data:image/png;base64,"+readFileSync(join(process.argv[2],name+".png")).toString("base64"));
  const atlas=await page.evaluate(pack,{files,cutouts:groves?names:null});
  for(const [name,url] of Object.entries(atlas)){
    const bytes=Buffer.from(url.split(",")[1],"base64");
    writeFileSync("img/harbor/"+name,bytes);
    console.log(name,bytes.length);
  }
}finally{await browser.close()}

async function pack({files,cutouts}){
  const sources=await Promise.all(files.map(async url=>{
    const i=new Image();i.src=url;await i.decode();
    console.log(i.width+" × "+i.height);
    return i;
  }));
  function canvas(n){
    const sheet=document.createElement("canvas");
    sheet.width=sheet.height=n;
    const c=sheet.getContext("2d",{willReadFrequently:true});
    c.imageSmoothingQuality="high";
    return c;
  }
  if(cutouts){
    return Object.fromEntries(sources.map((image,i)=>{
      const sheet=document.createElement("canvas"),ctx=sheet.getContext("2d");
      sheet.width=image.width;
      sheet.height=image.height;
      ctx.drawImage(image,0,0);
      if(ctx.getImageData(0,0,1,1).data[3])throw Error(cutouts[i]+" needs real transparency");
      return [cutouts[i]+".webp",ctx.canvas.toDataURL("image/webp",.98)];
    }));
  }
  const albedo=[canvas(2048),canvas(2048)],trimSheet=canvas(1024);
  const channel=canvas(512),large=canvas(1024);
  // Only reconcile overlapping edge strips. Preserve the hand-painted
  // brushwork at the centre, including the actual gaps between boards.
  function join(a,n,width){
    for(const step of [4,4*n]){
      const across=step===4?4*n:4;
      for(let j=0;j<n;j++)for(let d=0;d<width;d++){
        const w=.25+.25*Math.cos(Math.PI*d/width);
        for(let c=0;c<4;c++){
          const i=j*across+step*d+c,k=j*across+step*(n-d-1)+c;
          const delta=(a[k]-a[i])*w;
          a[i]+=delta;a[k]-=delta;
        }
      }
    }
  }
  function tile(sheet,cell,pixels,n){
    const w=sheet.canvas.width/n;
    sheet.putImageData(pixels,n*(cell%w),n*Math.floor(cell/w));
  }
  for(let id=0;id<12;id++){
    const src=sources[Math.min(id,8)],trim=id>=8;
    const ctx=trim?channel:large,n=ctx.canvas.width;
    if(trim){
      const size=src.width/2;
      ctx.drawImage(src,(id%2)*size+5,Math.floor((id-8)/2)*size+5,size-10,size-10,0,0,n,n);
    }else ctx.drawImage(src,0,0,n,n);
    const rgb=ctx.getImageData(0,0,n,n);
    join(rgb.data,n,id===4?10:n/32);
    if(trim)tile(trimSheet,id-8,rgb,n);
    else tile(albedo[id>>2],id%4,rgb,n);
  }
  const green=canvas(sources[9].width);
  green.drawImage(sources[9],0,0);
  if(green.getImageData(0,0,1,1).data[3])throw Error("Foliage needs real transparency");
  return {
    "quarry.webp":albedo[0].canvas.toDataURL("image/webp",.96),
    "dockyard.webp":albedo[1].canvas.toDataURL("image/webp",.96),
    "rigging.webp":trimSheet.canvas.toDataURL("image/webp",.96),
    "windward.webp":green.canvas.toDataURL("image/webp",.97)
  };
}
