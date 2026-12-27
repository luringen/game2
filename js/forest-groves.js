// The vertex attributes of the original masonry stream stay untouched.
// One compact record per planted surface, including its palette and yaw.
export const crate=2,berry=3,fern=4,shrub=5,sedge=6,emerald=7,torch=8,
  snag=9,banner=10,cask=11,keeper=12,wreck=13,ivyTrail=16,rootsTrail=17,jade=18,fernRock=19;
// Material IDs are stable even when the atlas packing changes.
// Keep the original material indices of the gate garden and pirate props.
export const cedars=[0,1,14,15],basalt=20,coastalFern=26;
export const spire=28;
export const arch=30,cascade=31,palmRidge=32,awning=33,rushes=34,falls=35,rootSpur=36;
export const palm=37,vinePalm=38,heliconia=39,anchorPlate=40;
export const fanPalm=41,windPalm=42,banana=43,curtainPalm=44;
export const capstone=45,inset=46,pendant=47;
export const isCedar=id=>cedars.includes(id)||id===spire||id===spire+1;
export const isCliff=id=>id>=basalt&&id<coastalFern;
// In chart units relative to the compass. Reserve each spawn lookout for its flag.
export const isSignalGrove=(x,y)=>Math.abs(x)>400&&Math.abs(y)>380;
// The inner lane has four distinct pairs of obstacles. Only the two
// northern portal piers and the southern camp rocks are free of trees.
export const isPortalPier=(x,y)=>Math.round(Math.abs(x))===74&&Math.round(y)===-454;
export const isSouthPass=(x,y)=>Math.round(Math.abs(x))===74&&Math.round(y)===313;
export const leaves=[
  ["tropical-trees",0],["tropical-trees",1],["salvage",1],
  ["greenwake",3],["windward",2],["windward",3],["greenwake",6],["emerald-rune",0],["greenwake",8],
  ["salvage",5],["salvage",2],["salvage",0],["tidewatch",2],["isle-crags",4],
  ["tropical-trees",2],["tropical-trees",3],
  ...[0,1,2,3].map(i=>["ruin-garden",i]),
  ...["escarpment","headland"].flatMap(name=>[0,1,2,3].map(i=>[name,i])),
  ["tropical-trees",0],["tropical-trees",3],
  ["Emerald_Reef",0],["Emerald_Reef",1],["Emerald_Reef",2],
  ["smugglers",0],["smugglers",1],["Emerald_Reef",3],["smugglers",3],
  ...[0,1,2].map(i=>["Emerald_Cove",i]),["Corsair_Foundry",2],
  ...[0,1,2,3].map(i=>["Emerald_Palms",i]),
  ...[0,1,3].map(i=>["Corsair_Foundry",i])
];
// Cloth shares the texture array, but is sampled on the ship's curved sail mesh.
export const paintings=[...leaves,["standard",0]];

// Keep the bases at the stone edges, always on the camera-facing side.
// Explicit headings leave the seeded terrain and planted roots unchanged.
export function runeSites(cx,cy,place){
  for(const sx of [-1,1])for(const sy of [-1,1]){
    for(const [x,y,front,w] of [[395,114,32,14],[250,84,26,14],[388,413,14,12],
                               [246,361,16,11],[331,480,29,13],[119,326,18,12]]){
      place(cx+sx*x,cy+sy*y+front,w);
    }
  }
}
// Large trees share the same texel density as the landscape paintings.
// Reuse the two palm paintings on the narrow spires.
const largePages=["tropical-trees","tidewatch","smugglers"];
export const sailLayer=2+largePages.length;
const size=2048;
let small=0;
const rects=paintings.map(([sheet,cell],id)=>{
  if(sheet==="standard")return [0,0,1,sailLayer];
  // The plaque replaces the old anchor. Split the vacant ninth slot on
  // the coastal page between the two masonry surfaces and the lantern.
  if(sheet==="Corsair_Foundry"&&cell!==2)
    return [(1376+cell%2*341)/size,(1376+(cell>>1)*341)/size,317/size,2+largePages.indexOf("smugglers")];
  // Four small cutouts above the two spires, each with its own mip gutter.
  if(sheet==="Emerald_Cove"||sheet==="Corsair_Foundry"){
    const slot=sheet==="Corsair_Foundry"?3:cell;
    return [(.75+(slot%2)*.125)+8/size,.25+(slot>>1)*.125+8/size,240/size,1];
  }
  // Three columns on the coastal props page keep both sets near native
  // resolution with 16px gutters and no additional texture array layer.
  if(sheet==="smugglers"||sheet==="Emerald_Palms"||sheet==="Emerald_Reef"&&cell===3){
    const slot=sheet==="smugglers"?cell:sheet==="Emerald_Reef"?2:4+cell;
    return [(slot%3*682+16)/size,((slot/3|0)*682+16)/size,650/size,2+largePages.indexOf("smugglers")];
  }
  // Keep the hooded guardian in quadrant 2 of the original landmark page.
  if(sheet==="Emerald_Reef"){
    const slot=cell===2?3:cell;
    return [(slot%2)*.5+16/size,(slot>>1)*.5+16/size,992/size,2+largePages.indexOf("tidewatch")];
  }
  const spirePair=id===spire||id===spire+1,index=spirePair?-1:largePages.indexOf(sheet);
  const cols=index>=0||spirePair?2:4,margin=16/size;
  const page=index>=0?2+index:spirePair?1:small>>4;
  const i=index>=0?cell:spirePair?2+id-spire:small++%16;
  return [(i%cols)/cols+margin,Math.floor(i/cols)/cols+margin,1/cols-2*margin,page];
});
export const gallery={size,pages:sailLayer+1,rects};
export const stride=12;

