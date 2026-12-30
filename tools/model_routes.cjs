// Map-space control data for the Model Map shader. Only rebuild when the
// routes change. The layout uses the same plan units as model_terrain.py.
const fs=require("node:fs");
const {crc32,deflateSync}=require("node:zlib");
const N=4096,span=1280,pixels=N/span;
const clamp=t=>Math.max(0,Math.min(1,t));

function routes(){
  const network=[];
  // Width is a half-width. Reflect the control points, never the material.
  // One continuous run around both sides of the octagon.
  const loop=[[0,-202],[117,-193],[202,-163],[259,-103],[271,-6],
              [262,108],[205,173],[118,209],[0,217]];
  network.push([27,[...loop,...loop.slice(1,-1).reverse().map(([x,y])=>[-x,y]),loop[0]]]);
  for(const south of [false,true]){
    const sign=south?1:-1;
    const cross=south?215:201, arch=south?417:416;
    const inner=south?109:87, high=south?342:321;
    const lane=[[0,high+35],[61,high+2],[130,high-3],[205,high-12],
                [250,high-62],[298,cross+3],[360,cross-3],[418,161],
                [441,inner],[418,30],[371,-1],[301,-1]];
    const map=([x,y])=>[x,sign*y-1.5];
    const branch=[[0,arch],[0,high+35],[south?7:13,high-9],[south?32:-3,cross+53],[south?56:-31,cross-4]];
    network.push([23,[...lane.slice(1).reverse().map(([x,y])=>[-x,y]),...lane].map(map)]);
    network.push([24,branch.map(map)]);
    for(const side of [-1,1]){
      const stroke=(w,pts)=>network.push([w,pts.map(([x,y])=>map([side*x,y]))]);
      // Stair landings, the covered walk, the west/east shrines and the
      // return beside each of the two isolated short walls.
      stroke(20,[[414,429],[412,370],[432,305],[428,256],[403,cross+19],[360,cross-3]]);
      stroke(20,[[south?273:258,471],[271,417],[248,363],[205,high-12]]);
      stroke(22,[[308,cross+1],[270,cross-3],[219,cross-25],[188,cross-34],[132,cross-4]]);
      stroke(15,[[382,cross-9],[432,182],[493,176]]);
      stroke(16,[[130,high-3],[143,high+42],[164,high+86]]);
    }
  }
  network.push([23,[[-451,1.5],[-373,-1],[-309,-4],[-228,-6.5]]]);
  network.push([23,[[451,1.5],[373,-1],[309,-4],[228,-6.5]]]);
  return network;
}

function spline(points){
  const closed=points.at(-1)===points[0],last=points.length-1,curve=[points[0]];
  const at=i=>closed?points[(i+last)%last]:points[Math.max(0,Math.min(i,last))];
  for(let i=0;i<last;i++){
    const [a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)];
    const steps=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/4);
    for(let j=1;j<=steps;j++){
      const t=j/steps;
      curve.push(b.map((v,k)=>{
        const m=(c[k]-a[k])*.5,n=(d[k]-v)*.5;
        return v+t*(m+t*((3-2*t)*(c[k]-v)+(t-2)*m+(t-1)*n));
      }));
    }
  }
  return curve;
}

