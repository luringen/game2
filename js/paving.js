import {paint} from "./harbor-sprites.js";

export const pavingSize=1024;
export const pavingLayers=6,yardSpan=216;
// Spans in Campaign chart units. The long field stones span about four
// standing fighters, and the dressed courses are about half a fighter high.
export const wildSpan=[158,146],cutSpan=[160,149];
export const courtSpan=432;
export const courtAspect=.754;
const clamp=t=>Math.max(0,Math.min(1,t));

// The bowl is cut in courses. Adjacent slabs share the same chipped edge
// even where the masons changed the number of blocks in the next course.
export function layCourt(c){
  let seed=8734;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const tau=Math.PI*2;
  const course=(radius,count,offset,wear)=>Array.from({length:count},(_,i)=>{
    const a=(i+offset+wear*(random()-.5)*.49)*tau/count;
    const r=radius+wear*(random()-.5)*12;
    return [Math.cos(a)*r,Math.sin(a)*r];
  });
  const point=(ring,u)=>{
    const i=Math.floor(u),[x,y]=ring[i%ring.length],[a,b]=ring[(i+1)%ring.length];
    return [x+(a-x)*(u-i),y+(b-y)*(u-i)];
  };
  c.save();
  c.fillStyle="#888";c.fillRect(-216,-216,432,432);
  let inner=[[0,0]];
  for(const [radius,n,offset,wear] of [[45,16,0,.24],[88,16,0,.34],[124,32,.5,.89],[161,32,.14,1],[202,32,.53,1],[240,32,.21,1]]){
    const outer=course(radius,n,offset,wear);
    for(let i=0;i<n;i++){
      const u=i*inner.length/n;
      const path=new Path2D();
      const corners=[point(inner,u),outer[i],outer[(i+1)%n],point(inner,u+inner.length/n)];
      for(let j=0;j<4;j++){
        const [x,y]=corners[j],cut=.014+.084*random()**2;
        for(const k of [(j+3)%4,(j+1)%4]){
          const [a,b]=corners[k];
          path.lineTo(x+(a-x)*cut,y+(b-y)*cut);
        }
      }
      path.closePath();
      const grey=137+Math.floor(random()*33);
      c.fillStyle="rgb("+grey+","+grey+","+grey+")";
      c.fill(path);c.lineJoin="round";
      c.strokeStyle="#d7d7d7";c.lineWidth=1.12;c.stroke(path);
      c.strokeStyle="#2a2a2a";c.lineWidth=.58;c.stroke(path);
    }
    inner=outer;
  }
  c.restore();
}

// RG stores the tangent slope; B is roughness (course tint for the bowl),
// A is relief for height-aware blending. Blue separates the cold rock
// from bright yellow-green moss much better than luminance does here.
export function packRelief(rgb,n,course=false){
  const count=n*n,height=new Float32Array(count),map=new Uint8ClampedArray(4*count);
  for(let i=0;i<count;i++){
    const k=4*i,b=rgb[k+2];
    const stone=clamp((b-19)/22);
    height[i]=course?clamp(b/150):.81*stone+.19*b/64;
    map[k+2]=course?b:230-54*stone+12*clamp((rgb[k+1]-b-5)/25);
    map[k+3]=height[i]*255;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,k=4*i;
    const l=x?i-1:i,r=x<n-1?i+1:i,t=y?i-n:i,b=y<n-1?i+n:i;
    const dx=height[l]-height[r],dy=height[t]-height[b];
    // Wider slopes on the cut bevels, flat normals on painted brushwork.
    const gain=course?64:94;
    map[k]=128+gain*(dx*.66+(height[x>1?l-1:l]-height[x<n-2?r+1:r])*.34);
    map[k+1]=128+gain*(dy*.66+(height[y>1?t-n:t]-height[y<n-2?b+n:b])*.34);
  }
  return new Uint8Array(map.buffer);
}

