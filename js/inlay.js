import {sovereign} from "./sovereign-colors.js";

// The original albedo, normal and metallic/roughness maps stay bound.
// Inlay RGB stores coverage in UV space. The gradients moving through those
// channels use rest coordinates so they cross seams and follow each joint.
export const inlayShader=wolf=>`
uniform sampler2D inlayMap;
${wolf?"":"uniform vec3 spectrum,silkTint,trimTint;"}
uniform vec3 enchant; // material id, charge envelope, run envelope
vec3 enamel(vec3 base, vec3 N, vec2 rm, float key, float rim, float glint){
  vec3 mask=${wolf?"texture(inlayMap,tex,-.44).rgb":"vec3(0.)"};
  float t=storm.x,charge=enchant.y,run=enchant.z;
  float x=abs(rest.x),y=rest.y,z=rest.z;
  float tone=dot(base,vec3(.30,.54,.16));
  float wave=.5+.5*sin(z*9.+x*7.+y*4.-t*2.35);
  float reflection=glint*.49+rim*.29;
  vec3 dye,energy;
  ${wolf?`
    float trim=mask.r;
    float mane=(1.-smoothstep(.19,.28,x))*smoothstep(.40,.60,z)*(1.-smoothstep(.06,.3,rm.y));
    float face=(1.-smoothstep(.15,.23,x))*(1.-smoothstep(-.30,-.24,y))*smoothstep(.30,.46,z);
    vec3 orbit=(vec3(x,y,z)-vec3(.063,-.437,.517))/vec3(.023,.026,.012);
    float eye=face*max(mask.g,.46*exp(-dot(orbit,orbit)));
    float claws=(1.-smoothstep(-.835,-.786,z))*smoothstep(.20,.29,x)*trim;
    float plate=smoothstep(.03,.24,rm.y+.8*(base.b-base.r))*(1.-smoothstep(.56,.76,rm.x));
    float coat=mix(.63,1.10,smoothstep(-.3,.76,key));
    vec3 hide=vec3(.068,.061,.084)+vec3(.43,.39,.45)*tone;
    vec3 mail=mix(vec3(.048,.038,.086),vec3(.181,.149,.298),smoothstep(.012,.52,tone));
    vec3 navy=mix(vec3(.017,.016,.047),vec3(.162,.207,.37),smoothstep(.015,.31,tone));
    vec3 brass=mix(vec3(.239,.109,.047),vec3(1.,.781,.525),smoothstep(.12,.77,tone));
    vec3 ivory=mix(vec3(.46,.312,.206),vec3(1.,.927,.735),smoothstep(.19,.73,tone));
    dye=mix(mix(hide,mail,plate),navy,max(face,mane));
    dye=mix(mix(dye,brass,trim),ivory,claws)*coat;
    dye+=mix(vec3(.29,.29,.49),vec3(.90,.64,.34),trim)*reflection*(.29+plate*.43+trim*.5);
    rm=mix(rm,vec2(.34,.87),trim);
    rm=mix(rm,vec2(.55,.08),claws);
    float pulse=.93+.065*sin(2.78*t)+charge*.64+run*.083;
    float filigree=mask.g*(.53+.47*wave)*(1.-face);
    float paw=smoothstep(.49,.59,x)*(1.-smoothstep(-.20,-.056,z))*smoothstep(-.52,-.41,z);
    float core=smoothstep(.30,.84,mask.b);
    float filament=.5+.5*sin(37.*z+15.*y+19.*x-t*6.+wave*2.);
    float flash=paw*(.33+.67*filament)*core;
    float cuff=smoothstep(.45,.64,x)*(1.-smoothstep(-.085,.28,z));
    float heat=1.43*pulse;
    energy=heat*(.40*filigree*vec3(1.,.49,.088)
      +paw*vec3(.91,.329,.017)*(.48+.19*core)
      +vec3(1.,.78,.37)*(core*.32+flash*.58)
      +vec3(.085,.012,.157)*paw*(1.-core)*(.27+wave*.45));
    energy+=vec3(.196,.061,.009)*cuff*(.36+charge+.48*rim);
    energy+=eye*vec3(3.43,.178,.009)*pulse;
    energy+=vec3(.036,.012,.001)*trim*wave;
  `:`
    vec3 hue=actorLinear(spectrum);
    if(enchant.x>1.5){
      // Carved dark limbs. The original bow mask follows the bending
      // weapon and the string, even when the grip turns edge-on.
      mask=texture(inlayMap,tex,-.44).rgb;
      float rune=max(mask.g,mask.b);
      float line=smoothstep(.24,.87,rune);
      float flow=.5+.5*sin(abs(z)*18.-t*4.8+3.*y);
      float spark=flow*flow*flow;
      float core=smoothstep(.76,.97,rune);
      dye=mix(vec3(.048,.038,.057),vec3(.31,.28,.32),tone);
      dye+=trimTint*(.08*mask.r+.22*mask.b)+spectrum*.13*line;
      dye+=reflection*vec3(.65,.66,.72);
      rm=vec2(.36,.74);
      energy=(hue*(line*(1.36+1.06*spark)+.039*rim)+
        mix(hue,vec3(1.),.61)*core*(.48+.62*spark))*(.96+.12*sin(2.4*t)+1.15*charge+.16*run);
    }else{
      // Follow the corsair's teal vest and sash on the original atlas.
      // Keep her skin, dark braid, linen, tattoo and leather distinct.
      float fabric=smoothstep(.028,.145,min(base.g,base.b)-base.r);
      float metal=smoothstep(.06,.34,rm.y)*smoothstep(.024,.135,base.r-base.b);
      float linen=smoothstep(.35,.76,tone)*(1.-smoothstep(.038,.145,abs(base.r-base.b)));
      float roll=smoothstep(.03,.54,tone);
      vec3 cloth=silkTint*(.27+1.05*roll)+.105*roll*roll;
      float wraps=smoothstep(.18,.32,x)*(1.-smoothstep(-.05,.26,z));
      vec3 leather=mix(base*vec3(.93,.88,.86),tone*mix(vec3(.78),silkTint,.32),wraps*.61);
      dye=mix(leather,vec3(1.,.91,.79)*tone,linen);
      dye=mix(dye,cloth,fabric);
      dye=mix(dye,trimTint*(.26+.86*tone),metal);
      dye*=.73+.43*smoothstep(-.44,.80,key);
      dye+=reflection*(vec3(.14)+.49*metal*trimTint+.11*fabric*silkTint);
      rm=mix(rm,vec2(.36,.78),metal);
      float edge=pow(rim,2.)*fabric;
      float arrows=smoothstep(.46,.61,z)*step(.10,y)*fabric;
      energy=hue*(.18*edge+.41*arrows)*(.48+.42*wave+charge+.38*run);
    }
  `}
  // GGX and the rig's two local lights handle reflections. Add radiance in
  // linear space, keeping the bright shoulder for the actor bloom pass.
  vec3 lit=paintLight(dye,N,rm,key,rim);
  vec3 rgb=actorDisplay(actorLinear(max(lit,vec3(0.)))+energy);
  return mix(rgb,vec3(1.,.86,.8),.7*light.x);
}
`;

