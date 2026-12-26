import {linkAsync} from "./captain-pass.js";

// Static chart tiles are composited by Canvas2D. Light their original
// colour once on a cache miss, before animated foliage, water or actors.
// Using the ship's context avoids a second full-resolution world pass.
const vertex=`#version 300 es
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D tile;
out vec4 result;
const vec3 weights=vec3(.2126,.7152,.0722);
float heightAt(ivec2 p,vec4 center){
  vec4 tap=texelFetch(tile,clamp(p,ivec2(0),textureSize(tile,0)-1),0);
  return dot(mix(center.rgb,tap.rgb,tap.a),weights);
}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);
  at.y=textureSize(tile,0).y-1-at.y;
  vec4 pixel=texelFetch(tile,at,0);
  if(pixel.a<.004){result=vec4(0.);return;}
  vec3 c=pixel.rgb;
  float l=dot(c,weights);
  // A two-texel gutter is shared with the next tile. Keep all taps
  // inside it so facets remain continuous as the camera moves.
  float left=heightAt(at-ivec2(2,0),pixel),right=heightAt(at+ivec2(2,0),pixel);
  float top=heightAt(at-ivec2(0,2),pixel),bottom=heightAt(at+ivec2(0,2),pixel);
  float depression=clamp(.25*(left+right+top+bottom)-l,-.12,.12);
  float leaf=smoothstep(.002,.09,c.g-max(c.r,c.b*.76));
  float lamp=smoothstep(.09,.47,c.r-c.b);
  // Suppress fine grain within a paint plane while retaining strong edges
  // of masonry, leaves and lanterns. Reuse the four relief taps.
  float flatness=1.-smoothstep(.055,.20,abs(top-bottom)+abs(right-left)+abs(depression));
  c=max(vec3(.0),c+depression*flatness*(.62+.13*leaf)*(1.-lamp));
  float key=clamp((bottom-top)*.13+(right-left)*.075,-.033,.033);
  float cavity=clamp(depression*.28,-.028,.037);
  vec3 linearRGB=mix(pow((c+.055)/1.055,vec3(2.4)),c/12.92,lessThanEqual(c,vec3(.04045)));
  vec3 night=mix(vec3(.73,.84,1.09),vec3(1.,1.025,1.06),smoothstep(.04,.52,l));
  vec3 pigment=mix(night,vec3(1.12,.97,.82),lamp);
  pigment*=mix(vec3(1.),vec3(.94,1.13,1.03),leaf);
  vec3 lit=linearRGB*pigment*(1.+(key-cavity)*(2.1-.91*lamp));
  lit+=vec3(.001,.002,.006)*(1.-l);
  vec3 rgb=mix(1.055*pow(lit,vec3(1./2.4))-.055,lit*12.92,lessThanEqual(lit,vec3(.0031308)));
  result=vec4(min(rgb,1.)*pixel.a,pixel.a);
}`;

export async function makeTileLight(gl,main){
  const program=await linkAsync(gl,vertex,fragment);
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program,"tile"),15);
  gl.useProgram(main);
  const surface=gl.createTexture();
  let size=0;
  return pen=>{
    if(gl.isContextLost())return;
    const source=pen.canvas,n=source.width;
    if(gl.canvas.width<n)gl.canvas.width=n;
    if(gl.canvas.height<n)gl.canvas.height=n;
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D,surface);
    if(size!==n){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      size=n;
    }
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.viewport(0,0,n,n);
    gl.useProgram(program);
    gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(main);
    pen.save();pen.resetTransform();
    pen.globalCompositeOperation="copy";
    pen.drawImage(gl.canvas,0,gl.canvas.height-n,n,n,0,0,n,n);
    pen.restore();
  };
}