// Both paintings have matching east/west courses. The flagstone crossing
// the north edge is cut off, so close its lip against moss sampled from
// the same painting before wrapping. Keep the centre of each slab intact.
export function wrapStone(rgb,n,wild){
  if(wild){
    for(let x=Math.floor(n*.435);x<n*.865;x++){
      const u=x/n-.64;
      const lip=n*(.013+.97*u*u+.002*Math.sin(61*u));
      for(let y=0;y<lip+5;y++){
        const i=(y*n+x)*4,j=((y%32)*n+x-Math.floor(n*.39))*4;
        const edge=clamp(.5+(y-lip)*.17);
        const rim=.76+.33*clamp(1-Math.abs(y-lip-2)/4);
        for(let k=0;k<3;k++)rgb[i+k]=rgb[i+k]*edge*rim+rgb[j+k]*(1-edge);
      }
    }
  }
  // Match colour and height *before* extracting slopes or generating mips.
  for(const step of [4,4*n]){
    const across=step===4?n*4:4,band=step===4?15:wild?10:2;
    for(let row=0;row<n;row++)for(let d=0;d<band;d++){
      const lo=row*across+step*d,hi=row*across+step*(n-1-d);
      for(let k=0;k<3;k++){
        const delta=(rgb[hi+k]-rgb[lo+k])*.5*(1-d/band)**2;
        const a=Math.round(rgb[lo+k]+delta),b=Math.round(rgb[hi+k]-delta);
        rgb[lo+k]=a;rgb[hi+k]=b;
      }
    }
  }
  // Adjacent rows start at different horizontal offsets. Fade just the
  // edge texels to the average bed so the shifted rows also meet exactly.
  const width=wild?7:2;
  for(let k=0;k<3;k++){
    let bed=0;
    for(let x=0;x<n;x++)bed+=rgb[4*x+k];
    bed/=n;
    for(let d=0;d<width;d++)for(let x=0;x<n;x++){
      const top=4*(d*n+x)+k,bottom=4*((n-1-d)*n+x)+k;
      const blend=(1-d/width)**2;
      rgb[top]+=(bed-rgb[top])*blend;
      rgb[bottom]+=(bed-rgb[bottom])*blend;
    }
  }
}

// Set the broad, nearly flush harbour slabs against one another. Clip
// each stone to its neighbours' bisectors, then round the chipped corners.
export function layYard(c){
  let seed=739;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const stones=[];
  for(let j=-5;j<=5;j++)for(let i=-4;i<=4;i++){
    stones.push([(i+(j%2)*.44+rand()*.46)*31,(j+rand()*.5)*24]);
  }
  c.fillStyle="#363636";c.fillRect(-108,-108,216,216);
  for(const [x,y] of stones){
    let rim=[[-128,-128],[128,-128],[128,128],[-128,128]];
    for(const [a,b] of stones){
      const u=a-x,v=b-y,d=Math.hypot(u,v);
      if(!d||d>81)continue;
      const distance=([i,j])=>((i-x)*u+(j-y)*v)/d-d/2+.24;
      const next=[];
      for(let k=0;k<rim.length;k++){
        const p=rim[k],q=rim[(k+1)%rim.length],m=distance(p),n=distance(q);
        if(m<=0)next.push(p);
        if((m<=0)!==(n<=0))next.push([p[0]+(q[0]-p[0])*m/(m-n),p[1]+(q[1]-p[1])*m/(m-n)]);
      }
      rim=next;
    }
    if(!rim.length)continue;
    const path=new Path2D();
    for(let i=0;i<rim.length;i++){
      const [a,b]=rim[i],[u,v]=rim[(i+1)%rim.length];
      const [l,t]=rim[(i+rim.length-1)%rim.length];
      const f=.11+rand()*.16;
      path.lineTo(a+(l-a)*f,b+(t-b)*f);
      path.quadraticCurveTo(a,b,a+(u-a)*f,b+(v-b)*f);
    }
    path.closePath();
    const grey=Math.round(134+rand()*36);
    c.fillStyle="rgb("+grey+","+grey+","+grey+")";c.fill(path);
    c.lineJoin="round";
    c.strokeStyle="#c6c6c6";c.lineWidth=.87;c.stroke(path);
    c.strokeStyle="#444444";c.lineWidth=.29;c.stroke(path);
  }
}

export function bakePaving(){
  const n=pavingSize,stride=n*n*4;
  const tile=typeof document==="undefined"?new OffscreenCanvas(n,n):document.createElement("canvas");
  tile.width=tile.height=n;
  const c=tile.getContext("2d",{willReadFrequently:true});
  const data=new Uint8Array(pavingLayers*stride);
  for(const [i,name] of ["wild-slate","cut-slate"].entries()){
    paint(c,name,0,n/2,n,n,n);
    const rgb=c.getImageData(0,0,n,n).data;
    wrapStone(rgb,n,i===0);
    data.set(rgb,i*stride);
    data.set(packRelief(rgb,n),(i+2)*stride);
  }
  c.translate(n/2,n/2);c.scale(n/courtSpan,n/courtSpan);
  layCourt(c);
  data.set(packRelief(c.getImageData(0,0,n,n).data,n,true),4*stride);
  c.scale(courtSpan/yardSpan,courtSpan/yardSpan);
  layYard(c);
  data.set(packRelief(c.getImageData(0,0,n,n).data,n,true),5*stride);
  return data;
}
