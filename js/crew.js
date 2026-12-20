// Source rectangles in the two-row transparent atlas, ending at each belt.
const designs = [
  ["rook",  "#ff385c","#881c39","#ffd569","#ad613b", 30,  8,360,374],
  ["brine", "#549fff","#274478","#ffcc44","#7097cb",428,34,336,346],
  ["wick",  "#38ffa6","#114944","#adffdc","#59ffc5",810, 8,320,372],
  ["pinch", "#ff5929","#9a2919","#ffc359","#f44824",1202,70,344,326],
  ["pearl", "#ff42b0","#891252","#ffcb6e","#ed9967",1604,10,352,372],
  ["dredge","#ffaf35","#854527","#fff29c","#af672c",24,410,344,348],
  ["hex",   "#b26aff","#52208e","#ff94ea","#aa4ac4",430,410,336,356],
  ["gull",  "#effbff","#234783","#ffbd37","#f3efff",810,414,332,350],
  ["reef",  "#acfa41","#216448","#fcdf6d","#89bc50",1196,398,360,364],
  ["mimic", "#ffdb32","#70302a","#ff5486","#a35431",1598,410,366,352],
];

export const crew = Object.fromEntries(designs.map(([key,body,cloth,accent,skin,...frame],index) =>
  [key,{key,name:key[0].toUpperCase()+key.slice(1),body,cloth,accent,skin,frame,index,
    boot:key==="gull"?"#f69923":"#492738",gun:"#343047",gunTrim:accent}]));

export const atlas = new Image();
atlas.src = "img/crew.png";

// Each direction has its own bounds so belts and feet stay anchored through a turn.
function sheet(name,frames){
  const image=new Image();
  image.src="img/crew-"+name+".webp";
  return {image,frames};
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
// Blend only the two adjacent views. A shared transparent layer keeps their
// combined alpha solid even over bright decks and translucent spawn protection.
let layer;
function paintView(c,look,pose,sky,flash){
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
  rims.set(key,mask);return mask;
}
// Anchor every view at the belt. The weapon and hit scan still use the raw aim.
export function pirateBody(c,look,step,breath,flash,time,sky,angle,viewIndex){
  const sector=((viewIndex??Math.round(angle*4/Math.PI))%8+8)%8, first=Math.floor(sector);
  const u=Math.min(1,Math.max(0,(sector-first-.14)/.72));
  const weight=u*u*(3-2*u);
  const residual=angle-(first+weight)*Math.PI/4;
  const hover=look.key==="wick"?3+2*breath:0;
  c.save();c.translate(0,11-hover);c.rotate(step*.055+.085*Math.sin(residual));
  if(look.key==="wick" || look.key==="hex"){
    for(let i=0;i<5;i++){
      const life=(time*.65+i*.2)%1;
      c.fillStyle=look.accent;
      c.beginPath();c.arc(-14*Math.cos(angle)+Math.sin(i*7+time)*4,4-life*29,1.6*(1-life),0,Math.PI*2);c.fill();
    }
  }
  const next=(first+1)%8;
  if(weight===0||weight===1){
    paintView(c,look,weight===0?first:next,sky,flash);
  }else{
    if(!layer){
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=144;
      layer=canvas.getContext("2d");
      layer.setTransform(3.6,0,0,3.6,72,144);
    }
    layer.clearRect(-20,-40,40,40);
    layer.save();layer.globalAlpha=1-weight;
    paintView(layer,look,first,sky,flash);
    layer.globalCompositeOperation="lighter";layer.globalAlpha=weight;
    paintView(layer,look,next,sky,flash);
    layer.restore();
    c.drawImage(layer.canvas,-20,-40,40,40);
  }
  c.restore();
}
