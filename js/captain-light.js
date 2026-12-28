import {cabin} from "./cabin.js";

// Sources shared with the deck lighting rig. Mesh lamps are supplied by
// the active ship, not the adjacent Deathmatch deck or a previous room.
const accents=[
  [1278,359,369,1,.35,.08],
  [1510,599,383,.26,.13,.61],[3770,695,445,.02,.53,.63],
  ...cabin.tables.map(([x,y,w,h])=>[x+w/2,y+h/2,245*w/272,.02,.83,.86])
];
// Two lobes keep a lantern and a crystal on opposite sides of an actor.
// Each vec4 contains a view-space direction and its strength. The last
// vector preserves the hue of blue, jade and violet magic.
export function collectLight(pair,dx,dy,dz,power,r,g,b){
  const k=r>g&&r>b?0:4;
  const inv=power/Math.max(1,Math.hypot(dx,dy,dz));
  pair[k]+=dx*inv;
  pair[k+1]+=(.875*dz-.484*dy)*inv;
  pair[k+2]+=(.484*dz+.875*dy)*inv;
  pair[k+3]+=power;
  if(k===4){
    pair[8]+=r*power;pair[9]+=g*power;pair[10]+=b*power;
  }
}

export function finishLights(pair){
  if(pair[7]>0)for(let j=8;j<11;j++)pair[j]/=pair[7];
  for(let k=0;k<8;k+=4){
    const power=pair[k+3];
    if(!power)continue;
    // A broad source above the actor still lights the top of the hair.
    // Balance opposed lanterns continuously instead of switching nearest lamp.
    pair[k+1]+=.22*power;
    const d=Math.max(.56*power,Math.hypot(pair[k],pair[k+1],pair[k+2]));
    for(let i=k;i<k+3;i++)pair[i]/=d;
    pair[k+3]=power/(power+.34);
  }
  return pair;
}

export function prepareActorLight(g,f){
  f.sceneDetail=g.place==="hub"||g.port||g.place==="arena"?g.detail:0;
  f.sceneDpr=g.dpr||1;
  const trial=g.port?.stage===1&&g.layout[7].rules?.muster;
  const aboard=g.port?.stage===1&&!trial;
  const cabinView=g.place==="hub"||aboard;
  if(!trial&&!cabinView&&!(g.place==="arena"&&!g.port&&g.deckLamps?.length)){
    f.deckLight=null;
    return;
  }
  const px=aboard?f.x-g.layout[7].ship[0]:f.x;
  const py=aboard?f.y-g.layout[7].ship[1]:f.y;
  const out=f.deckLight??={};
  const pair=out.sources??=new Float32Array(12);
  pair.fill(0);
  let dx=0,dy=0;
  function add(x,y,range,red,green,blue,z=75){
    const u=x-px,w=y-py;
    const fall=1-(u*u+w*w)/(range*range);
    if(fall<=0)return;
    const a=fall**3;
    collectLight(pair,u,w,z-57,a,red,green,blue);
    dx+=a*u/range;dy+=a*w/range;
  }
  if(trial){
    const glow=g.port.phase==="sudden"||g.port.phase==="last"?1:.58;
    collectLight(pair,15,68,35,glow,1,.27,.055);
    if(g.port.locked)collectLight(pair,0,4,-42,.68,.09,.38,1);
  }
  // The spare component of the tint vector selects the lounge lighting
  // only. Other decks, Campaign, portraits and ability previews stay neutral.
  if(cabinView){
    for(const light of accents)add(...light);
    if(g.place==="hub"){
      pair[11]=1;
      add(2300,341,313,.04,.79,.87,113);
      add(2493,350,207,.08,.72,.56,162);
    }else add(2300,390,335,.01,.89,.86);
  }
  if(g.deckLamps)for(const [x,y,z,k] of g.deckLamps){
    const range=265*k;
    if(Math.abs(x-px)<range&&Math.abs(y-py)<range)add(x,y,range,1,.46,.146,z);
  }
  finishLights(pair);
  out.red=255*(pair[3]+pair[8]*pair[7]);
  out.green=255*(.46*pair[3]+pair[9]*pair[7]);
  out.blue=255*(.146*pair[3]+pair[10]*pair[7]);
  const length=Math.hypot(dx,dy,.31);
  out.x=dx/length;out.y=dy/length;
}

const unlit=new Float32Array(12);
export function bindActorLights(gl,program){
  const sources=gl.getUniformLocation(program,"sources[0]");
  const effect=gl.getUniformLocation(program,"fxLight");
  const direction=gl.getUniformLocation(program,"fxDirection");
  return (field,flash)=>{
    gl.uniform4fv(sources,field?.sources||unlit);
    if(effect!==null){
      if(flash){
        gl.uniform3f(effect,flash.red/255,flash.green/255,flash.blue/255);
        gl.uniform2f(direction,flash.x,flash.y);
      }else gl.uniform3f(effect,0,0,0);
    }
  };
}

export const actorSources=`
uniform vec4 sources[3];
const vec3 goldLight=vec3(1.,.345,.062);
vec3 magicTint(){return sources[2].rgb*sources[2].rgb;}
`;

