// Map-space control data for the Model Map shader. Only rebuild when the
// routes change. The layout uses the same plan units as model_terrain.py.
const fs=require("node:fs");
const {crc32,deflateSync}=require("node:zlib");
const N=4096,span=1280,pixels=N/span;
const clamp=t=>Math.max(0,Math.min(1,t));

function routes(){
  const network=[];
  // Mirror the four courts about the exact portal axes. The two inner
  // elbows clear each camp entrance without crossing an objective.
  for(const sign of [-1,1]){
    const north=sign<0, y=north?326:341, shoulder=north?236:247;
    network.push([36,[[0,north?-404.5:405.5],[0,sign*220]]]);
    network.push([54,[[0,sign*220],[0,north?-178:193]]]);
    for(const side of [-1,1]){
      const line=(w,...ps)=>network.push([w,ps.map(([x,y])=>[x*side,y*sign])]);
      line(22,[412,north?493.5:499.5],[412,north?440.5:439.5],[412,368],[336,y],[257,y],[235,y-22],
        [84,y-22],[50,y-56],[0,y-56]);
      line(24,[412,368],[412,302],[401,291],[401,64],[365,28],[365,0]);
      line(22,[401,shoulder],[309,shoulder],[268,shoulder-41],[268,0]);
      line(21,[257,y],[292,y-35],[292,shoulder+17],[309,shoulder]);
      line(22,[235,y-22],[235,shoulder],[268,shoulder-33]);
    }
  }
  // The eastern sill sits higher between the two coastal camps.
  for(const [side,row] of [[-1,1.5],[1,-11.5]])
    network.push([28,[[444*side,row],[365*side,1.5],[310*side,-6.5],[268*side,0]]]);
  return network;
}

// Subdivide the surveyed line segments without softening their corners.
function spline(points){
  const curve=[points[0]];
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i];
    const steps=Math.ceil(Math.hypot(u-x,v-y)/4);
    for(let n=1;n<steps;n++)curve.push([x+(u-x)*n/steps,y+(v-y)*n/steps]);
    curve.push(points[i]);
  }
  return curve;
}

// Sweep an octagonal brush along the centre lines. An inset of the
// expanded union gives an uninterrupted kerb through multi-way junctions.
function field(){
  const data=Buffer.alloc(N*N*4),d=new Float32Array(N*N);
  const bevel=16, diagonal=Math.SQRT2;
  for(const [w,path] of routes()){
    const reach=w+bevel;
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],[u,v]=path[i],len=Math.hypot(u-x,v-y);
      const tx=(u-x)/len,ty=(v-y)/len;
      const left=Math.floor((Math.min(x,u)-reach)*pixels+N/2);
      const right=Math.ceil((Math.max(x,u)+reach)*pixels+N/2);
      const top=Math.floor((Math.min(y,v)-reach)*pixels+N/2);
      const bottom=Math.ceil((Math.max(y,v)+reach)*pixels+N/2);
      for(let j=top;j<bottom;j++){
        const dy=(j+.5-N/2)/pixels-y;
        for(let k=left;k<right;k++){
          const dx=(k+.5-N/2)/pixels-x,h=dx*tx+dy*ty;
          const a=Math.max(0,-h,h-len),b=Math.abs(dx*ty-dy*tx);
          const edge=Math.max(a,b,(a+b)/diagonal)-reach;
          const p=j*N+k;
          if(edge<0)d[p]=1000;
        }
      }
    }
  }
  // Eight-neighbour distance to the unpaved side of the outline.
  for(const sign of [1,-1]){
    for(let i=N+1;i<N*N-N-1;i++){
      const p=sign===1?i:d.length-i-1;
      if(d[p]===0)continue;
      const back=p-N*sign;
      d[p]=Math.min(d[p],1+Math.min(d[p-sign],d[back]),
        diagonal+Math.min(d[back-1],d[back+1]));
    }
  }
  for(let i=0;i<d.length;i++){
    if(!d[i])continue;
    const dx=d[i+1]-d[i-1],dy=d[i+N]-d[i-N];
    const x=(i%N+.5-N/2)/pixels,y=(Math.floor(i/N)+.5-N/2)/pixels;
    const facing=Math.round(Math.atan2(dy,dx)*4/Math.PI)*Math.PI/4;
    const run=x*Math.sin(facing)-y*Math.cos(facing);
    const phase=Math.PI*run/9;
    data[4*i]=Math.round(128+127*Math.cos(phase));
    data[4*i+1]=Math.round(128+127*Math.sin(phase));
    data[4*i+2]=Math.round(255*Math.abs(Math.sin(facing)));
    data[4*i+3]=Math.round(clamp((d[i]-.5)/pixels/(2*bevel))*255);
  }
  return data;
}

// Encode the four linear channels losslessly. No colour profile or alpha
// conversion is appropriate for phase, lateral offset and signed distance.
function encodeField(raw,size){
  function chunk(name,bytes){
    const type=Buffer.concat([Buffer.from(name),bytes]);
    const size=Buffer.alloc(4),crc=Buffer.alloc(4);
    size.writeUInt32BE(bytes.length);crc.writeUInt32BE(crc32(type));
    return Buffer.concat([size,type,crc]);
  }
  const header=Buffer.alloc(13);
  header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
  const row=size*4,packed=Buffer.alloc((row+1)*size);
  for(let y=0;y<size;y++){
    const o=y*(row+1);packed[o]=1;
    for(let x=0;x<row;x++)packed[o+1+x]=raw[y*row+x]-(x>=4?raw[y*row+x-4]:0);
  }
  return Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",header),
    chunk("IDAT",deflateSync(packed)),chunk("IEND",Buffer.alloc(0))
  ]);
}
function writePlan(){
  fs.writeFileSync("img/model-map/routes.png",encodeField(field(),N));
}
if(require.main===module)writePlan();
module.exports={routes,spline,writePlan,encodeField};
