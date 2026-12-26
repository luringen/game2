// Longitudinal meshes use X along the actual cast vector and Y across it.
// Z moves the braided arcs in and out of the core. Wick's local transforms
// are per projectile, including the blend from the animated glaive socket.
export const streamVertex=`
  if(part<=2){
    bool beam=spell==WRATH;
    float start=beam?min(r,80.):-r,end=beam?r:0.;
    float d=mix(start,end,u);
    if(part==0){
      float phase=i*2.39+seed+u*r*.031-t*(i+5.);
      float through=sin(u*3.14159);
      float helix=(beam?12.:13.)*sin(phase)*through;
      float steps=floor(u*52.);
      float bolt=(hash(steps+i*57.)-.5)*12.*sin(t*22.+steps);
      float attack=i==0.?0.:helix+through*(bolt+4.*sin(phase*3.));
      float width=(i==0.?(beam?22.:17.):i<3.?6.:3.8)*(beam?.91+.09*sin(phase):.18+.82*u);
      if(beam&&i>2.){
        // Brief, tapering forks peel off the core at staggered points.
        // Keep the main ray on the exact damage line, including its endpoint.
        float life=fract(t*2.7+h),span=.13+.16*k;
        float root=.08+(.84-span)*fract(h+floor(t*2.7+h)*.618);
        float q=(u-root)/span;
        float envelope=smoothstep(0.,.24,q)*(1.-smoothstep(.48,1.,q));
        float lateral=(mod(i,2.)*2.-1.)*(24.+22.*k);
        attack=envelope*(lateral+bolt+7.*sin(phase*2.));
        width*=envelope*sin(life*3.14159)*1.48;
      }
      p=vec3(d,attack+v*width,i==0.?0.:15.*cos(phase));
    }else if(part==1){
      float size=beam?66.:52.;
      p=vec3(end+size*shape.x-(beam?0.:42.),size*.87*shape.y,6.);
    }else{
      float life=fract(h+t*(1.7+.9*k));
      float x=mix(start,end,life);
      float y=(k-.5)*(beam?103.:56.)*sin(life*3.14159);
      p=vec3(x+shape.x*(4.+12.*s),y+shape.y*(1.+h),5.);
      meta.y=life;
    }
  }else if(part<=5){
    int idx=part==3?gl_InstanceID/3:part==5?gl_InstanceID%(max(1,int(params.x))):gl_InstanceID;
    vec4 soul=souls[idx];
    if(part==3){
      float j=mod(i,3.);
      float phase=t*26.+seed+float(idx)*3.76+u*7.9+j*2.39;
      float width=j==0.?15.:6.;
      float wind=sin(phase)*u*13.+sin(phase*2.)*4.*u;
      p=vec3(-u*soul.w,wind+v*width*(1.-.6*u),5.*cos(phase));
      meta.x=j;
    }else if(part==4){
      p=vec3(shape.xy*vec2(24.,20.)-vec2(6.,0.),9.);
    }else{
      float life=fract(h+t*(.83+k));
      p=vec3(-soul.w*life+shape.x*(3.+h*4.),(s-.5)*49.*sqrt(life)+shape.y*1.6,4.);
      meta.y=life;
    }
    p.xy=soul.xy+turn(soul.z)*p.xy;
  }else{
    float life=sat(age/.7),halfAngle=params.w;
    float spread=smoothstep(.0,.24,life);
    float lengthNow=r*(.29+.71*smoothstep(.0,.23,life));
    if(part==6){
      float phi=v*halfAngle;
      p=vec3(unit(phi)*u*lengthNow,6.*sin(u*6.+t*13.+v*3.));
    }else if(part==7){
      float aim=(fract(i*.618034)-.5)*halfAngle*1.89;
      float d=mix(83.,lengthNow*(.69+.3*k),u);
      float phase=13.*u-18.*t+seed+7.*h;
      float side=sin(phase)*13.*u+cos(phase*.56)*8.;
      float radius=(19.+26.*s)*(.34+.82*sin(3.14*u));
      p=vec3(turn(aim*spread*smoothstep(.0,.48,u))*vec2(d,side+radius*v),15.*cos(phase));
    }else{
      float q=fract(h+t*(1.31+k));
      p=vec3(turn((s-.5)*halfAngle*1.95)*vec2((.14+.86*q)*lengthNow+shape.x*(2.+8.*k),
          shape.y*(1.+h)+sin(q*14.+i)*8.),10.);
      meta.y=q;
    }
  }
`;

