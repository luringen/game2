import {loadTidebound} from "./tidebound.js";
// Fallback crew atlases from tools/harbor_crew.py. Each four-row block is one view.
const edges=Array.from({length:13},(_,i)=>i*192);
const crewGrid=[edges,edges];
export const forestSheets=["Dense_Moss","Mossy_Rock","Forest_Detail"];
// Atlas order is also the material order on the GPU. Keep small trim last.
export const coastCells={
  quarry:["flags","slate","cliff","moss"],dockyard:["oak","tar","sea","loam"],
  Corsair_Slate:["wall"],Corsair_Grass:["turf"],
  Black_Sand:["sand"],"tide-turf":["grass"],rigging:["brass","hemp","cloth","foam"]
};
const coastSheets=Object.keys(coastCells);
const terrainSheets=["Forest_Ground","tide-slate",...forestSheets];
const srSheets=new Set([...coastSheets,...terrainSheets,"tropical-trees","escarpment","headland","windward","Emerald_Cove","Emerald_Palms","Emerald_Reef","Corsair_Foundry"]);
const paintedSheets=[...coastSheets,"headland","escarpment",
  "windward","ruin-garden","greenwake","tidewatch","smugglers","standard","Emerald_Cove","Emerald_Palms","Emerald_Reef","Corsair_Foundry"];
