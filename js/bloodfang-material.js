// Bind the dyes to the original Meshy pigments and rest coordinates.
// The wraps and the tattoos share a red channel, but only the latter glow.
export const bloodfangMaterial=`
uniform float inkCharge;
float dyeMask(vec3 rgb){
  return smoothstep(.19,.51,rgb.r-max(rgb.g,rgb.b))*smoothstep(.48,.74,rgb.r);
}
vec3 bloodfangSurface(vec3 paint,vec3 N,float key,float rim,inout vec2 rm){
  float x=abs(rest.x),z=rest.z,t=storm.x;
  float value=dot(paint,vec3(.39,.42,.19));
  float top=smoothstep(-.66,.88,key);
  float spec=pow(max(0.,dot(N,normalize(vec3(-.41,.63,1.)))),22.);
  vec3 sky=vec3(.10,.092,.084)*rim*top;
  float metal=smoothstep(.15,.55,rm.y);
  if(storm.y==0.){
    float torso=smoothstep(.18,.25,z)*(1.-smoothstep(.54,.62,z));
    float arm=smoothstep(.215,.284,x)*smoothstep(.065,.162,z)*(1.-smoothstep(.51,.612,z));
    float area=max(arm,torso);
    float mask=area*dyeMask(paint);
    float strap=(1.-smoothstep(.045,.073,abs(x-.64*abs(z-.31))))*(1.-smoothstep(.18,.235,x));
    float cuffs=smoothstep(.26,.34,x)*(1.-smoothstep(.11,.18,z));
    float waist=(1.-smoothstep(.187,.249,z))*(1.-smoothstep(.235,.303,x));
    float boot=1.-smoothstep(-.57,-.49,z);
    float leather=max(boot,max(cuffs,strap*torso));
    float hair=smoothstep(.43,.64,z)*(1.-smoothstep(.02,.107,paint.r-paint.b));
    float flesh=smoothstep(.02,.10,paint.r-paint.g)*(1.-max(max(leather,waist),hair));
    float luma=.63*value+.37*paint.r;
    vec3 fabric=vec3(.032,.030,.034)+vec3(.38,.343,.337)*luma;
    vec3 hide=vec3(.026,.019,.019)+vec3(.43,.375,.327)*value;
    vec3 skin=vec3(.063,.042,.027)+value*vec3(1.05,.81,.62);
    vec3 base=mix(mix(fabric,hide,leather),skin,flesh);
    base=mix(base,vec3(.016,.012,.014)+value*vec3(.63,.59,.56),hair);

    // The hanging sash and its short belt loops use the painted folds.
    float wrap=waist*smoothstep(.074,.26,paint.r-paint.g);
    float sash=wrap*(1.-smoothstep(.063,.105,x))*smoothstep(.085,.15,-rest.y);
    base=mix(base,vec3(.47,.255,.128)*paint.r,wrap);
    base=mix(base,vec3(.70,.26,.105)*paint.r,sash);
    base=mix(base,vec3(.84,.49,.20)*value,metal);
    float claspTip=1.-smoothstep(.72,1.,x/.017+abs(z+.249)/.037);
    base=mix(base,vec3(1.,.72,.27),claspTip*sash);

    // Gilt bindings on the front of the shoulder straps. Use bind space
    // so the edges deform with the torso even while winding up the hammer.
    float u=abs(x-.132-.22*(z-.41));
    float binding=smoothstep(.334,.35,z)*(1.-smoothstep(.617,.668,z))*smoothstep(.048,.09,-rest.y);
    float clasp=1.-smoothstep(.018,.024,abs(z-.395));
    float band=binding*(1.-smoothstep(.013,.021,u-.007*clasp));
    float wire=smoothstep(.004,.01,u);
    float rivet=1.-smoothstep(.003,.008,abs(fract(z*27.)-.5)/27.);
    float shine=mix(.28,.92,max(clasp,max(wire,rivet*.72)));
    base=mix(base,vec3(.96,.61,.255)*shine,band);
    metal=max(metal,band);
    rm=vec2(mix(.84-.14*leather,.43,metal),.024+.7*metal);
    float ao=.81+.11*smoothstep(.045,.28,value)+.08*smoothstep(-.65,.21,N.y);
    vec3 lit=base*ao*(.64+.81*top)+sky;
    lit+=mix(vec3(.10,.094,.084),vec3(.16,.109,.075),flesh)*spec*(.25+.49*leather);
    lit+=metal*vec3(.44,.32,.145)*(spec+.24*rim);
    lit+=vec3(.45,.192,.022)*smoothstep(.68,.75,z)*dyeMask(paint);
    float route=z*17.-x*5.+rest.y*6.;
    float pulse=.5+.5*sin(route-3.1*t+.74*sin(t*1.72+rest.y*22.));
    float filament=pow(.5+.5*cos(route*2.7-5.3*t+pulse),5.);
    float centre=smoothstep(.6,.95,paint.r);
    vec3 idle=vec3(.88,.405,.09)*(.55+.30*top+.17*centre);
    vec3 charge=mix(vec3(1.,.28,.022),vec3(1.,.66,.14),centre)*(.99+.15*pulse+.26*filament);
    float spill=area*dyeMask(texture(skinMap,tex,2.25).rgb);
    lit+=vec3(.32,.08,.008)*inkCharge*spill;
    return mix(lit,mix(idle,charge,inkCharge),mask*(1.-band));
  }

  // The head and pommel share red fissures and a metalness channel.
  // Keep the handle matte and preserve the original faceted stone.
  float wrap=smoothstep(-.46,-.38,z)*(1.-smoothstep(.69,.75,z));
  float heat=(1.-wrap)*(1.-metal)*smoothstep(.036,.235,paint.r-max(paint.g,paint.b));
  float beat=.5+.5*sin(3.42*t+17.*z+sin(25.*x-2.*t));
  float power=.86+.19*beat+.54*light.y;
  vec3 iron=vec3(.043,.026,.018)+value*vec3(.59,.43,.33);
  vec3 grip=vec3(.022,.015,.013)+paint.r*vec3(.235,.155,.095);
  vec3 bronze=paint*vec3(1.12,.96,.78)*(.52+.56*smoothstep(.22,.68,value));
  rm=vec2(mix(.8,.43,metal),metal*.74);
  vec3 lit=mix(mix(iron,grip,wrap),bronze,metal)*(.52+.70*top)+sky;
  lit+=metal*spec*vec3(.42,.28,.15);
  float glow=texture(skinMap,tex,2.).r;
  lit+=(1.-wrap)*(1.-metal)*glow*vec3(.42,.10,.009)*power;
  vec3 lava=mix(vec3(1.,.285,.007),vec3(1.25,.84,.21),smoothstep(.5,.99,paint.r));
  return lit+heat*power*lava;
}
`;
