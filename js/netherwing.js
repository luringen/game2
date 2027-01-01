// The Meshy collar is weighted to Spine2 and the lower folds to Hips.
// Stream the loose cloth behind the body, folding it in for the roll.
export const capePose=`
uniform vec4 cloak; // material, travel, stride, release
uniform float tuck;
void drape(inout vec3 p,inout vec3 normalDir){
  float t=storm.x,run=cloak.y;
  float drop=clamp((.47-p.z)/1.2,0.,1.);
  float free=drop*drop*(3.-2.*drop);
  float sweep=sin(4.2*t-5.8*drop+3.*p.x);
  float stepBeat=sin(cloak.z-4.1*drop);
  float wind=.047*sweep+.088*stepBeat*run;
  float a=free*(.067+.36*run+.10*cloak.w+wind);
  float c=cos(a),s=sin(a);
  mat2 billow=mat2(c,s,-s,c);
  p.yz=vec2(.24,.47)+billow*(p.yz-vec2(.24,.47));
  normalDir.yz=billow*normalDir.yz;
  p.x+=free*(.032*sweep+.09*stepBeat*run);
  p.z+=free*(.023*sin(5.3*t-10.*p.x)+.05*run);
  p=mix(p,vec3(.69*p.x,.18+.43*p.y,.24+.42*p.z),free*tuck);
}
`;

export const capeSurface=`
uniform vec4 cloak;
vec3 midnight(vec3 normalDir){
  float key=smoothstep(-.56,.90,dot(normalDir,normalize(vec3(-.43,.67,.68))));
  float edge=pow(1.-abs(normalDir.z),3.);
  float satin=pow(max(0.,dot(normalDir,normalize(vec3(-.43,.53,.73)))),8.);
  float border=min(tex.x,tex.y+.005+smoothstep(.067,.20,rest.y)*.044);
  float hem=(1.-smoothstep(.004,.023,abs(border-.036)))*(1.-smoothstep(.33,.51,rest.z));
  float thread=1.-smoothstep(.001,.009,abs(tex.x-.075));
  float ripple=.63+.29*sin(storm.x*2.7+rest.x*6.+rest.z*4.)+.39*cloak.w;
  vec3 velvet=mix(vec3(.016,.017,.031),vec3(.084,.109,.137),key);
  velvet+=vec3(.06,.13,.14)*satin+vec3(.024,.068,.07)*edge;
  return velvet+vec3(.024,.93,.49)*(.51*hem+.34*thread)*ripple;
}
vec3 nightGlass(vec3 base,vec3 lit,float key,float glint,float rim){
  float value=dot(base,vec3(.29,.48,.23));
  vec3 jade=vec3(.018,1.12,.42),frost=vec3(.53,1.0,.76);
  float x=abs(rest.x),t=storm.x;
  float phase=8.*x+rest.z*4.-3.2*t;
  float wave=.5+.5*sin(phase+.44*sin(rest.y*17.+4.*t));
  float pulse=.82+.17*wave+.46*cloak.w;
  float bevel=pow(rim,2.)*.62+.4*glint;
  float ink=smoothstep(.018,.19,base.b-base.g);
  float gem=ink*smoothstep(.15,.55,base.b);
  float spark=dot(lit,vec3(.26,.54,.2));
  vec3 armor=vec3(.006,.012,.02)+vec3(.82,.93,.97)*spark*(.81-.44*ink);
  float trace=pow(max(0.,sin(21.*rest.z+7.*rest.x+3.*sin(rest.y*15.+rest.z*11.)-t*3.)),14.);
  float emission=gem*(.34+.85*value+.64*trace);
  if(cloak.x>1.5){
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
