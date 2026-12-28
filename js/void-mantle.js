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
    float edge=smoothstep(.055,.34,base.b-base.r);
    vec3 shaft=lit*vec3(.69,.53,.74);
    vec3 blade=mix(vec3(.16,.12,.43),vec3(.56,.59,1.),smoothstep(.19,.85,base.g));
    lit=mix(shaft,blade*pulse,edge*.86)+vec3(.12,.16,.29)*(rim+.5*glint);
  }else{
    // Preserve the artist's dark cloth and painted silver edges. Isolate
    // red inlays from diffuse burgundy on the inside of the cloak.
    float rune=smoothstep(.064,.35,base.r-max(base.b,base.g))*smoothstep(.22,.58,base.r);
    float armor=(1.-panel)*smoothstep(.026,.16,base.g);
    float spike=smoothstep(.04,.18,base.b-base.r)*smoothstep(.41,.6,rest.z);
    lit=lit*vec3(1.05,1.10,1.12)+vec3(.014,.014,.025);
    lit+=vec3(.66,.77,1.)*(rim*(.042+armor*.12)+glint*.11*armor);
    lit=mix(lit,lit*vec3(.60,.54,.56)+vec3(.02,.02,.07)*rim,spike);
    lit=mix(lit,vec3(.84,.124,.28)*pulse+base*.12,rune);
    lit+=handWeight*surge*vec3(.43,.04,.16);
  }
`;
