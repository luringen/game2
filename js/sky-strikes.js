// Thunderfall and Cinderfall share the server's one-second cast clock.
// The floor is always projected in world units. The falling body lands at
// zero; ejecta and torn arcs start only on a confirmed impact.
export const strikeVertex=`
  bool storm=spell==THUNDER;
  float impact=max(0.,age),charge=sat(1.+age);
  if(part==0){
    p.xy=shape.xy*r*1.35;
  }else if(part==1){
    // A jagged main spine, two coronae and lateral forks. Positions change
    // continuously rather than sampling a fresh random path each frame.
    bool branch=i>2.5;
    float start=branch?.15+.57*h:0.;
    float bend=(mod(i,2.)<.5?-1.:1.)*(65.+s*67.);
    float y=mix(start,1.,u);
    float path=sin(14.*y+seed+t*13.)*32.+sin(36.*y+seed)*13.+sin(y*96.+t*19.)*9.;
    float split=branch?bend*pow(u,1.4)+u*18.*sin(u*24.+i):i*9.*sin(y*16.+i+t*26.);
    float amp=sin(TAU*.5*y);
    float width=(branch?8.:i<.5?28.:11.)*(1.-.42*u);
    p=vec3(path*amp+split+v*width,360.*(y-1.),6.+k);
    meta.y=branch?1.:0.;
    if(age<0.){
      float bolt=hash(floor(uv.x*52.)+i*91.);
      float phi=i*2.39+seed+charge*.38;
      float curl=sin(3.14159*u)*(sin(i+seed+t*9.+u*13.)*9.+(bolt-.5)*17.);
      float through=mix(.96,.04+.36*h*(1.-charge),u);
      p.xy=turn(phi)*vec2(r*through,curl+v*(4.+4.*k)+18.*sin(u*4.+t*6.)*sin(u*3.14159));
    }
  }else if(part==2){
    float f=sat(1.+age/.37);
    vec2 head=vec2(137.,-401.)*(1.-f)*(1.12+.62*f);
    p=vec3(head+turn(-1.28)*vec2(73.+shape.x*145.,shape.y*61.),22.);
  }else if(part==3){
    float angle=i*2.4+seed;
    float life=sat(impact*(1.9+.49*k));
    float reach=(i==0.?234.:72.+117.*s)*sin(3.14159*sqrt(life));
    float base=i==0.?0.:26.+45.*k;
    float spread=(i==0.?69.:24.+34.*h)*(1.-.67*u);
    p.xy=unit(angle)*(base*sat(life*7.)+u*57.);
    p.x+=v*spread+u*(14.*sin(t*16.+s*20.+u*7.));
    p.y-=u*reach;p.z=reach*u;
    meta.w=life;
  }else if(part==4){
    bool small=spell==SHATTER||spell==SPLASH;
    float size=small?(spell==SPLASH?.38:.58):1.;
    float life=sat(age/(small?.34:.59)),theta=i*2.39996+seed;
    float radius=(23.+117.*k)*sqrt(life);
    float height=(38.+h*90.)*4.*life*(1.-life);
    vec3 splinter=shape*vec3(2.4+5.*s,(storm?7.:3.)+h*(storm?16.:7.),4.)*(1.-sq(life));
    splinter.xz=turn(s*5.+t*7.)*splinter.xz;
    splinter.xy=turn(theta+1.6+t*(h-.5)*8.)*splinter.xy;
    p=(vec3(unit(theta)*radius-vec2(0.,height),height)+splinter)*size;
    meta.y=life;
  }else if(part==5){
    float life=age<0.?fract(h+charge*(.48+.37*s)):sat(age*(1.72+k)+h*.12);
    float theta=i*2.4+seed+life*(age<0.?.8:.21);
    float radius=age<0.?r*(1.-.86*life):r*sqrt(life)*(.2+.95*k);
    vec2 path=unit(theta)*radius;
    path.y-=life*(storm?20.:70.)*s;
    p=vec3(path+turn(theta)*vec2((4.+5.*h)*shape.x,1.5*shape.y),5.);
    meta.y=life;
  }else{
    p.xy=shape.xy*(spell==SPLASH?66.:100.);
  }
`;

