// Pre-bake embroidered and enamel surfaces once. All dimensions below are
// texture pixels. The meshes own the actual dimensions and perspective.

// Both the loading view and the 3D atlas use the same embroidery in deck units.
export function abyssalRug(g,x,y,runner=false){
  const a=runner?302:465,b=runner?77:367,pi=Math.PI;
  g.save();g.translate(x,y);
  g.fillStyle="#040e1b";g.fillRect(-a,-b,a*2,b*2);
  function stroke(path,color,width){
    g.strokeStyle=color;g.lineWidth=width;g.stroke(new Path2D(path));
  }
  for(const [d,color,width] of [[2,"#120e12",4],[6,"#d69d5c",2],[10,"#6e452b",1],[21,"#a97640",1],[25,"#ecc079",2]]){
    g.strokeStyle=color;g.lineWidth=width;g.strokeRect(d-a,d-b,2*(a-d),2*(b-d));
  }
  for(let i=0;i<4;i++){
    const u=i%2?b:a,v=i%2?a:b,n=Math.round((2*u-30)/21);
    g.strokeStyle="#936137";g.lineWidth=.85;g.beginPath();g.moveTo(15-u,15-v);g.lineTo(u-15,15-v);g.stroke();
    for(let j=0;j<=n;j++){
      g.save();g.translate(15-u+j*(2*u-30)/n,15-v);g.rotate(pi/4);
      const r=j%4?2.45:3.85;
      g.fillStyle=j%4?"#c38b4e":"#ffe1a0";g.fillRect(-r,-r,r*2,r*2);
      if(!(j%4)){g.fillStyle="#254452";g.fillRect(-2,-2,4,4)}
      g.restore();
    }
    g.rotate(pi/2);
  }
  g.save();g.beginPath();g.roundRect(28-a,28-b,2*a-56,2*b-56,runner?8:86);g.clip();
  const field=g.createRadialGradient(0,0,8,0,0,a);
  field.addColorStop(0,"#101a2b");field.addColorStop(.63,"#041421");field.addColorStop(1,"#072131");
  g.fillStyle=field;g.fillRect(-a,-b,2*a,2*b);
  // Nested, harmonically distorted soundings. Keep the centre clear around the table.
  for(let k=0;k<32;k++){
    const r=.42+k*.027+.013*Math.sin(k*1.22);
    g.beginPath();
    for(let j=0;j<=560;j++){
      const t=2*pi*j/560;
      const swell=.092*Math.sin(6*t+1.6*r)+.034*Math.cos(13*t-4*r)+.019*Math.sin(18*t+6*r);
      const u=Math.cos(t),v=Math.sin(t),s=r+swell;
      g.lineTo(a*s*u*(1+.31*v*v),b*s*v*(1+.31*u*u));
    }
    g.closePath();
    g.strokeStyle=k%6===0?"#31e9c2":k%3===0?"#23ab92":"#217267";
    g.globalAlpha=Math.min(.91,.18+k*.048);
    g.lineWidth=runner?.88:k%6?1.06:2.1;g.stroke();
  }
  g.restore();
  if(runner){
    for(let i=-2;i<=2;i++){
      g.save();g.translate(i*78,0);g.fillStyle="#dfae6c";
      g.fill(new Path2D("M-12 -17L11 0L-12 17L-4 0Z"));g.restore();
    }
  }else{
    for(const s of [-1,1])for(const d of [-1,1]){
      g.save();g.translate(s*(a-32),d*(b-32));g.scale(-s,-d);
      stroke("M0 114 Q0 0 114 0 M3 59 L4 4 L59 3 Q19 18 3 59 M4 4 L29 29","#cc934d",2.4);
      stroke("M8 47 Q12 11 45 9 Q17 19 8 47 M13 13 Q40 8 31 16 Q21 23 13 13","#56a5a9",1.3);
      g.restore();
    }
  }
  g.restore();
}

