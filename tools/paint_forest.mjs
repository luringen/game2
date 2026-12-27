// Offline art bake. Run with node tools/paint_forest.mjs and playwright-core
// on NODE_PATH. Only the two resulting WebP sheets ship to the renderer.
import {createRequire} from "node:module";
import {writeFileSync} from "node:fs";
const {chromium}=createRequire(import.meta.url)("playwright-core");

function paint(sheet){
  const N=2048,canvas=document.createElement("canvas");
  canvas.width=canvas.height=N;
  const ctx=canvas.getContext("2d");
  let seed=846731;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const {sin,cos,PI}=Math;
  const sat=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>x*x*(3-2*x);
  if(sheet==="faultstone"){
    // Periodic domain warp, chipped vein lips, striations and lichen.
    // RG encodes a tangent normal, B a cavity/wear mask, A moss density.
    const grid=Float32Array.from({length:512*512},random);
    function noise(x,y,n){
      x*=n;y*=n;
      const i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
      const l=i&n-1,r=i+1&n-1,t=(j&n-1)*512,d=(j+1&n-1)*512;
      return (grid[t+l]*(1-a)+grid[t+r]*a)*(1-b)+(grid[d+l]*(1-a)+grid[d+r]*a)*b;
    }
    const h=new Float32Array(N*N),pixels=ctx.createImageData(N,N),data=pixels.data;
    for(let i=0;i<h.length;i++){
      const x=(i%N)/N,y=Math.floor(i/N)/N;
      const a=noise(x,y,8),b=noise(x,y,32),c=noise(x,y,128),fleck=noise(x,y,512);
      const erode=noise(x-y,y,64)*.68+c*.22+fleck*.10;
      const u=x+.051*a+.007*b+.002*erode,v=y+.032*noise(y,x,8)+.012*erode;
      const beds=noise(u-v*2,v,16)*.47+noise(u,v+u,32)*.32+erode*.21;
      const field=noise(u+v,v,8)+.058*beds;
      const edge=Math.abs(field-.512);
      const vein=sat(1-edge*48)*sat(2.2*noise(v,u,8)-.52);
      const chip=sat(1-Math.abs(edge-.031)*31)*erode;
      const grain=.45*beds+.24*b+.22*c+.09*fleck;
      const velvet=.33*noise(v,u,4)+.24*noise(u,v,16)+.27*erode+.16*fleck;
      h[i]=grain*.32+field*.48+.063*chip-.156*vein;
      data[4*i+2]=165+139*(grain-.5)+38*chip-89*vein;
      data[4*i+3]=49+201*sat((velvet-.25)*2);
    }
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=y*N+x;
      data[4*i]=128+489*(h[y*N+(x-1&N-1)]-h[y*N+(x+1&N-1)]);
      data[4*i+1]=128+489*(h[(y-1&N-1)*N+x]-h[(y+1&N-1)*N+x]);
    }
    ctx.putImageData(pixels,0,0);
  }else{
    // Four independent sprays. Each leaf is folded about its midrib,
    // with broad brush groups in the shade and finer tips in the sun.
    const rgb=(r,g,b,k)=>"rgb("+Math.round(r*k)+","+Math.round(g*k)+","+Math.round(b*k)+")";
    function leaf(x,y,angle,length,width,k,warm){
      const u=cos(angle),v=sin(angle);
      ctx.setTransform(u,v,-v,u,x,y);
      const tip=length*(random()-.5)*.24;
      for(const side of [-1,1]){
        const n=k*(side===1?.8:1);
        const grad=ctx.createLinearGradient(0,0,length,0);
        grad.addColorStop(0,rgb(10,32,27,n));
        grad.addColorStop(.66,rgb(45+warm*23,85+warm*20,48-warm*12,n));
        grad.addColorStop(1,rgb(98+warm*48,146+warm*29,68-warm*24,n));
        ctx.fillStyle=grad;
        ctx.beginPath();ctx.moveTo(0,0);
        ctx.bezierCurveTo(.4*length,side*width*1.35,.61*length,side*width+tip,length,tip);
        ctx.quadraticCurveTo(.47*length,tip*.19,0,0);
        ctx.fill();
      }
    }
    for(let j=0;j<4;j++){
      const ox=512+(j%2)*1024,oy=512+(j>>1)*1024;
      const tuffs=[];
      for(let i=0;i<32;i++){
        const phi=i*2.39996,r=Math.sqrt(i/32);
        const x=cos(phi)*r,y=sin(phi)*r;
        tuffs.push([x,y,.69+.45*random(),random()*.8]);
      }
      tuffs.sort((a,b)=>Math.hypot(b[0],b[1])-Math.hypot(a[0],a[1]));
      for(let layer=0;layer<3;layer++)for(const [x,y,size,warm] of tuffs){
        const k=1-layer*.11;
        const u=ox+325*x*k,v=oy+(205*y+144*x*x+93*sin(6*x+j))*k+62-101*layer;
        const lit=(.79+.31*layer)*(.93+random()*.29-.19*y);
        const dir=PI*.5-1.11*x+.48*(random()-.5);
        for(let l=0;l<13;l++){
          const a=dir+((l%2?1:-1)*.093*(13-l))+.17*random();
          leaf(u,v,a,(96+random()*61)*size,17+random()*12,lit*(.64+.041*l),warm);
        }
      }
    }
  }
  return canvas.toDataURL("image/webp",.96).split(",")[1];
}
const browser=await chromium.launch({channel:"chrome",headless:true});
try{
  const page=await browser.newPage();
  for(const name of ["faultstone","cedar-sprays"]){
    const bytes=Buffer.from(await page.evaluate(paint,name),"base64");
    writeFileSync(new URL("../img/harbor/"+name+".webp",import.meta.url),bytes);
  }
}finally{await browser.close()}
