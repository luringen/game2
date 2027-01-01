// Offline only. Run node tools/bake-legendary.cjs archer.glb bow.glb warden.glb
// with sharp installed. Optional fourth argument keeps full 4096² masters
// outside the game. Shader channels are linear coverage, never sRGB dye.
const fs=require("node:fs"),path=require("node:path"),sharp=require("sharp");
const root=path.resolve(__dirname,"../img");
const [archer,bow,warden,masters]=process.argv.slice(2);
const edge=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)};
const band=(x,w)=>1-edge(.45*w,w,Math.abs(x));
const size=4096;

// Read original Meshy maps. Reject other exports even if they have the
// same dimensions. The UVs must match the shipped mesh for each material.
async function source(file,part){
  const glb=fs.readFileSync(file),length=glb.readUInt32LE(12);
  const doc=JSON.parse(glb.toString("utf8",20,20+length));
  const mat=doc.materials[doc.meshes[0].primitives[0].material].pbrMetallicRoughness;
  const read=ref=>{
    const v=doc.bufferViews[doc.images[doc.textures[ref.index].source].bufferView];
    const start=28+length+(v.byteOffset||0);
    return sharp(glb.subarray(start,start+v.byteLength)).removeAlpha();
  };
  const dye=read(mat.baseColorTexture),metal=read(mat.metallicRoughnessTexture);
  const {width,height}=await dye.metadata();
  if(width!==size||height!==size)throw Error("Expected 4K albedo");
  const check=im=>im.resize(90,90).removeAlpha().raw().toBuffer();
  const a=await check(dye.clone()),b=await check(sharp(path.join(root,part.maps.color)));
  if(a.reduce((s,v,i)=>s+(v-b[i])**2,0)>a.length*100)throw Error("Mismatched albedo for "+part.name);
  return Promise.all([dye.raw().toBuffer(),metal.resize(size,size).raw().toBuffer()]);
}

function emerald(x,y,z,r,g,b,rough,metal){
  const X=Math.abs(x);
  const trim=edge(.085,.29,metal)*edge(.065,.19,g);
  const gold=Math.max(band(z-.16,.062)*band(x,.071)*edge(.115,.16,-y),
    edge(.46,.51,z)*edge(.20,.24,-x)*edge(-.12,-.05,-y));
  const face=band(z-.759,.048)*band(x,.082)*edge(.08,.13,-y);
  const gem=band(z-.465,.067)*band(x,.044)*edge(.105,.16,-y);
  const bright=edge(.40,.82,r)*edge(.38,.94,b);
  const boots=edge(.56,.68,-z)*edge(.10,.15,X);
  const ankle=band(z+.782+.08*y,.014);
  const toe=band(y+.122-.14*(X-.228),.013)*edge(.916,.896,-z);
  const line=Math.max(trim*(.22+.78*edge(.145,.535,g)),boots*Math.max(ankle,toe));
  const inner=edge(.685,.72,z)*edge(.099,.163,-y);
  const skirt=edge(.05,.13,-z)*(1-edge(.62,.68,-z));
  const weight=(1-.84*skirt)*(1-.66*edge(.0,.11,y))*(1-.45*inner);
  const cuff=band(z-.04,.010)*edge(.32,.365,X);
  const jade=Math.max(line*weight,cuff*.86,bright*Math.max(face,.83*gem));
  return [trim,jade*(1-gold),gold*Math.max(trim,.74*bright)];
}
function stringBow(x,y,z,r,g,b,rough,metal){
  const h=Math.abs(z);
  const rail=edge(.15,.56,metal)*.46+edge(.29,.72,g)*.54;
  const tip=edge(.51,.61,h);
  const limb=edge(.06,.12,h)*(1-edge(.217,.249,x)*(1-tip));
  const fillet=edge(.065,.24,b-g)*edge(.11,.35,b);
  return [rail,limb*(1-tip)*Math.max(rail,.30*fillet),limb*tip*Math.max(rail,.14*fillet)];
}
function bronze(x,y,z,r,g,b,rough,metal){
  const X=Math.abs(x);
  const gild=edge(.04,.31,metal)*edge(-.065,.017,r-b)*edge(.085,.31,r);
  const rune=edge(.074,.36,g-r)*edge(.145,.72,b)*edge(.105,.51,g);
  const paw=edge(.485,.565,X)*edge(.036,.16,-z)*edge(.53,.43,-z);
  // Cross two warped, uninterrupted bands in bind coordinates, including
  // at UV seams. The shader sends pulses along the baked filaments.
  const a=49*X+28*z+4*Math.sin(16*y+7*z),c=37*y-29*X+51*z+2*Math.sin(24*X+11*z);
  const vein=band(Math.sin(a)+.72*Math.sin(c),.26);
  const blade=edge(.10,.31,b-r)*edge(.19,.62,b);
  return [gild,rune*(1-paw),paw*(.30+.70*Math.max(vein,.42*blade))];
}

