// The spare byte following the normal marks the rigid Rose Lantern.
export const mantleSkin=`
  panel=skirt>.20&&skirt<.31?-1.:0.;
`;

export const voidSurface=`
  float pulse=.95+.045*sin(storm.x*3.4-rest.z*6.)+.36*surge;
  float rose=smoothstep(.07,.31,min(base.r,base.b)-base.g);
  // Keep the aged trim dark enough to separate the glass and chest sigil.
  lit*=mix(vec3(.84,.86,.92),vec3(.94),rose);
  if(panel<0.){
    float rune=smoothstep(.10,.39,min(base.g,base.b)-base.r);
    lit+=pulse*(rose*vec3(.29,.047,.35)+rune*vec3(.03,.38,.48));
  }else{
    lit+=pulse*rose*vec3(.18,.015,.22);
    lit+=handWeight*surge*vec3(.05,.46,.28);
  }
`;
