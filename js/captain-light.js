import {cabin} from "./cabin.js";

// Sources shared with the deck lighting rig. Mesh lamps are supplied by
// the active ship, not the adjacent Deathmatch deck or a previous room.
const accents=[
  [1278,359,369,1,.35,.08],[2300,390,335,.01,.89,.86],
  [1510,599,383,.26,.13,.61],[3770,695,445,.02,.53,.63],
  ...cabin.tables.map(([x,y,w,h])=>[x+w/2,y+h/2,245*w/272,.02,.83,.86])
];
export function prepareActorLight(g,f){
  f.sceneDetail=g.place==="hub"||g.port?g.detail:0;
  const aboard=g.port?.stage===1;
  if((g.place!=="hub"&&!aboard)||f.sceneDetail<2){f.deckLight=null;return}
  const px=aboard?f.x-g.layout[7].ship[0]:f.x;
  const py=aboard?f.y-g.layout[7].ship[1]:f.y;
  const out=f.deckLight??={};
  let r=0,b=0,v=0,dx=0,dy=0;
  // Attenuate at the chest. Blend directions as the pirate passes
  // between two lamps to avoid a sudden change in the cast shadow.
  function add(x,y,range,red,green,blue){
    const u=x-px,w=y-py;
    const fall=1-(u*u+w*w)/(range*range);
    if(fall<=0)return;
    const a=fall**3;
    r+=red*a;v+=green*a;b+=blue*a;
    dx+=a*u/range;dy+=a*w/range;
  }
  for(const light of accents)add(...light);
  if(g.deckLamps)for(const [x,y,z,k] of g.deckLamps){
    const range=265*k;
    if(Math.abs(x-px)<range&&Math.abs(y-py)<range)
      add(x,y,range,1,.46,.146);
  }
  const norm=255/(1+Math.max(r,v,b));
  out.red=r*norm;out.green=v*norm;out.blue=b*norm;
  const length=Math.hypot(dx,dy,.31);
  out.x=dx/length;out.y=dy/length;
}

// The hand-painted dyes and rune masks are authored in display space.
// Decode their finished pigment once, shade in linear light and encode
// back into the same working space as the existing additive effects.
export const captainLight=`
uniform int sceneDetail;
// Actor-only exposure in the painted working space. Keep bright coloured
// runes above the bloom threshold and protect the deepest fabric tones.
vec3 finishDye(vec3 lit,vec3 N){
  float peak=max(lit.r,max(lit.g,lit.b));
  float luminous=smoothstep(.72,1.12,peak)*smoothstep(.18,.59,peak-min(lit.r,min(lit.g,lit.b)));
  float tone=dot(lit,vec3(.235,.68,.085));
  vec3 pigment=mix(vec3(tone),lit,1.055);
  pigment*=mix(.78,.948,smoothstep(-.86,.47,N.y));
  pigment+=vec3(.008,.011,.016)*(1.-smoothstep(.02,.23,tone));
  pigment-=.26*max(pigment-.68,0.);
  return mix(max(pigment,0.),lit,luminous);
}
vec3 paintLight(vec3 rgb,vec3 normal,vec2 rm,float facing,float edge){
  vec3 p=max(rgb,vec3(0.));
  vec3 albedo=mix(pow((p+.055)/1.055,vec3(2.4)),p/12.92,lessThanEqual(p,vec3(.04045)));
  float warmth=smoothstep(.04,.24,p.r-p.b);
  float polished=smoothstep(.1,.79,rm.y)*(1.-.72*rm.x);
  float cloth=(1.-polished)*smoothstep(.34,.87,rm.x);
  vec3 diffuse=mix(vec3(.67,.78,1.05),vec3(1.09,1.075,1.04),smoothstep(-.48,.65,facing));
  diffuse+=warmth*vec3(.085,.044,.008);
  float side=max(0.,dot(normal,normalize(vec3(.68,.57,.46))));
  vec3 tone=albedo*diffuse+vec3(.001,.002,.005)*(1.-polished);
  // Broad fabric sheen, a cool cut on steel and warm leather bounce.
  tone+=vec3(.034,.059,.096)*edge*(.22+.78*side)*(.72+.56*cloth);
  tone+=vec3(.077,.106,.157)*polished*smoothstep(.71,.99,side);
  tone+=vec3(.017,.009,.006)*max(0.,-normal.y)*warmth;
  vec3 source=harborTint;
  if(max(source.r,max(source.g,source.b))>0.){
    vec3 L=normalize(vec3(harborDir.x,-harborDir.y,.26));
    float receive=max(0.,dot(normal,L));
    float bevel=pow(max(0.,dot(normal,normalize(L+vec3(0.,0.,1.)))),18.);
    tone+=source*((.32*albedo+.024+.12*edge)*receive+(.035+.16*polished)*bevel);
  }
  vec3 color=mix(1.055*pow(tone,vec3(1./2.4))-.055,12.92*tone,lessThanEqual(tone,vec3(.0031308)));
  // Leave overbright runes available to the half-float bloom extract.
  if(storm.y==1.||storm.y==4.||storm.y==7.)return color;
  return min(color,.79)+.21*(1.-exp(-max(vec3(0.),color-.79)*4.76));
}
`;
