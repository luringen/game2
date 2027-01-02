// Cyber Warrior. The painted pink filaments share UV islands with the
// purple body. Isolate them by chroma so the trousers and gold stay dark.
export const tempestMaterial=`
vec3 stormSurface(vec3 base,vec3 N,inout vec2 rm,float key,float glint,float rim){
  float t=storm.x;
  float violet=smoothstep(.04,.18,base.b-base.g)*smoothstep(.0,.11,base.r-base.g);
  float gold=smoothstep(.02,.13,base.r-base.b);
  float filament=violet*smoothstep(.62,.93,base.r)*smoothstep(-.16,.045,base.r-base.b);
  float steel=max(rm.y,gold*.76);
  vec3 tint=mix(vec3(.82,.83,.97),vec3(.69,.67,.91),violet);
  vec3 mat=base*mix(tint,vec3(1.34,1.18,.88),gold);
  vec3 edge=mix(vec3(.16,.18,.27),vec3(.47,.35,.17),gold);
  float fresnel=rim*(.42+.45*smoothstep(-.56,.54,key));
  vec3 lit=mat*(.52+.64*smoothstep(-.76,.86,key));
  lit+=mix(vec3(.095,.092,.146),mat*.48,steel)*glint;
  if(stormField){
    vec3 L=normalize(vec3(-.48,.78,.62)),V=vec3(0.,0.,1.);
    vec3 H=normalize(L+V);
    float nl=dot(N,L),nv=max(.06,N.z),nh=max(0.,dot(N,H));
    float rough=clamp(.65*rm.x+.29+.09*(1.-steel),.47,.91);
    float a2=rough*rough*rough*rough,k=.125*(rough+1.)*(rough+1.);
    float den=nh*nh*(a2-1.)+1.;
    float disc=a2/(3.14159*den*den);
    float vis=.25/(mix(nv,1.,k)*mix(max(0.,nl),1.,k));
    vec3 F0=mix(vec3(.032),mat*.54,steel);
    vec3 F=F0+(1.-F0)*pow(1.-dot(V,H),5.);
    float ao=.81+.12*smoothstep(-.86,.24,rest.z)+.07*smoothstep(-.54,.07,N.y);
    vec3 fill=vec3(.57,.61,.72)+vec3(.13,.092,.057)*max(0.,-N.y);
    lit=mat*ao*(fill+vec3(.78,.7,.62)*smoothstep(-.44,.88,nl));
    lit+=min(vec3(.23),F*disc*vis*max(0.,nl));
  }
  float curl=sin(19.*rest.y+t*2.7+sin(25.*rest.z-4.1*t));
  float flow=.5+.5*cos(30.*abs(rest.x)-19.*rest.z-5.3*t+curl);
  vec3 arc=tempestForm==2?vec3(.15,.83,1.):tempestForm==3?vec3(.07,.96,.62):vec3(.62,.32,1.);
  vec3 core=vec3(1.13,.37,1.)+vec3(.19,.35,.26)*flow;
  lit=mix(lit,core+arc*(.26*light.y+.18*stormRush),filament);
  lit+=edge*fresnel*(.74+.28*steel+.38*light.y);
  lit+=arc*violet*(.049*flow+rim*(.12+.39*stormRush));
  return lit;
}
`;