export function groveInstances(foliage,S,rise){
  const patches=new Map(),instances=new Float32Array(foliage.length*stride);
  for(const item of foliage){
    const [,x,y,z,w,h]=item,key=Math.floor(x/62)+Math.floor(y/62)*128;
    if(!patches.has(key))patches.set(key,{items:[],l:Infinity,r:-Infinity,t:Infinity,b:-Infinity});
    const p=patches.get(key);
    p.items.push(item);
    // Include the bend of the crown, yaw, and the maximum wind excursion.
    p.l=Math.min(p.l,x-w*.57-2);p.r=Math.max(p.r,x+w*.57+2);
    p.t=Math.min(p.t,y-rise*z-h*1.18-w*.18-2);
    p.b=Math.max(p.b,y-rise*z+h*.14+w*.18+2);
  }
  let offset=0;
  const cells=[];
  for(const {items,l,r,t,b} of patches.values()){
    const start=offset;
    for(const [id,x,y,z,w,h,flip,sky=1] of items){
      const tree=isCedar(id)||id===arch||id===palmRidge||id===fanPalm||id===windPalm;
      const green=id>=berry&&id<=torch&&id!==emerald||id===coastalFern||id===coastalFern+1||id===rushes||id===heliconia||id===banana;
      const trail=id===ivyTrail||id===rootsTrail;
      const hash=Math.floor(x*8+y*3)&3;
      const tint=tree?[0xf2fbf1,0xf5f9e9,0xfefdfa,0xeaf5f2][hash]:
        green?[0xccecd3,0xe3f6b8,0xfffcde,0xd2fff6][hash]:0xffffff;
      const yaw=green?.19*Math.cos(y):trail?.12*Math.sin(x):0;
      instances.set([x*S,y*S,z*S,id+30,w*S,h*S,flip?-1:1,yaw,
        (tint>>16)*sky/255,(tint>>8&255)*sky/255,(tint&255)*sky/255,tree?3:isCliff(id)?4:green?1:0],offset);
      offset+=stride;
    }
    cells.push({l:l*S,r:r*S,t:t*S,b:b*S,start,end:offset});
  }
  return {instances,cells};
}

// Compact just the visible patches on a change of cell set. The same
// subdivided grid draws foliage, attached flags and decorative panels.
export function makeGroves(gl,{instances,cells}){
  const vao=gl.createVertexArray(),buffer=gl.createBuffer(),grid=gl.createBuffer();
  const prev=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,instances.byteLength,gl.DYNAMIC_DRAW);
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i+5);
    gl.vertexAttribPointer(i+5,4,gl.FLOAT,false,stride*4,i*16);
    gl.vertexAttribDivisor(i+5,1);
  }
  const indices=[];
  // Index a fixed 6 x 4 grid at full or half resolution.
  for(const step of [2,1])for(let j=0;j<4;j+=step)for(let i=0;i<6;i+=step){
    const a=7*j+i,b=a+step,c=a+7*step;
    indices.push(b,a,c,b,c,c+step);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,grid);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(indices),gl.STATIC_DRAW);
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,prev);
  const visible=new Float32Array(instances.length);
  let length=0;
  return {
    draw(x,y,w,h,detail){
      let dirty=false;
      for(const cell of cells){
        const show=cell.l<x+w&&cell.r>x&&cell.t<y+h&&cell.b>y;
        if(show!==cell.show){dirty=true;cell.show=show}
      }
      if(dirty){
        length=0;
        for(const cell of cells)if(cell.show){
          visible.set(instances.subarray(cell.start,cell.end),length);
          length+=cell.end-cell.start;
        }
        if(length){
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
          gl.bufferSubData(gl.ARRAY_BUFFER,0,visible,0,length);
          gl.bindBuffer(gl.ARRAY_BUFFER,null);
        }
      }
      if(!length)return;
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES,detail<2?36:144,gl.UNSIGNED_BYTE,detail<2?0:36,length/stride);
    },
    dispose(){
      gl.deleteVertexArray(vao);gl.deleteBuffer(buffer);gl.deleteBuffer(grid);
    }
  };
}
