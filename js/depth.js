// Orthographic software renderer for articulated solid models. Intersect each
// view ray with an oriented ellipsoid, keeping only the nearest surface.
// Coordinates are in deck units. +Z points toward the camera.
const S=2,W=92*S,H=84*S,ox=W/2,oy=52*S;
const surface=document.createElement("canvas");
surface.width=W;surface.height=H;
const ctx=surface.getContext("2d");
const pixels=ctx.createImageData(W,H),rgba=pixels.data;
const depth=new Float32Array(W*H),hands=new Uint8Array(W*H);
const colors=new Map();
let flash,light,hand=false;
let left,top,right,bottomRow,hx,hy,hr,hb;
export function begin(hit,sky){
  flash=hit*100;light=1-(sky?.strength||0)*.14;
  left=hx=W;top=hy=H;right=bottomRow=hr=hb=0;
  depth.fill(-999);rgba.fill(0);hands.fill(0);
}
export function fingers(on){hand=on}
export function solid(p,u,v,w,color){
  let rgb=colors.get(color);
  if(!rgb){
    const hex=parseInt(color.slice(1),16);
    rgb=[hex>>16,(hex>>8)&255,hex&255,color[0]==="+"?1:color[0]==="!"?2:0];
    colors.set(color,rgb);
  }
  // Inverse covariance of the three scaled, orthogonal model axes.
  const a=1/(u[0]**2+u[1]**2+u[2]**2)**2;
  const b=1/(v[0]**2+v[1]**2+v[2]**2)**2;
  const d=1/(w[0]**2+w[1]**2+w[2]**2)**2;
  const q=(i,j)=>a*u[i]*u[j]+b*v[i]*v[j]+d*w[i]*w[j];
  const xx=q(0,0),xy=q(0,1),xz=q(0,2),yy=q(1,1),yz=q(1,2),zz=q(2,2);
  const x0=ox+p[0]*S,y0=oy+p[1]*S;
  const dx=S*Math.hypot(u[0],v[0],w[0]),dy=S*Math.hypot(u[1],v[1],w[1]);
  const l=Math.max(0,Math.floor(x0-dx)),r=Math.min(W,x0+dx);
  const first=Math.max(0,Math.floor(y0-dy));
  const bottom=Math.min(H,Math.ceil(y0+dy)),metal=rgb[3]===1,lit=rgb[3]===2;
  left=Math.min(l,left);top=Math.min(first,top);
  right=Math.max(right,Math.ceil(r));bottomRow=Math.max(bottomRow,bottom);
  if(hand){
    hx=Math.min(hx,l);hy=Math.min(hy,first);
    hr=Math.max(hr,Math.ceil(r));hb=Math.max(hb,bottom);
  }
  for(let j=first;j<bottom;j++){
    const y=(j+.5-y0)/S;
    for(let i=l;i<r;i++){
      const x=(i+.5-x0)/S,h=x*xz+y*yz;
      const det=h*h-zz*(x*x*xx+2*x*y*xy+y*y*yy-1);
      if(det<=0)continue;
      const nz=Math.sqrt(det),z=(nz-h)/zz,k=j*W+i;
      if(p[2]+z<=depth[k])continue;
      depth[k]=p[2]+z;hands[k]=hand;
      const nx=x*xx+y*xy+z*xz,ny=x*xy+y*yy+z*yz;
      const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
      const sun=Math.max(0,(-.43*nx-.73*ny+.53*nz)*inv);
      const rim=Math.max(0,(nx*.8-ny*.6)*inv);
      const spec=Math.max(0,(-.24*nx-.43*ny+.87*nz)*inv);
      const spec2=spec*spec,spec4=spec2*spec2,spec9=spec4*spec4*spec;
      const shine=flash+(lit?48:metal?136*spec9*spec9:28*spec9);
      const rim3=rim*rim*rim;
      const lum=lit?1.15:light*(.42+.76*sun+.24*rim3)*(metal?.85+.25*Math.cos(ny*inv*11):1);
      const idx=k*4;
      rgba[idx]=rgb[0]*lum+shine;
      rgba[idx+1]=rgb[1]*lum+shine+rim3*rim*24;
      rgba[idx+2]=rgb[2]*lum+shine+rim3*rim*48+6;
      rgba[idx+3]=255;
    }
  }
}
export function project(c,weapon,behind){
  // Screen-space contact shadows and narrow ink silhouettes.
  for(let j=Math.max(1,top);j<Math.min(H-1,bottomRow);j++){
    for(let k=j*W+Math.max(1,left);k<j*W+Math.min(W-1,right);k++){
      const z=depth[k];
      if(z===-999)continue;
      const occlusion=Math.max(depth[k-W],depth[k-1])-z;
      const edge=z-Math.min(depth[k-W],depth[k+W],depth[k-1],depth[k+1]);
      const shade=edge>3?.47:occlusion>1.5?.71:1;
      if(shade<1)for(let i=k*4;i<k*4+3;i++)rgba[i]*=shade;
    }
  }
  if(behind)weapon();
  blit(c,left,top,right,bottomRow);
  if(!behind&&weapon){
    weapon();
    // Only the visible fingers curl over the weapon.
    for(let y=hy;y<hb;y++){
      for(let k=y*W+hx;k<y*W+hr;k++)if(!hands[k])rgba[k*4+3]=0;
    }
    blit(c,hx,hy,hr,hb);
  }
}

