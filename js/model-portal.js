import {buildQuay} from "./quay-geometry.js";
import {surfaceNoise,portalTide,portalRunes} from "./lounge-shaders.js";
import {link} from "./captain-pass.js";
import {HUB_MAPS} from "./map.js";

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
layout(location=3) in vec3 tint;
layout(location=4) in float material;
uniform vec4 view,gates[4];
uniform float scale;
out vec3 pos,n,base;
out vec2 uv;
flat out int kind;
void main(){
  vec4 gate=gates[gl_InstanceID];
  vec2 front=gate.zw,across=vec2(front.y,-front.x);
  pos=position;uv=st;n=normal;base=tint;kind=int(material+.5);
  // Hinge the arch at the top tread so the swirl still reads from the fixed
  // overhead camera. The footings and stair course remain horizontal.
  float upper=max(0.,pos.z-28.);
  vec2 pitch=front.y>.5?vec2(0.,1.):front.y<-.5?vec2(1.05,.14):vec2(.92,.33);
  float d=pos.y-310.-upper*pitch.x;
  vec2 floorPos=gate.xy+scale*((pos.x-${HUB_MAPS[0].x+HUB_MAPS[0].w/2}.)*across+front*d);
  float z=1.+scale*(pos.z-upper*(1.-pitch.y));
  vec2 p=floorPos-vec2(0.,z);
  // Keep the leaning lintels in front of their stone backing.
  gl_Position=vec4((p-view.xy)*view.zw+vec2(-1.,1.),-(floorPos.y+z+scale*325.)/12000.,1.);
}`;

const fragment=`#version 300 es
precision highp float;
in vec3 pos,n,base;
in vec2 uv;
flat in int kind;
uniform float time;
uniform sampler2D finishMap;
out vec4 color;
float noise(vec2 p){
  vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
${surfaceNoise}
${portalTide}
${portalRunes}
void main(){
  vec3 light;
  vec2 grainUV=vec2(pos.x+pos.y*.34,pos.z-pos.y*.54)*.003;
  float grain=texture(finishMap,fract(grainUV)*vec2(.47,.37)+vec2(.2,.52)).r;
  if(kind==14){
    if(uv.y<.5&&length((uv-.5)*vec2(2.07,2.08))>1.015)discard;
    light=deepTide(time)*(1.12+.05*sin(2.*time));
    vec2 dust=uv*vec2(9.,10.)+vec2(.22*sin(time+uv.y*13.),time*.52);
    light+=vec3(.22,.74,.83)*step(.81,noise(floor(dust)))*(1.-smoothstep(.01,.12,length(fract(dust)-.5)));
  }else{
    vec3 normal=normalize(n);
    float k=abs(dot(normal,normalize(vec3(-.44,.77,.94))));
    float shine=pow(abs(dot(normal,normalize(vec3(.4,.8,1.)))),15.);
    light=pow(base,vec3(2.25))*(.21+.53*k)*(.78+min(2.,grain*16.));
    if(kind==1){
      float reflection=.68+.34*sin(pos.x*.069+pos.z*.044);
      light=light*reflection+vec3(1.,.76,.48)*(.32*shine+.042*pow(k,6.));
      light+=vec3(.001,.036,.034)*(1.-smoothstep(74.,94.,abs(pos.x-2300.)));
    }else light*=vec3(.8,.88,.95);
    vec2 q=vec2((pos.x-2300.)/103.,(pos.y-307.)/76.);
    float spill=max(0.,1.-dot(q,q));
    light+=vec3(.003,.32,.35)*(.85+grain*5.)*spill*spill*(.8+.06*sin(time*1.7))*(1.-smoothstep(27.,81.,pos.z));
    if(kind==1&&abs(pos.y-321.)<.02&&abs(pos.x-2300.)<101.&&pos.z>=118.)light+=archScript();
  }
  color=vec4(mix(12.92*light,1.055*pow(light,vec3(1./2.4))-.055,step(vec3(.0031308),light)),1.);
}`;

// The server orders the rune centres north, east, south, west.
export function portalFrames(layout){
  const facing=[[0,1],[-1,0],[0,-1],[1,0]];
  return layout[7].runes.map((point,i)=>[...point,...facing[i]]);
}

export function portalPass(gl){
  const {vertices,indices}=buildQuay(false,{kind:"portal"});
  const program=link(gl,vertex,fragment),vao=gl.createVertexArray();
  const loc=id=>gl.getUniformLocation(program,id);
  const gates=loc("gates[0]"),view=loc("view"),scale=loc("scale"),clock=loc("time");
  const vbo=gl.createBuffer(),ibo=gl.createBuffer(),finish=loc("finishMap");
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  for(const [i,n,offset] of [[0,3,0],[1,3,12],[2,2,24],[3,3,32],[4,1,44]]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,52,offset);
  }
  gl.bindVertexArray(null);
  return {
    draw(frames,k,x,y,w,h,t){
      const size=1.36*k/100,r=size*300;
      const visible=frames.filter(([u,v])=>u>=x-r&&v>=y-r&&u<x+w+r&&v<y+h+r);
      if(!visible.length)return;
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.uniform1i(finish,1);
      gl.uniform4fv(gates,visible.flat());gl.uniform4f(view,x,y,2/w,-2/h);
      gl.uniform1f(scale,size);gl.uniform1f(clock,t);
      gl.drawElementsInstanced(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0,visible.length);
      gl.bindVertexArray(null);
    },
    dispose(){
      gl.deleteVertexArray(vao);gl.deleteBuffer(vbo);gl.deleteBuffer(ibo);gl.deleteProgram(program);
    }
  };
}
