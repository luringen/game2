// Animated geometry and emissive artwork. Surface lighting lives in the PBR pass.
export const loungeMotion=`
  if(surface.y==-1.)p.y+=sin(time*1.52+st.x*6.4+st.y*3.)*4.*st.y;
  if(surface.y==-2.){
    // Load on the yard is fixed. Let the foot breathe between the clews.
    float freeEdge=sin(3.14159265*st.x)*st.y;
    float wind=time*1.54+position.x*.008;
    float bow=sin(3.14159265*st.y);
    float displacement=sin(wind+st.y*2.7)+.33*sin(wind*2.3-5.*st.y);
    p.y+=displacement*(6.*freeEdge+4.*bow);
    p.z+=freeEdge*4.6*sin(wind*.71+st.y);
  }
  if(surface.y==-3.)p.z+=3.8*sin(time*2.35+p.x);
  if(lounge&&kind==19)p.x+=1.2*sin(9.*time+p.y+.07*p.z);
`;


export const surfaceNoise=`
uniform sampler2D inlayAtlas;
float lace(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(noise(i),noise(i+vec2(1.,0.)),f.x),
             mix(noise(i+vec2(0.,1.)),noise(i+1.),f.x),f.y);
}
`;
export const portalTide=`
// Linear radiance for the lobby's recessed tide. Sample the rotating field
// on a circle so neither the ribbons nor the noise jump at +/- pi.
vec3 deepTide(float t){
  vec2 q=(uv-.5)*vec2(2.07,2.08);
  float r=length(q);
  float a=atan(q.y,q.x+.00001)+r*(6.55-2.23*r)-t*.57;
  vec2 spin=vec2(cos(a),sin(a));
  float swell=lace(spin*3.1+r*2.7+t*.18);
  float filaments=lace(spin*13.8+vec2(r*6.-t*.32,r*9.));
  float w=a+.31*(swell-.5)+.091*filaments;
  float flow=sin(w*3.+1.06*swell)+.56*sin(w*5.-r*2.4+t*.39)+.24*sin(w*8.+1.5*r);
  float stream=smoothstep(.03,1.32,flow);
  float mist=(.13+.84*swell*swell)*(.63+.52*filaments);
  float body=smoothstep(.18,.75,r)*(1.-smoothstep(.71,1.02,r));
  float threads=pow(max(0.,cos(14.*w+3.1*swell+1.35*filaments)),6.);
  float foam=lace(vec2(32.*r,8.*sin(a*3.+r-t*.22)));
  float eddy=pow(max(0.,sin(8.*a+2.7*filaments+.8*foam)),5.);
  float lip=exp(-43.*abs(r-.84-.045*flow));
  float crest=pow(stream,4.)*(.21+filaments*.49+.41*foam);
  vec3 water=vec3(.0009,.006,.011)+vec3(.001,.022,.035)*mist;
  water+=vec3(.001,.19,.23)*mist*body*(.36+1.52*stream);
  water+=vec3(.01,.56,.63)*body*(crest+.52*threads*(.12+stream)+.27*eddy*foam);
  water+=vec3(.028,.76,.72)*lip*(.06+.85*stream)*filaments;
  water+=vec3(.31,.91,1.)*crest*crest*threads*body;
  water+=vec3(.012,.137,.134)*smoothstep(.28,.99,r)*filaments*(1.-smoothstep(.87,1.05,r));
  float foot=exp(-abs(q.y-.87+.018*sin(q.x*20.+t*2.))*10.);
  water+=vec3(.023,.53,.49)*foot*(.72+.65*filaments)*(1.-smoothstep(.18,1.,abs(q.x)));
  return water;
}
`;
export const portalRunes=`
// Inset luminous glyphs on the front plane of the iron archivolt.
// The local arc length sets character spacing, independent of resolution.
vec3 archScript(){
  vec2 q=pos.xz-vec2(2300.,118.);
  q.y*=.956;
  float angle=atan(q.y,q.x);
  float pitch=angle*(19./3.14159265);
  float mark=floor(pitch);
  vec2 s=vec2((fract(pitch)-.5)*14.,length(q)-86.5);
  vec2 d=abs(s);
  float stem=max(d.x-.61,d.y-4.);
  float type=mod(mark,4.);
  float stroke=type<1.?max(abs(d.x+.72*d.y-3.)-.74,d.y-4.):
    type<2.?min(stem,max(abs(s.y-2.+d.x)-.84,d.x-3.)):
    type<3.?min(stem,max(abs(d.y-2.+.55*s.x)-.71,d.x-3.)):
    max(abs(max(d.x*.94,d.y*.72)-2.5)-.69,s.x<0.?-1.:.96-d.y);
  float line=1.-smoothstep(-.49,.47,stroke);
  float halo=exp(-1.35*max(stroke,0.));
  float f=.76+.24*cos(time*1.35-mark*.84);
  return vec3(.016,.44,.47)*f*(line+.19*halo)*smoothstep(.25,.36,abs(cos(angle)));
}
`;
export const shipEffects=surfaceNoise+`
vec3 embers(){
  vec2 q=vec2(uv.x,1.-uv.y);
  float heat=1.-q.y;
  vec2 w=vec2(q.x*8.,q.y*2.-time*2.6);
  w.x+=.66*sin(w.y*1.8+w.x*.7)+.4*sin(11.*q.y+time*3.);
  float a=lace(w)*.7+lace(w*2.1)*.38+lace(w*4.5)*.24+lace(w*8.)*.14;
  float f=heat-1.11*abs(q.x-.5)+a*.87-.83;
  f+=.08*sin(w.x*5.-3.*time+4.*q.y)+.076*lace(w*vec2(12.,3.));
  f+=.105*(lace(vec2(31.*q.x-1.7*w.y,10.*w.y))-.5);
  f-=.53*smoothstep(.35,.5,abs(q.x-.5))+.18*smoothstep(.74,.97,q.y);
  if(f<0.){
    // Breakaway embers use the same flow as the flame, clipped to the hearth.
    vec2 spark=vec2(uv.x*14.+.18*sin(time*3.+uv.y*8.),q.y*4.-time*1.83);
    float ember=(1.-smoothstep(.025,.19,length(fract(spark)-.5)))*
      step(.78,noise(floor(spark)))*(1.-q.y);
    if(ember<.062)discard;
    return vec3(1.,.51,.1)*(.5+2.7*ember);
  }
  return mix(vec3(.79,.12,.005),vec3(1.,1.,.63),smoothstep(-.10,.64,f)) + vec3(.24,.08,.008)*smoothstep(.02,.24,f);
}
${portalTide}
vec3 whirl(){
  vec2 q=(uv-.5)*vec2(2.09,2.08);
  float r=length(q);
  if(r>1.015&&q.y<0.)discard;
  if(r>1.015){
    float pool=.12+.8*exp(-abs(q.y-.91+.03*sin(q.x*24.+time*4.))*9.);
    return vec3(.036,.58,.54)*pool*(1.-abs(q.x)*.56);
  }
  float angle=atan(q.y,q.x)-time*.86+5.1*r;
  vec2 v=vec2(cos(angle),sin(angle));
  float a=lace(v*5.+r*5.+time*.35)*.5+lace(v*12.+r*13.-time*.42)*.24;
  float spire=sin(5.*angle+2.7*a)+.52*sin(8.*angle-14.*r+a*2.);
  float glow=pow(max(.0,.27+.21*spire+.49*a),3.)*smoothstep(.19,.62,r);
  float rim=exp(-abs(r-.84-.024*spire)*28.);
  glow+=.18*pow(.5+.5*sin(angle*11.+7.*r+a*13.),7.)*r;
  // Wisps and a thin catchlight rolling through the recessed inner lip.
  float crest=sin(angle*3.+time*.51+9.*a+r*4.);
  float halo=exp(-abs(r-.69-.09*crest)*51.);
  glow+=.26*halo*(.5+.5*crest)+.23*pow(.5+.5*sin(angle*14.+9.*r-4.*a),13.)*rim;
  float surf=exp(-abs(q.y-.68-.02*spire)*13.);
  return vec3(.005,.08,.115)+vec3(.01,.32,.32)*(.35*a+r*r)+vec3(.28,.92,.79)*
    (1.45*glow+.45*rim+surf*.41)+vec3(.51,1.,1.)*pow(glow,3.)*2.;
}
vec3 panes(){
  vec2 q=vec2((pos.x-1502.)/884.,uv.y);
  q.x-=(view.x+.5*view.z-1820.)*.000067;
  float tide=smoothstep(.63,.75,q.y);
  q.x+=tide*.008*sin(117.*q.y+q.x*47.+time*.92);
  q.y+=tide*.011*sin(59.*q.y+q.x*8.-time*.88);
  vec3 c=textureLod(harbor,vec2(q.x,.072+q.y*.68),.2).rgb;
  c*=vec3(.63,1.31,1.48);
  c+=vec3(.0,.13,.16)*tide*lace(vec2(q.x*55.,q.y*68.-time));
  float bars=.5+.5*cos(q.x*61.+.64*sin(29.*q.y+time));
  c+=vec3(.17,.18,.1)*tide*pow(bars,8.)*lace(vec2(q.x*37.,q.y*123.-time*.7));
  return c*(.77+.23*sin(uv.x*3.14))*vec3(.88,.96,1.);
}


// The logo, sky and Kraken occupy the top of dreadwake.webp. Below them
// the source contains sign-in controls. Extend the surf with a rippling
// reflection, keeping the complete logo and using square source pixels.
vec3 broadcast(){
  vec2 texels=vec2(textureSize(artwork,0));
  vec2 du=vec2(dFdx(uv.x),dFdy(uv.x));
  vec2 dv=vec2(dFdx(uv.y),dFdy(uv.y));
  float heightRatio=length(du)/length(dv);
  vec2 p=uv*vec2(1.,heightRatio)*1380.;
  float lod=max(0.,log2(length(du)*1380.)-.28);
  float t=time,pulse=.5+.5*sin(t*1.35);
  float beat=mod(t+6.,21.4);
  float flash=max(0.,max(1.-abs(beat-1.)*11.,.72-abs(beat-1.28)*5.));
  vec2 q=p;
  // Independent motion of the two outer curls and their spray.
  float armL=1.-smoothstep(.2,1.,length((p-vec2(473.,358.))/vec2(275.,105.)));
  float armR=1.-smoothstep(.2,1.,length((p-vec2(1210.,123.))/vec2(131.,134.)));
  q+=vec2(4.*sin(.75*t),6.*cos(.92*t))*armL+vec2(5.*cos(.74*t),7.*sin(.92*t))*armR;
  // Trace the swell below the two foreground tentacles and above the login crest.
  float limit=356.+82.*smoothstep(292.,391.,p.x)*(1.-smoothstep(520.,630.,p.x))
                     -28.*(1.-smoothstep(0.,111.,abs(p.x-848.)))+37.*smoothstep(1050.,1162.,p.x);
  float surf=limit-7.+9.*sin(.014*p.x+.9*t)+4.*sin(.036*p.x-1.4*t);
  float d=p.y-surf;
  vec2 sea=p*vec2(.013,.083);
  float wave=lace(sea-vec2(.18,.93)*t)+.49*lace(sea*2.7+vec2(.4,-1.23)*t)-.74;
  float wavelet=sin(.47*p.y+7.*wave+.067*p.x-2.*t);
  float depth=max(d,0.);
  float water=smoothstep(-12.,28.,d+wave*14.);
  q.y+=smoothstep(-52.,0.,d)*(12.*wave+2.*wavelet);
  q.y=limit-abs(q.y-limit);
  vec3 art=textureLod(artwork,q/texels,lod).rgb;
  float eyes=min(length(p-vec2(816.,224.)),length(p-vec2(1042.,174.)));
  art+=vec3(.04,.65,.58)*exp(-eyes*.025)*(.23+.53*pulse);
  art+=vec3(.34,.52,.86)*flash*exp(-length((p-vec2(1320.,48.))*.0038));
  vec2 mirror=vec2(p.x+57.*wave+4.*wavelet,clamp(326.-depth*.91+77.*wave+13.*wavelet,4.,331.));
  vec3 reflected=textureLod(artwork,mirror/texels,lod+1.).rgb;
  vec3 pool=mix(vec3(.002,.026,.067),vec3(.013,.27,.39),.52+.62*wave+.09*wavelet);
  pool+=reflected*vec3(.30,.54,.73)*(.72+.68*wave);
  float foam=pow(max(0.,wave+.45+.15*wavelet),4.);
  pool+=vec3(.55,.94,1.)*foam*(.18+.73*exp(-depth*.038));
  pool*=1.-.56*smoothstep(0.,320.,depth);
  vec3 screen=mix(art,pool,water);
  float glass=pow(max(0.,1.-abs(uv.x+.31*uv.y-.36)*4.),3.);
  return screen*vec3(1.02,1.05,1.08)+vec3(.013,.023,.04)*glass;
}

`;