async function bake(file,hero,index,paint,name,side){
  const part=JSON.parse(fs.readFileSync(path.join(root,hero+".json"))).parts[index];
  const [col,rm]=await source(file,part);
  const v=Buffer.from(part.vertices,"base64"),idx=Buffer.from(part.indices,"base64");
  const vertices=Array.from({length:v.length/24},(_,j)=>{
    const i=24*j;
    return [v.readUInt16LE(i+10)*size/65535-.5,v.readUInt16LE(i+12)*size/65535-.5,
      ...[0,2,4].map(o=>v.readInt16LE(i+o)/16384)];
  });
  const image=Buffer.alloc(size*size*3),covered=new Uint8Array(size*size);
  for(let i=0;i<idx.length;i+=6){
    const a=vertices[idx.readUInt16LE(i)],b=vertices[idx.readUInt16LE(i+2)],c=vertices[idx.readUInt16LE(i+4)];
    const [x,y]=a,u=b[0]-x,v=b[1]-y,s=c[0]-x,t=c[1]-y,d=u*t-v*s;
    if(Math.abs(d)<1e-8)continue;
    const xmax=Math.max(x,b[0],c[0]),ymax=Math.max(y,b[1],c[1]);
    for(let Y=Math.ceil(Math.min(y,b[1],c[1]));Y<=ymax;Y++)
      for(let X=Math.ceil(Math.min(x,b[0],c[0]));X<=xmax;X++){
        const B=((X-x)*t-(Y-y)*s)/d,C=((Y-y)*u-(X-x)*v)/d,A=1-B-C;
        if(Math.min(A,B,C)<0)continue;
        const f=k=>a[k]*A+b[k]*B+c[k]*C,n=X+Y*size,j=3*n;
        covered[n]=1;
        const mask=paint(f(2),f(3),f(4),col[j]/255,col[j+1]/255,col[j+2]/255,rm[j+1]/255,rm[j+2]/255);
        for(let l=0;l<3;l++)image[j+l]=Math.round(255*mask[l]);
      }
  }
  // Extrude the islands into the gutter before downsampling and mipmapping.
  for(let pass=1;pass<=6;pass++)for(let n=size;n<covered.length-size;n++){
    if(covered[n])continue;
    const q=covered[n-1]===pass?n-1:covered[n+1]===pass?n+1:covered[n-size]===pass?n-size:covered[n+size]===pass?n+size:0;
    if(q){covered[n]=pass+1;for(let i=0;i<3;i++)image[n*3+i]=image[q*3+i]}
  }
  const master=sharp(image,{raw:{width:size,height:size,channels:3}});
  if(masters)await master.clone().png().toFile(path.join(masters,name+"-4096.png"));
  await master.resize(side,side).webp({lossless:true,effort:5}).toFile(path.join(root,name+".webp"));
  console.log(name,side);
}

(async()=>{
  await bake(archer,"shadowgem",0,emerald,"emerald-inlay",2048);
  await bake(bow,"shadowgem",1,stringBow,"emerald-bow",1024);
  await bake(warden,"moonclaw",0,bronze,"celestial-inlay",2048);
})().catch(err=>{console.error(err);process.exitCode=1});
