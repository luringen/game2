// The same world and sun coordinates as the quay, with a warmer interior
// BRDF and two local emitters for the hearth and the gate.
export const loungeMotion=`
  if(surface.y==-1.)p.y+=sin(time*1.52+st.x*6.4+st.y*3.)*4.*st.y;
  if(surface.y==-3.)p.z+=3.8*sin(time*2.35+p.x);
  if(lounge&&kind==19)p.x+=1.2*sin(9.*time+p.y+.07*p.z);
`;

export const loungeSurface=`
uniform bool lounge;
uniform sampler2D inlayAtlas,timber,shipLight;
uniform highp sampler2DArray grainMaps;

float lace(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(noise(i),noise(i+vec2(1.,0.)),f.x),
             mix(noise(i+vec2(0.,1.)),noise(i+1.),f.x),f.y);
}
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

vec3 cabinLight(vec3 n,vec3 albedo,float rough,vec3 v,vec3 hue,float power,bool flatDeck){
  float dist2=dot(v,v);
  if(dist2>440.*440.||power<=0.)return vec3(0.);
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec3 dir=normalize(v);
  float diffuse=max(0.,dot(n,dir));
  float spec=pow(max(0.,dot(n,normalize(dir+eye))),mix(68.,10.,rough));
  float shine=(1.-rough)*spec;
  float light=pow(1.+dist2/11500.,-1.42);
  vec3 bounce=light*(albedo*(.52+diffuse)*1.12+vec3(shine*.67));
  if(flatDeck){
    // Break up the long amber reflection along the ridges of the varnish.
    vec2 offset=vec2(v.x,v.y+rise*v.z)+n.xy*vec2(38.,64.);
    float streak=exp(-dot(offset*offset,vec2(.00062,.000063)));
    bounce+=streak*(.19+.44*albedo)*(1.-rough);
  }
  return hue*bounce*power*(1.-smoothstep(320.*320.,440.*440.,dist2));
}
float nearBox(vec2 p,vec2 halfSize,float radius){
  vec2 v=abs(p)-halfSize+radius;
  return length(max(v,0.))+min(max(v.x,v.y),0.)-radius;
}
float deckSun(vec2 point){
  vec2 st=(point-extent.xy)/extent.zw*.5+.5;
  float ground=.52*textureLod(shipLight,st,1.15).g+.48*textureLod(shipLight,st,2.65).g;
  float penumbra=textureLod(shipLight,st,4.6).g;
  // The high lintel casts a much broader penumbra than the low rails.
  float highWall=1.-smoothstep(80.,275.,nearBox(point-vec2(2800.,301.),vec2(1610.,112.),20.));
  return mix(ground,penumbra,.25+.56*highWall);
}

// The shore-distance varying is shared at the joins around the vessel.
// Everything else, including reflected lamplight, lives in world coordinates.
vec3 openSea(vec2 p,float distanceToHull){
  float t=time;
  vec2 q=p*vec2(.005,.010);
  vec2 a=textureLod(slate,q*.42+vec2(.017,-.027)*t,.65).rg-.5;
  float swell=sin(q.x*4.+q.y*.94+t*1.26)+.57*sin(6.*q.y-q.x*2.7-t*1.34);
  vec2 v=q+vec2(.12*swell,.49*a.x+.054*swell);
  vec2 b=textureLod(slate,v*vec2(.69,1.22)-vec2(.031,.084)*t,.6).gb-.5;
  float ripples=sin(v.y*19.+v.x*4.2+t*2.6+7.*b.x+2.*a.y);
  float veil=lace(.74*v-vec2(.044*t,0.));
  float chop=lace(v*vec2(4.,8.)+vec2(.11,-.37)*t);
  float facet=.38*a.y+.62*b.x+.34*b.y+.17*chop+.06*ripples;
  float light=smoothstep(.22,.62,facet+.049*swell);
  float d=max(0.,distanceToHull);
  vec3 water=mix(vec3(.014,.072,.118),vec3(.014,.292,.332),
    clamp(.14+.46*veil+.1*swell+.32*a.x+.56*facet,0.,1.));
  water+=vec3(.21,.52,.62)*light*(.38+.34*veil)+vec3(.55,.72,.83)*pow(light,5.);
  float curl=lace(v*vec2(2.4,5.6)+b*.41-vec2(.09,.34)*t);
  float caustic=pow(max(0.,1.-abs(curl+.07*ripples-.64)*4.7),5.);
  water+=vec3(.05,.16,.17)*caustic*smoothstep(.35,.8,veil)*(.24+.78*chop);
  water*=.46+.54*smoothstep(-5.,90.,d);
  float wash=d+7.*swell+32.*b.y+18.*a.x+7.*ripples;
  float surge=.48+.42*sin(.022*p.x-.017*p.y+t*1.6)+.28*chop;
  float roll=exp(-abs(wash-19.-16.*surge)*.067);
  float bubbles=smoothstep(.41,.82,chop+.57*b.y+.13*ripples);
  water+=vec3(.023,.22,.21)*exp(-d*.011)*(.4+veil);
  water+=vec3(.53,.85,.82)*(roll*(.15+.93*bubbles)*(.41+.73*surge)
    +smoothstep(.76,.98,chop)*exp(-d*.014)+.65*exp(-abs(wash-5.)*.17));
  if(d<330.){
    uvec4 nearLights=texelFetch(cells,clamp(ivec2((pos.xy+2048.)/96.),ivec2(0),textureSize(cells,0)-1),0);
    for(int j=0;j<4;j++){
      int i=int(nearLights[j])-1;if(i<0)break;
      vec2 delta=p-lights[i].xy;
      float w=exp(-abs(delta.x+24.*b.x+7.*ripples)*.035-abs(delta.y)*.008);
      water+=vec3(1.,.51,.15)*lights[i].w*w*(.16+1.6*light+.67*bubbles);
    }
  }
  return water;
}
// The logo, sky and Kraken occupy the top of dreadwake.webp. Below them
// the source contains sign-in controls. Extend the surf with a rippling
// reflection, keeping the complete logo and using square source pixels.
vec3 broadcast(){
  vec2 texels=vec2(textureSize(artwork,0));
  float heightRatio=abs(dFdx(uv.x)/dFdy(uv.y));
  vec2 p=uv*vec2(1.,heightRatio)*1380.;
  float lod=max(0.,log2(abs(dFdx(uv.x))*1380.)-.28);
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
vec3 saloon(vec2 p,float sun){
  if(kind==24)return broadcast();
  if(kind==23){
    float facing=abs(dot(N,normalize(vec3(0.,rise,1.))));
    return base*(.6+.47*facing+.07*sin(time*1.7))+vec3(.58,.42,.13)*pow(facing,9.);
  }
  if(kind==11)return panes();
  if(kind==14)return whirl();
  if(kind==15)return embers();
  if(kind==19)return vec3(1.,.87,.39)+.18*sin(pos.z*.15+time*8.);
  if(kind==16)return base*(1.06+.29*pow(.5+.5*sin(time*2.7+pos.x*.14+pos.z*.26),3.));
  if(kind==3&&pos.x>1030.&&pos.x<1115.&&pos.y>390.)return vec3(.11,.82,.83);
  if(kind==3)return vec3(1.,.7,.26)+vec3(.18,.22,.28)*abs(N.y)+.07*sin(6.*time+pos.x);
  if(kind==17)return base*(.78+.22*sin(time*2.4)+abs(N.x)*.3)+vec3(.43)*pow(abs(N.z),2.);
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec3 n=dot(N,N)>.01?normalize(N):vec3(0.,0.,1.);
  if(dot(n,eye)<.0)n=-n;
  bool floorboard=kind==5;
  bool cloth=kind==7||kind==9;
  bool plank=kind==2||floorboard;
  vec2 grainUV=vec2(pos.x+.36*pos.y,pos.y-.61*pos.z);
  if(abs(n.z)>.65)grainUV=pos.xy;
  if(abs(n.x)>.65)grainUV=vec2(pos.y,pos.z);
  vec2 coord=grainUV/165.;
  if(kind==13||cloth)coord*=1.8;
  // The continuous deck includes the iron studs. For joinery, mirror an
  // unbroken strip between studs, running up the faces of the timbers.
  vec2 grainSign=vec2(1.);
  if(floorboard)coord=pos.xy/vec2(932.,819.);
  if(kind==2){
    vec2 timberUV=abs(n.z)>.65?pos.xy:vec2(pos.z,abs(n.x)>.65?pos.y:pos.x);
    vec2 fold=fract(timberUV/vec2(612.,68.))-.5;
    coord=vec2(.427,.007)+abs(fold)*vec2(.88,.101);
    grainSign=sign(fold);
  }
  vec4 detail=plank?texture(timber,coord):texture(grainMaps,vec3(coord,kind==0||kind==1?1.:2.));
  float occlusion=plank?1.:detail.a,rough=detail.b;
  vec3 c=base;
  if(floorboard){
    float board=noise(vec2(floor(coord.y*16.),17.));
    c=mix(vec3(.323,.203,.143),vec3(.391,.257,.172),board)*detail.a*2.;
    c+=vec3(.17,.28,.33)*smoothstep(.78,.97,detail.a);
    rough+=.05*(board-.5);
  }
  if(kind==2){
    vec3 walnut=vec3(.052,.031,.011)+base*vec3(.90,.84,.64);
    c=walnut*(.05+1.9*detail.a);
    rough+=.06;
  }
  if(kind==0||kind==1)c*=.43+texture(stone,coord).g*4.4;
  if(kind==1){
    rough*=.54;
    c*=.63+.21*detail.b;
  }
  if(kind==0||kind==1||kind==13){
    vec3 patina=texture(slate,coord*1.2).rgb;
    float mineral=patina.b-.5;
    c*=1.+mineral*(kind==0?.79:.44);
    rough=clamp(rough+.23*mineral,.16,.94);
    if(kind==13){
      rough*=.55;
      c*=.46+.33*detail.r;
      c+=vec3(.013,.029,.026)*pow(1.-abs(dot(n,eye)),2.);
      detail.rg+=(patina.rg-.5)*.24;
    }
  }
  if(kind==21){
    vec3 patina=texture(slate,coord*1.7).rgb;
    float age=smoothstep(.45,.75,patina.r+.13*patina.b-.11*n.z);
    c=mix(c*(.46+.70*patina.g),vec3(.04,.26,.23),age*.84);
    rough=.23+.37*age;
    detail.rg=(patina.rg-.5)*.50+.5;
  }
  if(kind==18){c*=.36+.77*detail.g;rough=.89;}
  if(kind==4)rough=.74;
  if(kind==7||kind==8)c=texture(inlayAtlas,uv).rgb;
  if(kind==9)c=texture(inlayAtlas,(vec2(1901.,1.)+uv*vec2(146.,346.))/2048.).rgb;
  if(cloth){
    c*=(kind==9?vec3(.98,.82,.68):vec3(.98,.79,.84))*(.86+.24*detail.r);
    rough=.9;
  }
  if(kind==8)rough=.38;
  vec3 tangent=normalize(cross(abs(n.z)>.95?vec3(0.,1.,0.):vec3(0.,0.,1.),n));
  vec3 bitan=cross(n,tangent);
  vec2 slope=(detail.rg*2.-1.)*grainSign;
  if(kind==2&&abs(n.z)<.65){
    slope=vec2(slope.y*(abs(n.x)>.65?sign(n.x):-sign(n.y)),slope.x);
  }
  n=normalize(n+(tangent*slope.x+bitan*slope.y)*(floorboard?.48:kind==13?.53:.33));
  // Evaluate the derivatives of the upholstery between the brass buttons.
  // Continuous lighting over the stitched grid avoids faceted squares.
  vec2 seat=vec2(abs(pos.x-1820.)-320.,pos.y-720.);
  if(kind==13&&abs(seat.x)<=35.5&&abs(seat.y)<=119.5&&pos.z>38.&&pos.z<51.){
    vec2 a=seat*.162;
    vec2 d=sin(a)*cos(a.yx);
    float seam=cos(a.x)+cos(a.y);
    d=.54*d+sin(a)*.25*sign(seam)*exp(-abs(seam)*4.);
    d.x*=sign(pos.x-1820.);
    n=normalize(vec3(-d+.28*slope,1.));
  }
  float rim=1.-clamp(dot(n,eye),0.,1.);
  // Match the static shadow atlas. Give the open deck more sky, with
  // cool water bounce at the bulwarks and warm reflected light in the bays.
  vec3 key=normalize(vec3(-.73,-.48,1.));
  float spec=pow(max(.0,dot(n,normalize(key+eye))),mix(43.,11.,rough));
  float metalness=kind==1||kind==21?1.:0.;
  float outside=smoothstep(-120.,170.,nearBox(pos.xy-vec2(2675.,670.),vec2(1645.,670.),90.));
  float waterline=smoothstep(730.,1080.,length(vec2(max(0.,abs(pos.x-2700.)-1350.)*.76,pos.y-670.)));
  float seaShade=smoothstep(3470.,4160.,pos.x)*(1.-outside)*(floorboard?1.:.16);
  float sea=waterline+.82*seaShade;
  vec2 bounceUV=(pos.xy-vec2(2855.,310.))*vec2(.003,.0027);
  float amber=exp(-dot(bounceUV,bounceUV));
  float alight=max(.0,dot(n,key))*(.14+.86*sun)*(1.-.91*seaShade);
  vec3 sky=vec3(.505,.54,.62)+outside*vec3(.044,.064,.073);
  sky+=sea*vec3(-.09,.24,.42)+amber*vec3(.46,.395,.246);
  // Return light off the deck falls off under shelves and inside recesses.
  sky+=(1.-abs(n.z))*vec3(.22,.148,.073);
  vec3 rgb=c*(sky+alight*vec3(.57,.49,.378));
  if(floorboard){
    float glint=.5+.5*sin(.061*pos.y+.009*pos.x+time*.72+n.y*3.);
    rgb+=vec3(.002,.060,.062)*sea*sea*(.56+.44*glint);
    // Broad, rough reflections of the brass lamps along the north wall.
    vec2 pool=pos.xy-vec2(2763.,360.);
    pool.x-=.62*pool.y;
    pool=(pool+n.xy*67.)*vec2(.016,.0062);
    rgb+=vec3(.52,.298,.092)*exp(-dot(pool,pool))*(1.-rough);
  }
  rgb+=(1.-rough)*(spec*(.09+.35*metalness)*(.3+.7*sun)+
        pow(rim,2.2)*(.21+.21*metalness))*mix(vec3(1.,.817,.60),c,metalness);
  if(kind==21){
    vec3 refl=reflect(-eye,n);
    float edge=pow(rim,2.);
    rgb*=.7+.28*sun;
    rgb+=vec3(.14,.28,.32)*edge+vec3(.76,.44,.17)*pow(max(0.,refl.x*.52+refl.z*.85),25.);
    rgb+=vec3(.33,.21,.08)*pow(max(0.,1.-abs(refl.y-.33)),12.);
    rgb+=vec3(.05,.18,.17)*pow(max(.0,-refl.x),7.);
    rgb+=vec3(.24,.17,.10)*pow(1.-abs(refl.z-.17)*.72,12.);
    vec3 lens=pos-vec3(4850.,733.,205.);
    float eyeLight=min(length(lens-vec3(31.,-13.,0.)),length(lens+vec3(31.,-13.,0.)));
    rgb+=vec3(.01,.72,.56)*exp(-.063*eyeLight);
  }
  if(kind==13){
    // Down-filled rolls with transverse seams on the backs of both settees.
    if(abs(seat.x-47.)<17.5&&abs(seat.y)<134.&&pos.z>53.){
      float fold=abs(sin((seat.y-21.)*.085));
      rgb*=.55+.45*smoothstep(.03,.52,fold);
      rgb+=vec3(.055,.078,.073)*smoothstep(.59,1.,fold)*max(.0,n.z);
    }
    vec2 posSeat=seat;
    if(abs(posSeat.x)<37.&&abs(posSeat.y)<123.&&pos.z>35.&&pos.z<51.){
      // Alternating folds in the hand-stitched hide.
      float seam=abs(cos(.162*posSeat.x)+cos(.162*posSeat.y));
      float dent=.5+.5*cos(.162*posSeat.x)*cos(.162*posSeat.y);
      rgb*=.6+.38*smoothstep(.04,.49,seam)-.31*pow(dent,4.);
      rgb+=vec3(.02,.07,.07)*pow(max(0.,dot(n,normalize(vec3(.26,-.37,.91)))),11.);
    }
    rgb+=vec3(.12,.25,.26)*pow(rim,1.58)+vec3(.001,.006,.007);
    rgb+=vec3(.19,.27,.30)*pow(max(0.,dot(n,normalize(vec3(-.57,.14,.81)))),19.);
  }
  if(kind==1){
    float glitter=clamp(sin(4.*n.z+1.6*n.x+n.y)*.5+.5,.0,1.);
    rgb+=c*(.045+.125*max(.0,n.z));
    rgb+=vec3(.92,.64,.34)*pow(glitter,14.)*.34;
    vec3 gleam=vec3(.91,.67,.39)*smoothstep(.26,.64,base.r);
    rgb+=gleam*(.48*pow(max(0.,dot(n,normalize(vec3(-.2,.73,.68)))),11.)
          +.28*pow(max(0.,dot(n,normalize(vec3(.23,.82,.21)))),49.));
  }
  if(kind==1){
    // Reflected strips of the window and the candlelit room on burnished brass.
    vec3 ray=reflect(-eye,n);
    float band=pow(max(0.,1.-abs(ray.z+.41)),16.);
    rgb+=vec3(.26,.26,.29)*band*max(.0,ray.y);
    rgb*=.63+.29*smoothstep(-.4,.62,ray.z);
    c*=.47;
  }
  if(kind==13||kind==8)c*=.48;
  if(kind==2)c*=.62;
  float flame=1.+.097*sin(time*5.)+.047*sin(time*17.)+.072*sin(time*9.3);
  float flow=1.+.09*sin(time*2.8);
  vec3 v=vec3(1278.,336.,63.)-pos;
  rgb+=cabinLight(n,c,rough,v,vec3(1.,.45,.14),flame*(floorboard?1.54:.97),floorboard);
  if(length(v)<104.)rgb+=vec3(1.,.31,.04)*flame*pow(1.-length(v)/104.,1.77)*.95;
  rgb+=cabinLight(n,c,rough,vec3(2300.,336.,81.)-pos,vec3(.02,.94,.87),flow*(floorboard?1.19:.64),floorboard);
  rgb+=cabinLight(n,c,rough,vec3(2493.,392.,101.)-pos,vec3(1.,.49,.12),.76,floorboard);
  for(int j=0;j<2;j++){
    float s=j==0?-1.:1.;
    vec3 loc=vec3(1820.+s*347.,332.,63.);
    rgb+=cabinLight(n,c,rough,loc-pos,j==0?vec3(.01,.77,.94):vec3(.52,.13,.94),.7*flow,floorboard);
  }
  uvec4 nearLights=texelFetch(cells,clamp(ivec2((pos.xy+2048.)/96.),ivec2(0),textureSize(cells,0)-1),0);
  for(int j=0;j<4;j++){
    int i=int(nearLights[j])-1;if(i<0)break;
    vec3 d=lights[i].xyz-pos;
    float radius=lights[i].w*252.;
    float energy=(1.-smoothstep(.09,1.,dot(d,d)/(radius*radius)))*lights[i].w;
    energy*=1.+.054*sin(time*5.+lights[i].x);
    if(abs(lights[i].x-1278.)<3.)continue;
    rgb+=cabinLight(n,c,rough,d,vec3(1.,.64,.29),energy*(floorboard?1.03:.69),floorboard);
  }
  if(kind==7){
    // Broad shade beneath the raised furniture complements the shorter
    // contact shadows baked directly from the geometry.
    vec2 side=vec2(abs(pos.x-1820.),pos.y);
    float gap=nearBox(side-vec2(330.,720.),vec2(51.,136.),13.);
    gap=min(gap,nearBox(side-vec2(0.,720.),vec2(134.,81.),17.));
    occlusion*=.4+.6*smoothstep(-3.,29.,gap);
  }
  if(floorboard){
    float carpet=nearBox(pos.xy-vec2(1820.,720.),vec2(465.,367.),2.);
    occlusion*=.39+.61*smoothstep(-1.,8.,carpet);
  }
  if(kind==1||kind==13)rgb+=vec3(.045,.031,.019)*smoothstep(.51,.97,n.z);
  if(kind==1||kind==2||kind==0){
    // Cool recesses, slightly worn upper edges.
    float slope=1.-abs(n.z);
    rgb*=.86+.14*slope;
    rgb+=vec3(.28,.2,.11)*smoothstep(.85,1.,n.z)*slope;
  }
  if(kind==4&&base.r>.9)rgb+=vec3(.23,.18,.11);
  if(kind==1&&base.g>.3){
    float sharp=pow(max(0.,dot(n,normalize(vec3(-.25,.285,.93)))),32.);
    rgb+=vec3(.59,.43,.23)*sharp;
  }
  if(kind==1&&base.r>.53&&base.r>base.b*1.6){
    // Thin brass inlays catch the broad window, even at grazing angles.
    float gleam=smoothstep(.64,.99,dot(n,normalize(vec3(-.36,.63,.69))));
    rgb+=vec3(.26,.168,.069)*(.75*abs(n.z)+gleam);
  }
  if(kind==7){
    float felt=texture(slate,pos.xy*.0057).b;
    rgb*=.86+felt*.31;
    // Weave and scattered thread highlights in the brass-coloured embroidery.
    rgb*=vec3(.85,.96,1.08)*(.81+.36*detail.g);
    rgb+=vec3(.12,.078,.032)*smoothstep(.19,.42,c.r);
    rgb+=vec3(.0,.36,.15)*max(0.,c.g-c.r);
  }
  if(kind==8){
    float rad=length(pos.xy-vec2(1820.,720.));
    if(rad<65.){
      float tide=.78+.12*sin(time*1.35)+.10*sin(rad*.2-time*1.2);
      rgb+=c*vec3(.56,.78,.62)*tide+vec3(.0,.32,.32)*exp(-rad*.024);
      rgb+=vec3(.0,.30,.32)*exp(-length(pos.xy-vec2(1820.,775.))*.10);
      float enamelEdge=texture(inlayAtlas,uv+vec2(.0013,.0013)).r-texture(inlayAtlas,uv-vec2(.0013,.0013)).r;
      rgb+=vec3(.38,.31,.2)*enamelEdge;
    }
    rgb*=vec3(.88,.94,1.);
  }
  if((kind==1||kind==0)&&abs(pos.x-2300.)<120.&&p.y<318.){
    vec2 offset=p-vec2(2300.,210.);
    float edge=exp(-abs(length(offset)-72.)*.068);
    rgb+=vec3(.001,.31,.26)*edge*flow*(.57+.43*abs(n.y));
    // Keep the anchor boss legible against the glowing vortex.
    if(pos.z>182.&&abs(offset.x)<36.&&pos.y>324.){
      rgb=rgb*.7+base*vec3(.47,.37,.21);
      if(pos.y>335.5)rgb+=vec3(.37,.23,.09)*smoothstep(.48,.81,base.r);
    }
  }
  if(kind==1&&pos.z<30.&&abs(pos.x-2300.)<80.){
    rgb+=vec3(.01,.73,.57)*exp(-abs(p.y-289.)*.041)*flow;
  }
  if(floorboard&&abs(pos.x-1820.)<401.&&pos.y>306.){
    float spill=exp(-abs(pos.y-317.)*.018)*(.7+.08*sin(time*1.35));
    rgb+=spill*vec3(.016,.14,.21)*(1.-smoothstep(220.,395.,abs(pos.x-1820.)));
  }
  if(kind==2&&abs(pos.x-1820.)<134.&&abs(pos.y-720.)<85.&&pos.z>49.){
    // Occlusion at the foot of the candlesticks and beneath book and chart.
    vec2 offset=pos.xy-vec2(1820.,720.);
    offset*=sign(offset.x);
    float paper=nearBox(offset-vec2(87.,40.),vec2(22.,24.),4.);
    float baseGap=length(offset-vec2(87.,-44.))-16.;
    occlusion*=.32+.68*smoothstep(-3.,9.,min(paper,baseGap));
    // Worn varnish on the top and a slightly charred ring around the inlay.
    float ring=abs(length(pos.xy-vec2(1820.,720.))-68.);
    rgb*=.92-.43*exp(-ring*.26);
  }
  // Keep the firebox and lit recesses warmer than an open floor.
  if(p.y<350.&&abs(p.x-1278.)<152.&&kind==0){
    float inside=length((p-vec2(1278.,289.))*vec2(.011,.013));
    float soot=(1.-smoothstep(66.,87.,abs(pos.x-1278.)))*smoothstep(45.,122.,pos.z);
    rgb*=1.-.56*soot;
    rgb*=.6+.32*exp(-abs(inside-1.08)*8.);
    rgb+=vec3(.35,.14,.014)*flame*exp(-abs(inside-.91)*7.);
  }
  if(p.y<350.&&abs(p.x-1278.)<152.&&kind!=1){
    rgb+=vec3(.17,.064,.013)*exp(-length((p-vec2(1278.,281.))*vec2(.008,.015)))*flame;
  }
  vec2 lightUV=(p-extent.xy)/extent.zw*.5+.5;
  float contact=textureLod(shipLight,lightUV,.45).r;
  vec3 lit=rgb*mix(.27,1.,occlusion)*mix(1.,contact,.91);
  return min(lit,.67)+.38*(1.-exp(-max(lit-.67,vec3(0.))*2.35));
}
`;