// Rasterise the nearest point of each spline only within its support.
// A smooth union rounds Y junctions. Fade back to continuous world UVs
// where two independent arc-length parameterisations meet.
function field(){
  const data=Buffer.alloc(N*N*4);
  const nearest=new Float32Array(N*N).fill(32);
  const work=new Float32Array(N*N).fill(Infinity);
  const along=new Float32Array(N*N),across=new Float32Array(N*N);
  const touched=new Int32Array(N*N);
  for(const [id,[width,points]] of routes().entries()){
    const curve=spline(points),length=curve.map(()=>0);
    for(let i=1;i<curve.length;i++){
      const [x,y]=curve[i-1],[u,v]=curve[i];
      length[i]=length[i-1]+Math.hypot(u-x,v-y);
    }
    const total=length.at(-1),loop=points.at(-1)===points[0];
    const repeats=loop?Math.round(total/144):total/144;
    const radius=width*1.22+25;
    let count=0;
    for(let i=1;i<curve.length;i++){
      const [x,y]=curve[i-1],[u,v]=curve[i],step=length[i]-length[i-1];
      const dx=(u-x)/step,dy=(v-y)/step;
      const left=Math.floor((Math.min(x,u)-radius)*pixels+N/2);
      const right=Math.ceil((Math.max(x,u)+radius)*pixels+N/2);
      const top=Math.floor((Math.min(y,v)-radius)*pixels+N/2);
      const bottom=Math.ceil((Math.max(y,v)+radius)*pixels+N/2);
      for(let j=top;j<bottom;j++){
        const py=(j+.5-N/2)/pixels-y;
        for(let k=left;k<right;k++){
          const px=(k+.5-N/2)/pixels-x,h=py*dy+px*dx;
          const t=Math.max(0,Math.min(step,h)),a=px-t*dx,b=py-t*dy;
          const d=a*a+b*b,p=j*N+k;
          if(d>=work[p]||d>radius*radius)continue;
          if(work[p]===Infinity)touched[count++]=p;
          work[p]=d;along[p]=length[i-1]+t;across[p]=py*dx-px*dy;
        }
      }
    }
    for(let i=0;i<count;i++){
      const p=touched[i],s=along[p]/total,d=Math.sqrt(work[p]);
      work[p]=Infinity;
      const wave=loop?s*8*Math.PI:s*total/74;
      const edge=d-width*(1+.15*Math.sin(wave+id)+.05*Math.cos(3*wave-id));
      if(edge>24)continue;
      const delta=edge-nearest[p],q=p*4;
      const blend=clamp(1-Math.abs(delta)/23);
      nearest[p]=Math.min(edge,nearest[p])-5.75*blend*blend;
      if(delta<0){
        const phase=2*Math.PI*(s*repeats+id*.371);
        const end=loop?1:clamp(Math.min(s,1-s)*total/13);
        const r=127*end*(1-blend);
        data[q]=Math.round(128+Math.cos(phase)*r);
        data[q+1]=Math.round(128+Math.sin(phase)*r);
        data[q+2]=Math.round(128+across[p]*2);
      }else if(blend>0){
        for(let c=q;c<=q+1;c++)data[c]=Math.round(data[c]*(1-blend)+128*blend);
      }
    }
  }
  for(let i=0;i<N*N;i++){
    data[i*4+3]=Math.round(clamp(.5-nearest[i]/64)*255);
  }
  return data;
}

// Encode the four linear channels losslessly. No colour profile or alpha
// conversion is appropriate for phase, lateral offset and signed distance.
function writePlan(){
  function chunk(name,bytes){
    const type=Buffer.concat([Buffer.from(name),bytes]);
    const size=Buffer.alloc(4),crc=Buffer.alloc(4);
    size.writeUInt32BE(bytes.length);crc.writeUInt32BE(crc32(type));
    return Buffer.concat([size,type,crc]);
  }
  const header=Buffer.alloc(13);
  header.writeUInt32BE(N);header.writeUInt32BE(N,4);header[8]=8;header[9]=6;
  const raw=field(),row=N*4,packed=Buffer.alloc((row+1)*N);
  for(let y=0;y<N;y++){
    const o=y*(row+1);packed[o]=1;
    for(let x=0;x<row;x++)packed[o+1+x]=raw[y*row+x]-(x>=4?raw[y*row+x-4]:0);
  }
  fs.writeFileSync("img/model-map/routes.png",Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",header),
    chunk("IDAT",deflateSync(packed)),chunk("IEND",Buffer.alloc(0))
  ]));
}
if(require.main===module)writePlan();
module.exports={routes,spline,writePlan};
