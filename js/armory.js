// Coordinates are in grip space: trigger at (0, 0), bore points along +X.
// Cache the engraved metalwork. Only the action and energy core move each shot.
const cache=new Map();
const lengths={pistol:32,ak:43,shell:37,arc:41,sniper:53};
const finishes={
  jarl:["#201636","#494698","#59d7ff","#ffe480"],
  jet:["#203931","#778b31","#baff19","#ecffba"],
  astra:["#192649","#137972","#ffca4b","#fff2b0"],
  tick:["#332325","#076c68","#ffd05c","#a7ffeb"],
  wick:["#100913","#4e1424","#ff1745","#ffc7cf"],
  riptide:["#091a3f","#145798","#37efff","#cdfaff"],
  echo:["#231832","#773375","#ffbe59","#ffdaec"]
};
function forge(key,kind){
  const image=document.createElement("canvas");
  image.width=320;image.height=176;
  const c=image.getContext("2d");
  c.scale(4,4);c.translate(20,22);c.lineJoin="round";
  const [base,mid,light,shine]=finishes[key],end=lengths[kind];
  const metal=c.createLinearGradient(0,-6,0,6);
  [shine,mid,base,mid,base].forEach((v,i)=>metal.addColorStop(i/4,v));
  const gold=c.createLinearGradient(0,-5,0,5);
  ["#fef4bd","#de9a41","#723627","#ffcc72"].forEach((v,i)=>gold.addColorStop(i/3,v));
  function fill(color,width=1.2){
    c.fillStyle=color;c.fill();c.strokeStyle="#140f20";c.lineWidth=width;c.stroke();
  }
  function poly(color,...xy){
    c.beginPath();for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
    c.closePath();fill(color);
  }
  function band(x,y,w,h,color,r=1){
    c.beginPath();c.roundRect(x,y,w,h,r);fill(color,.9);
  }
  // Stock, receiver, trigger guard and barrels
  if(kind!=="pistol")poly(metal,-16,-3,3,-4,4,3,-16,8);
  poly(mid,-4,-1,3,2,0,13,-7,11);
  band(-1,0,10,7,gold,3);band(1,1,6,4,base,2);
  if(kind==="shell"){
    for(const y of [-6,0]){
      band(5,y,end-6,6,metal);band(end-6,y-.5,6,7,gold);
    }
    band(12,5,16,4,mid);
  }else if(kind==="arc"){
    for(const d of [-1,1])poly(metal,7,0,19,d*10,34,d*9,end,d*2,30,d*5,18,d*3);
    band(15,-7,16,14,gold,7);
  }else{
    band(1,-3,end-2,6,metal);band(end-5,-4,5,8,gold);
    if(kind==="sniper"){
      band(8,-10,12,7,base);band(2,-13,23,6,gold);
      band(21,-15,8,10,metal);band(27,-14,2,8,light);
    }else if(kind==="ak"){
      poly(metal,6,3,14,3,19,13,11,15);
      for(let x=19;x<end-6;x+=4)band(x,-4,2,8,gold);
    }else poly(gold,4,-3,2,-11,7,-10,10,-3);
  }
  band(-6,-5,21,10,metal,3);
  if(key==="wick"){
    band(-6,-9,16,16,gold,5);band(-4,-7,12,12,base,3);
    poly(light,-3,-5,2,-2,7,-5,5,1,2,3,-1,1);
    for(let i=0;i<3;i++)band(end-11+i*3,-4,1.8,8,light);
  }else if(key==="riptide"){
    poly(metal,-6,-3,-11,-13,4,-10,11,-3);
    poly(light,-4,0,4,-4,2,0,11,-2,4,4);
    for(let i=0;i<4;i++)poly(shine,8+i*4,3,11+i*4,3,10+i*4,7);
    band(end-8,-5,3,10,light);
  }else if(key==="jarl"){
    for(let i=0;i<3;i++)poly(base,-7+i*7,-3,-9+i*7,-10-i%2*4,1+i*7,-3);
    poly(light,-6,2,2,-4,2,0,12,-3,4,4,4,1);
  }else if(key==="jet"){
    band(2,-11,7,13,base,3);band(3,-9,5,10,light,2);band(2,-12,7,3,gold);
    for(let i=0;i<3;i++)poly(mid,9+i*4,-3,16+i*4,-9,13+i*4,-3);
  }else if(key==="tick"){
    band(-8,-9,15,16,gold,6);band(-6,-7,11,12,base,5);
    poly(light,-4,-5,3,-5,-4,3,3,3);
    for(let i=0;i<3;i++)band(8+3*i,-6,2,12,gold);
  }else if(key==="astra"){
    for(const [j,color] of ["#1e8999","#36e8cd","#ffdd72"].entries())
      poly(color,6,0,-17+j*2,-3-j*4,-8,-6-j*2,7,-4);
    poly(gold,6,-5,17,-2,20,3,12,0,5,4);
  }else{
    for(const d of [-1,1])poly(mid,7,0,-6,d*9,-15,d*6,-6,d*5);
    band(0,-7,11,12,"#fde6cf",5);band(2,-3,3,4,base);band(7,-3,3,4,base);
    for(let i=0;i<3;i++)band(2+i*3,3,2,3,"#dfbf9f");
  }
  return image;
}

export function signatureGun(c,key,kind,cycle,t){
  const id=key+kind;
  if(!cache.has(id))cache.set(id,forge(key,kind));
  c.drawImage(cache.get(id),-20,-22,80,44);
  const [,mid,light,shine]=finishes[key];
  if(kind==="arc"){
    c.fillStyle=light;c.beginPath();c.arc(23,0,5+Math.sin(7*t)-cycle*2,0,7);c.fill();
    c.fillStyle=shine;c.fillRect(21,-3,3,3);
  }else{
    const x=(kind==="shell"?19:11)-cycle*(kind==="sniper"?11:6);
    c.fillStyle=mid;c.fillRect(x,-4,8,7);
    c.fillStyle=shine;c.fillRect(x,-4,8,1.3);
    c.fillStyle=light;c.fillRect(x+2,-1,5,1.5);
  }
  return lengths[kind];
}

// Follow the existing knife and Phantom Blade trajectories.
export function signatureEdge(c,look,u,phantom){
  c.save();
  c.translate(16,12);
  c.rotate(phantom?-1.55+2.9*u:-1.1+2.1*u);
  const [,mid,light,shine]=finishes[look.key];
  c.fillStyle=mid;c.strokeStyle=light;c.lineWidth=1.3;
  c.beginPath();
  if(look.key==="jarl"){
    c.moveTo(6,-6);c.lineTo(13,-11);c.lineTo(9,0);c.lineTo(13,10);c.lineTo(5,6);
  }else if(look.key==="jet"){
    c.ellipse(6,0,3,8,.35,0,Math.PI*2);
  }else if(look.key==="astra"){
    c.moveTo(7,-3);c.quadraticCurveTo(-8,-12,-9,-6);c.lineTo(6,1);
  }else{
    c.arc(6,0,6,0,Math.PI*2);
  }
  c.fill();c.stroke();
  c.fillStyle=shine;c.fillRect(5,-1,3,3);
  c.beginPath();c.moveTo(9,0);c.lineTo(phantom?69:27,phantom?-3:-1);c.stroke();
  c.restore();
}
