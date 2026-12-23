import {cabin} from "./cabin.js";

function contactBox([x,y,w,h]){
  return `nearBox(pos.xy-vec2(${(x+w/2).toFixed(1)},${(y+h/2).toFixed(1)}),vec2(${(w/2).toFixed(1)},${(h/2).toFixed(1)}),2.)`;
}

// The same world and sun coordinates as the quay, with a warmer interior
// BRDF and two local emitters for the hearth and the gate.
export const loungeMotion=`
  if(surface.y==-1.)p.y+=sin(time*1.52+st.x*6.4+st.y*3.)*4.*st.y;
  if(surface.y==-2.){
    p.z+=2.5*sin(time*1.17+p.x*.027);
    p.x+=1.2*cos(time*.68+p.x*.01);
  }
  if(surface.y==-3.)p.z+=3.8*sin(time*2.35+p.x);
  if(lounge&&kind==19)p.x+=1.2*sin(9.*time+p.y+.07*p.z);
`;

export const loungeSurface=`
uniform bool lounge;
uniform sampler2D inlayAtlas;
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
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec3 dir=normalize(v);
  float diffuse=max(0.,dot(n,dir));
  float spec=pow(max(0.,dot(n,normalize(dir+eye))),mix(68.,8.,rough));
  float shine=(1.-rough)*spec;
  float light=pow(1.+dot(v,v)/9100.,-1.42);
  vec3 bounce=light*(albedo*(.46+diffuse)*1.17+vec3(shine*.8));
  if(flatDeck){
    float along=v.y+.86*v.z;
    float streak=exp(-abs(v.x)*.052-abs(along)*.011);
    bounce+=streak*(.22+.56*albedo)*(1.-rough)*1.6;
  }
  return hue*bounce*power;
}
float nearBox(vec2 p,vec2 halfSize,float radius){
  vec2 v=abs(p)-halfSize+radius;
  return length(max(v,0.))+min(max(v.x,v.y),0.)-radius;
}
vec3 saloon(vec2 p,float sun){
  if(kind==21){
    vec4 carving=texture(artwork,uv);
    if(carving.a<.8)discard;
    vec3 n=normalize(N);
    float edge=max(0.,dot(n,normalize(vec3(-.72,.24,1.))));
    float varnish=.54+.21*sun+.17*edge;
    vec2 dist=abs(p-vec2(741.,670.));
    float warm=exp(-length((dist-vec2(196.,225.))*.009));
    vec3 bronze=carving.rgb*vec3(.91,.88,.92)*varnish;
    bronze+=carving.rgb*vec3(.39,.21,.076)*warm;
    float glint=pow(max(0.,dot(n,normalize(vec3(-.23,.1,.97)))),17.);
    bronze+=vec3(.12,.077,.034)*glint*carving.r;
    bronze*=smoothstep(.72,.97,carving.a);
    float eyes=length((abs(uv-vec2(.5,.477))-vec2(.045,0.))*vec2(2.,1.));
    float glow=exp(-eyes*29.)*(.92+.08*sin(time*1.72));
    return bronze+vec3(.01,.95,.81)*glow*(.35+smoothstep(.0,.13,carving.g-carving.r));
  }
  if(kind==11)return panes();
  if(kind==14)return whirl();
  if(kind==15)return embers();
  if(kind==19)return vec3(1.,.87,.39)+.18*sin(pos.z*.15+time*8.);
  if(kind==16)return base*(1.06+.29*pow(.5+.5*sin(time*2.7+pos.x*.14+pos.z*.26),3.));
  if(kind==3&&pos.x>1030.&&pos.x<1115.&&pos.y>390.)return vec3(.11,.82,.83);
  if(kind==3)return vec3(1.,.7,.26)+vec3(.18,.22,.28)*abs(N.y)+.07*sin(6.*time+pos.x);
  if(kind==17)return base*(.78+.22*sin(time*2.4)+abs(N.x)*.3)+vec3(.43)*pow(abs(N.z),2.);
  if(kind==12)return texture(inlayAtlas,uv).rgb*vec3(1.09,1.05,1.);
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec3 n=dot(N,N)>.01?normalize(N):vec3(0.,0.,1.);
  if(dot(n,eye)<.0)n=-n;
  bool floorboard=kind==5;
  bool cloth=kind==7||kind==9;
  bool plank=kind==2||floorboard;
  vec2 grainUV=vec2(pos.x+.36*pos.y,pos.y-.61*pos.z);
  if(abs(n.z)>.65)grainUV=pos.xy;
  if(abs(n.x)>.65)grainUV=vec2(pos.y,pos.z);
  vec2 coord=grainUV/(plank?268.:165.);
  if(kind==13||cloth)coord*=1.8;
  if(floorboard)coord=pos.xy/vec2(844.,737.);
  if(kind==2&&abs(n.z)<.65)coord=coord.yx;
  vec4 detail=texture(grainMaps,vec3(coord,plank?0.:kind==0||kind==1?1.:2.));
  float occlusion=detail.a,rough=detail.b;
  vec3 c=base;
  if(floorboard){
    c=vec3(.039,.039,.068)+texture(wood,coord).rgb*vec3(1.06,1.04,1.12);
    float plankId=floor(coord.y*16.);
    c*=.93+.15*noise(vec2(plankId,17.));
    rough=clamp(.16+rough*.52+.06*noise(vec2(plankId,2.)),.24,.63);
  }
  if(kind==2)c*=.26+texture(wood,coord).rgb*3.46;
  if(kind==2&&pos.x<1028.&&pos.z<2.){
    vec2 local=p-vec2(778.,670.);
    float u=local.y/882.;
    float v=(85.*pow(abs(2.*u),2.6)-local.x)/400.;
    float contact=textureLod(artwork,vec2(.5+u,.5+v),4.).a;
    c*=1.-.77*contact;
  }
  if(kind==2&&pos.y<400.)c*=vec3(.73,.79,.9);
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
  if(kind==18){c*=.36+.77*detail.g;rough=.89;}
  if(kind==4)rough=.74;
  if(kind==7||kind==8)c=texture(inlayAtlas,uv).rgb;
  if(kind==9)c=texture(inlayAtlas,(vec2(1901.,1.)+uv*vec2(146.,346.))/2048.).rgb;
  if(cloth){
    c*=vec3(.98,.79,.84)*(.86+.24*detail.r);
    rough=.9;
  }
  if(kind==8)rough=.38;
  vec3 tangent=normalize(cross(abs(n.z)>.95?vec3(0.,1.,0.):vec3(0.,0.,1.),n));
  vec3 bitan=cross(n,tangent);
  vec2 slope=detail.rg*2.-1.;
  n=normalize(n+(tangent*slope.x+bitan*slope.y)*(floorboard?.46:kind==13?.53:.33));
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
  vec3 moon=normalize(vec3(-.73,-.48,1.));
  float spec=pow(max(.0,dot(n,normalize(moon+eye))),mix(43.,11.,rough));
  float metalness=kind==1?1.:0.;
  // Ambient bounce in the doorway softens the transition from the
  // window header's shadow to the centre of the carpet.
  float skylight=1.-smoothstep(480.,590.,pos.y);
  if(pos.z<8.)sun=mix(sun,.67,skylight);
  float alight=max(.0,dot(n,moon))*(.18+.82*sun);
  vec3 rgb=c*(vec3(.36,.37,.48)+alight*vec3(.67,.62,.64));
  rgb+=(1.-rough)*(spec*(.09+.35*metalness)*(.3+.7*sun)+
        pow(rim,2.2)*(.21+.21*metalness))*mix(vec3(.66,.85,1.),c,metalness);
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
  float flame=1.+.097*sin(time*5.)+.047*sin(time*17.)+.072*sin(time*9.3);
  float flow=1.+.09*sin(time*2.8);
  vec3 v=vec3(1278.,336.,63.)-pos;
  rgb+=cabinLight(n,c,rough,v,vec3(1.,.363,.065),flame*(floorboard?2.16:1.04),floorboard);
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
    rgb+=cabinLight(n,c,rough,d,vec3(1.,.52,.185),energy*(floorboard?1.12:.72),floorboard);
  }
  if(kind==7||floorboard){
    vec2 side=vec2(abs(pos.x-1820.),pos.y);
    float gap=nearBox(side-vec2(330.,720.),vec2(51.,136.),13.);
    gap=min(gap,nearBox(side-vec2(98.,930.),vec2(52.),10.));
    gap=min(gap,nearBox(side-vec2(0.,720.),vec2(134.,81.),17.));
    gap=min(gap,nearBox(pos.xy-vec2(2493.,358.),vec2(99.,78.),28.));
    gap=min(gap,min(pos.x-1086.,pos.y-298.));
    if(pos.x>${cabin.range.north[0]}.){
      gap=min(gap,min(${cabin.range.east[0]}.-pos.x,${cabin.range.south[1]}.-pos.y));
      gap=min(gap,${contactBox(cabin.range.upperJamb)});
      gap=min(gap,${contactBox(cabin.range.lowerJamb)});
    }
    occlusion*=.4+.6*smoothstep(-3.,29.,gap);
    if(floorboard){
      float carpet=nearBox(pos.xy-vec2(1820.,720.),vec2(465.,367.),2.);
      occlusion*=.39+.61*smoothstep(-1.,8.,carpet);
    }
  }
  if(kind==1||kind==13)rgb+=vec3(.045,.031,.019)*smoothstep(.51,.97,n.z);
  if(kind==1||kind==2||kind==0){
    // Cool recesses, slightly worn upper edges.
    float slope=1.-abs(n.z);
    rgb*=.86+.14*slope;
    rgb+=vec3(.28,.2,.11)*smoothstep(.85,1.,n.z)*slope;
  }
  if(floorboard)rgb*=.82;
  if(kind==4&&base.r>.9)rgb+=vec3(.23,.18,.11);
  if(kind==1&&base.g>.3){
    float sharp=pow(max(0.,dot(n,normalize(vec3(-.25,.285,.93)))),32.);
    rgb+=vec3(.59,.43,.23)*sharp;
  }
  if(kind==7){
    float felt=texture(slate,pos.xy*.0057).b;
    rgb*=.86+felt*.31;
    // Weave and scattered thread highlights in the brass-coloured embroidery.
    rgb*=vec3(.85,.96,1.08)*(.81+.36*detail.g);
    rgb+=vec3(.095,.06,.02)*smoothstep(.19,.42,c.r);
  }
  if(kind==8){
    float rad=length(pos.xy-vec2(1820.,720.));
    if(rad<65.){
      rgb+=vec3(.01,.12,.1)*exp(-rad*.038)*flow;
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
  if(kind==1&&pos.y>305.&&pos.y<311.&&abs(pos.x-1820.)<292.&&pos.z<111.){
    rgb=mix(vec3(.025,.034,.064),vec3(.045,.072,.097),smoothstep(8.,103.,pos.z));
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
  vec3 lit=rgb*mix(.27,1.,occlusion);
  return min(lit,.67)+.38*(1.-exp(-max(lit-.67,vec3(0.))*2.35));
}
`;