export const streamFragment=`
  if(part<=2){
    bool beam=spell==WRATH;
    if(part==0){
      float n=flow(vec2(u*r*.035-t*7.,v*3.+t*2.+seed));
      float d=abs(v+(n-.5)*(i==0.?.17:.31));
      float strand=bell(d*(i==0.?9.:5.));
      float spark=bell(d*2.7);
      float wave=sin(u*r*.037-t*16.);
      float gain=(beam?1.:smoothstep(.0,.8,u))*smoothstep(.0,.065,u);
      if(i==0.){
        float surge=bell((fract(age*5.-u*1.63)-.5)*6.);
        light=vec3(1.56,1.82,2.04)*strand+ice*spark*(.21+n*.41)+blue*bell(d*1.8)*.69;
        light+=ice*bell(d*3.)*(.16*sat(wave)+.44*surge);
        if(beam&&params.z>.5)light+=vec3(1.38,.29,.12)*bell((d-.58)*19.);
        shade=.56*bell(d*1.4);
      }else{
        vec3 tint=mix(vec3(.42,.082,1.15),ice,meta.y);
        light=(strand*(tint+vec3(.27))+spark*tint*.29)*(.32+n*.76);
      }
      light*=gain;
    }else if(part==1){
      vec2 q=st*2.-1.;
      if(beam){
        float pulse=fract(age*5.);
        float d=length(q);
        vec2 warp=turn(t*4.)*q;
        float n=texture(plasma,.5+.49*warp).b;
        light=(ice*bell(2.7*d)+vec3(1.6)*bell(5.*d)+blue*sq(n)*1.5)
            *(.54+.32*(1.-pulse))*(1.-smoothstep(.48,.90,d));
      }else{
        // Faceted spearhead, swept wings and an exposed white cutting edge.
        float x=.83-q.x,d=abs(q.y),center=.40*max(0.,x);
        float edge=d-center;
        float crest=1.-smoothstep(.0,.036,abs(edge));
        float wing=bell((edge+.11*sin(4.*x))*32.);
        float mask=smoothstep(0.,.12,x)*(1.-smoothstep(.81,1.7,x));
        float inside=(1.-smoothstep(-.02,.02,edge))*mask;
        light=(blue*(.41+.36*sign(q.y))+ice*(.26+.2*cos(x*8.)))*inside;
        light+=mask*(vec3(1.8)*crest+ice*wing+vec3(2.)*bell(q.y*16.)+blue*bell(q.y*3.6));
        shade=inside;
      }
    }else{
      light=ice*bell((u-.5)*4.)*bell(v*2.)*sin(meta.y*TAU*.5)*1.25;
    }
  }else if(part<=5){
    vec3 soul=vec3(.06,1.52,.68),emerald=vec3(.006,.82,.39);
    if(part==3){
      float n=flow(vec2(7.*u+t*5.+meta.z,v*2.+meta.y*3.));
      float d=abs(v+(n-.5)*.49);
      float wisp=(1.-u)*(1.-smoothstep(.56,.98,u));
      vec3 tint=mix(emerald,soul,meta.z);
      light=tint*(bell(d*2.1)*(.46+n)+bell(d*7.)*.6)*wisp;
      shade=.34*wisp*bell(d*1.61);
    }else if(part==4){
      vec2 q=st*2.-1.;
      float d=length(vec2(q.x-.20,q.y*1.21));
      float shell=1.-smoothstep(.47,.59,d);
      float eye=length(vec2((q.x-.28)*.83,abs(q.y)-.175+.28*(q.x-.28)));
      float slit=1.-smoothstep(.082,.144,eye);
      light=(soul*(.7+bell((d-.46)*14.))+vec3(.19,1.14,.6)*bell(d*3.))*
          (shell*(1.-slit)+.4*bell(2.2*d));
      light+=emerald*bell((d-.56)*10.)*.56+vec3(.22,1.16,.62)*bell((d-.42)*18.);
      shade=shell;
    }else light=soul*bell((u-.5)*4.)*bell(v*2.)*sin(meta.y*TAU*.5);
  }else{
    // Match all 25 obstruction samples, including the edges of the cone.
    float phi=atan(local.y,local.x);
    float index=clamp(.5+.5*phi/params.w,0.,1.)*24.;
    int j=min(int(index),23);
    float dist=length(local.xy),limit=mix(reach[j],reach[j+1],index-float(j));
    float life=sat(age/.7);
    float energy=(1.-smoothstep(.52,1.,life))*smoothstep(0.,.042,age+.012);
    float edge=(1.-smoothstep(limit-24.,limit,dist))*(1.-smoothstep(.81,1.,abs(phi)/params.w));
    // Narrow the throat between the teeth before the flames roll out.
    float width=16.+max(0.,dist-109.)*.99;
    float opening=1.-smoothstep(.48,1.,abs(local.y)/width);
    edge*=smoothstep(70.,106.,dist)*mix(.12,1.,opening);
    if(part==6){
      float swirl=flow(vec2(u*6.-t*6.4,6.*v+seed));
      vec2 w=vec2(u,v*.5+.5)+vec2(.07,.12)*(swirl-.5);
      float ink=flip(flames,w,life,5.);
      float mask=1.-smoothstep(.47,.99,abs(v)+.42*(.5-swirl));
      float hotCore=1.-u+.95*(swirl-.55);
      float heat=max(.83*hotCore,ink*.86+swirl*.23)*mask;
      light=fire(heat)*(.43+.61*ink)*smoothstep(.0,.21,heat);
      shade=.69*sat(heat*2.3);
    }else if(part==7){
      float n=flow(vec2(u*6.-t*6.+i*1.371,v*1.9+meta.y));
      float heat=(1.-abs(v))*(.79+.87*n)-.54*u;
      float gain=(1.-smoothstep(.58,1.,u))*(.17+.38*n);
      light=fire(heat)*gain;
      shade=.32*sat(heat*1.61)*gain;
    }else light=vec3(3.,1.4,.15)*bell((u-.5)*3.)*bell(v*1.8)*sin(meta.y*TAU*.5);
    light*=edge*energy;shade*=edge*energy;
  }
`;
