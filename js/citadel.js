import {linkAsync} from "./captain-pass.js";
import {menuLoop,still} from "./portraits.js";

// All positions below use the original 1817 x 866 painting, measured
// from the upper left. CSS crops the finished scene as one layer.
const vertex=`#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  gl_Position=vec4(p*2.-1.,0.,1.);
  uv=vec2(p.x,1.-p.y);
}`;

const fragment=`#version 300 es
precision highp float;
uniform sampler2D painting;
uniform float time;
in vec2 uv;
out vec4 color;
const vec2 size=vec2(1817.,866.);
vec3 art(vec2 p){return textureLod(painting,p/size,0.).rgb;}
float spot(vec2 d,vec2 radii){
  vec2 p=d/radii;
  float w=max(0.,1.-dot(p,p));
  return w*w;
}
vec3 lantern(vec2 d,float radius,float phase){
  float t=time*4.2+phase;
  float flicker=.65+.19*sin(t)+.1*sin(t*2.7)+.06*sin(t*5.1);
  return vec3(1.,.4,.05)*flicker*(.32*spot(d,vec2(radius*.37))+.095*spot(d,vec2(radius)));
}
// Two staggered samples carry the brush strokes downstream. Each one
// returns to its starting point while the other has full weight.
vec3 current(vec2 p,vec2 travel,float phase){
  float a=fract(phase),b=fract(phase+.5);
  return mix(art(p+travel*(a-.5)),art(p+travel*(b-.5)),abs(2.*a-1.));
}
vec3 gate(vec2 p,vec3 base){
  vec2 d=p-vec2(1534.,369.);
  float r=length(d);
  float mouth=1.-smoothstep(.72,1.,length((p-vec2(1510.,327.))/vec2(107.,151.)));
  float water=smoothstep(.04,.31,base.g-base.r);
  float twist=.63*mouth/(1.+r*.007);
  vec3 swirl=current(p,vec2(-d.y,d.x)*twist,time*.81);
  float arc=sin(.125*r-3.*atan(d.y,d.x+.001)-time*2.8);
  vec3 c=mix(base,swirl,water*mouth);
  c+=vec3(.025,.35,.32)*mouth*water*(.38+.22*arc+.18*sin(2.2*time-r*.03));
  return c+vec3(.2,.82,.8)*spot(d,vec2(39.+6.*sin(time*2.2)))*.56;
}
vec3 sea(vec2 p,vec3 base){
  // Waves shorten towards the horizon. Keep the gunwale, stern,
  // lanterns and right-hand headland outside the moving water.
  float depth=smoothstep(478.,864.,p.y);
  float keel=633.-.18*(p.x-820.)-.0016*pow(max(p.x-1120.,0.),2.);
  float ship=smoothstep(735.,811.,p.x)*(1.-smoothstep(1220.,1278.,p.x));
  float horizon=mix(508.,478.,smoothstep(200.,1440.,p.x));
  float shore=1.-smoothstep(1642.,1700.,p.x+.28*(p.y-627.));
  float mask=shore*smoothstep(horizon,horizon+22.,p.y)*mix(1.,smoothstep(keel-7.,keel+22.,p.y),ship);
  if(mask<=0.)return base;
  float a=p.x*.020+p.y*.057-time*1.65;
  float b=p.y*.133-p.x*.035+time*2.13;
  float c=p.x*.061+p.y*.038+time*1.09;
  vec2 wave=vec2(2.6*sin(a)+1.2*sin(c),2.1*sin(a+.7)+.83*sin(b));
  wave*=.23+.98*depth;
  vec3 swell=art(p+wave);
  float sparkle=sin(p.y*.51+p.x*.046+sin(c)*2.-time*3.1);
  float luminous=smoothstep(.08,.51,max(base.r,base.g));
  // Gold and teal reflected light break into small moving glints.
  float shimmer=.23*sin(b)+.21*max(sparkle,0.)+.12*sin(2.*c+a);
  swell*=1.+luminous*shimmer;
  swell+=vec3(.002,.016,.027)*depth*max(0.,sin(b+a)+sin(c)-1.);
  return mix(base,swell,mask);
}
vec3 waterfall(vec2 p,vec2 center,vec2 radii,vec3 base){
  float w=spot(p-center,radii)*smoothstep(.03,.38,base.b);
  return mix(base,current(p,vec2(0.,-23.),time*1.8)*1.24,w);
}
// The wind travels from the mast to the free end of each pennant.
float flutter(vec2 p,float span,float height){
  float u=clamp(p.x/span,0.,1.);
  float cloth=(1.-smoothstep(height*.56,height,abs(p.y)))*(1.-smoothstep(.87,1.,u));
  return cloth*u*(8.*sin(12.*u-time*3.6)+4.*sin(19.*u-time*5.1));
}
void main(){
  vec2 p=uv*size;
  vec3 c=art(p);
  if(p.y>478.)c=sea(p,c);
  if(p.y<310.&&p.x<1020.){
    vec2 high=vec2(1008.-p.x,p.y-55.-.05*(1008.-p.x));
    vec2 low=vec2(905.-p.x,p.y-214.-.086*(905.-p.x));
    float wind=flutter(high,299.,39.)+flutter(low,522.,67.);
    if(wind!=0.)c=art(p+vec2(0.,wind));
    c+=vec3(.076,.124,.25)*spot(p-vec2(733.,133.),vec2(185.,135.))*(.48+.38*sin(.86*time));
  }
  if(p.x>1260.&&p.y<480.){
    if(p.x>1390.&&p.x<1630.)c=gate(p,c);
    else {
      c=waterfall(p,vec2(1332.,145.),vec2(20.,51.),c);
      c=waterfall(p,vec2(1756.,277.),vec2(24.,84.),c);
      c=waterfall(p,vec2(1681.,442.),vec2(25.,49.),c);
    }
    c+=lantern(p-vec2(1724.,136.),39.,2.8)+lantern(p-vec2(1284.,218.),22.,1.4);
  }
  if(p.x>680.&&p.x<1100.&&p.y>363.&&p.y<596.){
    c+=lantern(p-vec2(764.,445.),47.,0.)+lantern(p-vec2(756.,538.),47.,1.9)
      +lantern(p-vec2(1014.,502.),51.,4.);
    c+=vec3(.23,.081,.008)*spot(p-vec2(868.,511.),vec2(95.,53.))*(.52+.22*sin(time*3.1));
  }
  color=vec4(mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c)),1.);
}`;