// Hero-specific dyes arrive in sRGB. Light the non-emissive pigment in
// linear space and perform exactly one display transform before compositing.
export const captainLight=`
${actorSources}
uniform int sceneDetail;
uniform vec3 fxLight;
uniform vec2 fxDirection;

vec3 actorLinear(vec3 c){
  return mix(pow((c+.055)/1.055,vec3(2.4)),c/12.92,lessThanEqual(c,vec3(.04045)));
}
vec3 actorDisplay(vec3 c){
  return mix(1.055*pow(c,vec3(1./2.4))-.055,12.92*c,lessThanEqual(c,vec3(.0031308)));
}

// A bounded GGX highlight. The broad diffuse transition leaves the painted
// creases intact. A grazed shoulder gets light only from the side facing it.
vec3 actorLamp(vec3 dye,vec3 n,vec4 lamp,vec3 hue,vec2 rm,float edge){
  if(lamp.w<=0.)return vec3(0.);
  vec3 l=lamp.xyz;
  float nl=dot(n,l);
  vec3 h=normalize(l+vec3(0.,0.,1.08));
  float nh=max(0.,dot(n,h)),nv=max(.08,n.z);
  float a=rm.x*rm.x;
  float d=1.+nh*nh*(a*a-1.);
  float k=.125*(rm.x+1.)*(rm.x+1.);
  float gloss=a*a/(12.56637*d*d*mix(nv,1.,k)*mix(max(nl,0.),1.,k));
  vec3 f0=mix(vec3(.032),dye*.58+.078,rm.y);
  vec3 spec=min(vec3(.36),gloss*f0*max(nl,0.));
  float incidence=smoothstep(-.31,.91,nl);
  float cut=edge*smoothstep(-.05,.72,dot(n.xy,l.xy));
  if(sources[2].w>.5){
    // Wide leather response, tighter rolling highlight on forged edges.
    float bevel=pow(max(0.,dot(n,h)),mix(10.,34.,rm.y));
    return hue*lamp.w*((dye*(1.49-.38*rm.y)+.012)*incidence+
      .91*spec+bevel*(.015+.108*rm.y)+cut*(.17+.28*rm.y+.32*dye));
  }
  return hue*lamp.w*((dye*(1.15-.36*rm.y)+.009)*incidence+spec+
    cut*(.43+.34*rm.y+.35*dye));
}

vec3 paintLight(vec3 rgb,vec3 n,vec2 material,float key,float edge){
  vec3 p=max(rgb,vec3(0.));
  float peak=max(p.r,max(p.g,p.b));
  float magic=smoothstep(.49,1.04,peak)*smoothstep(.18,.51,peak-min(p.r,min(p.g,p.b)));
  float warmth=smoothstep(.03,.20,p.r-p.b);
  vec2 rm=clamp(material,vec2(.39,.0),vec2(.96,.92));
  float polished=rm.y*(1.-.67*rm.x);
  float fabric=(1.-rm.y)*smoothstep(.64,.91,rm.x);
  float value=dot(p,vec3(.235,.68,.085));
  vec3 dye=actorLinear(clamp(mix(vec3(value),p,1.06),0.,1.));
  float band=smoothstep(-.48,.65,key);
  float up=smoothstep(-.87,.55,n.y);
  vec3 sky=mix(vec3(.62,.705,.82),vec3(1.04,1.025,1.),band);
  vec3 tone=dye*sky*(.77+.22*up)*(1.-.09*fabric);
  tone+=dye*warmth*vec3(.13,.054,.009);
  tone+=vec3(.0012,.0016,.0023)*(1.-smoothstep(.07,.34,value));
  float side=max(0.,dot(n,normalize(vec3(.73,.55,.44))));
  tone+=vec3(.021,.036,.048)*edge*side*(.83+.28*fabric);
  tone+=vec3(.091,.10,.118)*polished*smoothstep(.73,1.,side);
  if(sources[2].w>.5){
    // Broad cabin fill with a brass bounce from below the shoulders.
    // Avoid a uniform white outline on dark armour.
    tone=mix(tone,tone*vec3(.87,.86,.82),.9);
    float ridge=smoothstep(.57,.98,dot(n,normalize(vec3(-.44,.63,.74))));
    tone+=vec3(.077,.059,.037)*ridge*polished;
    tone+=dye*vec3(.19,.084,.027)*(1.-up);
  }
  tone+=actorLamp(dye,n,sources[0],goldLight,rm,edge);
  tone+=actorLamp(dye,n,sources[1],magicTint(),rm,edge);
  if(any(greaterThan(fxLight,vec3(0.)))){
    vec3 l=normalize(vec3(fxDirection.x,-fxDirection.y,.28));
    tone+=actorLamp(dye,n,vec4(l,.69),fxLight,rm,edge);
  }
  // Shoulder in linear light. Keep overbright runes available to the
  // separate bloom and enchant passes without grading the glow twice.
  vec3 hot=max(tone-.52,0.);
  tone=min(tone,.52)+hot/(1.+hot*2.08);
  return mix(actorDisplay(tone),p,magic);
}
`;
