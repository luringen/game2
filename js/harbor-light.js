import {collectLight,finishLights} from "./captain-light.js";
import {RISE} from "./quay-geometry.js";
// All distances in this layer use Campaign chart units. Cache the soft
// scattering field and fog density, animate just their world transforms.
const {sin,cos,PI}=Math;
const clamp=x=>Math.min(1,Math.max(0,x));

// Bound to a confirmed death, not a projectile or the arrival of loot.
// Captains leave a short crimson shaft, crew a smaller fan of gold shards.
export function lastHit(c,age,angle,hero=false){
  if(age<0||age>(hero?.72:.34))return;
  c.save();
  c.globalCompositeOperation="lighter";
  const alpha=c.globalAlpha;
  if(hero){
    const p=clamp((age-.05)/.67);
    const glow=alpha*Math.sin(Math.PI*p)**.68;
    const column=c.createLinearGradient(0,0,0,-330);
    column.addColorStop(0,"#ff3841");column.addColorStop(.42,"#ff537db0");column.addColorStop(1,"#ff548000");
    c.fillStyle=column;
    const width=5+9*(1-p);
    c.transform(1,0,-.055,1,0,0);
    for(let i=0;i<8;i++){
      const w=width*(.32+i*.34);
      c.globalAlpha=glow*.43*Math.exp(-i*.46);
      c.beginPath();c.moveTo(-w*.54,3);c.lineTo(-w*1.6,-330);
      c.lineTo(w*1.6,-330);c.lineTo(w*.54,3);c.closePath();c.fill();
    }
  }
  const u=clamp(age/(hero?.48:.34));
  if(u<1){
    c.globalAlpha=alpha*(1-u)**1.35;
    const r=(hero?124:72)*(.58+u);
    const flash=c.createRadialGradient(0,0,0,0,0,r);
    flash.addColorStop(0,"#fffde8");flash.addColorStop(.25,"#ffc453b5");flash.addColorStop(1,"#ff7b1300");
    c.fillStyle=flash;c.fillRect(-r,-r,r*2,r*2);
    for(let i=0;i<(hero?22:12);i++){
      const theta=angle+.41*i+1.6*Math.sin(i*8);
      const dist=(hero?148:86)*(.42+.64*Math.abs(Math.sin(2*i)))*(1-(1-u)**2);
      const dx=Math.cos(theta),dy=Math.sin(theta);
      const x=dist*dx,y=dist*dy*.74-27*Math.sin(u*Math.PI);
      c.fillStyle=i%3?"#ffbf57":"#fff7dd";
      c.beginPath();c.moveTo(x-dy*3,y+dx*3);c.lineTo(x+dx*12,y+dy*12);
      c.lineTo(x+dy*2,y-dx*2);c.fill();
    }
  }
  c.restore();
}

const shafts=[
  [750,-38,216,234,-.74,1],[418,-26,119,189,-.49,.62],[1071,-20,139,172,-.47,.62],
  [244,192,96,145,-.52,.38],[1136,311,130,184,-.61,.39],
  [428,292,110,163,-.59,.41],[871,229,125,223,-.72,.44],
  [297,673,89,177,-.49,.43],[969,713,114,186,-.63,.43],
  [78,529,80,164,-.46,.42],[507,998,137,198,-.73,.46],
  [853,1017,80,142,-.57,.51],[1230,839,117,185,-.8,.47]
];
const wisps=[
  [74,204,192],[266,40,234],[539,95,170],[816,62,264],[1170,137,168],
  [1211,539,222],[64,564,160],[50,890,252],[1197,870,168],
  [180,1168,323],[450,1140,263],[727,1159,240],[1082,1151,314],
  [363,334,116],[824,471,128],[563,780,149],[844,942,133],[469,486,104]
];
// Slip through gaps in the canopy. Keep the centre of each camp and
// the four shrine pads free of cues that could be mistaken for attacks.
const winds=[
  [267,80,170],[529,253,132],[762,98,188],[938,273,142],[1162,318,172],
  [300,284,138],[93,437,172],[426,461,128],[789,475,105],[1025,410,111],
  [238,637,134],[1054,622,151],[74,879,188],[451,757,142],[788,736,107],
  [388,910,112],[647,974,142],[956,946,124],[1179,876,148],
  [187,1144,168],[542,1142,198],[955,1160,182]
];

