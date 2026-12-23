// Pre-bake embroidered and enamel surfaces once. All dimensions below are
// texture pixels. The meshes own the actual dimensions and perspective.
import {rug} from "./lounge.js";
import {embroidery} from "./nocturne.js";
import {HUB_MAPS} from "./map.js";

function atlas(broadcast){
  const c=document.createElement("canvas");
  c.width=c.height=2048;
  const g=c.getContext("2d");
  g.save();
  g.scale(2,2);
  rug(g,475,376,930,734);
  embroidery(g,475,376);
  g.globalCompositeOperation="source-atop";
  g.fillStyle="#66082047";g.fillRect(0,0,950,752);
  g.restore();
  g.save();g.translate(0,1508);g.scale(2,2);
  rug(g,310,82,604,154);
  for(const x of [154,224,294,364]){
    g.save();g.translate(x,82);g.fillStyle="#ffd373cf";
    g.fill(new Path2D("M-12 -17L11 0L-12 17L-4 0Z"));g.restore();
  }
  g.restore();
  // Enamel medallion and flag share the same eight-arm device.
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
  g.fillStyle="#06353a";g.fillRect(1240,1512,512,512);
  for(const r of [244,228,198]){
    g.beginPath();g.arc(1496,1768,r,0,Math.PI*2);g.strokeStyle=gold;g.lineWidth=r===228?8:4;g.stroke();
  }
  for(let i=0;i<60;i++){
    const a=i/30*Math.PI;
    g.beginPath();g.arc(1496+212*Math.cos(a),1768+212*Math.sin(a),i%5?2.6:5,0,Math.PI*2);g.fillStyle=gold;g.fill();
  }
  kraken(1496,1765,250);
  g.fillStyle="#54223b";g.fillRect(1900,0,148,348);
  for(const x of [1906,1912,2032,2039]){g.fillStyle=gold;g.fillRect(x,0,3,348)}
  kraken(1974,195,78);
  g.drawImage(broadcast,0,0,1672,350,0,1844,1192,202);
  g.fillStyle="#14121a";g.fillRect(1755,1520,288,232);
  g.font="bold 21px Georgia";g.fillStyle="#ffdf99";g.textBaseline="middle";g.textAlign="center";
  g.fillText(HUB_MAPS[0].label,1899,1551,253);
  g.fillText("PRACTICE RANGE  \u2192",1899,1629,260);
  g.fillText("\u2190  LOUNGE",1899,1707,256);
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
export function bindLounge(gl,main,wood,stone,broadcast){
  gl.activeTexture(gl.TEXTURE8);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas(broadcast));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(gl.getUniformLocation(main,"inlayAtlas"),8);
  gl.activeTexture(gl.TEXTURE9);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,gl.createTexture());
  surfaces(gl,wood,stone);
  gl.uniform1i(gl.getUniformLocation(main,"grainMaps"),9);
}