const sheets={
  ...Object.fromEntries(paintedSheets.map(name=>[name,null])),
  grove:null,"tropical-trees":null,"emerald-rune":null,
  moongrove:null,...Object.fromEntries(terrainSheets.map(name=>[name,null])),
  "cursed-isle":null,"isle-crags":null,"isle-moss":null,
  swabbie:crewGrid,gunner:crewGrid,
  forest:null,
  "watch-vault":[Array.from({length:7},(_,i)=>i*384),Array.from({length:5},(_,i)=>i*384)],
  corsairs:[[0,418,836,1254],[0,363,744,1254]],
  earth:null,
  salvage:null,
};
const quarters=n=>Array.from({length:4},(_,i)=>[n*(i%2),n*(i>>1),n,n]);
const enlarged=boxes=>boxes.map(box=>box.map(x=>Math.round(x*2048/1254)));
const pieces={
  tidewatch:enlarged([[0,15,638,566],[665,0,575,633],[113,610,397,640],[636,638,591,604]]),
  smugglers:enlarged([[6,0,615,572],[623,20,613,500],[6,605,753,626],[763,525,459,718]]),
  standard:[],"emerald-rune":[],
  quarry:quarters(2048),dockyard:quarters(2048),
  Corsair_Slate:[],Corsair_Grass:[],Emerald_Palms:quarters(1024),
  Corsair_Foundry:enlarged([[10,166,604,293],[696,15,488,570],[133,640,361,572],[791,628,278,601]]),
  Emerald_Reef:enlarged([[6,75,614,530],[634,10,612,619],[8,640,609,609],[629,701,620,527]]),
  Black_Sand:[],"tide-turf":[],
  Emerald_Cove:enlarged([[12,70,609,482],[625,28,615,579],[12,707,609,472],[784,627,316,578]]),
  rigging:quarters(1024).map(([x,y])=>[x+8,y+8,1008,1008]),
  // Original 1254-square transparent artwork. Tight crops keep roots planted.
  "tropical-trees":enlarged([[104,4,490,594],[650,4,590,594],[41,635,579,594],[674,635,514,594]]),
  headland:enlarged([[12,106,595,463],[628,170,608,381],[32,695,577,468],[675,813,509,317]]),
  escarpment:enlarged([[30,166,581,316],[636,76,588,444],[39,658,538,526],[634,651,592,528]]),
  windward:enlarged([[0,178,628,270],[633,151,621,305],[1,699,625,454],[630,698,623,456]]),
  "ruin-garden":[[48,33,530,561],[654,29,561,574],[46,665,533,548],[660,739,558,445]],
  // Transparent gutters are irregular. Keep all the roots and leaf tips
  // inside their own layer when generating the GPU mip chain.
  greenwake:[
    [0,0,419,437],[423,0,391,452],[823,0,431,451],
    [4,501,405,325],[410,486,434,353],[845,501,407,315],
    [6,903,394,300],[425,902,389,293],[837,886,416,314]
  ],
  moongrove:[
    [0,0,417,382],[419,0,417,382],[837,0,417,390],
    [6,400,410,424],[419,384,403,455],[830,426,416,384],
    [0,842,408,406],[416,875,418,342],[881,814,322,435]
  ],
  ...Object.fromEntries(terrainSheets.map(name=>[name,[]])),
  "cursed-isle":[
    [0,0,418,416],[430,19,413,387],[860,0,394,419],
    [17,420,377,405],[422,472,414,326],[850,428,400,397],
    [0,837,413,411],[419,874,417,341],[850,836,381,418]
  ],
  "isle-crags":[
    [8,0,481,509],[520,0,473,510],[1024,0,512,510],
    [8,514,475,507],[487,515,509,505],[1001,514,534,508]
  ],
  "isle-moss":[[0,0,1254,1254]],
  earth:[[0,0,1254,1254]],
  salvage:[
    [20,1,374,408],[422,15,409,392],[876,0,369,412],
    [1,423,405,365],[415,417,414,376],[845,420,409,367],
    [10,792,400,456],[420,806,391,414],[828,811,426,416]
  ],
  grove:[
  [8,0,391,409],[411,0,434,417],[853,0,401,410],
  [0,422,411,392],[435,443,377,345],[847,418,407,400],
  [15,817,376,433],[404,826,426,407],[842,845,412,385]
],forest:[
  [5,3,402,387],[418,25,412,355],[845,33,409,343],
  [0,413,411,359],[417,397,407,393],[878,384,359,410],
  [15,788,390,458],[408,875,419,286],[837,873,414,278]
]};
const atlas={};
// Send only the cells used by the static forest and foliage to the worker.
// The original sprite sheets stay available for the chart and fallback.
export async function groundImages(plants){
  await loadScenery();
  if(!ready)throw Error("Campaign atlas unavailable");
  const cells={...Object.fromEntries(coastSheets.map(name=>[name,coastCells[name].map((_,i)=>i)])),
    "isle-moss":[0],...Object.fromEntries(terrainSheets.map(name=>[name,[0]])),"watch-vault":[0],
    "cursed-isle":[4,5],salvage:[0,6]};
  for(const [sheet,id] of plants){
    const ids=cells[sheet]??=[];
    if(!ids.includes(id))ids.push(id);
  }
  return Promise.all(Object.entries(cells).flatMap(([sheet,ids])=>ids.map(async id=>
    [sheet,id,await createImageBitmap(...atlas[sheet][id])])));
}
export function plantPixels(plants,{size,pages,rects}){
  const tile=typeof document==="undefined"?new OffscreenCanvas(1,1):document.createElement("canvas");
  const stride=4*size*size;
  const rgba=new Uint8Array(stride*pages);
  tile.width=tile.height=size;
  const pen=tile.getContext("2d",{willReadFrequently:true});
  pen.imageSmoothingQuality="high";
  for(let page=0;page<pages;page++){
    pen.clearRect(0,0,tile.width,tile.height);
    plants.forEach(([sheet,id],i)=>{
      const [u,v,w,layer]=rects[i];
      if(layer===page)paint(pen,sheet,id,(u+w*.5)*size,(v+w)*size,w*size,w*size);
    });
    const pixels=pen.getImageData(0,0,size,size).data;
    // Remove the pale matte between leaflets once, before filtering the
    // cutouts into mip levels. Retain the yellow highlights on the leaves.
    plants.forEach(([sheet],i)=>{
      const [u,v,w,layer]=rects[i];
      if(layer!==page||sheet!=="Emerald_Palms")return;
      for(let y=v*size;y<(v+w)*size;y++)for(let x=u*size;x<(u+w)*size;x++){
        const k=(y*size+x)*4;
        const blue=pixels[k+2],yellow=Math.max(pixels[k],pixels[k+1])-blue;
        const matte=Math.min(1,Math.max(0,(blue-92-.24*yellow)/41));
        pixels[k+3]*=1-matte;
      }
    });
    rgba.set(pixels,page*stride);
  }
  return rgba;
}
export function useGroundImages(images){
  for(const [sheet,id,image] of images){
    (atlas[sheet]??=[])[id]=[image,0,0,image.width,image.height];
  }
  ready=true;
}
const shadows=new Map();
let pending,ready=false;

