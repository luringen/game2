// The offline cloth mask distinguishes the centre sash from the two
// trailing panels. The separate Wolfblade is rigid along its whole length.
export const mantleSkin=`
  bool blade=skirt>.20&&skirt<.31;
  float cloth=smoothstep(.18,.37,-rest.z)*step(.45,skirt);
  float sash=1.-step(.75,skirt);
  panel=blade?-1.:cloth;
  skin=skin*(1.-cloth)+joints[0]*cloth;
  float hem=cloth*smoothstep(.21,.82,-rest.z);
  float wave=sin(storm.x*3.1+rest.x*6.+rest.z*4.);
  float travel=mantle.z;
  local.x+=hem*(.028*mantle.w-.07*mantle.x+.011*wave+rest.x*.22*travel);
  local.y+=hem*mix(.053+.26*travel+.045*mantle.y+.016*wave,-.025-.14*travel,sash);
  local.z+=hem*(.018+.12*travel+.012*wave);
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
    // Keep the baked folds, silver bevels and ambient occlusion. Use the
    // original crimson pigment only as an inlay mask, including at lower mips.
    float height=rest.z,side=abs(rest.x);
    float hood=smoothstep(.59,.71,height)*(1.-smoothstep(.128,.20,side));
    float visor=hood*(1.-smoothstep(.064,.104,side))*(1.-smoothstep(.81,.88,height))
               *(1.-smoothstep(-.215,-.16,rest.y));
    float cloth=max(max(panel,hood),smoothstep(.02,.105,base.r-base.g));
    float value=dot(lit,vec3(.24,.57,.19));
    vec3 steel=value*vec3(.94,.99,1.10)+vec3(.011,.013,.024);
    steel+=vec3(.74,.83,1.)*(.105*rim+.12*glint)*smoothstep(.04,.19,base.g);
    vec3 fabric=(.022+value*.64)*vec3(.91,.96,1.10)+vec3(.019,.026,.031)*rim;
    lit=mix(steel*.94,fabric,cloth)*(1.-.87*visor);
    float pigment=base.r-max(base.b,base.g);
    float inlay=smoothstep(.048,.25,pigment)*smoothstep(.24,.61,base.r);
    float shoulder=smoothstep(.15,.26,side)*smoothstep(.40,.54,height);
    vec3 jade=vec3(.045,.94,.61);
    float horns=shoulder*smoothstep(.055,.22,base.b-base.r);
    float seam=mix(.78,.32,smoothstep(.02,.17,height));
    lit=mix(lit,jade*pulse*seam,inlay*(1.-.90*hood));
    lit=mix(lit,jade*(.31+.8*value+.3*rim)*pulse,horns);
    // Facets and silver setting on the breastplate, in bind space.
    vec2 uv=vec2(rest.x/.035,(height-.492)/.062);
    float cut=abs(uv.x)+abs(uv.y);
    float front=1.-smoothstep(-.15,-.09,rest.y);
    float facet=.76+.24*sign(uv.y)+.24*(1.-abs(uv.x))+.09*sign(uv.x);
    lit=mix(lit,vec3(.35,.39,.42)*(.7+.4*uv.y),front*(1.-smoothstep(1.05,1.22,cut)));
    lit=mix(lit,jade*pulse*facet,front*(1.-smoothstep(.76,.94,cut)));
    lit+=front*jade*(.17+.28*surge)*exp(-cut*cut*.63);
    float eyes=visor*smoothstep(.038,.157,pigment)*(1.-smoothstep(.796,.819,height));
    lit=mix(lit,vec3(.13,1.38,.83)*pulse,eyes);
    lit+=handWeight*surge*vec3(.05,.46,.28);
  }
`;