function field(w,h,fill){
  const tile=document.createElement("canvas");
  tile.width=w;tile.height=h;
  const c=tile.getContext("2d"),im=c.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    fill(im.data,4*(x+y*w),x/w,y/h);
  }
  c.putImageData(im,0,0);
  return tile;
}

function atmosphere(){
  let seed=910;
  const noise=Float32Array.from({length:65536},()=> (seed=seed*16807%2147483647)/2147483647);
  const smooth=k=>k*k*(3-2*k);
  function fog(x,y){
    const a=Math.floor(x),b=Math.floor(y)*256,u=smooth(x-a),v=smooth(y-b/256);
    return (noise[a+b]*(1-u)+noise[a+b+1]*u)*(1-v)
      +(noise[a+b+256]*(1-u)+noise[a+b+257]*u)*v;
  }
  const mist=field(384,132,(data,i,x,y)=>{
    let f=0;
    for(let n=1;n<32;n*=2)f+=fog(x*7*n,y*3*n)/n;
    const edge=Math.max(0,1-(x*2-1)**2-(y*2-1)**2);
    data[i]=120;data[i+1]=188;data[i+2]=245;
    data[i+3]=Math.max(0,f-.43)**1.85*edge*edge*162;
  });
  const beam=field(384,256,(data,i,x,y)=>{
    const u=(x-.5)/(.68+y*.34)+.5;
    const bands=.18+fog(112+u*14,y*.91)**3+fog(47+u*64,y)*.28+fog(137+u*92,y)*.14;
    const shaft=Math.max(0,1-4*(u-.5)**2)**2;
    data[i]=105;data[i+1]=188;data[i+2]=255;
    data[i+3]=223*bands*shaft*(1-y)**1.14*Math.min(1,10*y);
  });
  // Taper both ends of each strand into a low drifting veil. Only the
  // position and shear of the cached field need to change each frame.
  const breeze=field(512,144,(data,i,x,y)=>{
    const f=fog(50+x*5,10+y*3);
    const dy=y-.48-.12*sin(6*x)-.053*sin(14*x+f*2);
    const soft=Math.exp(-dy*dy*21)*(.28+f*.75);
    const line=(d,r)=>Math.exp(-d*d*r);
    const filament=line(dy,22000)+line(dy+.09*sin(8*x+1)-.07,4400)*.59
      +line(dy-.15+.08*sin(11*x),10000)*.52;
    data[i]=21+filament*75;data[i+1]=255;data[i+2]=147+filament*45;
    data[i+3]=(soft*83+filament*113)*sin(PI*x)**1.65;
  });
  return {mist,beam,breeze};
}