// Prepare maps only for equipped actors. The menu worker has its own GL
// context and uses the same loader. Never put texture data on player state.
export function makeInlay(gl,program,hero,asset,loadEffects){
  const wolf=hero==="moonclaw";
  const file=wolf?"celestial-inlay.webp":"emerald-bow.webp";
  const active=gl.getUniformLocation(program,"enchant");
  const spectrum=wolf?null:gl.getUniformLocation(program,"spectrum");
  const silk=wolf?null:gl.getUniformLocation(program,"silkTint");
  const trim=wolf?null:gl.getUniformLocation(program,"trimTint");
  const accepts=id=>wolf?id==="celestial_bronze":!!sovereign(id);
  gl.uniform1i(gl.getUniformLocation(program,"inlayMap"),3);
  let ready,texture,effects;
  async function upload(name){
    const res=await fetch(asset(name));
    if(!res.ok)throw Error("Missing "+name);
    const image=await createImageBitmap(await res.blob(),{colorSpaceConversion:"none",premultiplyAlpha:"none"});
    const tex=gl.createTexture();
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    image.close();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    return tex;
  }
  function prepare(){
    return ready??=Promise.all([upload(file),loadEffects(wolf)])
      .then(([map,fx])=>{texture=map;effects=fx})
      .catch(error=>console.warn("Legendary surface unavailable",error));
  }
  return {accepts,prepare,
    start(f,motion,t,a,calm){
      if(!accepts(f.skin)){gl.uniform3f(active,0,0,0);return false}
      if(!texture){prepare();gl.uniform3f(active,0,0,0);return false}
      const style=wolf?null:sovereign(f.skin);
      if(style){
        gl.uniform3fv(spectrum,style.rim);
        gl.uniform3fv(silk,style.silk);
        gl.uniform3fv(trim,style.metal);
      }
      effects.update(f,motion,t,a,calm,style?.rim);
      return true;
    },
    bind(weapon){
      gl.uniform3f(active,wolf?3:weapon?2:1,effects.attack,effects.run);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D,texture);
    },
    draw(span){effects.draw(span)},
    floor(c){effects.floor(c)}
  };
}
