// Local UVs stay on the curved arch even when the viewer sees its back.
// Twist Cartesian noise, avoiding a sampling discontinuity at atan's cut.
export const tidalSurface=`
flat in vec2 tideState;
uniform vec4 tide;
vec2 whirl(vec2 v,float a){
  float s=sin(a),c=cos(a);
  return mat2(c,s,-s,c)*v;
}
vec3 gateWater(vec2 p,float t,float power){
  float height=p.y;
  p*=1.+.32*power;
  float r=length(p);
  vec2 q=whirl(p,2.12*log(.10+r)-t*.57-.87*power);
  vec4 swell=texture(grain,q*.46+.23);
  float shear=(swell.a-.5)*.33;
  vec2 eddy=whirl(p,1.61*log(.1+r)-.39*t+shear);
  vec4 rill=texture(grain,eddy*1.04+vec2(.13*t,-.12*t));
  float a=atan(q.y,q.x+.00001)+shear+.063*(rill.a-.5);
  float curl=.5+.5*cos(3.*a+.29*sin(a+t*.59)+1.15*r);
  float crest=pow(curl,5.);
  float flecks=texture(grain,whirl(p,3.54*log(.14+r)-t*.7)*1.62).a;
  float foam=pow(curl,32.)*(.09+.91*smoothstep(.22,.96,rill.a+.24*(flecks-.5)));
  float sheen=smoothstep(.69,.97,r)*(.41+.49*swell.a);
  float caustic=.5+.5*sin(a*12.+rill.a*4.+swell.b*8.);
  float gather=.065+.24*(1.-power);
  float pull=power*exp(-abs(r-gather)*8.);
  float wake=1.-smoothstep(.88,1.18,r);
  float stream=pow(.5+.5*cos(9.*a+1.6*swell.a+4.*r+sin(2.*a)),8.);
  float arc=(.015+.39*crest+.12*curl*rill.a+.8*foam+.07*caustic*flecks+.18*stream+pull)*wake;
  arc+=.34*sheen+.14*smoothstep(.7,1.,r)*rill.a;
  float surf=smoothstep(.65,.94,-p.y)*(.11+.42*rill.a)*(1.-smoothstep(.88,1.05,-p.y));
  surf+=.52*exp(-abs(r-.94+.04*rill.a)*42.)*flecks;
  float glimmer=smoothstep(.74,.87,flecks)*smoothstep(.48,.93,crest+sheen)*1.31;
  vec3 sea=mix(vec3(.002,.021,.036),vec3(.006,.078,.115),swell.a);
  sea+=vec3(.011,.59,.65)*(arc+surf);
  sea+=vec3(.47,.99,.96)*(glimmer+foam*.87+surf*.46+sheen*.09)*(.5+flecks);
  sea+=vec3(.02,.85,.77)*exp(-r*14.);
  float breaker=height+.86+.072*(swell.a-.5)+.055*sin(p.x*11.+t*1.4);
  float cap=exp(-abs(breaker)*15.)*(.22+1.47*flecks*flecks);
  sea+=vec3(.39,.92,.89)*cap;
  sea=mix(vec3(.006,.136,.154)*(.39+1.1*rill.a),sea,smoothstep(-.15,.016,breaker));
  return sea*(.73+.16*shear+.09*sin(t*1.42)+power*.93);
}

// The bronze bed contains a broken ship's ring, four curling waves and
// recessed sounding marks. Runoff sweeps across the engraving from -Y.
void tideBasin(vec2 p,float t,float power,inout vec3 color,inout vec3 emit,
               inout float metal,inout float rough,inout vec3 normal){
  float r=length(p),a=atan(p.y,p.x+.0001);
  vec4 ripples=texture(grain,p*.53+vec2(.03,-.084)*t);
  float wave=.5+.5*sin(25.*r-2.6*t+1.6*ripples.a-power*4.);
  // Follow each circular crest from its rising shoulder to its lip.
  vec2 sector=whirl(p,-floor(.5+a/1.5707963)*1.5707963);
  vec2 delta=sector-vec2(.49,.026);
  float turn=atan(-delta.x,delta.y+.0001);
  float hook=abs(length(delta)-(.175-.022*turn));
  hook=max(hook,.06*smoothstep(2.46,3.,turn));
  float shoulder=abs(r-(.736-.25*smoothstep(-.50,-.207,sector.y)));
  shoulder=max(shoulder,sector.y+.205);
  float stroke=min(hook,shoulder);
  float rim=min(abs(r-.92),abs(r-.764));
  float tick=abs(fract(a*3.8197186+.5)-.5);
  float cut=max(abs(r-.841)-.040,tick*.25);
  float seam=min(min(rim,stroke),cut);
  float trim=1.-smoothstep(.009,.022,seam);
  float runes=1.-smoothstep(.005,.017,min(cut,stroke));
  color=vec3(.168,.237,.243)*(.72+.39*ripples.b+.077*wave);
  color*=.64+.36*smoothstep(.012,.053,seam);
  color=mix(color,vec3(.64,.51,.28),trim);
  metal=trim*.61;
  rough=.68-.12*trim;
  normal.xy+=(ripples.rg-.5)*.27;
  normal=normalize(normal);
  float wake=length((p+vec2(0.,.61))*vec2(.58,1.1));
  vec4 chop=texture(grain,p*1.12+vec2(-.04,-.11)*t);
  float froth=pow(.5+.5*cos(wake*41.-t*2.7+6.*ripples.a+1.9*chop.a),5.)*(.25+.81*chop.a);
  float rush=exp(-wake*2.7)*(.22+.78*ripples.a)*(.55+1.08*froth);
  emit=vec3(.013,.59,.56)*(1.36*rush+.023*wave+.17*runes*(.76+.24*sin(t*1.4+4.*a))
       +.14*exp(-r*4.)+power*(.21*wave+.4*runes+.43*rush));
  emit+=vec3(.11,.065,.028)*trim+vec3(.22,.6,.58)*rush*froth;
}
`;
