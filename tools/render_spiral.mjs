// Bake the hollow spiral once with Node 22.2+: node tools/render_spiral.mjs
// Each streamline winds in 3D. A palette stores both intensity and frost/violet tint.
import {crc32,deflateSync} from "node:zlib";
import {writeFileSync} from "node:fs";

const W=320,H=352,cols=6,rows=5,stride=cols*W+1,tau=2*Math.PI;
const image=Buffer.alloc(stride*rows*H);
const light=new Float32Array(W*H),blue=new Float32Array(W*H);
const clamp=x=>Math.max(0,Math.min(1,x));
const {sin,cos}=Math;
let seed=23;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);

// Accumulate radiance instead of drawing opaque lines over the far wall.
function dot(x,y,width,intensity,hue){
  const inv=1/(width*width);
  for(let j=Math.max(0,Math.ceil(y-width));j<=Math.min(H-1,y+width);j++){
    const dy=(j-y)**2;
    for(let i=Math.max(0,Math.ceil(x-width));i<=Math.min(W-1,x+width);i++){
      const v=1-(dy+(i-x)**2)*inv;
      if(v<=0)continue;
      const k=j*W+i,w=v*v*intensity;
      light[k]+=w;blue[k]+=w*hue;
    }
  }
}

function filament(frame,i){
  const rim=i<115,core=i>=315;
  const phase=rand()*tau,spin=phase-frame*tau;
  const fine=rand()<.42,wide=rand()<.23;
  const depth=core?.2+.44*rand():.89+rand()*.16;
  const width=fine?1.38+rand():wide?9+rand()*8:3+rand()*4;
  const turn=rand()*2.2+5,drift=rand()*tau;
  const tint=rand();
  const level=rand()**3;
  const start=core?rand()*.25:rim?.79+rand()*.16:rand()**1.65*.70;
  const span=core?.65:rim?.085+.074*rand():.19+.23*rand();
  const n=190;
  let sx,sy;
  for(let j=0;j<=n;j++){
    const q=j/n,h=start+q*span;
    const a=spin-q*turn+.14*sin(phase+h*9);
    const front=sin(a),side=cos(a);
    const curl=sin(3*a+9*h+drift)*.033+.018*cos(7*a-12*h);
    const r=(8+101*h**1.16)*depth*(1+curl+.03*sin(a-frame*tau));
    const x=160+side*r+7*sin(6*h+frame*tau)*sin(Math.PI*h);
    const y=284-h*207+r*(front*.34-side*.14)+3*cos(a*3+drift)+2*sin(h*21+spin);
    // Shadow the far side of the funnel. The brightest crest moves across its lip.
    const facing=.27+.73*clamp(.55+.6*front);
    const crest=.69+.42*clamp(side+.3)+.26*cos(spin+3*h);
    const a0=(rim?.74:core?.54:1.04)*(.18+level)*facing*crest;
    const fade=sin(Math.PI*q)**1.4*clamp((1.1-h)*10)*(1+.5*(1-h));
    const hue=clamp(.27*h+(tint-.5)*.8+(rim?.62:core?-.47:.18)+.15*side);
    const size=width*(.32+.68*h)*(.64+.36*sin(Math.PI*q))+.65;
    const step=j?Math.hypot(x-sx,y-sy):0;
    const value=a0*fade*step/size*(fine?.38:wide?.078:.19);
    const steps=Math.ceil(step/1.1);
    for(let p=0;p<steps;p++)dot(x+(sx-x)*p/steps,y+(sy-y)*p/steps,size,value/steps,hue);
    sx=x;sy=y;
  }
}
for(let frame=0;frame<cols*rows;frame++){
  light.fill(0);blue.fill(0);seed=23;
  for(let i=0;i<362;i++)filament(frame/(cols*rows),i);
  for(let y=0;y<H;y++){
    const row=(Math.floor(frame/cols)*H+y)*stride+1+frame%cols*W;
    for(let x=0;x<W;x++){
      const k=y*W+x,v=light[k];
      const l=Math.round(31*(1-Math.exp(-v*1.6)));
      if(l)image[row+x]=l+32*Math.round(7*clamp(blue[k]/v));
    }
  }
}
const palette=Buffer.alloc(768),alpha=Buffer.alloc(256);
for(let i=0;i<256;i++){
  const l=(i%32)/31,k=Math.floor(i/32)/7;
  palette[3*i]=255*clamp(.46*(1-k)+.04+.86*l**2.5);
  palette[3*i+1]=255*clamp(.14+.45*k+.52*l**1.5);
  palette[3*i+2]=255*clamp(.81+.45*l);
  alpha[i]=255*l;
}
function chunk(type,data){
  const buf=Buffer.alloc(12+data.length);
  buf.writeUInt32BE(data.length);buf.write(type,4);data.copy(buf,8);
  buf.writeUInt32BE(crc32(buf.subarray(4,-4)),buf.length-4);
  return buf;
}
const hdr=Buffer.alloc(13);
hdr.writeUInt32BE(W*cols);hdr.writeUInt32BE(H*rows,4);hdr.set([8,3],8);
writeFileSync(new URL("../img/storm-spiral.png",import.meta.url),Buffer.concat([
  Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",hdr),chunk("PLTE",palette),
  chunk("tRNS",alpha),chunk("IDAT",deflateSync(image,{level:9})),chunk("IEND",Buffer.alloc(0))
]));
