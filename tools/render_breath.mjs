// Offline, deterministic flame animation. One indexed texture, no runtime noise passes.
// Run with node tools/render_breath.mjs (Node 22.2+).
import {crc32,deflateSync} from "node:zlib";
import {writeFileSync} from "node:fs";

const W=352,H=576,cols=4,rows=5,stride=cols*W+1;
const image=Buffer.alloc(stride*rows*H);
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>x*x*(3-2*x);
const mix=(x,y,k)=>x+(y-x)*k;
let seed=5117;
const grid=Float32Array.from({length:65536},()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/2147483648-1;
});
function noise(x,y){
  const u=Math.floor(x),v=Math.floor(y),k=(u+256*v)&65535;
  const a=smooth(x-u),b=smooth(y-v);
  return mix(mix(grid[k],grid[(k+1)&65535],a),mix(grid[(k+256)&65535],grid[(k+257)&65535],a),b);
}
function turbulence(x,y){
  return noise(x,y)+.48*noise(x*2.15+73,y*2.08)+.23*noise(x*4.4,y*4.44)+.12*noise(x*9,y*9);
}
function intensity(x,y,t){
  const r=Math.hypot(x,y),angle=Math.atan2(y,x);
  if(r>350||Math.abs(angle)>.94)return 0;
  const u=r/350;
  // Advect the filament field away from the mouth, rolling back into
  // counter-rotating eddies along both edges of the flame front.
  let a=angle*5.2,b=u*6;
  for(let i=-2;i<=2;i++){
    const dx=b-(4.64+1.52*t+.26*Math.cos(i*17)),dy=a-i*1.72-.28*Math.sin(i+3*t);
    const d=dx*dx+dy*dy;
    if(d>3.5)continue;
    const spin=(i%2?1:-1)*3.9*(1-d/3.5)**3;
    a+=dy*(Math.cos(spin)-1)+dx*Math.sin(spin);
    b+=dx*(Math.cos(spin)-1)-dy*Math.sin(spin);
  }
  b-=t*4.5;
  a+=.68*turbulence(b*.79+2,a*1.6+t);
  b+=.55*turbulence(b,a*.95+31);
  const field=turbulence(.8*b+18,a*1.7);
  const veins=turbulence(b*1.65+field,a*4.8+.6*field);
  const fine=noise(6*b,15*a);
  const ridge=Math.max(0,1-Math.abs(field+.21*veins+.07*fine));
  const streak=Math.max(0,1-Math.abs(veins+.12*fine));
  const edge=smooth(clamp((.91-Math.abs(angle)+.06*field)/.23));
  const head=smooth(clamp((.07+t*4.6-.99*u+.14*field)/.21));
  const tail=smooth(clamp((1-t*1.42+.41*u+.09*field)/.31));
  const fade=smooth(clamp((1-u+.058*field)/.225));
  const core=Math.exp(-angle*angle*12)*(1-u)**1.4;
  const heat=.24+.21*field+.085*veins+.4*ridge**3+.14*streak**6+.245*(1-u)+.4*core+.08*u;
  return clamp(heat*edge*head*tail*fade*clamp((1-u)*30));
}
for(let frame=0;frame<cols*rows;frame++){
  const t=(frame+.5)/(cols*rows);
  for(let j=0;j<H;j++){
    const row=(Math.floor(frame/cols)*H+j)*stride+1+frame%cols*W;
    for(let i=0;i<W;i++)image[row+i]=Math.round(255*intensity(i+.5,j+.5-H/2,t));
  }
}

const colors=[[0,0,0,0],[106,12,5,21],[181,26,2,63],[232,53,4,126],[255,83,4,196],
  [255,134,6,226],[255,184,9,242],[255,223,56,255],[255,254,178,255]];
const palette=Buffer.alloc(768),alpha=Buffer.alloc(256);
for(let i=0;i<256;i++){
  const u=i/255*8,k=Math.min(7,Math.floor(u));
  const channel=j=>Math.round(mix(colors[k][j],colors[k+1][j],u-k));
  for(let j=0;j<3;j++)palette[3*i+j]=channel(j);
  alpha[i]=channel(3);
}
function chunk(type,data){
  const buf=Buffer.alloc(12+data.length);
  buf.writeUInt32BE(data.length);buf.write(type,4);data.copy(buf,8);
  buf.writeUInt32BE(crc32(buf.subarray(4,-4)),buf.length-4);
  return buf;
}
const hdr=Buffer.alloc(13);
hdr.writeUInt32BE(W*cols);hdr.writeUInt32BE(H*rows,4);hdr.set([8,3],8);
writeFileSync(new URL("../img/dragon-breath.png",import.meta.url),Buffer.concat([
  Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",hdr),chunk("PLTE",palette),
  chunk("tRNS",alpha),chunk("IDAT",deflateSync(image,{level:9})),chunk("IEND",Buffer.alloc(0))
]));
