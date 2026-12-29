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
    vec3 shaft=lit*vec3(.63,.63,.74);
    vec3 blade=mix(vec3(.39,.17,.71),vec3(.08,.93,1.18),tip);
    lit=mix(shaft,blade*pulse*(.66+.6*base.g),max(edge*.86,tip));
    lit+=vec3(.14,.16,.27)*(rim+.6*glint);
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
    vec3 indigo=(value*.89+.018)*vec3(.54,.65,1.32)+vec3(.016,.03,.095)*rim;
    lit=mix(steel,indigo,cloth)*(1.-.71*visor);
    float pigment=base.r-max(base.b,base.g);
    float inlay=smoothstep(.048,.25,pigment)*smoothstep(.24,.61,base.r);
    float shoulder=smoothstep(.15,.26,side)*smoothstep(.40,.54,height);
    vec3 frost=vec3(.068,.92,.99);
    vec3 rune=mix(frost,vec3(.52,.22,.93),shoulder);
    lit=mix(lit,rune*pulse*(.49+.43*base.r),inlay*(1.-.82*hood));
    lit+=vec3(.24,.09,.54)*shoulder*smoothstep(.055,.22,base.b-base.r);
    float eyes=visor*smoothstep(.038,.157,pigment)*(1.-smoothstep(.796,.819,height));
    lit=mix(lit,vec3(.05,1.17,1.36)*pulse,eyes);
    lit+=handWeight*surge*vec3(.24,.085,.48);
  }
`;
