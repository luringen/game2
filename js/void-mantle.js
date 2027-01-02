// Enigma is fully skinned. Only the original rigid blade carries tag 64.
export const mantleSkin=`
  panel=skirt>.20&&skirt<.31?-1.:0.;
`;

export const voidSurface=`
  float pulse=.95+.045*sin(storm.x*3.4-rest.z*6.)+.36*surge;
  if(panel<0.){
    float edge=smoothstep(.04,.31,base.b-base.r);
    float tip=smoothstep(.63,.84,-rest.z);
    float silver=dot(lit,vec3(.24,.57,.19));
    vec3 shaft=vec3(.94,.98,1.04)*(.022+.83*silver);
    float bevel=smoothstep(.32,.79,base.b)*.52+.36*rim+.19*glint;
    vec3 blade=mix(vec3(.02,.24,.17),vec3(.12,1.18,.79),min(1.,bevel+.29*tip));
    lit=mix(shaft,blade*pulse,max(edge,tip));
    lit+=vec3(.13,.21,.19)*(rim+.6*glint);
  }else{
    lit+=handWeight*surge*vec3(.05,.46,.28);
  }
`;