export function seaChart(g,x,y,r){
  g.save();g.translate(x,y);g.scale(r/256,r/256);
  g.beginPath();g.arc(0,0,256,0,Math.PI*2);g.clip();
  const water=g.createLinearGradient(0,-240,0,235);
  water.addColorStop(0,"#05232c");water.addColorStop(.57,"#08666e");water.addColorStop(1,"#30ece3");
  g.fillStyle=water;g.fillRect(-256,-256,512,512);
  for(let i=0;i<16;i++){
    g.rotate(Math.PI/8);g.strokeStyle="#9bffff49";g.lineWidth=2;
    g.beginPath();g.moveTo(0,-235);g.lineTo(153,154);g.stroke();
  }
  for(const [u,v,size] of [[-110,-78,58],[27,-133,41],[144,-32,45],[-38,49,49],[96,110,37],[-138,108,17],[12,-42,12]]){
    g.beginPath();
    for(let i=0;i<80;i++){
      const t=i*Math.PI/40,k=size*(1+.28*Math.sin(t*3+u)+.18*Math.sin(7*t+v)+.09*Math.cos(19*t+u)+.05*Math.cos(31*t));
      g.lineTo(u+k*Math.cos(t)+.36*k*Math.sin(t),v+.8*k*Math.sin(t));
    }
    g.closePath();g.fillStyle="#40cfcd77";g.fill();g.strokeStyle="#9afff7";g.lineWidth=3;g.stroke();
  }
  g.setLineDash([9,7]);g.strokeStyle="#fff1ba";g.lineWidth=4;
  g.stroke(new Path2D("M-155 108 Q-38 168 48 14 T145 -54"));g.setLineDash([]);
  for(const radius of [219,240]){
    g.beginPath();g.arc(0,0,radius,0,Math.PI*2);g.strokeStyle="#ffd594";g.stroke();
  }
  g.restore();
}

function atlas(){
  const c=document.createElement("canvas");
  c.width=c.height=2048;
  const g=c.getContext("2d");
  g.save();
  g.scale(2,2);
  abyssalRug(g,475,376);
  g.restore();
  g.save();g.translate(0,1508);g.scale(2,2);
  abyssalRug(g,310,82,true);
  g.restore();
  // Kraken pennants.
  const gold="#ffcf80";
  function kraken(x,y,size){
    g.save();g.translate(x,y);g.scale(size/100,size/100);
    g.strokeStyle=gold;g.fillStyle=gold;g.lineCap="round";
    for(const s of [-1,1]){
      g.save();g.scale(s,1);g.lineWidth=6;
      for(const path of ["M5 -12 C22 18 59 -36 66 -12 Q70 1 57 -4",
        "M7 -10 Q24 4 53 4 C90 3 71 38 61 19","M3 -9 C7 25 50 17 45 45 Q40 58 31 43",
        "M0 -7 C-5 18 23 37 15 58 Q5 71 3 54"])g.stroke(new Path2D(path));
      g.restore();
    }
    g.fill(new Path2D("M0 0 C-28 -9 -43 -58 0 -58 C43 -58 28 -9 0 0"));
    for(const s of [-1,1]){
      g.fillStyle="#061719";g.beginPath();g.arc(s*13,-17,6,0,Math.PI*2);g.fill();
      g.fillStyle="#6ffff2";g.beginPath();g.arc(s*13,-17,3.8,0,Math.PI*2);g.fill();
    }
    g.restore();
  }
  seaChart(g,1496,1768,256);
  g.fillStyle="#54223b";g.fillRect(1900,0,148,348);
  for(const x of [1906,1912,2032,2039]){g.fillStyle=gold;g.fillRect(x,0,3,348)}
  kraken(1974,195,78);
  // Sepia island chart in an engraved border.
  g.fillStyle="#d6b381";g.fillRect(1770,1770,256,256);
  g.strokeStyle="#80452d";g.lineWidth=4;g.strokeRect(1780,1780,236,237);
  for(let i=0;i<4;i++){
    g.beginPath();
    for(let j=0;j<20;j++){
      const r=26+13*Math.cos(i+13*j)+11*Math.cos(17*j);
      g.lineTo(1842+99*(i%2)+Math.cos(j*.314)*r,1836+99*(i>>1)+Math.sin(j*.314)*r*1.35);
    }
    g.closePath();g.stroke();
  }
  g.setLineDash([6,7]);g.stroke(new Path2D("M1800 1938Q1870 1970 1888 1850 T1990 1923"));
  return c;
}