// Recolor only the violet pigment of the existing flag. The skull, hemp
// and timber are warmer than the fabric and retain their original shading.
function watchFlag([red,green,blue]){
  const flag=document.createElement("canvas");
  const source=atlas.forest[6];
  flag.width=source[3];flag.height=source[4];
  const c=flag.getContext("2d");
  c.drawImage(...source,0,0,flag.width,flag.height);
  const pixels=c.getImageData(0,0,flag.width,flag.height),data=pixels.data;
  for(let i=0;i<data.length;i+=4){
    const base=data[i+1],pigment=data[i+2]-base;
    if(pigment<=0)continue;
    const mix=Math.min(1,pigment/16);
    data[i]+=(base+red*pigment-data[i])*mix;
    data[i+1]+=green*pigment*mix;
    data[i+2]+=(blue-1)*pigment*mix;
  }
  c.putImageData(pixels,0,0);
  // Twin gilt threads sewn into the upper hem, between the lashings.
  c.globalCompositeOperation="source-atop";
  c.strokeStyle="#f6bd6ba6";c.lineWidth=1.6;
  for(const y of [86,91]){
    c.beginPath();c.moveTo(81,y);c.quadraticCurveTo(194,y+40,310,y);c.stroke();
  }
  return [flag,0,0,flag.width,flag.height];
}

// Keep both posts and the crossbar fixed. Stitch the moving fabric at
// integer atlas coordinates to avoid slivers on a subpixel camera pan.
let cloth;
export function watchBanner(c,{chest:[x,y],side,index},t){
  if(!ready)return;
  const [flag,,,w,h]=atlas.flags[index];
  if(!cloth){
    const sheet=document.createElement("canvas");
    sheet.width=w;sheet.height=h;
    cloth=sheet.getContext("2d");
  }
  cloth.clearRect(0,0,w,h);
  cloth.drawImage(flag,0,0,w,98,0,0,w,98);
  for(let i=0;i<w;i+=6){
    const u=Math.min(1,Math.max(0,(i-83)/224));
    const wave=8*Math.sin(t*2.35+9*u+index)+3*Math.sin(t*3.1+14*u);
    cloth.drawImage(flag,i,98,6,h-98,i,98,6,h-98+wave*Math.sin(Math.PI*u));
  }
  c.save();
  c.translate(x+side*35,y-30);c.transform(side,-.15,0,1,0,0);
  c.drawImage(cloth.canvas,-23,-39,46,39);c.restore();
}

async function loadSheet([name,grid]){
    const image=new Image();
    const webp=grid===crewGrid||name.startsWith("watch-")||paintedSheets.includes(name);
    image.src="img/harbor/"+name+(srSheets.has(name)?"-sr.webp":webp?".webp":".png");
    await image.decode();
    const sprites=atlas[name]=[];
    if(!grid){
      if(!pieces[name].length)sprites.push([image,0,0,image.width,image.height]);
      for(const rect of pieces[name])sprites.push([image,...rect]);
      return;
    }
    const [cols,rows]=grid;
    for(let j=1;j<rows.length;j++)for(let i=1;i<cols.length;i++){
      sprites.push([image,cols[i-1]+1,rows[j-1]+1,cols[i]-cols[i-1]-2,rows[j]-rows[j-1]-2]);
    }
}
// Build one small mip per painted prop. Blend the broad pigment shapes
// back through the original alpha so fine leaf silhouettes stay crisp.
function wash(sheet,ids){
  for(const id of ids){
    const cell=atlas[sheet][id],w=cell[3],h=cell[4];
    const tile=document.createElement("canvas"),mip=document.createElement("canvas");
    tile.width=w;tile.height=h;
    mip.width=Math.ceil(w/8);mip.height=Math.ceil(h/8);
    const pen=tile.getContext("2d"),broad=mip.getContext("2d");
    broad.imageSmoothingQuality="high";
    broad.drawImage(...cell,0,0,mip.width,mip.height);
    pen.drawImage(...cell,0,0,w,h);
    pen.globalCompositeOperation="source-atop";pen.globalAlpha=.37;
    pen.drawImage(mip,0,0,w,h);
    atlas[sheet][id]=[tile,0,0,w,h];
  }
}
let decoded=0,total=1;
export const sceneryProgress=()=>ready?1:decoded/total;
export function loadScenery(){
  if(pending)return pending;
  const entries=Object.entries(sheets);
  const scenery=entries.filter(([,grid])=>grid!==crewGrid);
  decoded=0;total=scenery.length+1;
  const fallback=()=>Promise.all(entries.filter(([,grid])=>grid===crewGrid).map(loadSheet));
  return pending??=Promise.all([
    ...scenery.map(async entry=>{await loadSheet(entry);decoded++}),
    loadTidebound(fallback).then(ok=>ok||fallback()).then(()=>{decoded++})
  ]).then(()=>{
    atlas.flags=[[.73,.02,1.18],[0,.86,.54],[1.26,.08,.04],[.04,.42,1.26]].map(watchFlag);
    // Recolour violet blooms on the carved guardian only.
    {
      const source=atlas.moongrove[4];
      const tile=document.createElement("canvas");
      tile.width=source[3];tile.height=source[4];
      const ink=tile.getContext("2d");
      ink.drawImage(...source,0,0,tile.width,tile.height);
      const pixels=ink.getImageData(0,0,tile.width,tile.height),p=pixels.data;
      for(let j=0;j<p.length;j+=4){
        const green=p[j+1],b=p[j+2];
        if(b>green+15&&p[j]>green+2){
          p[j]=green*.82;p[j+1]=(green+b)*.46;p[j+2]=green*.9;
        }
      }
      ink.putImageData(pixels,0,0);
      atlas.moongrove[4]=[tile,0,0,tile.width,tile.height];
    }
    wash("cursed-isle",[3,4,5]);
    wash("isle-crags",[0,1,2,3,4,5]);
    ready=true;
  }).catch(error=>{
    pending=null;console.warn("Harbor artwork unavailable",error);
  });
}
export function packed(){return ready}
export function crewFallbackReady(role){return !!atlas[role]?.length}

