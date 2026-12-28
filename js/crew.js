import {edgeLight} from "./combat-light.js";
const shark=new Image();

import {fleet} from "./fleet.js";
// Source rectangles in the two-row transparent atlas, ending at each belt.
const designs = [
  ["rook",  "#ef3657","#2c1622","#ffd569","#ad613b", 30,  8,360,374],
  ["brine", "#549fff","#274478","#ffcc44","#7097cb",428,34,336,346],
  ["wick",  "#16272a","#091518","#1ff795","#069b60",810, 8,320,372],
  ["pinch", "#ff5929","#9a2919","#ffc359","#f44824",1202,70,344,326],
  ["pearl", "#aabbff","#202653","#f4e3c2","#ffdecf",1604,10,352,372],
  ["dredge","#ffaf35","#854527","#fff29c","#af672c",24,410,344,348],
  ["hex",   "#b26aff","#52208e","#ff94ea","#aa4ac4",430,410,336,356],
  ["gull",  "#effbff","#234783","#ffbd37","#f3efff",810,414,332,350],
  ["reef",  "#acfa41","#216448","#fcdf6d","#89bc50",1196,398,360,364],
  ["mimic", "#ffdb32","#70302a","#ff5486","#a35431",1598,410,366,352],
];

export const crew = Object.fromEntries(designs.map(([key,body,cloth,accent,skin,...frame],index) =>
  [key,{key,name:({wick:"Soulkeeper",brine:"Shiver",dredge:"Bell",rook:"Blackcrown",pearl:"Moon"})[key]||key[0].toUpperCase()+key.slice(1),body,cloth,accent,skin,frame,index,
    boot:key==="gull"?"#f69923":"#492738",gun:"#343047",gunTrim:accent}]));

for(const [key,{accent,name,rim}] of Object.entries(legends)){
  crew[key]={key,name,body:accent,cloth:"#242236",accent,skin:"#d6b69e",boot:"#171923",gun:"#21232a",gunTrim:rim};
}
import {legends} from "./legends.js";
crew.amora={key:"amora",name:"Amora",body:"#e53565",cloth:"#501039",accent:"#ff7aa7",skin:"#e19476",
  boot:"#491739",gun:"#631430",gunTrim:"#ffce80"};
crew.magma={key:"magma",name:"Magma Titan",body:"#db3914",cloth:"#342028",accent:"#ff9627",skin:"#392328",
  boot:"#261421",gun:"#472a20",gunTrim:"#ffa024"};
crew.siren={key:"siren",name:"Siren",body:"#29cfff",cloth:"#10274d",accent:"#49ffe9",skin:"#ca8866",
  boot:"#231932",gun:"#141c38",gunTrim:"#ffc472"};
crew.king={key:"king",name:"Dreadbeard",body:"#343441",cloth:"#201c28",skin:"#bd8865",
  accent:"#fa395f",boot:"#211e2c",gun:"#19111e",gunTrim:"#777de4"};
crew.corsair={key:"corsair",name:"Midnight Corsair",body:"#61e7ff",cloth:"#262042",skin:"#e5b699",
  accent:"#e9ba62",boot:"#302647",gun:"#633aaf",gunTrim:"#ffa84b"};
crew.rogue={key:"rogue",name:"Phantom",body:"#8c63d8",cloth:"#1a1539",skin:"#ad826a",
  accent:"#49ffe4",boot:"#171228",gun:"#472088",gunTrim:"#69fce2"};
crew.ember={key:"ember",name:"Inferna",body:"#ff7134",cloth:"#242034",skin:"#e0440a",
  accent:"#ffc051",boot:"#421f19",gun:"#ed3c07",gunTrim:"#ffc051"};
crew.rift={key:"rift",name:"Bloodfang",body:"#ff9027",cloth:"#211919",skin:"#ac6e47",
  accent:"#ffcf64",boot:"#291f1d",gun:"#46322b",gunTrim:"#ff6721"};
crew.riptide={key:"riptide",name:"Riptide",body:"#4edefb",cloth:"#223456",skin:"#7288c8",
  accent:"#e9ba62",boot:"#452c36",gun:"#244563",gunTrim:"#69ffff"};

export const stormAtlas=new Image();

fleet.forEach(([name,gun,spell,hex,form,effect,cd,profile],i)=>{
  const key=name.toLowerCase(),body="#"+hex;
  const cloth="#"+hex.match(/../g).map(v=>Math.round(parseInt(v,16)*.42).toString(16).padStart(2,"0")).join("");
  crew[key]={key,name,body,cloth,accent:"#ffcd74",skin:"#ca854c",boot:"#482933",
    gun:"#272432",gunTrim:body,fleet:50+i,form,effect,profile,frame:[i%2*624,Math.floor(i/2)*624,624,624]};
});

