import {headCenter,headWidth,headHeight} from "./warhammer.js";

// The Titan's original painted pigment is also the emission mask. Evaluate
// in bind space so a twist of the spine cannot make a strap light up.
export const ghostTeal=`
uniform float inkCharge;
float dyeMask(vec3 rgb){
  return smoothstep(.18,.51,rgb.r-max(rgb.g,rgb.b))*smoothstep(.355,.69,rgb.r);
}
vec3 ghostSurface(vec3 paint,vec3 N,float key,float rim,inout vec2 rm){
  float x=abs(rest.x),z=rest.z,t=storm.x;
  float value=dot(paint,vec3(.39,.42,.19));
  float top=smoothstep(-.66,.88,key);
  vec3 sky=vec3(.078,.135,.21)*rim*top;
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
    float cloth=1.-max(leather,flesh);
    rm=vec2(clamp(.58+.17*cloth+.09*hair+.14*rm.x,.59,.95),.024);
    // Keep the sculpt's values in the folds. A red wrap uses its red
    // channel for local contrast even after the dye has been replaced.
    float luma=.63*value+.37*paint.r;
    vec3 fabric=vec3(.024,.037,.057)+vec3(.232,.309,.426)*luma;
    vec3 hide=vec3(.033,.039,.055)+vec3(.33,.352,.419)*value;
    vec3 skin=vec3(.055,.041,.032)+value*vec3(.995,.77,.615);
    vec3 base=mix(mix(fabric,hide,leather),skin,flesh);
    base=mix(base,vec3(.021,.023,.04)+value*vec3(.63,.67,.78),hair);
    float ao=.81+.11*smoothstep(.045,.28,value)+.08*smoothstep(-.65,.21,N.y);
    vec3 lit=base*ao*(.66+.78*top)+sky;
    lit+=mix(vec3(.104,.143,.21),vec3(.16,.109,.075),flesh)*
      pow(max(0.,dot(N,normalize(vec3(-.25,.68,.94)))),17.)*(.25+.49*leather);
    float route=z*17.-x*5.+rest.y*6.;
    float pulse=.5+.5*sin(route-3.1*t+.74*sin(t*1.72+rest.y*22.));
    float filament=pow(.5+.5*cos(route*2.7-5.3*t+pulse),5.);
    float centre=smoothstep(.60,.95,paint.r);
    vec3 idle=vec3(.157,.494,.529)*(.58+.34*top+.13*centre);
    vec3 chargedDye=mix(vec3(.149,.789,.761),vec3(.345,.961,.914),centre);
    chargedDye*=1.04+.14*pulse+.23*filament;
    // A lower mip supplies a skin-sized penumbra only along painted seams.
    float spill=area*dyeMask(texture(skinMap,tex,2.25).rgb);
    lit+=vec3(.015,.237,.256)*inkCharge*spill;
    return mix(lit,mix(idle,chargedDye,inkCharge),mask);
  }
  // The head has an X striking axis. Preserve the
  // painted fractures and bevels, including the little pommel stone.
  float head=smoothstep(.69,.75,z);
  float wrap=(1.-head)*smoothstep(-.46,-.38,z);
  float gem=smoothstep(.063,.26,paint.r-max(paint.g,paint.b))*
    smoothstep(.15,.43,paint.r)*(1.-wrap);
  float steel=smoothstep(.09,.39,value)*(1.-wrap);
  rm=vec2(mix(.79,.43,steel),steel*.68);
  vec3 metal=vec3(.037,.045,.086)+value*vec3(.51,.604,.763);
  vec3 handle=vec3(.024,.033,.061)+paint.r*vec3(.13,.185,.294);
  vec3 lit=mix(metal,handle,wrap)*(.54+.68*top)+sky;
  float spec=pow(max(0.,dot(N,normalize(vec3(-.41,.63,1.)))),22.);
  lit+=steel*spec*vec3(.176,.204,.293);
  float beat=.5+.5*sin(3.42*t+17.*z+sin(25.*x-2.*t));
  float charge=.79+.26*beat+.72*light.y;
  float core=smoothstep(.51,.99,paint.r);
  vec3 violet=vec3(.475,.361,1.);
  vec3 energy=mix(violet,vec3(.722,.722,1.39),core*core)*charge;
  // Inset forked glyph on each side cap, with anti-aliased strokes.
  vec2 q=vec2(x/${headWidth}-.26,(z-${headCenter})/${headHeight});
  float line=min(abs(q.x),abs(abs(q.x)-.036+abs(q.y-.018)));
  float glyph=(1.-smoothstep(.002,.005+fwidth(q.x),line))*
    (1.-smoothstep(.028,.047,length(q)))*smoothstep(.056,.087,abs(rest.y));
  float wash=head*(1.-steel)*(.087+.11*beat+.24*light.y);
  return lit+violet*wash+energy*max(gem,.78*glyph);
}
`;
