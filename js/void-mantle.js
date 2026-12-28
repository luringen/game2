// The Meshy export welded a trailing ribbon to the right heel and
// weighted both panels to knees/boots. Separate the two trouser legs
// from the hanging fabric by connectivity below the thigh, once on upload.
// Use the spare byte after the normal. Leave the rig and asset untouched.
export function bindMantle(vertices,index){
  const pos=new Int16Array(vertices.buffer,vertices.byteOffset,vertices.length/2);
  const tris=new Uint16Array(index.buffer,index.byteOffset,index.length/2);
  const group=new Int32Array(vertices.length/24).fill(-1),seams=new Map();
  const ids=[];
  function root(i){
    while(group[i]!==i)i=group[i]=group[group[i]];
    return i;
  }
  for(let i=0;i<group.length;i++){
    const j=i*12,x=pos[j]/16384,y=pos[j+1]/16384,z=pos[j+2]/16384;
    if(z>-.268)continue;
    // The tiny join sits behind the heel, oblique to the foot.
    if(z<-.71&&x<-.155&&y>.135+.4*(x+.31))continue;
    const key=(pos[j]*65536+pos[j+1])*65536+pos[j+2];
    group[i]=seams.get(key)??i;
    seams.set(key,i);
    if(z<-.9&&y<-.032&&x<.37)ids[x>0?1:0]=i;
  }
  for(let i=0;i<tris.length;i+=3){
    let start=-1;
    for(let k=i;k<i+3;k++){
      const v=tris[k];
      if(group[v]<0)continue;
      if(start<0)start=root(v);
      else group[root(v)]=start;
    }
  }
  if(ids[0]==null||ids[1]==null||root(ids[0])===root(ids[1]))return index;
  const boots=ids.map(root);
  for(let i=0;i<group.length;i++){
    const k=24*i;
    vertices[k+9]=pos[12*i+2]/16384<-.268&&(group[i]<0||!boots.includes(root(i)))?255:0;
  }
  // Suppress only the sliver bridging the two independently moving surfaces.
  let n=0;
  for(let i=0;i<tris.length;i+=3){
    const a=tris[i],b=tris[i+1],c=tris[i+2];
    if(pos[a*12+2]<-.69*16384){
      const mask=vertices[a*24+9]+vertices[b*24+9]+vertices[c*24+9];
      if(mask>0&&mask<765)continue;
    }
    tris[n++]=a;tris[n++]=b;tris[n++]=c;
  }
  return index.subarray(0,n*2);
}

export const mantleSkin=`
  float sidePanel=smoothstep(.22,.37,abs(rest.x+.035));
  float backPanel=smoothstep(.016,.12,rest.y+.087*rest.x);
  float waist=max(sidePanel,backPanel);
  float cloth=smoothstep(.018,.28,-rest.z)*mix(waist,skirt,step(.268,-rest.z));
  float sleeve=dot(weight,step(vec4(6.),bone)*step(bone,vec4(51.)));
  cloth*=1.-smoothstep(.05,.70,sleeve)*(1.-skirt);
  panel=cloth;
  skin=skin*(1.-cloth)+joints[0]*cloth;
  float hem=cloth*smoothstep(.125,.82,-rest.z);
  float wave=sin(storm.x*3.3+rest.x*6.+rest.z*4.);
  // Travel lags behind the hips. Lift the train out of the heel path
  // on backpedals too, and let the two sides separate when strafing.
  local.x+=hem*(.028*mantle.w-.071*mantle.x+.011*wave
               +rest.x*(-.086+.11*abs(mantle.x))*mantle.z);
  local.y+=hem*(.063+.153*mantle.z+.048*mantle.y+.015*wave);
  local.z+=hem*(.096+.131*mantle.z+.014*wave);
`;

// Use tint and metalness from the original maps as broad material masks.
// Do not turn the baked purple folds into emissive piping.
export const voidSurface=`
  vec3 obsidian=vec3(21,24,32)/255.;
  vec3 steel=vec3(89,100,116)/255.;
  vec3 indigo=vec3(38,36,63)/255.;
  vec3 energy=vec3(121,88,240)/255.;
  vec3 core=vec3(181,161,255)/255.;
  float purple=smoothstep(.106,.285,base.b-base.g);
  float trim=smoothstep(.17,.48,base.g)*(.76+.24*smoothstep(.12,.48,rm.y));
  float cloth=max(purple*(1.-smoothstep(.05,.34,rm.y)),panel*(1.-trim));
  float skin=smoothstep(.018,.105,base.r-base.b)*smoothstep(.18,.37,base.g)
            *smoothstep(.42,.55,rest.z)*(1.-smoothstep(.102,.159,abs(rest.x+.042)));
  float hair=smoothstep(.57,.74,rest.z)*(1.-smoothstep(.085,.18,abs(rest.x+.04)));
  float armor=(1.-skin)*(1.-cloth)*(1.-hair);
  float value=dot(base,vec3(.27,.53,.2));
  float bright=smoothstep(.03,.51,value);
  vec3 dye=mix(obsidian,indigo,cloth)*(.76+.96*bright+.43*cloth);
  dye=mix(dye,steel*(.94+.28*bright),trim*(1.-hair));
  dye=mix(dye,base*vec3(1.05,1.,.98),skin);
  rm=mix(vec2(.79,.025),vec2(.48+.13*rm.x-.18*trim,.52+.29*trim),armor);
  float gloss=pow(max(0.,dot(N,normalize(vec3(-.32,.48,1.)))),mix(13.,38.,trim));
  lit=dye*(.69+.55*smoothstep(-.4,.95,key));
  lit+=vec3(.72,.83,1.)*(rim*(.092+.119*armor)+gloss*(.032+armor*(.11+.17*trim)));
  float crest=smoothstep(.16,.244,abs(rest.x+.035))*smoothstep(.389,.48,rest.z);
  // Small faceted clasps stay on the original chest, belt and train.
  vec2 pin=vec2(abs(rest.x+.035),rest.z);
  float inset=min(abs(pin.y-.248),abs(pin.y-.041));
  if(rest.y>0.)inset=abs(pin.y+.293);
  float facet=1.-smoothstep(.71,1.,pin.x*28.+inset*18.);
  float jewel=(1.-smoothstep(.028,.068,abs(rest.x+.035)))*(1.-smoothstep(.37,.45,rest.z))
              *smoothstep(-.09,.025,rest.z);
  float crystal=smoothstep(.081,.21,base.b-base.g)*smoothstep(.22,.51,base.b)*max(crest,jewel);
  float silverEdge=smoothstep(.03,.24,base.g);
  lit+=steel*silverEdge*(.045+.15*rim)*(1.-skin);
  float pulse=.91+.085*sin(storm.x*3.7-rest.z*6.)+.35*surge;
  lit=mix(lit,mix(energy,core,smoothstep(.56,.91,base.b))*pulse,crystal);
  lit=mix(lit,mix(energy,core,.33+.5*step(-.035,rest.x))*pulse,facet);
  lit+=handWeight*(.32+.36*rim+.44*surge)*pulse*energy;
`;