// The front and all seven rotated poses share a belt anchor.
for(const [row,key] of ["jarl","jet","astra","echo","brine","dredge"].entries())
  crew[key].row=row;
Object.assign(crew.brine,{cloth:"#172c53",body:"#88ccff",accent:"#ffcf77",skin:"#bf8360"});
Object.assign(crew.jarl,{name:"Tempest",body:"#45b9ff",cloth:"#07142e",accent:"#b0c9df",skin:"#ca8b78",floating:true});
Object.assign(crew.jet,{body:"#aeed29",cloth:"#313226",skin:"#91ba25"});
Object.assign(crew.astra,{name:"Shellwind",body:"#45e0ca",cloth:"#182e55",skin:"#75a647"});
Object.assign(crew.echo,{name:"Sable",body:"#cd5898",cloth:"#451c59",skin:"#392d40",boot:"#221927"});
Object.assign(crew.dredge,{body:"#46e2d5",cloth:"#4b332e",skin:"#aa713d",boot:"#774825"});

export const atlas = new Image();


// Each direction has its own bounds so belts and feet stay anchored through a turn.
function sheet(name,frames){
  const image=new Image();
  return {image,frames,name};
}
export const front=sheet("front",[
  [20,0,366,388],[406,0,376,388],[804,0,376,388],[1190,51,400,343],[1604,0,379,391],
  [10,407,386,366],[413,398,370,374],[800,396,380,377],[1190,396,398,378],[1618,394,360,382]
]);
const back=sheet("back",[
  [37,0,352,393],[425,12,354,380],[825,2,350,388],[1187,56,381,336],[1626,4,326,390],
  [27,404,370,364],[411,401,371,367],[800,416,376,356],[1194,399,367,372],[1597,398,368,372]
]);
const away=sheet("turn",[
  [27,0,352,387],[409,20,358,368],[782,0,373,387],[1182,40,393,347],[1590,10,380,379],
  [7,398,378,370],[410,396,358,379],[791,402,378,371],[1182,394,393,380],[1588,392,389,378]
]);
const side=sheet("side",[
  [24,0,357,390],[412,22,374,369],[795,2,365,389],[1196,51,332,340],[1584,3,382,389],
  [16,402,361,371],[414,396,367,375],[794,406,391,365],[1188,396,392,379],[1598,395,368,378]
]);
const views=[side,null,front,null,side,away,back,away];
function paintView(c,look,pose,sky,flash){
  const source=views[pose];
  if(source&&!source.image.src)source.image.src="img/crew-"+source.name+".webp";
  if(!atlas.src)atlas.src="img/crew.png";
  const view=views[pose]?.image.naturalWidth?views[pose]:null;
  const image=view?.image??atlas,frame=view?.frames[look.index]??look.frame;
  const [x,y,w,h]=frame,scale=39/Math.max(w,h);
  const dw=w*scale,dh=h*scale;
  c.save();
  if(pose>=3&&pose<=5)c.scale(-1,1);
  if(!image.naturalWidth){
    c.fillStyle=look.body;
    c.beginPath();c.arc(0,-12,16,0,Math.PI*2);c.fill();
    c.restore();return;
  }
  c.drawImage(image,x,y,w,h,-dw/2,-dh,dw,dh);
  if(sky){
    c.save();c.globalCompositeOperation="screen";
    const alpha=c.globalAlpha*sky.strength*(.41+.17*sky.pulse+.35*sky.flash);
    for(const [phase,strength] of [[sky.a,1-sky.k],[sky.b,sky.k]]){
      if(!strength)continue;
      c.globalAlpha=alpha*strength;
      c.drawImage(rim(look,phase.light,view?pose:-1,image,frame),-dw/2,-dh,dw,dh);
    }
    c.restore();
  }
  if(flash>0){
    c.globalCompositeOperation="lighter";
    c.globalAlpha*=Math.min(.85,flash);
    c.drawImage(image,x,y,w,h,-dw/2,-dh,dw,dh);
  }
  c.restore();
}

