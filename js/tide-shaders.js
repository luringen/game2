// Siren shares the element atlas and HDR resolve. x is the path along
// each breaker, y runs from the foot of the wave to the curling white lip.
export const tideVertex=`
  float life=sat(age/.59);
  float surge=smoothstep(0.,.115,age)*(1.-smoothstep(.15,.59,age));
  bool breakerWave=spell==11;
  float offset=u*2.-1.;
  float theta=breakerWave?params.w+offset*1.52:TAU*u+seed;
  vec2 dir=unit(theta);
  float breaker=.82+.11*sin(7.*theta-t*8.)+.07*sin(13.*theta+11.*t);
  float crest=(breakerWave?.68:1.21)*r;
  float taper=breakerWave?1.-smoothstep(.66,1.,abs(offset)):1.;
  float height=0.;
  if(part==0){
    // Relief projected against the ground, with the foam rolling over the top.
    float fold=uv.y*3.65;
    float rise=(.5-.5*cos(fold))*surge*breaker;
    float reach=r*(.14+.68*life+.21*uv.y+.095*sin(fold)*surge);
    if(breakerWave){
      // A concave sheet rolling out from the cast, broadside to the aim.
      p.xy=unit(params.w)*r*(-.61+.84*life+.23*uv.y+.105*sin(fold)*surge)+dir*r*.55;
      p.xy+=unit(params.w+TAU*.25)*r*.39*offset;
    }else p.xy=dir*(reach*.76);
    height=crest*rise*taper;
    p.y-=height;
    p.z=height*.5+p.y*.18;
  }else{
    float fly=sat((age-s*.105)*2.22);
    float az=breakerWave?params.w+(h-.5)*3.4:h*TAU;
    p.xy=unit(az)*r*(.18+(.51+k*.48)*fly);
    if(breakerWave)p.xy+=unit(params.w)*r*(fly*.34-.24);
    height=crest*(.58+k*.63)*4.*fly*(1.-fly);
    p.y-=height;
    p.z=height*.5+p.y*.18+1.;
    p.xy+=shape.xy*vec2(2.4,4.7)*(1.55-fly)*(.5+s);
    meta.w=fly;
  }
`;

export const tideFragment=`
  float fade=1.-smoothstep(.27,.59,age);
  if(part==0){
    float y=st.y;
    vec2 coord=vec2(19.*u,3.8*y-5.*t);
    float detail=flow(coord+seed);
    float lace=noise(coord*3.+detail);
    float foam=smoothstep(.70,1.14,y*.75+.42*detail+.29*lace);
    float shine=bell(22.*(y+.14*detail-.84))+.39*bell(35.*(y+.22*detail-.48));
    float edge=smoothstep(.0,.24,y)*(1.-smoothstep(.88,1.,y));
    float opacity=fade*edge*smoothstep(.0,.06,age);
    if(spell==11)opacity*=1.-smoothstep(.78,1.,abs(2.*u-1.));
    vec3 deep=vec3(.012,.085,.38),glass=vec3(.015,.82,.98);
    light=mix(deep,glass,sat(.27*detail+.57*y+shine));
    light+=vec3(.85,1.85,1.72)*(foam+.36*shine);
    light*=opacity;
    shade=.72*opacity;
  }else{
    float alpha=bell(1.76*length(vec2(2.*st.x-1.,v)))*sin(3.14159*meta.w);
    light=vec3(.78,1.82,2.1)*alpha;
    shade=alpha*.68;
  }
`;