let textures;
export function nightAir(c,t,visible,detail){
  if(!detail)return;
  const {mist,beam,breeze}=textures??=atmosphere();
  c.save();
  c.globalCompositeOperation="lighter";
  for(const [x,y,w,h,lean,power] of shafts){
    if(!visible(x+w*.5*lean,y+h*.5,h))continue;
    c.save();
    c.globalAlpha=power*(.22+.05*sin(t*.4+x));
    c.transform(1,0,lean+.018*sin(y+t*.25),1,x,y);
    c.drawImage(beam,-w*.5,0,w,h);
    if(detail>1){
      for(let j=0;j<24;j++){
        const a=t*.22+x+j*37.431;
        const u=(j*.618+t*.061)%1;
        const r=.26+.28*(.5+.5*cos(j*71));
        c.globalAlpha=power*sin(PI*u)*(.65+.34*sin(a*3));
        c.fillStyle=j%4?"#b1e4ff":"#ffdc98";
        c.beginPath();c.arc(w*(.32*sin(x+j*83)) + 6*cos(a),h*(1-u),r,0,2*PI);c.fill();
      }
    }
    c.restore();
  }
  for(const [x,y,w] of wisps){
    if(!visible(x,y,w*.66))continue;
    c.globalAlpha=w<160 ? .09 : .16;
    c.drawImage(mist,x-w*.5+16*sin(t*.14+y),y-w*.19+5*cos(t*.27+x),w,.39*w);
    if(detail>1){
      c.globalAlpha*=.49;
      c.drawImage(mist,x-w*.35+21*cos(t*.19+x),y-w*.1,w*.89,.24*w);
    }
  }
  for(const [x,y,w] of winds){
    if(!visible(x,y,w))continue;
    const phase=t*(.117+.022*sin(x))+x*.327;
    c.save();c.translate(x,y);
    c.transform(1,.2*sin(y)+.061*sin(t*.71+x),0,1,0,0);
    for(let i=0;i<2;i++){
      const u=(phase+i*.5)%1;
      const dx=(u-.5)*w*1.14,dy=7*cos(2*PI*u+x)+i*10-7;
      c.globalAlpha=.28*sin(PI*u)**2;
      c.drawImage(breeze,dx-w*.48,dy-w*.17,w,.34*w);
    }
    if(detail>1)for(let i=0;i<15;i++){
      const u=(phase*(1.12+.32*cos(i))+i*.618)%1;
      const dx=(u-.5)*w,dy=sin(PI*2*u+i)*8+cos(i*71)*w*.09;
      c.globalAlpha=.76*sin(PI*u)**2*(.68+.32*cos(i+t*2));
      c.fillStyle=i%3?"#60ffb0":"#d4ffe3";
      c.beginPath();c.ellipse(dx,dy,.55+.7*u,.4,.32*sin(i+t),0,2*PI);c.fill();
    }
    c.restore();
  }
  c.restore();
}

// Weight nearby lights continuously. Crossing the midpoint between two
// torches shortens the shadow instead of snapping it to the opposite side.
export function keyLight(s,x,y,t,lights=s.lights,z=0,sources=null){
  sources?.fill(0);
  let dx=0,dy=0,power=0,sum=0,red=0,green=0,blue=0;
  function consider(u,v,r,col,level,dz=0){
    if(Math.abs(x-u)>r||Math.abs(y-v)>r)return;
    const d=Math.hypot(u-x,v-y,dz);
    const strength=level*Math.max(0,1-d/r)**2;
    if(!strength)return;
    power=Math.max(power,strength);
    const weight=strength*strength,rgb=parseInt(col.slice(1,7),16);
    if(sources)collectLight(sources,u-x,v-y,dz,strength,(rgb>>16)/255,(rgb>>8&255)/255,(rgb&255)/255);
    sum+=weight;
    dx+=weight*(u-x)/(d+4);dy+=weight*(v-y)/(d+4);
    red+=weight*(rgb>>16);green+=weight*(rgb>>8&255);blue+=weight*(rgb&255);
  }
  for(const [u,v,r,col,lift] of lights){
    if(Math.abs(x-u)<r*2.35)consider(u,v,r*2.35,col,1+.035*sin(4*t+u),lift==null?0:lift/RISE-z-16);
  }
  const runes=lights===s.meshLights&&s.meshRunes?s.meshRunes:s.runes;
  for(const [u,v] of runes){
    consider(u,v,86,"#35e4db",1.08);
  }
  const k=Math.min(.93,power*1.6),mix=k/(sum||1),moon=1-k;
  return {sources:sources&&finishLights(sources),x:-.52*moon+dx*mix,y:-.86*moon+dy*mix,power:k,
    red:123*moon+red*mix,green:183*moon+green*mix,blue:255*moon+blue*mix};
}