// One canvas travels with the active menu. The underlying CSS image also
// covers first paint, reduced motion and WebGL context loss.
async function makeScene(canvas,image){
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,powerPreference:"low-power"});
  if(!gl)return null;
  const program=await linkAsync(gl,vertex,fragment);
  gl.useProgram(program);
  const time=gl.getUniformLocation(program,"time");
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,image);
  return t=>{
    gl.uniform1f(time,t);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}

export function installScenery(image,game){
  const canvas=document.createElement("canvas");
  canvas.width=image.naturalWidth;
  canvas.height=image.naturalHeight;
  const calm=document.getElementById("calm");
  const lobby=document.getElementById("lobby");
  const panels=["preferences","modes","port-menu","picker","join"].map(id=>document.getElementById(id));
  let draw,stop,loading=false;
  async function sync(){
    const scene=panels.find(p=>p.matches("dialog[open]")||
      (!lobby.classList.contains("hidden")&&!p.hidden&&p.parentNode===lobby))?.querySelector(".vista");
    // The checkbox is a draft until Apply. Back restores the previous value.
    if(!scene||!scene.getClientRects().length||document.hidden||game.calm||still.matches){
      stop?.();
      stop=null;
      canvas.remove();
      return;
    }
    if(!draw){
      if(loading)return;
      loading=true;
      try{
        draw=await makeScene(canvas,image);
      }catch(error){
        console.warn("Using still menu artwork",error);
      }
      loading=false;
      if(draw)sync();
      return;
    }
    if(canvas.parentNode!==scene){
      scene.append(canvas);
      draw(performance.now()/1000);
    }
    stop??=menuLoop(draw,false,30);
  }
  canvas.addEventListener("webglcontextlost",event=>{
    event.preventDefault();
    stop?.();
    stop=draw=null;
    canvas.remove();
  });
  canvas.addEventListener("webglcontextrestored",sync);
  const observer=new MutationObserver(sync);
  for(const panel of panels)observer.observe(panel,{attributeFilter:["hidden","open"]});
  observer.observe(lobby,{attributeFilter:["class"]});
  document.addEventListener("visibilitychange",sync);
  window.addEventListener("resize",sync);
  calm.addEventListener("change",sync);
  still.addEventListener("change",sync);
  sync();
}