// RG stores tangent normals, B roughness, A micro-occlusion. Derived from
// real oak and slate luminance, with a separate pebbled hide in layer two.
function surfaces(gl,wood,stone){
  const size=512;
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const c=canvas.getContext("2d",{willReadFrequently:true});
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY,10,gl.RGBA8,size,size,3);
  const height=new Float32Array(size*size),pixels=new Uint8Array(size*size*4);
  const index=(x,y)=>(x&511)+((y&511)<<9);
  let seed=812;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const [layer,src] of [wood,stone,null].entries()){
    if(src){
      c.drawImage(src,0,0,size,size);
      const data=c.getImageData(0,0,size,size).data;
      for(let i=0;i<height.length;i++)height[i]=(data[i*4]+data[i*4+1]*2+data[i*4+2])/250;
    }else{
      for(let i=0;i<height.length;i++)height[i]=random()*.29+.38;
      for(let j=0;j<17000;j++){
        const x=random()*size|0,y=random()*size|0;
        for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){
          height[index(x+u,y+v)]+=.2*Math.max(0,1.-(u*u+v*v)*.22);
        }
      }
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=index(x,y),h=height[i];
      const u=height[index(x-1,y)]-height[index(x+1,y)],v=height[index(x,y-1)]-height[index(x,y+1)];
      const l=127/Math.hypot(u,v,1.3);
      pixels.set([128+l*u,128+l*v,Math.min(243,89+56*h+layer*11),Math.min(255,168+130*h-30*(Math.abs(u)+Math.abs(v)))],i*4);
    }
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,layer,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  }
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
}
// Bake the ship timber once, at the resolution of the original boards. The
// source has blue and orange highlights painted into the grain. Remove their
// colour and most of the broad exposure variation before relighting in 3D.
// RG tangent normal, B roughness, A neutral reflectance (including caulking).
function shipTimber(gl,wood){
  const width=wood.naturalWidth,h=wood.naturalHeight;
  const overlap=48,w=width-overlap;
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=h;
  const c=canvas.getContext("2d",{willReadFrequently:true});
  c.drawImage(wood,0,0);
  // Use a low-pass copy only for the local exposure estimate. Preserve
  // the full-resolution ridges, recessed joints and highlights on the studs.
  const pixels=c.getImageData(0,0,width,h).data;
  const tw=Math.ceil(width/32),th=Math.ceil(h/32);
  c.imageSmoothingQuality="high";
  c.drawImage(wood,0,0,tw,th);
  c.drawImage(canvas,0,0,tw,th,0,0,width,h);
  const low=c.getImageData(0,0,width,h).data;
  const relief=new Uint8Array(w*h);
  // Cross-fade the stud-free ends before taking the wrapped derivatives.
  const luma=k=>(pixels[k]+2*pixels[k+1]+pixels[k+2])*.25;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,k=4*(y*width+x);
    let v=luma(k),avg=low[k+1];
    if(x<overlap){
      const t=1-x/overlap,end=k+4*w;
      v+=(luma(end)-v)*t;
      avg+=(low[end+1]-avg)*t;
    }
    relief[i]=Math.round(v);
    low[i]=Math.round(avg);
  }
  for(let y=0;y<h;y++){
    const up=(y+h-1)%h*w,down=(y+1)%h*w;
    for(let x=0,i=y*w;x<w;x++,i++){
      const k=4*i,v=relief[i],grain=v-32-(low[i]-31)*.72;
      const u=relief[x?i-1:i+w-1]-relief[x<w-1?i+1:i-w+1];
      const t=relief[up+x]-relief[down+x];
      const scale=127/Math.sqrt(70*70+u*u+t*t);
      pixels[k]=128+scale*u;
      pixels[k+1]=128+scale*t;
      pixels[k+2]=Math.max(87,155-.77*grain+Math.max(0,17-v)*3);
      pixels[k+3]=Math.max(12,128+grain*1.29-Math.max(0,17-v)*5.2);
    }
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(pixels.buffer,0,w*h*4));
  gl.generateMipmap(gl.TEXTURE_2D);
}
export function bindLounge(gl,main,wood,stone){
  gl.activeTexture(gl.TEXTURE8);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(gl.getUniformLocation(main,"inlayAtlas"),8);
  gl.activeTexture(gl.TEXTURE9);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,gl.createTexture());
  surfaces(gl,wood,stone);
  gl.uniform1i(gl.getUniformLocation(main,"grainMaps"),9);
  gl.activeTexture(gl.TEXTURE11);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  shipTimber(gl,wood);
  gl.uniform1i(gl.getUniformLocation(main,"timber"),11);
}