export const strikeFragment=`
  bool storm=spell==THUNDER||spell==SHATTER;
  float impact=max(0.,age),charge=sat(1.+age);
  float fade=1.-smoothstep(.06,.59,impact);
  if(part==0){
    vec2 pos=local.xy/r;
    float d=length(pos);
    if(d>1.31)discard;
    vec2 w=turn(.39*t)*pos;
    float n=flow(w*5.+seed-.38*t);
    vec3 ink=texture(plasma,.5+.44*(w+.084*(n-.5))).rgb;
    float split=abs(noise(pos*6.+seed+n*.7)-.48);
    float cracks=(1.-smoothstep(.004,.045,split))*smoothstep(.1,.6,n);
    float mark=bell((d-1.)*r*.65);
    float floorMask=1.-smoothstep(.74,1.06,d+.18*(n-.5));
    float border=bell((d-.96+n*.13)*14.);
    float wave=age<0.?bell((d-.98+charge*.92)*11.):bell((d-sat(impact*5.7))*12.);
    float energy=(.16+.84*sq(charge))*(.21+.79*fade);
    float rim=(.45+ink.b*1.65+n)*border;
    float textureLight=(.31*wave+ink.b*ink.b*.87+cracks*.87)*floorMask;
    shade=(.58*floorMask+.24*border)*(.43+.57*charge)*fade;
    vec3 tone=storm?ice:hot;
    vec3 edge=params.z>.5?vec3(1.7,.28,.09):storm?vec3(.39,1.4,1.65):vec3(1.7,.77,.17);
    if(storm){
      light=energy*(tone*(.23*rim+textureLight*.42)+.043*tone*floorMask);
      shade*=.64;
    }else{
      // Fractured, carbonised crust above a luminous bed of magma.
      float fissure=1.-smoothstep(.007,.062,split);
      float veins=1.-smoothstep(.0,.052,abs(n-.55));
      float lava=sat(fissure+.37*veins+.19*n+.23*border)*(.6+.65*charge);
      float front=bell((d-.96+.96*charge+.21*(n-.5))*9.);
      float pool=bell(d*3.8)*(.4+n)*charge;
      shade+=.32*floorMask*(1.-lava)*fade;
      light=energy*(fire(lava*.66+.1*front+pool)*floorMask*.72+hot*(.46*border+.29*front));
    }
    vec3 contour=edge*mark*(age<0.?.93:fade*.48);
    if(dye.w>0.&&params.z>.5)warning=contour*(age<0.?1.:fade);
    else light+=contour;
    if(age>=0.){
      float heat=flip(burst,.5+pos*.4,sqrt(sat(age/.59)),4.);
      light+=tone*(heat*1.05+bell(d*3.)*1.04+wave*.43)*fade*floorMask;
      light+=mix(tone,vec3(1.),.3)*sq(heat)*fade;
      light*=fade;
      if(storm)light*=.42+.26*(1.-smoothstep(.0,.10,age));
    }
  }else if(part==1){
    float strand=abs(v+.14*(noise(vec2(u*45.,t*22.))-.5));
    float fork=meta.y;
    float core=1.-smoothstep(.06,.22,strand);
    float pulse=1.-smoothstep(.095,.32,age+fork*.045);
    float gain=(i==0.?1.:.64)*(1.-fork*.45*u)*pulse*smoothstep(0.,.11,u);
    if(age<0.)gain=(.14+.68*sq(charge))*(.8+.2*sin(t*16.+meta.z*8.))*smoothstep(.0,.18,u);
    light=(blue*bell(strand*2.)+ice*bell(strand*4.8)+vec3(1.85)*core)*gain*.72;
  }else if(part==2){
    vec2 q=vec2((u*2.-1.)*2.38+1.2,v);
    float n=flow(vec2(q.x*2.-t*6.,q.y*2.6+seed));
    float d=length(q)+.33*(n-.5);
    float orb=1.-smoothstep(.5,.78,d);
    float trail=smoothstep(.04,.44,q.x)*(1.-smoothstep(.22,.96,abs(v)+.52*(.55-n)));
    trail*=1.-smoothstep(1.,3.4,q.x);
    float seam=1.-smoothstep(.0,.069,abs(n-.52));
    float glow=1.-smoothstep(.0,.046,age);
    light=fire(orb*(.04+seam*.94)+trail*(n+.36)*(1.-orb))*glow;
    light+=vec3(2.,1.4,.36)*bell((d-.56)*14.)*glow;
    shade=orb*.89*glow;
  }else if(part==3){
    float n=flow(vec2(3.*v+i*7.,5.*u-t*6.));
    float d=abs(v+.29*(n-.5));
    float edge=1.-smoothstep(.7,1.,d);
    float heat=(1.-.96*u+.98*(n-.55))*(1.-d*.72);
    float tongues=flip(flames,vec2(u,.5+.41*v),.16+meta.w*.78,5.);
    heat+=tongues*.32;
    float aa=edge*fade*(1.-smoothstep(.69,1.,u))*(1.-meta.w)*smoothstep(0.,.13,u);
    light=fire(heat)*aa;shade=.42*aa;
  }else if(part==4){
    vec3 normal=normalize(cross(dFdx(local),dFdy(local)));
    if(normal.z<0.)normal=-normal;
    float side=sat(dot(normal,normalize(vec3(-.6,.8,.42))));
    float rim=1.-smoothstep(.0,.12,min(fract(u*5.),1.-fract(u*5.)));
    float gleam=.23+side*.82+rim*.36;
    vec3 tint=storm?ice:spell==SPLASH?vec3(.045,1.44,.68):hot;
    light=(tint*gleam+vec3(.5)*sq(gleam))*(1.-meta.y)*smoothstep(.0,.067,age);
    shade=.78*(1.-meta.y);
  }else if(part==5){
    light=(storm?ice:hot)*bell((u-.5)*4.)*bell(v*1.6)*sin(meta.y*TAU*.5)*1.76;
  }else{
    float life=sat(age/.345);
    float ink=flip(burst,st,life,4.);
    vec3 tint=storm?ice:vec3(.048,1.6,.78);
    light=(tint*ink*1.4+vec3(2.)*sq(ink)+tint*bell(length(st-.5)*7.))*(1.-life);
  }
`;
