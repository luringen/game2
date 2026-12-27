import {paint,forestSheets} from "./harbor-sprites.js";

export const pavingSize=1254,roadSize=2048;
// Layers 0–4 hold the court's slate, courses, treasury and coastal ridge.
export function forestLayer(name){
  const i=forestSheets.indexOf(name);
  if(i<0)throw Error("Unknown forest material: "+name);
  return 5+2*i;
}
export const pavingLayers=5+2*forestSheets.length,yardSpan=216;
// Spans in Campaign chart units at the normal gameplay zoom.
export const cutSpan=[266,242];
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
export function packRelief(rgb,n,course=false,material="stone"){
  const count=n*n,height=new Float32Array(count),map=new Uint8ClampedArray(4*count);
  const moss=material==="Dense_Moss",soil=material==="Forest_Soil";
  const shale=material==="Mossy_Rock",leaf=material==="Forest_Detail";
  for(let i=0;i<count;i++){
    const k=4*i,b=rgb[k+2];
    if(material!=="stone"){
      const r=rgb[k],g=rgb[k+1];
      // Isolate the grey faces and the russet leaf silhouettes from their
      // beds. Keep all three source channels for lighting, even at low LOD.
      let mask=0;
      if(shale||leaf){
        const x=i%n,y=Math.floor(i/n);
        // Keep a transparent gutter where adjacent cells change orientation.
        const border=clamp(Math.min(x,n-1-x,y,n-1-y)/(n*.03));
        mask=border*(shale?clamp((b-.42*g-4)/8):clamp((r-g+8)/16));
        rgb[k+3]=255*mask;
      }
      const value=clamp((g-24)/78);
      height[i]=material==="rock"?.34+value*.48:
        soil?.32+.29*clamp((r-35)/25):.27+value*.50+mask*(shale?.32:.11);
      map[k+2]=(material==="rock"?224:moss?249:soil?236:244)-value*25-mask*(shale?47:14);
      map[k+3]=height[i]*255;
      continue;
    }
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
    const gain=course?64:material==="stone"?94:55;
    map[k]=128+gain*(dx*.66+(height[x>1?l-1:l]-height[x<n-2?r+1:r])*.34);
    map[k+1]=128+gain*(dy*.66+(height[y>1?t-n:t]-height[y<n-2?b+n:b])*.34);
  }
  // Match wrapped tangent slopes too. Height and roughness already
  // match because the full-colour source was closed before this pass.
  if(material!=="stone"&&material!=="rock")wrapVerge(map,n);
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

function tileContext(n){
  const tile=typeof document==="undefined"?new OffscreenCanvas(n,n):document.createElement("canvas");
  tile.width=tile.height=n;
  const c=tile.getContext("2d",{willReadFrequently:true});
  c.imageSmoothingQuality="high";
  return c;
}

// Lay the interlocking olive sheet intact, then cut six extra courses on
// the painted mortar lines. Both halves meet at vertical joints. Different
// course lengths and pairings keep neighbouring chipped corners distinct.
export function bakeRoad(){
  const n=roadSize,c=tileContext(n),source=tileContext(pavingSize);
  paint(source,"ruin-cut",0,627,1254,1254,1254);
  const extra=source.getImageData(0,0,1254,1254);
  for(let i=0;i<extra.data.length;i+=4){
    const p=extra.data,v=p[i+1];
    // Match the second painting to the original grey-green mineral pigment.
    p[i]=.79*v+1;
    p[i+1]=.90*v+1;
    p[i+2]=.79*v;
  }
  source.putImageData(extra,0,0);
  const courses=[0,164,305,453,586,715,846,976,1109,1254];
  let y=0;
  for(const [left,right,join,h] of [[0,6,968,145],[4,2,1145,133],[7,1,1000,123],
                                   [3,8,926,129],[5,0,1128,140],[8,4,1020,124]]){
    const row=(i,x,w)=>c.drawImage(source.canvas,0,courses[i],1254,courses[i+1]-courses[i],x,y,w,h);
    row(left,0,join);row(right,join,n-join);
    y+=h;
  }
  paint(c,"cut-slate",0,560,n,1120,n-y);
  paint(c,"cut-slate",0,1584,n,928,n-y);
  const rgb=c.getImageData(0,0,n,n).data;
  wrapStone(rgb,n,false);
  const data=new Uint8Array(8*n*n);
  data.set(rgb);data.set(packRelief(rgb,n),rgb.length);
  return data;
}

// Keep full colour on every painted surface. Only the matching physical
// properties share channels (tangent slope, roughness and height for AO).
export function wrapVerge(rgb,n){
  const band=Math.max(2,n>>5);
  for(const step of [4,4*n]){
    const across=step===4?n*4:4;
    for(let row=0;row<n;row++)for(let d=0;d<band;d++)for(let k=0;k<3;k++){
      const a=k+row*across+step*d,b=k+row*across+step*(n-1-d);
      const delta=(rgb[b]-rgb[a])*.5*(1-d/band)**2;
      rgb[a]=Math.round(rgb[a]+delta);
      rgb[b]=Math.round(rgb[b]-delta);
    }
  }
}

export function bakePaving(){
  const n=pavingSize,stride=n*n*4,c=tileContext(n);
  const data=new Uint8Array(pavingLayers*stride);
  // Only the centre engraving still needs a sample of the old uncut slate.
  paint(c,"wild-slate",0,n/2,n,n,n);
  const face=c.getImageData(0,0,n,n).data;
  wrapStone(face,n,true);
  data.set(face);
  for(const name of ["ruin-rock",...forestSheets]){
    const ridge=name==="ruin-rock",i=ridge?3:forestLayer(name);
    paint(c,name,0,n/2,n,n,n);
    const rgb=c.getImageData(0,0,n,n).data;
    wrapVerge(rgb,n);
    const relief=packRelief(rgb,n,false,ridge?"rock":name);
    data.set(rgb,i*stride);
    data.set(relief,(i+1)*stride);
  }
  c.translate(n/2,n/2);c.scale(n/courtSpan,n/courtSpan);
  layCourt(c);
  data.set(packRelief(c.getImageData(0,0,n,n).data,n,true),stride);
  c.scale(courtSpan/yardSpan,courtSpan/yardSpan);
  layYard(c);
  data.set(packRelief(c.getImageData(0,0,n,n).data,n,true),2*stride);
  return data;
}
