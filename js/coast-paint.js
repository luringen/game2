import {paint,coastCells} from "./harbor-sprites.js";
import {wrapVerge} from "./paving.js";
import {compressColor} from "./coast-bc7.js";

// Each 4K atlas cell and standalone ground painting gets its own 2K layer.
// The 512 array carries their relief, then four trim reliefs and their colours.
// No blending between neighbouring swatches, even in the final 1x1 mip.
export const paintSize=2048,reliefSize=512;
const cells=Object.entries(coastCells).flatMap(([name,labels])=>labels.map((label,cell)=>({name,cell,label})));
export const coastNames=cells.map(c=>c.label);
const trimCount=coastCells.rigging.length;
export const paintCount=cells.length-trimCount,reliefCount=cells.length+trimCount;
export function coastRelief(a,b,id){
  const rough=[.69,.75,.79,.91,.65,.63,.24,.89,.72,.91,.88,.94,.38,.77,.91,.35];
  const depth=[2.6,2.4,1.9,1.8,1.14,2.2,.75,1.8,2.45,1.3,1.3,1.1,.47,.59,1.2,.32];
  const n=reliefSize,last=n-1;
  const heights=new Float32Array(n*n);
  for(let i=0;i<heights.length;i++){
    const l=(a[i*4]*.29+a[i*4+1]*.6+a[i*4+2]*.11);
    heights[i]=id===0?l+Math.min(0,l-43)*1.5:l;
  }
  // Wrapped two-scale derivatives. A local height deficit estimates
  // cavity occlusion, with softer cutoffs on organic materials.
  const strength=depth[id],z2=(128/strength)**2;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const row=y*n,i=row+x,k=i*4;
    const dx=heights[row+((x-1)&last)]-heights[row+((x+1)&last)]+
             .35*(heights[row+((x-3)&last)]-heights[row+((x+3)&last)]);
    const dy=heights[((y-1)&last)*n+x]-heights[((y+1)&last)*n+x]+
             .35*(heights[((y-3)&last)*n+x]-heights[((y+3)&last)*n+x]);
    const surround=heights[row+((x-5)&last)]+heights[row+((x+5)&last)]+
                   heights[((y-5)&last)*n+x]+heights[((y+5)&last)*n+x];
    const pit=Math.max(0,.25*surround-heights[i]);
    const scale=128/Math.sqrt(dx*dx+dy*dy+z2);
    b[k]=128+scale*dx;b[k+1]=128+scale*dy;
    b[k+2]=255*rough[id]+Math.min(38,pit*strength)-Math.min(17,(Math.abs(dx)+Math.abs(dy))*.31);
    b[k+3]=255-Math.min(128,pit*strength*1.95);
  }
  wrapVerge(b,reliefSize,4);
}

export function bakeCoast(bc7=false){
  const pack=bc7?compressColor(paintSize,paintCount):null;
  const pigment=pack?.data??new Uint8Array(4*paintSize**2*paintCount);
  const relief=new Uint8ClampedArray(4*reliefSize**2*reliefCount);
  const c=typeof document==="undefined"?new OffscreenCanvas(1,1):document.createElement("canvas");
  c.width=c.height=paintSize;
  const pen=c.getContext("2d",{willReadFrequently:true});
  pen.imageSmoothingQuality="high";
  const length=4*reliefSize**2;
  for(let id=0;id<coastNames.length;id++){
    const {name,cell}=cells[id];
    if(id<paintCount){
      paint(pen,name,cell,paintSize/2,paintSize,paintSize,paintSize);
      const data=pen.getImageData(0,0,paintSize,paintSize).data;
      wrapVerge(data,paintSize);
      if(pack)pack.write(data,id);
      else pigment.set(data,id*data.length);
    }
    paint(pen,name,cell,reliefSize/2,reliefSize,reliefSize,reliefSize);
    const data=pen.getImageData(0,0,reliefSize,reliefSize).data;
    wrapVerge(data,reliefSize);
    if(id>=paintCount)relief.set(data,(id+trimCount)*length);
    coastRelief(data,relief.subarray(id*length,(id+1)*length),id);
  }
  return {pigment,levels:pack?.levels,relief:new Uint8Array(relief.buffer)};
}

// Albedo enters in the same authored sRGB space as mesh tints. Normals,
// roughness and cavity coverage stay linear throughout.
export const coastPaint=`
uniform highp sampler2DArray pigment,coast;
${coastNames.map((name,i)=>"const float "+name+"ID="+i+".;").join("\n")}
vec3 dye(float id,vec2 p){return texture(pigment,vec3(p,id)).rgb;}
vec4 wearAt(float id,vec2 p){return texture(coast,vec3(p,id));}
vec3 trimAt(float id,vec2 p){return texture(coast,vec3(p,id+${trimCount}.)).rgb;}
vec2 reliefAt(vec4 layer){return layer.xy*(255./128.)-1.;}
`;
