import {fleet} from "./fleet.js";
import {motionFields} from "./motion-fields.js";
// Source rectangles in the two-row transparent atlas, ending at each belt.
const designs = [
  ["rook",  "#ff385c","#881c39","#ffd569","#ad613b", 30,  8,360,374],
  ["brine", "#549fff","#274478","#ffcc44","#7097cb",428,34,336,346],
  ["wick",  "#ff8c35","#77341e","#ffdb76","#59ffc5",810, 8,320,372],
  ["pinch", "#ff5929","#9a2919","#ffc359","#f44824",1202,70,344,326],
  ["pearl", "#ff42b0","#891252","#ffcb6e","#ed9967",1604,10,352,372],
  ["dredge","#ffaf35","#854527","#fff29c","#af672c",24,410,344,348],
  ["hex",   "#b26aff","#52208e","#ff94ea","#aa4ac4",430,410,336,356],
  ["gull",  "#effbff","#234783","#ffbd37","#f3efff",810,414,332,350],
  ["reef",  "#acfa41","#216448","#fcdf6d","#89bc50",1196,398,360,364],
  ["mimic", "#ffdb32","#70302a","#ff5486","#a35431",1598,410,366,352],
];

export const crew = Object.fromEntries(designs.map(([key,body,cloth,accent,skin,...frame],index) =>
  [key,{key,name:({brine:"Rime",dredge:"Fuse"})[key]||key[0].toUpperCase()+key.slice(1),body,cloth,accent,skin,frame,index,
    boot:key==="gull"?"#f69923":"#492738",gun:"#343047",gunTrim:accent}]));

export const stormAtlas=new Image();
stormAtlas.src="img/storm.png";
export const fleetAtlas=new Image();
fleetAtlas.src="img/fleet.webp";
fleet.forEach(([name,gun,spell,hex,form,effect,cd,profile],i)=>{
  const key=name.toLowerCase(),body="#"+hex;
  const cloth="#"+hex.match(/../g).map(v=>Math.round(parseInt(v,16)*.42).toString(16).padStart(2,"0")).join("");
  crew[key]={key,name,body,cloth,accent:"#ffcd74",skin:"#ca854c",boot:"#482933",
    gun:"#272432",gunTrim:body,fleet:i,form,effect,profile,frame:i>=50?[(i%2)*624,i>=52?624:0,624,624]:[i%10*192,Math.floor(i/10)*170,192,170]};
});

// Rime shares Pearl's eight-direction rig with a separate ice palette.
Object.assign(crew.brine,{index:crew.pearl.index,frame:crew.pearl.frame,cloth:"#173d77",body:"#6edfff",accent:"#b8ffff"});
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
  if(look.key==="brine")c.filter="hue-rotate(-128deg) saturate(.86) brightness(1.28)";
  c.drawImage(image,x,y,w,h,-dw/2,-dh,dw,dh);
  if(look.key==="brine"){
    c.filter="none";
    for(let i=-2;i<=2;i++){
      const u=i*3.1,v=-dh*.81+Math.abs(i)*.45;
      c.beginPath();c.moveTo(u-2,v);c.lineTo(u,v-8+Math.abs(i)*1.6);c.lineTo(u+2,v);
      c.fillStyle=i%2?"#74eaff":"#e4fffc";c.fill();
    }
  }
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
// Warp the closest key pose along its local optical flow. Each pixel has a
// single source, even at the 7/0 seam. Only the baked 64 frames are drawn.
const strips=new Map(),N=128,steps=8;
function turns(look){
  if(strips.has(look.key))return strips.get(look.key);
  const rig=look.key==="brine"?"pearl":look.key;
  if(!motionFields[rig]||![atlas,front.image,side.image,away.image,back.image].every(im=>im.naturalWidth))return;
  const field=Int8Array.from(atob(motionFields[rig]),v=>v.charCodeAt(0));
  const canvas=document.createElement("canvas");
  canvas.width=8*N;canvas.height=steps*N;
  const c=canvas.getContext("2d",{willReadFrequently:true});
  const out=c.createImageData(N,N);
  for(let i=0;i<8;i++){
    c.setTransform(N/40,0,0,N/40,(i+.5)*N,N);
    paintView(c,look,i,null,0);
    const src=c.getImageData(i*N,0,N,N).data;
    c.resetTransform();
    for(const dir of [1,-1]){
      const offset=1600*i+(dir<0?800:0);
      const flow=new Float32Array(N*N*2);
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        const u=Math.min(18.999,Math.max(0,(x+.5)*20/N-.5));
        const v=Math.min(18.999,Math.max(0,(y+.5)*20/N-.5));
        const a=u%1,b=v%1;
        for(let d=0;d<2;d++){
          const j=offset+2*(Math.floor(u)+20*Math.floor(v))+d;
          flow[2*(y*N+x)+d]=((field[j]*(1-a)+field[j+2]*a)*(1-b)
            +(field[j+40]*(1-a)+field[j+42]*a)*b)*N/320;
        }
      }
      for(let j=1;j<=(dir===1?4:3);j++){
        const weight=j/steps;
        out.data.fill(0);
        const dst=new Uint32Array(out.data.buffer),pixels=new Uint32Array(src.buffer);
        for(let k=0;k<N*N;k++){
          const x=k%N,y=k/N|0;
          let u=x,v=y;
          for(let iter=0;iter<2;iter++){
            const l=2*(v*N+u);
            u=Math.round(x-flow[l]*weight);v=Math.round(y-flow[l+1]*weight);
            if(u<0||u>=N||v<0||v>=N)break;
          }
          if(u>=0&&u<N&&v>=0&&v<N)dst[k]=pixels[v*N+u];
        }
        c.putImageData(out,(dir===1?i:(i+7)%8)*N,(dir===1?j:steps-j)*N);
      }
    }
  }
  strips.set(look.key,canvas);
  return canvas;
}

