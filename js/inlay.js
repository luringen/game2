import {sovereign} from "./sovereign-colors.js";

// The original albedo, normal and metallic/roughness maps stay bound.
// Inlay RGB stores coverage in UV space. The gradients moving through those
// channels use rest coordinates so they cross seams and follow each joint.
export const inlayShader=wolf=>`
uniform sampler2D inlayMap;
${wolf?"":"uniform vec3 spectrum;"}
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
    bool bow=enchant.x>1.5;
    // Corsair has a new atlas. Follow the teal dye, silver hems and
    // brass of the actual albedo instead of the former hood's UV islands.
    float arm=0.;
    if(bow){
      mask=texture(inlayMap,tex,-.44).rgb;
    }else{
      float aqua=smoothstep(.04,.23,min(base.g,base.b)-base.r);
      float braid=smoothstep(.14,.41,base.g)*smoothstep(.19,.62,base.b)*aqua;
      float brass=smoothstep(.05,.21,base.g-base.b)*smoothstep(.03,.13,base.r-base.g)*smoothstep(.04,.38,rm.y);
      float silver=smoothstep(.45,.84,tone)*(1.-smoothstep(.025,.11,abs(base.r-base.b)));
      arm=smoothstep(.035,.107,base.r-base.b)*smoothstep(.23,.41,base.g)*(1.-smoothstep(.10,.45,rm.y));
      mask=vec3(max(rm.y,brass),(.27*braid+.62*braid*braid+.25*silver)*(1.-arm),brass*(1.-arm));
    }
    float metal=max(mask.r,.6*rm.y);
    float fabric=(1.-metal)*(1.-smoothstep(.25,.42,z));
    float glimmer=clamp(.65*tone+.35*min(base.b,.29),0.,1.);
    vec3 obsidian=vec3(9.,12.,13.)/255.,cloth=vec3(16.,19.,20.)/255.;
    dye=mix(obsidian,cloth,fabric)*(.48+1.91*smoothstep(.015,.41,glimmer));
    dye+=vec3(.061,.070,.084)*metal;
    dye*=.73+.50*smoothstep(-.35,.8,key);
    dye+=vec3(.66,.73,.77)*reflection*(.19+.44*metal+.13*(1.-fabric));
    dye=mix(dye,base*vec3(1.,.96,.93)*(.73+.32*key),arm);
    rm=mix(vec2(.45+.20*fabric,.48-.42*fabric),vec2(.32,.84),metal);
    rm=mix(rm,vec2(.72,.02),arm);
    float flow=bow?.5+.5*sin(17.*abs(z)-t*4.85+1.9*y):wave;
    float glintLine=flow*flow*flow;
    float jade=mask.g*(.84+.079*sin(2.16*t)+.18*glintLine+run*.12+charge*(bow?.92:.135));
    float sun=mask.b*(1.+.093*sin(1.63*t+.82)+.12*flow+charge*(bow?.64:.10));
    vec3 teal=mix(vec3(0.,229.,195.),vec3(114.,255.,229.),.37*glintLine+.21*charge)/255.;
    vec3 gold=mix(vec3(255.,184.,0.),vec3(255.,231.,119.),.54*flow+.21*charge)/255.;
    if(spectrum.r+spectrum.g+spectrum.b>0.){
      // A single jewel from bow tips to hood. The outer bevel holds
      // chroma even where the inner enamel catches an almost white glint.
      float line=max(mask.g,mask.b);
      float facing=smoothstep(.15,.83,line);
      float glimmerBand=.5+.5*sin(18.*z+9.*y+5.*x-1.6*t+.6*wave);
      float core=smoothstep(.48,.88,line)*(.45+.42*glimmerBand+.26*glintLine);
      float intensity=(bow?3.7:3.1)*(.88+.12*sin(2.2*t)+.19*glintLine+charge*(bow?.77:.19)+.13*run);
      vec3 hue=actorLinear(spectrum);
      float spill=(.09*metal+.075*rim+.15*line)*(1.-arm);
      dye=mix(dye,dye*vec3(.69,.66,.72)+spectrum*spill,.88);
      energy=intensity*(hue*line*(.82+.64*facing)+mix(hue,vec3(1.),.71)*core*core*core);
    }else{
      energy=actorLinear(teal)*jade*1.15+actorLinear(gold)*sun*1.48;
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
  const skin=wolf?"celestial_bronze":"emerald_sovereign";
  const file=wolf?"celestial-inlay.webp":"emerald-bow.webp";
  const active=gl.getUniformLocation(program,"enchant");
  const spectrum=wolf?null:gl.getUniformLocation(program,"spectrum");
  const accepts=id=>id===skin||(!wolf&&!!sovereign(id));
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
      const tint=wolf?null:sovereign(f.skin)?.rim;
      if(tint)gl.uniform3fv(spectrum,tint);
      else if(!wolf)gl.uniform3f(spectrum,0,0,0);
      effects.update(f,motion,t,a,calm,tint);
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