// Rim masks are shared across players, keyed by outfit, pose and phase.
const rims=new Map();
function rim(look,color,view,image,frame){
  const key=look.key+view+color;
  if(rims.has(key))return rims.get(key);
  const mask=document.createElement("canvas");
  mask.width=mask.height=96;
  const c=mask.getContext("2d");
  c.drawImage(image,...frame,0,0,96,96);
  c.globalCompositeOperation="source-in";
  const light=c.createLinearGradient(10,0,68,85);
  light.addColorStop(0,color);light.addColorStop(.45,color+"00");light.addColorStop(1,color+"77");
  c.fillStyle=light;c.fillRect(0,0,96,96);
  if(rims.size>=256)rims.delete(rims.keys().next().value);
  rims.set(key,mask);return mask;
}
// Each turn strip contains 16 columns of 8 frames, anchored at the belt.
// Load asynchronously instead of computing motion fields on the render thread.
// Keep the original network and save keys across crew changes.
crew.tick.row=6;
Object.assign(crew.tick,{cloth:"#116660",skin:"#df7d29"});
const outfits={rook:"blackcrown",pearl:"moon",brine:"shiver",astra:"shellwind",tick:"tick",jarl:"storm",echo:"sable",dredge:"bell"};
const N=128,steps=8, strips=new Map();
for(const key of ["jarl","jet","astra","echo","brine","rook","wick","dredge","hex","pearl","tick"]){
  const image=new Image();
  image.decoding="async";
  strips.set(key,image);
}

export const portraitSources=[shark,front.image,atlas,stormAtlas,...strips.values()];

export function pirateBody(c,look,step,breath,flash,time,sky,angle,viewIndex){
  const sector=((viewIndex??angle*4/Math.PI)%8+8)%8;
  const strip=strips.get(look.key);
  if(strip&&!strip.src)strip.src="img/turns/"+(outfits[look.key]??look.key)+".webp";
  if(look.key==="riptide"&&!shark.src)shark.src="img/turns/riptide.png";
  if(!outfits[look.key]&&look.row!=null&&!stormAtlas.src)stormAtlas.src="img/refit.webp";
  const baked=strip?.naturalWidth>0;
  const size=baked?strip.naturalHeight/steps:N;
  const count=baked?strip.naturalWidth/size*steps:8*steps;
  // Optical-flow frames spanning the face/back seam warp hats and eyes.
  // Keep the clean keys across those seams, preserving motion elsewhere.
  let index=Math.round(sector*count/8)%count;
  if(["rook","pearl","tick"].includes(look.key)){
    const col=Math.floor(index/steps);
    if([3,4,5,10,11,12].includes(col))index=Math.round(index/steps)*steps;
  }
  const hover=(look.key==="wick"||look.floating)?3+2*breath:0;
  c.save();c.translate(Math.cos(angle)*1.3,11-hover+Math.sin(angle)*.85);
  c.rotate(step*.055+.055*Math.cos(angle));
  if(look.key==="riptide"){
    const pose=Math.round(sector)%8;
    const frame=[2,1,0,1,2,5,4,3][pose];
    if(pose===3||pose===4)c.scale(-1,1);
    if(shark.naturalWidth){
      const size=shark.naturalWidth/3;
      const rect=[frame%3*size,Math.floor(frame/3)*size,size,size];
      c.translate((sector-Math.round(sector))*Math.sin(angle)*-2,0);
      c.drawImage(shark,...rect,-20,-40,40,40);
      edgeLight(c,shark,rect,sky?.edge,pose===3||pose===4);
      if(flash||sky){
        c.globalCompositeOperation="screen";
        c.globalAlpha*=Math.min(.86,flash+(sky?.strength||0)*.42);
        c.drawImage(rim(look,flash?"#fff1c9":sky.a.light,frame,shark,rect),-20,-40,40,40);
      }
    }
    c.restore();return;
  }
  const sheet=baked?strip:!outfits[look.key]&&look.row!=null&&stormAtlas.naturalWidth?stormAtlas:null;
  if(!sheet&&look.row!=null){
    c.fillStyle=look.body;c.beginPath();c.arc(0,-16,15,0,Math.PI*2);c.fill();
  }else if(!sheet)paintView(c,look,Math.round(sector)%8,sky,flash);
  else{
    const frame=baked?[Math.floor(index/steps)*size,(index%steps)*size,size,size]:
      [Math.round(sector)%8*N,look.row*N,N,N];
    c.drawImage(sheet,...frame,-20,-40,40,40);
    edgeLight(c,sheet,frame,sky?.edge);
    if(sky||flash){
      c.globalCompositeOperation="screen";
      c.globalAlpha*=Math.min(.86,flash+(sky?.strength||0)*.42);
      const color=flash?"#fff1c9":sky.k<.5?sky.a.light:sky.b.light;
      c.drawImage(rim(look,color,(baked?"turn":"pose")+index,sheet,frame),-20,-40,40,40);
    }
  }
  c.restore();
}
