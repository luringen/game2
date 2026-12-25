import {link} from "./captain-pass.js";

// Four depth-tested wisps share one strip draw. Sweep up the two segments
// of the posed arm, then curl out and fade above the shoulder.
export function tideArm(gl){
  const program=link(gl,`#version 300 es
uniform vec3 shoulder,elbow,wrist;
uniform vec2 view,clock;
out vec3 uv;
void main(){
  float u=float(gl_VertexID/2)/48.,side=float(gl_VertexID%2)*2.-1.;
  float id=float(gl_InstanceID),t=clock.x;
  float v=u+.02*sin(8.*u+t+id);
  vec3 p=mix(wrist,elbow,clamp(v/.39,0.,1.))
        +(shoulder-elbow)*clamp((v-.39)/.4,0.,1.);
  vec3 axis=normalize(mix(elbow-wrist,shoulder-elbow,smoothstep(.22,.62,v)));
  // Use a single pole through the cast so the strands never switch sides.
  vec3 a=normalize(cross(axis,normalize(vec3(.94,.33,.06))));
  vec3 b=cross(axis,a);
  float curl=smoothstep(.65,1.,v);
  float phase=1.5708*id+6.*v+1.6*sin(8.*v-t*1.9+id*.53)+.6*sin(t-13.*v)+t*.7;
  float r=.142+.046*sin(3.14*u)+.096*curl+.014*sin(13.*u-3.*t+id);
  p+=r*(a*cos(phase)+b*sin(phase))+curl*vec3(-.092,.014,.28);
  vec3 lateral=vec3(view.y,-view.x,0.),front=vec3(-view,0.);
  vec3 up=.875*vec3(0,0,1)-.484*front;
  vec3 q=vec3(dot(lateral,p),dot(up,p),dot(.484*vec3(0,0,1)+.875*front,p));
  float width=(.036+.032*clock.y)*sin(3.14159*u)*(.81+.19*sin(14.*v-t*3.));
  q.xy+=width*side*vec2(dot(lateral,a*cos(phase)+b*sin(phase)),dot(up,a*cos(phase)+b*sin(phase)));
  gl_Position=vec4(q.xy/2.5,-q.z/4.,1.);
  uv=vec3(side,u,id);
}`,`#version 300 es
precision highp float;
uniform vec2 clock;
in vec3 uv;
out vec4 color;
void main(){
  float v=uv.y,t=clock.x;
  float wave=sin(v*18.-t*4.+uv.z*2.+sin(13.*v+t));
  float x=abs(uv.x+.14*wave);
  float gain=sin(v*3.14159)*(.65+.28*wave+.4*clock.y);
  vec3 sea=vec3(.01,.58,.54)*exp(-4.*x*x)+vec3(.46,1.3,1.19)*exp(-41.*x*x);
  color=vec4(sea,.65)*gain;
}`);
  const loc=k=>gl.getUniformLocation(program,k);
  const [shoulder,elbow,wrist,view,clock]=["shoulder","elbow","wrist","view","clock"].map(loc);
  return (arm,a,t,cast)=>{
    gl.useProgram(program);gl.bindVertexArray(null);
    gl.uniform3fv(shoulder,arm[0]);gl.uniform3fv(elbow,arm[1]);gl.uniform3fv(wrist,arm[2]);
    gl.uniform2f(view,Math.cos(a),Math.sin(a));gl.uniform2f(clock,t,cast);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,98,4);
    gl.disable(gl.BLEND);gl.depthMask(true);
  };
}