export function paint(c,name,n,x,y,w,h,flip=false){
  const cell=atlas[name]?.[n];
  if(!cell)return;
  if(flip){c.save();c.translate(x,y);c.scale(-1,1);x=y=0}
  c.drawImage(...cell,x-w/2,y-h,w,h);
  if(flip)c.restore();
}

// Low resolution silhouettes are enough for the soft part of a cast shadow.
// Cache by source sprite, including for the animated pirate crews.
export function castShadow(c,name,n,x,y,w,h,flip=false,light){
  if(!ready||!atlas[name]?.[n])return;
  const key=name+n;
  let shadow=shadows.get(key);
  if(!shadow){
    shadow=typeof document==="undefined"?new OffscreenCanvas(1,1):document.createElement("canvas");
    const crew=sheets[name]===crewGrid;
    shadow.width=shadow.height=crew?56:224;
    const ctx=shadow.getContext("2d");
    const density=crew?.5:2;
    ctx.scale(density,density);
    ctx.filter=crew?"blur(1px)":"blur(3.6px)";
    ctx.drawImage(...atlas[name][n],8,8,96,96);
    ctx.filter="none";ctx.globalCompositeOperation="source-in";
    ctx.fillStyle="#03081999";ctx.fillRect(0,0,112,112);
    shadows.set(key,shadow);
  }
  c.save();
  if(light){
    c.transform(flip?-1:1,0,.62*light.x,.38*light.y,x,y);
    c.translate(0,h*48/190);
  }else c.transform(flip?-1:1,0,-.32,-.24,x,y-h*.09);
  c.drawImage(shadow,-w*7/12,-h*13/12,w*7/6,h*7/6);c.restore();
}

export function surface(c,id,span){
  if(!ready)return ["#cb9e6d","#586031","#303831","#2e3934"][id];
  const tile=typeof document==="undefined"?new OffscreenCanvas(1,1):document.createElement("canvas");
  const size=768;
  tile.width=tile.height=size*2;
  const ink=tile.getContext("2d");
  const source=atlas[["earth","Forest_Ground","Dense_Moss","tide-slate","isle-moss","Black_Sand","tide-turf"][id]][0];
  if(id===0)ink.filter="contrast(1.03) brightness(1.98) saturate(.26)";
  if(id===1)ink.filter="brightness(1.12) saturate(.88)";
  for(const a of [-1,1])for(const b of [-1,1]){
    ink.setTransform(a,0,0,b,size,size);
    ink.drawImage(...source,0,0,size,size);
  }
  const p=c.createPattern(tile,"repeat");
  p.setTransform(new DOMMatrix().translateSelf(19,15).rotateSelf([17,11,14,0,11,0,9][id]).scaleSelf(span/size));
  return p;
}