function blit(c,x,y,r,b){
  if(r<=x||b<=y)return;
  // Filtering can sample the adjacent texel when the camera is fractional.
  ctx.clearRect(x-2,y-2,r-x+4,b-y+4);
  ctx.putImageData(pixels,0,0,x,y,r-x,b-y);
  c.drawImage(surface,x,y,r-x,b-y,(x-ox)/S,(y-oy)/S,(r-x)/S,(b-y)/S);
}

// View-dependent albedo. Decode once, then sample straight from the atlas.
// Coordinates wrap in both directions including the 63 -> 0 turn.
const pending=[];
function load(src,w=0,h=0){
  const image=new Image(),map={};
  image.src=src;
  pending.push(image.decode().then(sample).catch(error=>console.error(src,error)));
  function sample(){
    const canvas=document.createElement("canvas");
    canvas.width=w||image.naturalWidth;canvas.height=h||image.naturalHeight;
    const c=canvas.getContext("2d");
    c.imageSmoothingQuality="high";
    c.drawImage(image,0,0,canvas.width,canvas.height);
    map.width=canvas.width;map.data=c.getImageData(0,0,canvas.width,canvas.height).data;
  }
  return map;
}
const hems=load("img/hex-kit.png",768,512);
const kit=load("img/gauntlets.png",687,573);
const rows={jet:0,rook:1,astra:1,hex:2,pearl:2,echo:2,brine:3,wick:3,dredge:4,jarl:4};
const turns=new Map(Object.keys(rows).map(k=>[k,load("img/turns/"+k+".webp")]));
await Promise.all(pending);
// Project a painted surface onto the depth buffer. The depth at each side
// falls away from the convex centre so near sleeves can pass in front.
function stamp(map,x,y,z,w,h,angle,tx,ty,tw,th,curve=0,opacity=1,mask=null,offset=0,blend=0){
  if(!map.data||opacity<=0)return;
  const co=Math.cos(angle),si=Math.sin(angle);
  const cx=ox+x*S,cy=oy+y*S;
  const dx=(Math.abs(co*w)+Math.abs(si*h))*S*.5;
  const dy=(Math.abs(si*w)+Math.abs(co*h))*S*.5;
  const l=Math.max(0,Math.floor(cx-dx)),r=Math.min(W,Math.ceil(cx+dx));
  const first=Math.max(0,Math.floor(cy-dy)),last=Math.min(H,Math.ceil(cy+dy));
  left=Math.min(left,l);right=Math.max(right,r);top=Math.min(top,first);bottomRow=Math.max(bottomRow,last);
  if(hand){hx=Math.min(l,hx);hy=Math.min(first,hy);hr=Math.max(r,hr);hb=Math.max(last,hb)}
  const data=map.data;
  for(let j=first;j<last;j++){
    for(let i=l;i<r;i++){
      const u=.5+((i-cx)*co+(j-cy)*si)/(w*S);
      const v=.5+((j-cy)*co-(i-cx)*si)/(h*S);
      if(u<0||u>=1||v<0||v>=1)continue;
      if(mask&&(v>mask[2]||(v>mask[0]&&Math.abs(u-.5)>mask[1])))continue;
      const k=j*W+i,d=z-curve*(u-.5)**2;
      if(d<depth[k]-.01)continue;
      const src=4*(Math.floor(ty+th*v)*map.width+Math.floor(tx+tw*u));
      const second=src+offset;
      const a0=data[src+3]*(1-blend),a1=data[second+3]*blend;
      const alpha=a0+a1;
      if(alpha<16)continue;
      const p=k*4,a=opacity*alpha/255;
      for(let n=0;n<3;n++){
        const color=(data[src+n]*a0+data[second+n]*a1)/alpha;
        rgba[p+n]=(color*light+flash)*a+rgba[p+n]*(1-a);
      }
      rgba[p+3]=255*a+rgba[p+3]*(1-a);
      depth[k]=d;hands[k]=hand;
    }
  }
}
const masks={
  jet:[.65,.142,.97],wick:[.86,.24,.96],hex:[.716,.301,.806],pearl:[.74,.139,.95],
  brine:[.67,.135,.94],rook:[.735,.145,.97],dredge:[.69,.2,.96],jarl:[.63,.18,.96],
  astra:[.66,.14,.95],echo:[.76,.17,.95]
};
export function relief(key,angle,root,step,lean,scale){
  const map=turns.get(key)??turns.get("rook");
  const frame=(angle*32/Math.PI%64+64)%64;
  const dim=(key==="hex"?52:key==="wick"?51:48)*scale;
  const pitch=Math.sin(angle),tilt=step*.038+lean*.028;
  const x=root[0],y=root[1]+(key==="hex"?-18:-15);
  const mask=masks[key]??masks.rook;
  const n=Math.floor(frame),next=(n+1)%64;
  const offset=512*((next>>3)-(n>>3)+(next%8-n%8)*map.width);
  stamp(map,x,y,15,dim,dim,tilt,(n>>3)*128,(n%8)*128,128,128,38,1,mask,offset,frame-n);
  if(key!=="hex")return;
  const side=Math.cos(angle);
  const lateral=Math.abs(side);
  const turn=Math.min(1,Math.max(0,(lateral-.68)*3.3));
  const width=37-5*lateral,cy=root[1]+7;
  if(turn<1)stamp(hems,x,cy,17,width,21,step*.045,pitch<0?518:6,36,244,198,26,1-turn);
  if(turn>0)stamp(hems,x,cy,17,side<0?-width:width,21,step*.045,279,36,205,198,26,turn);
}
export function shoe(key,p,side,front,size,lift){
  const [x,y,z]=p;
  const a=side*lift*.23;
  if(key==="hex"){
    stamp(hems,x+side*2,y+2,z+5,side<0?-13:13,10,a,573,320,154,124);
    return;
  }
  const row=rows[key]??1,t=Math.min(1,Math.max(0,(Math.abs(side)-.35)*2.3));
  if(t<1)stamp(kit,x,y,z+6,11*size,12*size,a,front<0?579:463,row*114.5+3,107,109,0,1-t);
  if(t>0)stamp(kit,x+side*1.6,y,z+6,Math.sign(side)*13*size,12*size,a,347,row*114.5+3,112,109,0,t);
}
export function glove(key,wrist,elbow,side,open,near,free,t){
  const [x,y,z]=wrist;
  const dir=x<elbow[0]?-1:1;
  const a=Math.atan2((y-elbow[1])*dir,Math.abs(x-elbow[0]));
  const plane=near?22:key==="hex"&&free?z+10:z+4;
  if(key==="hex"&&free){
    stamp(hems,x,y-2,plane,side*14,22,.15*Math.sin(t*4),309,269,143,225);
  }else if(key==="hex"){
    const d=Math.hypot(x-elbow[0],y-elbow[1]);
    const width=Math.max(16,Math.min(25,d+10));
    const dx=width*.36,dy=3.8;
    stamp(hems,x-dir*dx*Math.cos(a)-dy*Math.sin(a),y-dir*dx*Math.sin(a)+dy*Math.cos(a),
      plane,dir*width,15,a,25,306,222,167);
  }else{
    const row=rows[key]??1;
    const bent=Math.abs(Math.sin(a))>.8;
    stamp(kit,x-dir*2,y,plane,dir*12,10,bent?0:a,open>.4?226:bent?120:4,row*114.5+4,109,107);
  }
}
