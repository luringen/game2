// Bake the repeatable relief used by the quay. Run with node tools/bake-slate.mjs.
// RG = signed slope, B = mineral value. Everything wraps at the tile boundary.
import {deflateSync} from "node:zlib";
import {writeFileSync} from "node:fs";
const size=768,px=size*size;
const hash=(x,y,n)=>{
  let h=Math.imul(x&(n-1),0x198fb7d1)^Math.imul(y&(n-1),0x9fe829a1)^n;
  h=Math.imul(h^h>>>15,0x793d5a5d);h=Math.imul(h^h>>>13,0x73c1a47d);
  return ((h^h>>>16)>>>0)/4294967296;
};
const lerp=(a,b,t)=>a+(b-a)*t;
function noise(x,y,n){
  x*=n;y*=n;
  let u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
  a*=a*(3-2*a);b*=b*(3-2*b);
  return lerp(lerp(hash(u,v,n),hash(u+1,v,n),a),
    lerp(hash(u,v+1,n),hash(u+1,v+1,n),a),b)-.5;
}
const height=new Float32Array(px),value=new Float32Array(px);
const at=(x,y)=>(x+size)%size+((y+size)%size)*size;
for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=i/size,y=j/size;
  let detail=0,large=0;
  for(let f=4;f<=512;f*=2){
    let h=noise(x,y,f);
    if(f<32)large+=h*.54;
    else detail+=h*(.41-f*.00034);
  }
  // Folded sediment, flecks of quartz, chipped pits and fine fissures.
  const beds=noise(x+detail*.019,y+large*.105+detail*.013,16);
  const chalk=Math.exp(-Math.abs(beds)*64)*Math.max(0,large+.24);
  const crack=Math.exp(-Math.abs(noise(x+detail*.009,y+detail*.005,8)+.22)*237)*Math.max(0,.35-large);
  const pit=Math.max(0,-detail-.28)*1.8;
  const cut=Math.round((large+beds*.33+detail*.34)*16)/16;
  const k=at(i,j);
  height[k]=cut+.31*detail-.51*pit-.33*crack+.08*chalk;
  value[k]=.5+.37*large+.51*detail+.13*beds+.37*chalk-.53*crack-.38*pit+.19*noise(x,y,1024);
}
const raw=Buffer.alloc(px*3+size);
const byte=x=>Math.round(Math.max(0,Math.min(255,x*255)));
for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const p=j*(3*size+1)+3*i+1;
  raw[p]=byte(.5+height[at(i-1,j)]-height[at(i+1,j)]);
  raw[p+1]=byte(.5+height[at(i,j-1)]-height[at(i,j+1)]);
  raw[p+2]=byte(value[at(i,j)]);
}
function chunk(type,payload){
  const c=Buffer.alloc(12+payload.length);
  c.writeUInt32BE(payload.length);c.write(type,4);payload.copy(c,8);
  let crc=-1;
  for(const v of c.subarray(4,-4)){
    crc^=v;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  c.writeUInt32BE(~crc>>>0,c.length-4);return c;
}
const header=Buffer.from([0,0,0,0,0,0,0,0,8,2,0,0,0]);
header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);
writeFileSync("img/temple/slate.png",Buffer.concat([
  Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",header),chunk("IDAT",deflateSync(raw)),chunk("IEND",Buffer.alloc(0))
]));
