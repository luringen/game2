// Voidstorm Archon has a single painted atlas. Separate the purple dye,
// engraved lightning and unpainted skin before lighting, in bind space.
export const tempestMaterial=`
vec3 stormSurface(vec3 base,vec3 N,inout vec2 rm,float key,float glint,float rim){
  float t=storm.x,x=abs(rest.x),z=rest.z;
  float value=dot(base,vec3(.26,.55,.19));
  float violet=smoothstep(.03,.16,base.b-base.g);
  float hair=smoothstep(.46,.59,z)*smoothstep(.07,.34,value)
            *(1.-smoothstep(.04,.18,base.r-base.b));
  float flesh=smoothstep(.023,.126,base.r-base.g)*(1.-smoothstep(.025,.19,rm.y))
             *smoothstep(.01,.19,z)*(1.-smoothstep(.02,.13,base.b-base.r));
  float trim=smoothstep(.085,.48,rm.y)*smoothstep(.023,.26,value);
  float face=smoothstep(.66,.73,z)*(1.-smoothstep(.08,.123,x))*smoothstep(.08,.12,-rest.y);
  float paint=face*smoothstep(.14,.36,base.b-base.g);
  hair*=1.-paint;
  flesh=max(flesh,paint);
  float arc=max(smoothstep(.27,.56,base.b-base.g)*smoothstep(.43,.88,base.b),
                smoothstep(.16,.43,base.r-base.g)*smoothstep(.5,.91,base.b));
  arc*=1.-face;
  // Retain the painted seams and edge highlights on the dark coat.
  float grain=dot(base,vec3(.33,.51,.16));
  vec3 leather=vec3(.017,.015,.021)+vec3(.58,.51,.51)*grain;
  vec3 bronze=vec3(.515,.425,.375)*value+vec3(.031,.018,.012);
  vec3 skin=vec3(.985,.688,.526)*mix(value,.5,paint);
  vec3 strands=vec3(.83,.859,.98)*max(.036,.87*value-.133);
  vec3 mat=mix(leather,bronze,trim);
  mat=mix(mix(mat,skin,flesh),strands,hair);
  float steel=trim*(1.-max(hair,flesh));
  vec3 lit=mat*(.61+.56*smoothstep(-.76,.86,key));
  lit+=mix(vec3(.064,.051,.056),vec3(.25,.20,.153),steel)*glint;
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
  float curl=sin(19.*rest.y+t*2.7+sin(25.*z-4.1*t));
  float flow=.5+.5*cos(30.*x-19.*z-5.3*t+curl);
  float pulse=.96+.09*sin(4.5*t-7.*z)+.5*light.y;
  vec3 charge=tempestForm==2?vec3(1.08,.41,.035):tempestForm==3?vec3(1.27,.57,.047):vec3(1.39,.428,.003);
  vec3 gem=charge*(.81+.24*flow+.79*base.g)+vec3(1.,.98,.49)*base.g*base.g;
  // Distinguish the fingertips from the tabard even when they overlap.
  float hand=smoothstep(.39,.48,x)*(1.-smoothstep(.0,.11,z));
  gem*=mix(1.,.51+.36*light.y,hand);
  lit=mix(lit,gem*pulse,smoothstep(.04,.90,arc));
  vec3 socket=(vec3(x,rest.y,z-.34*(x-.033))-vec3(.033,-.143,.805))/vec3(.023,.026,.008);
  lit+=vec3(1.58,.53,.012)*exp(-dot(socket,socket)*.78)*pulse;
  lit+=vec3(.16,.124,.119)*rim*(.38+.44*smoothstep(-.6,.6,key)+.34*steel);
  lit+=charge*(violet*.13+.11*rim)*(.26+.2*flow+.95*stormRush);
  return lit;
}
`;