export function pirateBody(c,look,step,breath,flash,time,sky,angle,viewIndex){
  const sector=((viewIndex??angle*4/Math.PI)%8+8)%8;
  const index=Math.round(sector*steps)%(8*steps);
  const hover=look.key==="wick"?3+2*breath:0;
  c.save();c.translate(Math.cos(angle)*1.3,11-hover+Math.sin(angle)*.85);
  c.rotate(step*.055+.055*Math.cos(angle));
  if(look.fleet!=null){
    const yaw=Math.cos(angle),away=Math.max(0,Math.min(1,-Math.sin(angle)*2+.12));
    c.translate(yaw*2,0);
    c.scale(1-.17*yaw*yaw,1);
    const art=look.fleet>=50?stormAtlas:fleetAtlas;
    if(art.naturalWidth)c.drawImage(art,...look.frame,-21,-36,42,37);
    // Raise the embroidered collar across the face as the pirate turns away.
    if(away){
      c.save();c.globalAlpha*=away;
      c.translate(-yaw*6,0);
      const silk=c.createLinearGradient(-17,0,17,0);
      silk.addColorStop(0,look.cloth);silk.addColorStop(.38,look.body);silk.addColorStop(.85,look.cloth);
      c.fillStyle=silk;c.strokeStyle="#251926";c.lineWidth=1.3;
      c.beginPath();c.moveTo(-17,0);c.bezierCurveTo(-21,-37,21,-37,17,0);
      c.quadraticCurveTo(0,5+breath,-17,0);c.fill();c.stroke();
      c.strokeStyle=look.accent;c.beginPath();c.moveTo(-15,-14);c.quadraticCurveTo(0,-5,15,-14);c.stroke();
      // Double piping, stitched pleats and a class badge.
      c.lineWidth=.75;c.beginPath();c.moveTo(-14,-16);c.quadraticCurveTo(0,-7,14,-16);c.stroke();
      for(const d of [-1,1]){
        c.strokeStyle="#100a2680";c.lineWidth=2;
        c.beginPath();c.moveTo(d*5,-8);c.lineTo(d*9,0);c.stroke();
        c.strokeStyle="#ffffff55";c.lineWidth=.7;c.stroke();
      }
      c.fillStyle=look.accent;c.translate(0,-9);c.rotate(Math.PI/4);c.fillRect(-3,-3,6,6);c.fillStyle=look.cloth;c.fillRect(-2,-2,4,4);c.restore();
    }
    c.restore();return;
  }
  const sheet=turns(look);
  if(!sheet)paintView(c,look,Math.round(sector)%8,sky,flash);
  else{
    const frame=[Math.floor(index/steps)*N,(index%steps)*N,N,N];
    c.drawImage(sheet,...frame,-20,-40,40,40);
    if(sky||flash){
      c.globalCompositeOperation="screen";
      c.globalAlpha*=Math.min(.86,flash+(sky?.strength||0)*.42);
      const color=flash?"#fff1c9":sky.k<.5?sky.a.light:sky.b.light;
      c.drawImage(rim(look,color,"turn"+index,sheet,frame),-20,-40,40,40);
    }
  }
  c.restore();
}
