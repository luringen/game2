import {surfaceNoise,portalTide} from "./lounge-shaders.js";
import {link} from "./captain-pass.js";
import {radianceCodec} from "./pbr-shading.js";
import {assets,portalAssets} from "./model-materials.js";

// The server orders the rune centres north, east, south, west.
export function portalFrames(layout){
  const facing=[[0,1],[-1,0],[0,-1],[1,0]];
  return layout[7].runes.map((point,i)=>[...point,...facing[i]]);
}

export const gatePart={arch:0,pool:1,water:2,side:3,back:4,lamp:5};
const {arch,pool,water,side,back,lamp}=gatePart;

// Anchor the painted elevations and the horizontal inlays to the same
// world-space thresholds as the collision field. +Y is south, +Z is up.
export function portalLayers(layout){
  const {k,sy}=layout[7].model;
  const vertices=[];
  for(const [x,y,dx,dy] of portalFrames(layout)){
    function panel(kind,point){
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        const [a,b,z]=point(u,v);
        vertices.push(x+a*k,y+b*k,z*k,u,v,kind);
      }
    }
    if(dy>0){
      // Front elevation. Let the existing flanking posts cover the ends
      // of the steps, while the central torch remains above the crest.
      panel(arch,(u,v)=>[107*(u-.5),14,99*(1-v)]);
      continue;
    }
    // Local U runs from the back of the frame towards the playable lane.
    panel(pool,(u,v)=>[98*(dx*(u-.5)-dy*(v-.5)),98*(dy*(u-.5)+dx*(v-.5))*sy/k,1]);
    if(dx){
      // The top spans from the northern post to the face of the next
      // parapet. The lower camp coping passes in front of our bottom joint.
      panel(water,(u,v)=>[dx*(-26+27*u),80*(v-.5)+24,34]);
      panel(side,(u,v)=>[dx*(-26+21*(u-.5)),117*v-17,54]);
      for(const end of [-1,1]){
        panel(lamp,(u,v)=>[dx*(-11+24*(u-.5)),end*33+66,32*(1-v)+63]);
      }
    }else{
      // The reverse elevation has the lintel across the foreground.
      panel(water,(u,v)=>[72*(v-.5),50-42*u,15]);
      panel(back,(u,v)=>[86*(u-.5),56,52-34*v]);
      for(const end of [-1,1]){
        panel(lamp,(u,v)=>[end*(35-24*(u-.5)),56,32*(1-v)+42]);
      }
    }
  }
  return new Float32Array(vertices);
}

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 surface;
uniform vec4 view;
out vec2 st;
flat out int kind;
void main(){
  st=surface.xy;kind=int(surface.z);
  vec2 p=position.xy-vec2(0.,position.z);
  gl_Position=vec4((p-view.xy)*view.zw+vec2(-1.,1.),-(position.y+position.z)/12000.,1.);
}`;

const fragment=`#version 300 es
precision highp float;
in vec2 st;
flat in int kind;
uniform sampler2D tidalArch,tidalSill,tidalLamp;
uniform float time;
out vec4 color;
${radianceCodec}
float noise(vec2 p){
  vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec2 uv;
${surfaceNoise}
${portalTide}
vec3 tide(vec2 p){
  uv=p;
  vec3 light=deepTide(time)*(1.15+.05*sin(2.*time));
  vec2 foot=(uv-vec2(.5,.948))*vec2(4.2,15.);
  light+=vec3(.22,1.,.93)*exp(-dot(foot,foot))*(.68+.21*sin(time*2.7));
  vec2 dust=uv*vec2(9.,10.)+vec2(.22*sin(time+uv.y*13.),time*.52);
  return light+vec3(.22,.74,.83)*step(.81,noise(floor(dust)))*(1.-smoothstep(.01,.12,length(fract(dust)-.5)));
}
void main(){
  vec4 paint;
  float pulse=.91+.09*sin(time*2.1);
  if(kind==${arch}){
    paint=texture(tidalArch,st);
    vec2 p=(st-vec2(.255,.18))/vec2(.49,.555);
    // Overfill the transparent doorway slightly so filtering the inner
    // edge of a rune or column never reveals the wall behind the swirl.
    if(length(vec2(p.x-.5,min(p.y-.45,0.)))<.515&&p.y<1.){
      paint=vec4(mix(tide(p),paint.rgb,paint.a),1.);
    }
    float ether=smoothstep(.01,.055,paint.g-paint.r);
    paint.rgb*=mix(vec3(.69,.7,.76),vec3(.314,1.217,.806),ether);
    paint.rgb+=vec3(.001,.29,.221)*pulse*exp(-length((st-vec2(.5,.738))*vec2(8.,13.)));
  }else if(kind==${pool}){
    vec2 p=st-.5;
    float r=length(p);
    if(p.x<-.25)discard;
    paint=texture(tidalSill,(vec2(743.,612.)+p*vec2(918.,936.))/1254.);
    paint.rgb*=.62;
    float glow=1.-smoothstep(.21,.36,r);
    paint.rgb+=vec3(.003,.42,.29)*glow*(.5+lace(p*24.+vec2(0.,time*.73)))*pulse;
    paint.rgb*=1.-.3*smoothstep(.42,.49,r);
    paint.rgb*=.5+.5*smoothstep(-.21,-.07,p.x);
    vec2 lit=vec2(p.x+.056,abs(p.y)-.32);
    paint.rgb+=vec3(.39,.149,.025)*exp(-dot(lit,lit)*62.)*pulse;
    // Small glints drift over the pad, distinct from the spinning water.
    vec2 grid=p*9.+vec2(.13*sin(time),time*.39);
    float seed=noise(floor(grid));
    vec2 star=abs(fract(grid)-.5);
    float rays=min(star.x*5.+star.y,star.x+star.y*5.);
    float spark=step(.73,seed)*(.5+.5*sin(time*3.+seed*92.));
    paint.rgb+=vec3(.49,1.,.98)*spark*(1.-smoothstep(.0,.22,rays));
  }else if(kind==${water}){
    vec2 q=vec2(st.x*2.-1.,(st.y-.5)*2.);
    float r=length(q);
    float edge=1.-r+.012*sin(st.y*18.+time*2.);
    if(edge<0.)discard;
    vec3 surface=tide(vec2(st.x,st.y));
    surface+=vec3(.011,.61,.66)*exp(-edge*24.)*pulse;
    paint=vec4(surface,smoothstep(0.,.026,edge));
  }else if(kind==${lamp}){
    vec2 p=st*1.24-.12;
    paint=texture(tidalLamp,(vec2(258.,127.)+p*vec2(717.,914.))/1254.);
    float flame=.91+.065*sin(time*4.9)+.038*sin(time*7.2);
    paint.rgb*=vec3(flame,.86,.92);
    vec2 foot=(p-vec2(.5,.96))*vec2(2.,6.);
    vec2 glass=(p-vec2(.69,.61))*vec2(2.4,2.7);
    float glow=exp(-dot(glass,glass)*2.1)*flame;
    paint.rgb+=vec3(.49,.24,.05)*glow;
    paint.a=max(paint.a,max(.67*exp(-dot(foot,foot)),glow*.52));
  }else{
    vec2 p=st;
    if(kind==${back}){
      // A shallow crown seen from behind. Keep the circular anchor
      // medallion upright when the stone strip runs across the screen.
      p=vec2((st.y-.21*pow(2.*st.x-1.,2.))/.78,1.-st.x);
      vec2 d=(p-.5)*vec2(338.,1190.);
      if(length(d)<76.)p=.5+vec2(-d.y,d.x)/vec2(198.,1190.);
    }
    if(p.x<0.||p.x>1.)discard;
    paint=texture(tidalSill,(vec2(64.,32.)+p*vec2(197.,1191.))/1254.);
    paint.rgb*=.75;
  }
  if(paint.a<.1)discard;
  color=vec4(encodeLight(paint.rgb),paint.a);
}`;

export function portalPass(gl,terrain){
  const program=link(gl,vertex,fragment),vao=gl.createVertexArray();
  const view=gl.getUniformLocation(program,"view"),clock=gl.getUniformLocation(program,"time");
  gl.useProgram(program);
  portalAssets.forEach((name,i)=>gl.uniform1i(gl.getUniformLocation(program,name),assets.length+i));
  gl.useProgram(terrain);
  const vbo=gl.createBuffer();
  let count=0;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  for(const i of [0,1]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);
  }
  gl.bindVertexArray(null);
  return {
    upload(layout){
      const vertices=portalLayers(layout);
      count=vertices.length/6;
      gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    },
    draw(x,y,w,h,t){
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.uniform4f(view,x,y,2/w,-2/h);gl.uniform1f(clock,t);
      gl.drawArrays(gl.TRIANGLES,0,count);
      gl.bindVertexArray(null);
    },
    dispose(){
      gl.deleteVertexArray(vao);gl.deleteBuffer(vbo);gl.deleteProgram(program);
    }
  };
}
