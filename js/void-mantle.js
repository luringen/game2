// The spare byte following the normal marks the rigid Rose Lantern.
export const mantleSkin=`
  panel=skirt>.20&&skirt<.31?-1.:0.;
`;

export const voidSurface=`
  // Use the original albedo as material masks. Keep the shading from
  // the normal and roughness maps on the black coat and silver fittings.
  float value=dot(lit,vec3(.27,.55,.18));
  float silver=smoothstep(.04,.14,base.r-base.b)+smoothstep(.36,.65,base.g);
  vec3 cloth=vec3(.54,.54,.665)*value;
  vec3 metal=vec3(.73,.72,.76)*value;
  vec3 surface=mix(cloth,metal,min(1.,silver));
  float rose=smoothstep(.035,.145,min(base.r,base.b)-base.g);
  float pulse=.95+.045*sin(storm.x*3.4-rest.z*6.)+.36*surge;
  float facet=max(base.r,base.b);
  vec3 jade=vec3(.015,.91,.585);
  if(panel<0.){
    float rune=smoothstep(.06,.29,min(base.g,base.b)-base.r);
    float glass=smoothstep(.34,.98,facet);
    vec3 glow=jade*(.12+.71*glass+base.g)+vec3(.65,.94,.88)*base.g*base.g;
    lit=mix(surface,glow*pulse,max(rose,rune));
  }else{
    // Localise the warm skin and eyes in bind space so they track the rig.
    float face=(1.-smoothstep(.078,.10,abs(rest.x)))*(1.-smoothstep(-.06,-.035,rest.y))
      *smoothstep(.60,.638,rest.z)*(1.-smoothstep(.757,.773,rest.z));
    float collar=(1.-smoothstep(.056,.097,abs(rest.x)))*(1.-smoothstep(.575,.635,rest.z))
      *smoothstep(.49,.54,rest.z)*smoothstep(.03,.13,-rest.y);
    surface=mix(surface*(1.-.67*collar),lit*vec3(.79,.715,.695),face);
    float eye=length(vec3(abs(rest.x)-.032,rest.y+.102,rest.z-.745)*vec3(58.,60.,134.));
    float stone=smoothstep(.22,.31,rest.z);
    float glow=smoothstep(mix(.36,.32,stone),mix(.79,.92,stone),facet);
    vec3 lining=vec3(.045,.64,.48)*value;
    vec3 energy=jade*glow*(.80-.16*stone)+vec3(.70,.80,.74)*glow*base.g*base.g;
    lit=mix(surface,lining+energy*pulse,rose);
    lit+=vec3(.13,.96,.58)*(1.-smoothstep(.35,1.1,eye))*pulse;
    lit+=handWeight*surge*vec3(.05,.46,.28);
  }
`;
