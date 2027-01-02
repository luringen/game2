// White-Haired Storm Warrior. Keep the albedo's skin, eyes and hair. The
// desaturated fittings, sash and fur share pigments, but occupy different
// regions of the T-pose and have different metal/roughness responses.
export const tempestMaterial=`
vec3 stormSurface(vec3 base,vec3 N,inout vec2 rm,float key,float glint,float rim){
  float x=abs(rest.x),z=rest.z,t=storm.x;
  float value=dot(base,vec3(.26,.55,.19));
  float ink=smoothstep(.04,.20,min(base.g,base.b)-base.r);
  float warm=smoothstep(.015,.083,base.r-base.b);
  float head=smoothstep(.56,.635,z)*(1.-smoothstep(.128,.188,x));
  float hair=max(head,smoothstep(.686,.746,z))*(1.-warm);
  float flesh=max(warm,head)*(1.-hair);
  float armor=(1.-flesh)*(1.-hair);
  float trim=smoothstep(.185,.47,value)*armor;
  float steel=smoothstep(.032,.15,rm.y)*armor;
  float waist=smoothstep(-.46,-.31,z)*(1.-smoothstep(.02,.105,z));
  float guard=smoothstep(.13,.21,x)*(1.-smoothstep(.34,.45,x))*smoothstep(.4,.51,z);
  float emerald=max(guard,waist*(1.-smoothstep(-.155,-.065,z)))*(1.-steel);
  vec3 shade=vec3(.057,.069,.075)*(.42+4.05*min(value,.255));
  vec3 cloth=vec3(.024,.204,.163)*(.24+1.65*value);
  vec3 brass=vec3(1.,.759,.431)*(.047+1.09*value+.14*glint+.08*rim);
  brass+=vec3(.234,.27,.25)*smoothstep(.65,.94,value);
  vec3 mat=mix(shade,mix(brass,cloth,emerald),trim);
  mat=mix(mat,base*vec3(1.055,1.02,.985),flesh);
  mat=mix(mat,vec3(1.,.992,.98)*max(.035,1.38*value-.163),hair);
  steel=max(steel,trim*(1.-emerald));
  rm=mix(rm,vec2(.79-.25*steel,.64*steel),armor);
  float diffuse=.57+.55*smoothstep(-.76,.86,key);
  float fresnel=rim*(.34+.5*smoothstep(-.5,.56,key));
  vec3 edge=mix(vec3(.16,.14,.12),vec3(.11,.165,.135),armor);
  vec3 lit=mat*mix(diffuse,.65+.44*diffuse,hair)+edge*fresnel*(.66+.48*steel+.5*light.y);
  if(stormField){
    // Use the same view-space sun as the Tidebound instance pass.
    vec3 L=normalize(vec3(-.48,.78,.62)),V=vec3(0.,0.,1.);
    vec3 H=normalize(L+V);
    float nl=dot(N,L),nv=max(.06,N.z),nh=max(0.,dot(N,H));
    float rough=clamp(.65*rm.x+.36+.14*(1.-steel),.51,.91);
    float a2=rough*rough*rough*rough,k=.125*(rough+1.)*(rough+1.);
    float den=nh*nh*(a2-1.)+1.;
    float disc=a2/(3.14159*den*den);
    float vis=.25/(mix(nv,1.,k)*mix(max(0.,nl),1.,k));
    vec3 F0=mix(vec3(.032),vec3(.24,.185,.084),steel);
    vec3 F=F0+(1.-F0)*pow(1.-dot(V,H),5.);
    float ao=.81+.12*smoothstep(-.86,.24,z)+.07*smoothstep(-.54,.07,N.y);
    vec3 fill=vec3(.56,.64,.76)+vec3(.13,.092,.057)*max(0.,-N.y);
    lit=mat*ao*(fill+vec3(.81,.72,.59)*smoothstep(-.44,.88,nl));
    lit+=min(vec3(.23),F*disc*vis*max(0.,nl))*(1.-hair*.75);
    lit+=fresnel*edge*(.52+.3*steel+.18*light.y);
  }
  // Energise the new warrior's own marks and eyes using the original pulses.
  float curl=sin(19.*rest.y+t*2.7+sin(25.*z-4.1*t));
  float flow=.5+.5*cos(30.*x-19.*z-5.3*t+curl);
  float pulse=.91+.09*sin(4.5*t-7.*z)+.5*light.y;
  vec3 charge=tempestForm==2?vec3(.014,.83,.72):tempestForm==3?vec3(.18,.88,.46):vec3(.012,.91,.62);
  vec3 gleam=charge*(.48+.38*flow+.28*base.g)+vec3(.11,.21,.17)*base.g*base.g;
  lit=mix(lit,gleam*pulse,ink);
  lit+=charge*rim*(.10+.21*flow)*smoothstep(.26,.45,x)*(1.-waist);
  if(stormRush>0.){
    float spark=pow(.5+.5*cos(z*12.-t*18.+1.8*curl),4.);
    lit+=stormRush*(rim*(.19+.44*spark)+ink*.18)*charge;
  }
  return lit;
}
`;
