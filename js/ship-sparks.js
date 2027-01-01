import {linkAsync} from "./captain-pass.js";
import {atmosphere} from "./mystic-electric.js";
import {radianceCodec} from "./pbr-shading.js";
import {RISE} from "./quay-geometry.js";
import {vaultX,vaultY} from "./captains-vault.js";
import {chartAnchors} from "./ship-radiance.js";
import {matchDeck} from "./lobby-plan.js";

// Conductive paths in projected deck units (x, y - rise*z). The middle
// point controls the bow of the discharge, not a change to the rigging.
// Last two columns are colour (0 teal, 1 violet) and strength.
const arcs=[
  // Spar ends, stays, shrouds, mast bands and jib.
  [545,-892,580,-972,646,-913,.8,.86],
  [1655,-1285,1660,-1355,1727,-1273,1,.97],
  [1835,-1109,1894,-1175,1965,-1117,.75,.93],
  [1300,-689,1370,-617,1440,-689,1,.75],
  [1290,-1145,1368,-1250,1441,-1147,0,.72],
  [958,-442,987,-504,1014,-467,1,.63],
  [3508,-1334,3550,-1423,3626,-1366,1,.95],
  [4022,-1180,4092,-1226,4131,-1137,1,.83],
  [3818,-671,3890,-612,3965,-671,.97,.82],
  [4510,-1012,4585,-1082,4631,-966,.94,.97],
  [4276,-433,4250,-542,4227,-522,0,.68],
  [5121,-526,5189,-541,5224,-449,.94,1],
  [5873,124,5912,59,5975,171,.72,.95],
  [6128,320,6200,259,6243,294,0,.83],
  // Bronze tips, port and starboard.
  [4683,435,4582,474,4655,600,.97,.85],
  [4668,609,4659,683,4730,685,.84,.69],
  [4951,320,5027,368,4988,443,.99,.97],
  [4989,446,5058,496,4987,562,1,.92],
  // Outer figurehead. Follow the brow and tapered sweep of the carving.
  [5803,536,5935,634,5862,765,.91,.85],
  [5835,805,5792,943,5674,1035,0,.71],
  [5674,1040,5624,1114,5511,1183,1,.95],
  // Wisps on the portal keystone.
  [2291,139,2271,80,2310,61,0,.96],
  [2312,121,2340,69,2293,24,.07,.63],
  // Sides of the vault mouth, relative to the lock and moving lid.
  [60,-111,76,-126,54,-149,1,.65],
  [60,5,71,-16,54,-34,1,.58]
];

const vertex=`#version 300 es
uniform vec4 view;
uniform float time,pixel;
uniform vec4 lid;
uniform float opening;
const vec2 vault=vec2(${vaultX}.,${vaultY}.);
out vec2 st;
out vec4 flux;
`+atmosphere+`
uniform bool refit;
void project(vec2 p){
  gl_Position=vec4((p-view.xy)/view.zw*vec2(2.,-2.)+vec2(-1.,1.),-.999,1.);
}
float hash(float n){
  return fract(41.127*fract(n*.1031)*fract((n+3.)*.1475));
}
`;
const ribbon=vertex+`
uniform vec4 path[${arcs.length*2}];
void main(){
  int i=gl_InstanceID;
  vec4 a=path[2*i],b=path[2*i+1];
  float seed=float(i)*17.71;
  float t=time*gain_drift;
  float u=float(gl_VertexID/2)/32.,side=float(2*(gl_VertexID&1)-1);
  vec2 start=a.xy,curve=a.zw,end=b.xy;
  bool keystone=i>=${arcs.length-4}&&i<${arcs.length-2};
  if(duelDeck&&keystone){
    start.y+=${matchDeck.rearShift}.;
    curve.y+=${matchDeck.rearShift}.;
    end.y+=${matchDeck.rearShift}.;
  }
  if(i>=${arcs.length-2}){
    vec2 shift=(mat2(lid.z,-lid.w,lid.w,lid.z)*vec2(116.,39.)-vec2(116.,39.))*vec2(1.,-${RISE});
    start+=vault;
    curve+=vault+.35*shift;
    end+=vault+shift;
  }
  float beat=.5+.5*sin(.97*t+seed+1.68*sin(.71*t+seed*3.));
  float power=.07+.93*smoothstep(.44,.94,beat);
  if(refit&&keystone)power*=.18;
  float taper=sin(3.141593*u);
  vec2 p=mix(mix(start,curve,u),mix(curve,end,u),u);
  vec2 dir=normalize(end-start);
  float k=3.1*t+seed;
  float point=float(gl_VertexID/2)+floor(k)*71.;
  float jitter=mix(hash(point),hash(point+71.),smoothstep(0.,1.,fract(k)))-.5;
  float arc=sin(14.*u+seed-3.*t)+.56*sin(37.*u+2.*t)+1.4*jitter;
  float width=max(5.8,3.8*pixel)*(.58+.42*taper);
  p+=vec2(-dir.y,dir.x)*(width*side+(arc*7.+5.*sin(seed+t))*taper);
  project(p);
  st=vec2(side,u);
  flux=vec4(mix(hue_teal,!refit?hue_violet:vec3(.025,.7,.33),b.z),gain_arcs*(refit?.48:1.)*b.w*power*(.35+.65*taper));
}`;

