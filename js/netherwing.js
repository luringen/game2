// The Meshy mesh has a narrow root on either side of x=0. Fold each half
// around that root, then let the distal feathers lag behind the shoulder.
export const wingPose=`
uniform vec4 wing; // material, travel, stride, release
uniform vec3 socket;
uniform float tuck;
uniform float crop;
out vec2 spark;
mat2 swivel(float a){
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
void flight(inout vec3 p,inout vec3 normalDir){
  spark=vec2(0.);
  bool mote=wing.x>3.5;
  float age=0.;
  if(mote){
    // Sample the same deformation at the three longest feather tips.
    int feather=(gl_VertexID/9)%3,index=gl_VertexID%9;
    vec2 root=feather==0?vec2(.884,.458):feather==1?vec2(.764,.103):vec2(.676,-.145);
    p=vec3(root.x*(gl_VertexID<27?-1.:1.),0.,root.y);
    float seed=float(gl_VertexID)*.618;
    age=index==0?0.:fract(storm.x*.92+seed);
    float life=index==0?1.:sin(age*3.14159);
    float heat=.55+.25*sin(storm.x*3.+seed)+.6*wing.w;
    spark=vec2(life*heat,index==0?1.:0.);
    gl_PointSize=crop*(index==0?89.+43.*heat:6.+12.*life);
  }
  float side=sign(p.x),span=abs(p.x),t=storm.x;
  t-=age*.4;
  float run=mix(wing.y,1.,tuck),roll=tuck;
  float delay=span*1.35+.38*p.z;
  float breath=sin(t*2.35-delay+.12*side);
  float stepBeat=sin(wing.z*2.-delay);
  float beat=mix(breath,stepBeat*.56+.44*sin(5.4*t-delay),run);
  float sweep=.34+.18*beat+run*.49+.24*span*span-.29*wing.w;
  float flare=.015+.116*beat+.066*wing.w-.22*run;
  // Counter the bow draw at the hinge. Keep the root on the spine even
  // during the transition from a sprint to a sideways shooting stance.
  float yaw=(.73-.25*run+.45*light.y)*(1.-roll);
  mat2 lift=swivel(side*flare),fold=swivel(side*sweep+yaw);
  p*=1.43-.61*roll;
  p.xz=lift*p.xz;
  p.xy=fold*p.xy;
  normalDir.xz=lift*normalDir.xz;
  normalDir.xy=fold*normalDir.xy;
  // A soft bow across the vane keeps both wings legible in profile.
  p.y+=.21*p.z*p.z+.065*sin(8.*span-t*3.5)*span*span;
  p.z+=span*span*(.048*sin(5.*t+side-6.*span)+.08*wing.w);
  p.x+=side*.036;
  if(mote){
    p.x+=side*age*.15*sin(7.*age+4.*span);
    p.z+=age*(.34+.1*cos(t*4.+side));
    p.y+=age*(.12+run*.57);
  }
  p=socket+p;
}
`;

