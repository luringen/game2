// Tempest's original 2048px UV atlas. Only the enamel plates carry painted
// lightning. Some islands share a bounding box with hair or the arm tattoos,
// so also gate by bind position and leave the raised metal trim untouched.
export const tempestMaterial=`
bool atlasPatch(vec2 p,vec4 rect){
  return all(greaterThanEqual(p,rect.xy))&&all(lessThanEqual(p,rect.zw));
}
float stormPlate(vec3 pigment,float metal){
  vec2 p=tex*2048.;
  if(rest.z<.495||abs(rest.x)<.175)return 0.;
  bool right=atlasPatch(p,vec4(837,626,1008,798))||
             atlasPatch(p,vec4(934,980,1111,1226));
  bool left=atlasPatch(p,vec4(0,911,190,1116))||
            atlasPatch(p,vec4(101,800,284,994))||
            atlasPatch(p,vec4(1812,280,1935,372))||
            atlasPatch(p,vec4(1893,1744,1986,1855));
  if(!(rest.x<0.?right:left))return 0.;
  float silver=smoothstep(.13,.5,metal)*smoothstep(-.1,.1,pigment.r-pigment.b);
  return 1.-silver;
}

// Follow the low opening of the existing coat up to the neck. The pendant
// and its setting have their own pigment/metal channels in the same mesh.
float stormShirt(vec3 pigment,float metal){
  float neck=.626+.48*abs(rest.x);
  float front=(1.-smoothstep(.119,.141,abs(rest.x)))*smoothstep(.05,.085,-rest.y);
  front*=smoothstep(.226,.266,rest.z)*(1.-smoothstep(neck-.007,neck,rest.z));
  float exposed=smoothstep(-.045,.032,pigment.r-pigment.b)*smoothstep(.09,.24,pigment.r);
  return front*exposed*(1.-smoothstep(.13,.39,metal));
}

vec3 stormWeave(float value){
  // Use continuous bind coordinates where the UV seam bisects the chest.
  float x=abs(rest.x),z=rest.z;
  float collar=z-.599-.48*x;
  float gusset=x-.049-(z-.32)*.235;
  float seam=min(abs(collar),abs(gusset));
  float welt=1.-smoothstep(.001,.006,seam);
  float crease=z-.372-.44*x+.009*sin(25.*rest.x);
  float fold=exp(-abs(crease)*78.)-.70*exp(-abs(crease+.014)*60.);
  fold+=.67*sin(99.*z+3.1*sin(17.*rest.x))*(1.-smoothstep(.31,.43,z));
  float hem=1.-smoothstep(.005,.017,seam);
  float shade=.42+.61*smoothstep(.19,.73,value)+.14*fold-.21*hem;
  return vec3(.069,.085,.118)*shade+vec3(.038,.063,.092)*welt;
}
`;