// A single batch of soft quads. Lantern filaments use the actual mesh
// lights. Small motes use stable seeds and fade out before recycling.
const count=258;
const particles=vertex+chartAnchors+`
uniform vec4 lights[128];
flat out int lamp;
void main(){
  int i=gl_InstanceID;
  float t=time*gain_drift;
  st=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec2 p;
  float size;
  lamp=i>=${count}?1:0;
  if(lamp==1){
    vec4 l=lights[i-${count}];
    p=l.xy-vec2(0.,l.z*${RISE});
    size=52.*l.w;
    float f=.94+.04*sin(5.*t+l.x)+.02*sin(8.7*t+l.y);
    flux=vec4(1.,refit?.42:.31,refit?.042:.025,gain_lantern*f*(duelDeck?1.45:refit?.42:1.));
  }else{
    float id=float(i);
    float h=hash(id+8.),w=hash(id*1.17+2.);
    float age=fract(h+t*(.112+.116*w));
    float a=6.283*hash(id*3.3)+t*(.33+w*.4);
    vec2 spin=vec2(cos(a),sin(a));
    float fade=sin(age*3.141593);
    float power=1.;
    vec3 hue=hue_teal;
    if(i<45){
      p=vec2(2300.,210.+rearShift)+(67.+19.*w)*spin;
      p.y-=age*age*(142.+w*89.);
      if(refit){
        // Tight undercurrent, with a few soft droplets rising off the lip.
        float radius=(18.+63.*w)*(1.-age*.54);
        p=vec2(2300.,210.)+radius*spin;
        if(i<14)p+=vec2(38.*spin.x,-age*109.);
        hue=vec3(.04,.69,.8);
        power*=.83;
      }
      power*=gain_portal;
    }else if(i<74||i>=238){
      vec3 chart=i<74?loungeChart:rangeChart;
      p=chart.xy+chart.z*((22.+40.*w)*spin*vec2(1.,.86)-vec2(0.,47.+age*64.));
      power*=chart.z>0.?gain_table:0.;
    }else if(i<98){
      p=vec2(1279.+(w-.5)*140.,289.+rearShift-age*164.)+spin*9.;
      hue=vec3(1.,.38,.064);
      power*=gain_hearth;
    }else if(i<147){
      p=vec2(1110.+w*1430.,300.+hash(id*.47)*912.-age*128.)+spin*22.;
      hue=mix(!refit?hue_violet:vec3(1.,.36,.042),hue_gold,h);
      power=.55;
    }else if(i<184){
      p=(i<165?vec2(1370.,-1060.):vec2(3890.,-1149.))+spin*(89.+91.*w);
      p.y-=age*170.;
      hue=mix(hue_teal,!refit?hue_violet:vec3(.05,.46,.18),h);
      power=.72;
    }else if(i<208){
      p=vec2(2780.+3080.*cos(6.283*w),401.+1970.*sin(6.283*w))+spin*64.;
      hue=hue_gold;
    }else{
      p=vault+vec2(52.-opening*(12.+39.*h),(w-.5)*143.-48.-age*(75.+51.*h))+spin*15.;
      hue=vec3(1.,.51,.055);
      power=.94+.2*opening;
    }
    size=max(2.4*pixel,3.8+3.1*h);
    if(i>=208&&i<238)size*=1.24;
    flux=vec4(hue,gain_motes*power*fade*fade);
  }
  project(p+st*size);
  // Keep the glint in front of its casing, behind any higher spar.
  if(lamp==1){
    vec4 l=lights[i-${count}];
    gl_Position.z=-((l.y-view.y)*${RISE}+l.z+44.*l.w)/max(5000.,view.w+1500.);
  }
}`;

const fragment=`#version 300 es
precision highp float;
in vec2 st;
in vec4 flux;
out vec4 result;
`+radianceCodec+`
void glow(float alpha,float core){
  float a=clamp(flux.a*alpha,0.,1.);
  result=vec4(encodeLight(flux.rgb*(.94+6.*core)+core*.28)*a,a*(.77+.23*a));
}
`;
const spark=fragment+`
void main(){
  float core=exp(-st.x*st.x*37.);
  glow(1.09*core+.39*exp(-st.x*st.x*4.),core);
}`;
const ember=fragment+`
flat in int lamp;
void main(){
  float r=dot(st,st);
  if(lamp==1){
    float core=exp(-r*37.);
    glow(1.2*core+.42*exp(-r*9.),core);
  }else{
    float core=exp(-r*22.);
    glow(.99*core+.25*exp(-r*4.),core);
  }
}`;

export const prepareSparks=gl=>Promise.all([linkAsync(gl,ribbon,spark),linkAsync(gl,particles,ember)]);

export function makeSparks(gl,programs){
  function batch(p){
    const [view,pixel,time,lights,path,lid,opening]=["view","pixel","time","lights[0]","path[0]","lid","opening"]
      .map(k=>gl.getUniformLocation(p,k));
    const refit=gl.getUniformLocation(p,"refit");
    if(path){
      gl.useProgram(p);
      gl.uniform4fv(path,new Float32Array(arcs.flat()));
    }
    return {
      setup(values,duel){
        gl.useProgram(p);
        gl.uniform1i(gl.getUniformLocation(p,"duelDeck"),duel);
        gl.uniform4fv(lights,values);
      },
      draw(x,y,w,h,t,n,count,pose,refitted){
        gl.useProgram(p);
        gl.uniform1i(refit,refitted);
        gl.uniform4f(view,x,y,w,h);
        gl.uniform1f(pixel,w/gl.drawingBufferWidth);
        gl.uniform1f(time,t);
        if(lid)gl.uniform4fv(lid,pose.hinge);
        if(opening)gl.uniform1f(opening,pose.amount);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,n,count);
      }
    };
  }
  const [bolts,dust]=programs.map(batch);
  let lamps=0;
  return {
    setup(values,duel){lamps=values.length/4;dust.setup(values,duel);bolts.setup(values,duel)},
    draw(x,y,w,h,t,pose,refitted){
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      bolts.draw(x,y,w,h,t,66,arcs.length,pose,refitted);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      dust.draw(x,y,w,h,t,4,count+lamps,pose,refitted);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  };
}
