import {link} from "./captain-pass.js";
import {loungeMotion} from "./lounge-shaders.js";

// The gameplay hull is projected from overhead. The entry illustration is
// registered to a separate camera-facing mesh, in the artist's 1672 x 941
// coordinates. Keep the rig, reflection and foreground on different clocks.
const vertex=`#version 300 es
uniform float time;
out vec2 uv;
out vec3 light;
out float water;
const vec2 size=vec2(1672.,941.);
vec3 cloth(vec3 position,vec2 st) {
  vec3 p=position;
  const vec2 surface=vec2(0.,-2.);
  const int kind=0;
  const bool lounge=false;
  ${loungeMotion}
  return p-position;
}
float lamp(vec2 pos,vec2 center,float radius){
  vec2 d=(pos-center)/radius;
  float phase=center.x*.26;
  float glow=.65+.16*sin(time*2.7+phase)+.1*sin(time*4.4-phase);
  return glow*exp(-dot(d,d)*2.);
}
void main(){
  vec2 p=vec2(gl_VertexID%210,gl_VertexID/210)*size/vec2(209.,118.);
  uv=p/size;
  float t=time;
  float line=704.-.00031*pow(max(p.x-981.,0.),2.)-max(0.,870.-p.x)*.58;
  line=clamp(line,548.,704.);
  water=smoothstep(line-7.,line+36.,p.y);
  float rigid=smoothstep(520.,680.,p.x)*(1.-water)*
      (1.-smoothstep(1596.,1668.,p.x))*smoothstep(5.,90.,p.y);
  float angle=.009*sin(t*.58)+.002*sin(t*.94);
  vec2 offset=vec2(1.7*sin(t*.43),4.8*sin(t*.698)) + angle*vec2(500.-p.y,p.x-1150.);

  // The main yard rises towards the aft mast. Reuse the ship's cloth motion
  // with pinned corners and soften the boundary into the unlit sky.
  float u=clamp((p.x-1040.)/342.,0.,1.);
  float top=264.-53.*u;
  float v=clamp((p.y-top)/(111.+44.*u),0.,1.);
  float panel=smoothstep(0.,.09,u)*(1.-smoothstep(.91,1.,u))*
      (1.-smoothstep(366.,407.,p.y));
  vec3 gust=cloth(vec3(p,0.),vec2(u,v));
  offset+=panel*vec2(gust.z*.47,gust.y*.42);
  float pennants=smoothstep(225.,285.,p.y)*(1.-smoothstep(280.,348.,p.y))*
      (smoothstep(915.,975.,p.x)*(1.-smoothstep(974.,1021.,p.x))+
       smoothstep(1430.,1470.,p.x)*(1.-smoothstep(1490.,1538.,p.x)));
  offset.y+=2.6*pennants*sin(t*1.52+p.x*.045);
  float warmth=lamp(p,vec2(722,470),66.)+lamp(p,vec2(917,341),28.)+
    lamp(p,vec2(1029,239),62.)+lamp(p,vec2(1411,184),58.)+
    lamp(p,vec2(1545,295),35.)+lamp(p,vec2(996,494),44.)+
    lamp(p,vec2(1275,461),36.)+lamp(p,vec2(1515,467),36.)+
    lamp(p,vec2(1582,426),27.);
  light=vec3(.29,.145,.05)*warmth+panel*vec3(.004,.001,.002)*gust.y;
  light+=vec3(.029,.086,.073)*lamp(p,vec2(889,695),83.);
  vec2 point=(p+offset*rigid)/size;
  gl_Position=vec4(point.x*2.-1.,1.-point.y*2.,0.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D plate;
uniform float time;
in vec2 uv;
in float water;
in vec3 light;
out vec4 color;
void main(){
  vec2 q=uv;
  float t=time;
  float swell=sin(uv.x*38.+uv.y*15.+t*1.26)+.57*sin(uv.y*64.-uv.x*26.-t*1.34);
  float ripple=sin(uv.y*353.+uv.x*19.+t*2.6+swell*1.8);
  q+=water*vec2(.0024*swell+.0015*ripple,.0031*swell+.0008*ripple);
  vec3 base=texture(plate,q).rgb;
  float reflectivity=water*smoothstep(.04,.31,base.r);
  base*=1.+reflectivity*(.16*ripple+.22*swell);
  float drift=uv.x*9.-t*.089;
  float low=uv.y-.674-.033*sin(drift+1.6*uv.y)-.018*sin(drift*2.3+t*.19);
  float mist=exp(-low*low*178.)*(.54+.22*sin(drift*2.8+uv.y*16.)+
    .15*sin(drift*4.1-uv.y*42.+t*.13));
  base+=mist*vec3(.037,.03,.051)*smoothstep(.19,.42,uv.x);
  color=vec4(base+light,1.);
}`;

export function makeSea(canvas,image){
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false});
  if(!gl||gl.isContextLost())return;
  const program=link(gl,vertex,fragment);
  gl.useProgram(program);
  const time=gl.getUniformLocation(program,"time");
  const plate=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,plate);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  const mesh=gl.createBuffer();
  const indices=new Uint16Array(209*118*6);
  for(let y=0,k=0;y<118;y++)for(let x=0;x<209;x++,k+=6){
    const i=y*210+x;
    indices.set([i,i+1,i+210,i+210,i+1,i+211],k);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  return {
    draw(t){
      gl.uniform1f(time,t);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    },
    dispose(){
      gl.deleteTexture(plate);
      gl.deleteBuffer(mesh);
      gl.useProgram(null);
      gl.deleteProgram(program);
    }
  };
}