export const wingSurface=`
uniform vec4 wing;
in vec2 spark;
vec4 wisp(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=dot(p,p);
  float glow=exp(-5.*d)*(.22+.78*exp(-19.*d));
  float flicker=exp(-11.*(abs(p.x)+.38*abs(p.y)));
  vec3 energy=mix(vec3(.33,1.3,.74)*flicker,vec3(.02,.85,.39)*glow,spark.y);
  return vec4(energy,.19*glow)*spark.x;
}
vec3 nightGlass(vec3 base,vec3 lit,float key,float glint,float rim){
  float value=dot(base,vec3(.29,.48,.23));
  vec3 jade=vec3(.018,1.12,.42),frost=vec3(.53,1.0,.76);
  float x=abs(rest.x),t=storm.x;
  float phase=8.*x+rest.z*4.-3.2*t;
  float wave=.5+.5*sin(phase+.44*sin(rest.y*17.+4.*t));
  float pulse=.82+.17*wave+.46*wing.w;
  float bevel=pow(rim,2.)*.62+.4*glint;
  if(wing.x>2.5){
    float gold=smoothstep(.03,.33,base.r-base.b);
    float bright=smoothstep(.27,.93,value);
    float tip=smoothstep(.42,.93,x+.32*abs(rest.z));
    float vein=pow(wave,6.)*(.25+.75*tip);
    float edge=bevel+.35*bright+.54*vein;
    vec3 plate=mix(vec3(.006,.025,.038),vec3(.02,.35,.19),bright);
    plate*=.76+.36*key;
    float fire=gold*.81+edge*.88+bright*tip*.97+.11*tip;
    return plate+jade*fire*pulse+frost*(.37*glint+.46*pow(fire,4.));
  }
  float ink=smoothstep(.018,.19,base.b-base.g);
  float gem=ink*smoothstep(.15,.55,base.b);
  float spark=dot(lit,vec3(.26,.54,.2));
  vec3 armor=vec3(.006,.012,.02)+vec3(.82,.93,.97)*spark*(.81-.44*ink);
  float trace=pow(max(0.,sin(21.*rest.z+7.*rest.x+3.*sin(rest.y*15.+rest.z*11.)-t*3.)),14.);
  float emission=gem*(.34+.85*value+.64*trace);
  if(wing.x>1.5){
    emission+=smoothstep(.24,.62,value)*(.48+.58*wave)+bevel*.54;
    armor*=vec3(.43,.64,.65);
  }
  return armor+jade*pulse*(emission+rim*.09)+frost*(.28*glint+.53*emission*emission);
}
`;

// One soft, turbulent opacity stamp, shared by every plume and every actor.
// Puffs curl outwards as they rise. In motion, wind trails down the back.
let soot;
function smokeStamp(){
  if(soot)return soot;
  soot=typeof OffscreenCanvas==="function"?new OffscreenCanvas(96,96):document.createElement("canvas");
  soot.width=soot.height=96;
  const c=soot.getContext("2d");
  const map=c.createImageData(96,96);
  for(let i=0;i<96*96;i++){
    const x=(i%96-48)/48,y=(Math.floor(i/96)-48)/48;
    const a=8*x+2*Math.sin(6*y)+.55*Math.cos(14*x+18*y);
    const b=7*y+1.6*Math.cos(5*x)+.7*Math.sin(21*y-11*x);
    const puff=Math.max(0,1-x*x-y*y);
    map.data[i*4+3]=255*puff*puff*(.62+.23*Math.cos(a)+.15*Math.sin(b));
  }
  c.putImageData(map,0,0);
  return soot;
}

export function plume(c,f,t,a,power,calm){
  if(f.quietFX||f.echo||f.fallen||f.trialDepth)return;
  const scale=f.gait||0,dx=-Math.cos(a)*scale*23,dy=-Math.sin(a)*scale*15;
  const sprite=smokeStamp(),time=calm?0:t;
  const count=calm?4:f.previewRim||f.sceneDetail>=2?17:10;
  c.save();
  const alpha=c.globalAlpha;
  for(let i=0;i<count;i++){
    const side=i%2?1:-1,u=(time*.76+i*.38197)%1;
    const angle=i*7.7+u*5.2;
    const x=side*(7+u*10+Math.cos(angle)*6)+dx*u;
    const y=12-u*45+dy*u+Math.cos(i*19)*9;
    const r=8+10*u+4*power;
    c.globalAlpha=alpha*Math.sin(u*Math.PI)*.67;
    c.save();c.translate(x,y);c.rotate(side*angle*.53);
    c.drawImage(sprite,-r,-r*1.31,r*2,r*2.62);c.restore();
    if(!calm&&i%3===0){
      c.fillStyle=i%2?"#1aff8e":"#afffd4";
      c.beginPath();c.ellipse(x+side*6,y,.32,.78,side*.56,0,Math.PI*2);c.fill();
    }
  }
  c.restore();
}
