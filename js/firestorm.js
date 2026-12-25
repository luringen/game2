// Sample the rolling flame front on a curved surface. Clip the wake at
// the firing hand while the projectile is still leaving the caster.
export const infernoVertex=`
  p.xy=shape.xy*vec2(102.,60.)-vec2(42.,0.);
`;
export const infernoFragment=`
  vec2 q=local.xy/27.;
  float d=length(q);
  float z=sqrt(max(0.,1.-d*d));
  vec2 uv=turn(t*2.3+seed)*q/(1.+z*.51);
  float roll=flow(uv*3.1+vec2(seed,t*2.));
  float lava=flow(uv*6.8+roll*2.3-vec2(t*4.8,t));
  float radius=d+.21*(roll-.5)+.11*(lava-.5);
  float crust=1.-smoothstep(.87,1.08,radius);
  float heat=.35+.44*z+.78*(lava-.37)+.15*q.x;
  float stream=flow(vec2(q.x*1.6+t*7.,q.y*2.+seed));
  float plume=bell((q.y+.64*(stream-.5))*(1.45+.32*abs(q.x)));
  float tail=smoothstep(-5.,-.5,q.x)*(1.-smoothstep(-.8,.15,q.x))
            *smoothstep(-r-24.,-r+2.,local.x)*plume;
  light=fire(heat)*crust+fire(.23+stream*.68)*tail
       +hot*(.42*bell(d*.94)+.64*bell((radius-.93)*9.));
  shade=.85*crust+.12*tail;
`;

// Project a tapered whirl of rising flame, broad at its mouth, with
// separate rising cinders and a ground wake at the server damage radius.
export const twisterLifetime=3.85; // 0.85s flight + 3s tracking
export const twisterVertex=`
  float release=smoothstep(0.,1.2,age-(${twisterLifetime}-1.2));
  float grow=smoothstep(0.,.10,age);
  float clock=t*4.8+seed+release*1.35;
  if(part==0){
    p.xy=shape.xy*r*1.22;
  }else if(part==1){
    // Separate pitch, angular velocity and width for each interleaving sheet.
    float turnRate=1.36+h*.48;
    float lift=u*(.84+.16*s);
    float phi=i*2.4+clock*turnRate+lift*(8.1+2.6*k);
    float gust=sin(9.*lift-clock*1.38+seed);
    float width=(.19+.13*s)*(1.-.25*lift);
    float radius=r*(.19+.52*lift*lift+.106*h+.071*gust+width*v*.59);
    vec2 around=unit(phi)*radius*(.29+.71*grow)*(1.-.73*release);
    float height=r*(lift*1.75+.155*v*(1.+lift)+.105*gust)*grow+r*release*.52;
    p=vec3(around.x+.128*height*sin(.42*clock+lift*3.),
           .59*around.y-height,around.y+.45*height);
  }else{
    float life=fract(t*(.67+.55*k)+h);
    float phi=i*2.4+clock*1.31+life*3.5;
    float distance=r*(.42+.47*s+.14*life+release*(.37+.34*h));
    float height=life*grow*r*(1.12+.82*k)+r*release*.57;
    vec2 edge=unit(phi)*distance;
    p=vec3(edge.x,.61*edge.y-height,edge.y+.43*height);
    p.xy+=turn(phi-.9)*shape.xy*vec2(1.75+2.8*s,5.+8.*s);
    meta.w=sin(life*TAU*.5)*(1.+2.7*release);
  }
`;

export const twisterFragment=`
  float remaining=${twisterLifetime}-age;
  float envelope=smoothstep(0.,.14,age);
  float fade=smoothstep(0.,1.2,remaining);
  if(part==0)envelope*=smoothstep(0.,.18,remaining)*(.32+.68*fade);
  else if(part==1)envelope*=smoothstep(0.,1.1,remaining);
  else envelope*=smoothstep(0.,.57,remaining);
  if(part==0){
    vec2 p=local.xy/r;
    float d=length(p);
    float a=atan(p.y,p.x+.0001);
    // Flow into the throat, with a much thinner unbroken limit at d=1.
    vec2 roll=turn(3.35*d+t*2.93+seed)*p;
    float n=flow(roll*4.9+vec2(seed,-1.7*t));
    float foam=smoothstep(.35,.8,n+.12*sin(5.*a+11.*d+6.*t));
    float rush=(1.-smoothstep(.64,1.,d))*(.15+.62*foam);
    float boundary=bell((d-1.)*83.);
    float cinders=bell((d-.925+.056*n)*14.)*foam;
    light=fire(rush)*(.31+rush)+cinders*hot*.45
       +mix(vec3(1.75,.54,.04),vec3(2.1,.08,.008),params.z)*boundary*.67;
    shade=.48*(1.-smoothstep(.87,1.,d));
  }else if(part==1){
    vec2 q=vec2(5.4*u-3.1*t+i,1.3*v+.7*t);
    float n=flow(q)+.26*(noise(q*4.75+2.*u)-.5);
    float curl=v+1.34*(n-.5)+.31*sin(u*15.-t*6.4+seed+i);
    float skin=1.-smoothstep(.35,1.,abs(v));
    float streak=bell(curl*2.76)+.61*bell((curl-.41+.28*n)*8.);
    float trim=smoothstep(.01,.12,u)*(1.-smoothstep(.58,1.,u+.24*(n-.5)));
    float w=skin*trim*(.77+.22*sin(13.*u+seed+6.*t+i));
    w*=smoothstep(0.,.22,remaining-.43*(1.-u)+.14*(n-.5));
    float heat=sat(.09+streak*.67+.62*(n-.32)-u*.14);
    light=fire(heat)*w*(.22+streak)*(.19+1.04*n);
    shade=w*(.3+.44*(1.-heat));
  }else{
    float spark=bell((2.*u-1.)*2.2)*bell(v*2.25)*meta.w;
    light=vec3(2.7,.58+.91*meta.z,.045)*spark;
  }
  light*=envelope;
  shade*=envelope;
`;
