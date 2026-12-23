// All distances in this layer use Campaign chart units. Cache the soft
// scattering field and fog density, animate just their world transforms.
const {sin,cos,PI}=Math;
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
  return {mist,beam};
}

let textures;
export function nightAir(c,t,visible,detail){
  if(!detail)return;
  const {mist,beam}=textures??=atmosphere();
  c.save();
  c.globalCompositeOperation="lighter";
  for(const [x,y,w,h,lean,power] of shafts){
    if(!visible(x+w*.5*lean,y+h*.5,h))continue;
    c.save();
    c.globalAlpha=power*(.81+.11*sin(t*.4+x));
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
    c.globalAlpha=w<160 ? .26 : .64;
    c.drawImage(mist,x-w*.5+16*sin(t*.14+y),y-w*.19+5*cos(t*.27+x),w,.39*w);
    if(detail>1){
      c.globalAlpha*=.49;
      c.drawImage(mist,x-w*.35+21*cos(t*.19+x),y-w*.1,w*.89,.24*w);
    }
  }
  c.restore();
}

// Weight nearby lights continuously. Crossing the midpoint between two
// torches shortens the shadow instead of snapping it to the opposite side.
export function keyLight(s,x,y,t){
  let dx=0,dy=0,power=0,sum=0,red=0,green=0,blue=0;
  function consider(u,v,r,col,level){
    if(Math.abs(x-u)>r||Math.abs(y-v)>r)return;
    const d=Math.hypot(u-x,v-y);
    const strength=level*Math.max(0,1-d/r)**2;
    if(!strength)return;
    power=Math.max(power,strength);
    const weight=strength*strength,rgb=parseInt(col.slice(1,7),16);
    sum+=weight;
    dx+=weight*(u-x)/(d+4);dy+=weight*(v-y)/(d+4);
    red+=weight*(rgb>>16);green+=weight*(rgb>>8&255);blue+=weight*(rgb&255);
  }
  for(const [u,v,r,col] of s.lights){
    if(Math.abs(x-u)<r*2.35)consider(u,v,r*2.35,col,1+.035*sin(4*t+u));
  }
  for(const [i,[u,v]] of s.runes.entries()){
    consider(u,v,86,i%2?"#cd80ff":"#35ffec",1.24);
  }
  const k=Math.min(.93,power*1.6),mix=k/(sum||1),moon=1-k;
  return {x:.52*moon+dx*mix,y:-.86*moon+dy*mix,power:k,
    red:123*moon+red*mix,green:183*moon+green*mix,blue:255*moon+blue*mix};
}
