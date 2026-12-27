// The depth buffer lives only for the current actor. Resolve at 2x in
// each dimension so thin trim, blades and interior edges don't flicker.
const screenVertex=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const screenFragment=fire=>`#version 300 es
${fire?"#define EMBER":""}
precision highp float;
uniform highp sampler2D depths;
uniform sampler2D albedo;
uniform bool showcase;
uniform int fidelity;
uniform float inkWidth;
uniform bool charged;
#ifdef EMBER
uniform vec4 coals[2];
uniform float crop;
#endif
uniform vec2 shadowBlur;
in vec2 uv;
out vec4 result;
void main(){
  vec4 pixel=texture(albedo,uv);
  // Only the two visual flankers get a directional shutter. Reuse this
  // resolved pose for all taps instead of drawing extra animated actors.
  if(dot(shadowBlur,shadowBlur)>0.){
    vec2 stepUV=vec2(1.)/vec2(textureSize(albedo,0));
    vec2 side=vec2(-shadowBlur.y,shadowBlur.x)*.12+stepUV;
    pixel=.39*pixel+.14*(texture(albedo,uv+side)+texture(albedo,uv-side))
          +.15*texture(albedo,uv+shadowBlur*.21)
          +.11*texture(albedo,uv+shadowBlur*.52)
          +.07*texture(albedo,uv+shadowBlur*.78)
          +.04*texture(albedo,uv+shadowBlur);
  }
  // The 1:1 preview and 4:3 Ultra downsample both miss the default
  // 2x2 bilinear resolve. Filter subpixel trim before the detail pass.
  if(showcase||fidelity>=3){
    vec2 d=vec2(showcase?.55:.40)/vec2(textureSize(albedo,0));
    pixel=.25*pixel+.1875*(texture(albedo,uv+d)+texture(albedo,uv-d)
          +texture(albedo,uv+vec2(d.x,-d.y))+texture(albedo,uv+vec2(-d.x,d.y)));
  }
#ifdef EMBER
  // Only sample around the two moving hands. Reject a hand hidden behind
  // the body. Refract the rendered actor and fire, never the UI or level.
  vec2 q=(uv-.5)*5./crop;
  vec2 dl=q-coals[0].xy,dr=q-coals[1].xy;
  float dl2=dot(dl,dl),dr2=dot(dr,dr);
  float nearHeat=(1.-smoothstep(.012,.153,min(dl2,dr2)))*coals[0].w;
  if(nearHeat>0.){
    float z=(.5-texture(depths,uv).r)*8.;
    float palm=dl2<dr2?coals[0].z:coals[1].z;
    float t=coals[1].w;
    nearHeat*=1.-smoothstep(.105,.22,z-palm);
    vec2 d=(dl2<dr2?dl:dr);
    float eddy=sin(d.y*39.-t*8.+1.4*sin(d.x*32.+t*4.));
    vec2 wobble=vec2(eddy,sin(24.*d.x+1.6*eddy-t*4.7));
    float haze=nearHeat*smoothstep(.04,.116,length(d))*min(1.,t);
    vec2 v=uv+.00125*crop*wobble*haze;
    pixel=mix(pixel,texture(albedo,v),haze*.64);
    float hot=0.;
    for(int i=0;i<16;i++){
      float a=float(i)*2.399963;
      vec3 tap=texture(albedo,v+vec2(cos(a),sin(a))*crop*(.0028+.00083*float(i))).rgb;
      hot+=min(2.,max(0.,tap.r-.83)*smoothstep(.11,.46,tap.g));
    }
    hot*=.032*nearHeat;
    float penumbra=.19*nearHeat*exp(-48.*dot(d,d))*(1.-pixel.a);
    pixel.rgb+=vec3(.79,.194,.019)*(hot+penumbra);
    pixel.a=min(1.,pixel.a+.17*(hot+penumbra));
    vec3 excess=max(pixel.rgb-.78,0.);
    pixel.rgb=min(pixel.rgb,vec3(.78))+.22*(1.-exp(-4.54*excess));
  }
#endif
  if(charged&&(fidelity<2||pixel.a>.001)){
    // A compact blue-channel bloom threshold excludes silver and skin.
    vec2 d=vec2(.0105);
    vec3 hot=vec3(0.);
    for(int i=0;i<8;i++){
      float a=float(i)*.785398;
      vec3 tap=texture(albedo,uv+d*vec2(cos(a),sin(a))*(i%2==0?.62:1.55)).rgb;
      hot+=max(0.,tap.b-tap.r-.47)*vec3(.025,.29,1.);
    }
    pixel.rgb+=hot*(fidelity>=2?.044:.062);
    pixel.a=min(1.,pixel.a+.012*hot.b);
    vec3 excess=max(pixel.rgb-.74,0.);
    pixel.rgb=min(pixel.rgb,vec3(.74))+.26*(1.-exp(-3.85*excess));
  }
  const vec2 dirs[8]=vec2[](vec2(1,0),vec2(.707,.707),vec2(0,1),vec2(-.707,.707),
    vec2(-1,0),vec2(-.707,-.707),vec2(0,-1),vec2(.707,-.707));
  // Only solid fragments write depth. The additive trails, fire and bloom
  // share this colour buffer but must never contribute to a silhouette.
  float z=texture(depths,uv).r;
  if(z>=.99999){
    float edge=0.;
    for(int i=0;i<8;i+=2)
      edge+=1.-step(.99999,texture(depths,uv+dirs[i]*inkWidth).r);
    float cover=(1.-pixel.a)*min(.67,edge*.49);
    result=pixel+vec4(.013,.016,.032,1.)*cover;
    return;
  }
  float occlusion=0.,rim=0.,crease=0.;
  // Share the nearest horizon samples between AO and ink. Opposing
  // depths reject the continuous gradient across a blade or sleeve.
  vec2 nearPair[4];
  for(int i=0;i<4;i++){
    vec2 d=dirs[i]*inkWidth;
    vec2 h=z-vec2(texture(depths,uv+d).r,texture(depths,uv-d).r);
    nearPair[i]=h;
    crease=max(crease,smoothstep(.014,.049,max(h.x,h.y))*smoothstep(.006,.026,h.x+h.y));
  }
  if(fidelity>=2){
    // Paired depth horizons cancel on sloped fabric. Only recesses
    // darken, and a distant limb can't stamp a black outline on a face.
    vec3 detail=vec3(0.);
    for(int i=0;i<4;i++){
      vec2 dir=dirs[i],stepUV=dir*.0052;
      vec2 h=nearPair[i];
      vec2 slope=h*inversesqrt(h*h+.000022);
      occlusion+=max(0.,slope.x+slope.y);
      rim+=smoothstep(.009,.051,-h.x)*max(0.,dir.y-.38*dir.x);
      float dist=z-texture(depths,uv+stepUV*2.9).r;
      occlusion+=smoothstep(.012,.036,dist)*(1.-smoothstep(.08,.15,dist))*.74;
      if(fidelity>=3){
        float farD=z-texture(depths,uv+stepUV*5.6).r;
        occlusion+=.59*smoothstep(.017,.048,farD)*(1.-smoothstep(.10,.18,farD));
      }
      vec4 v=texture(albedo,uv+.0039*dirs[2*i]);
      detail+=pixel.rgb*v.a-v.rgb;
    }
    vec3 pigment=pixel.rgb+clamp(.083*detail,vec3(-.038),vec3(.053));
    float exposure=1.-smoothstep(.51,.91,max(pigment.b,max(pigment.r,pigment.g)));
    pigment*=1.-min(.41,occlusion*.074)*(.62+.38*exposure);
    pigment+=vec3(.047,.063,.095)*rim*(.52+.48*exposure);
    result=vec4(pigment*(1.-.235*crease),1.);
    return;
  }
  for(int i=0;i<8;i++){
    vec2 dir=dirs[i];
    float d=z-texture(depths,uv+.011*dir).r;
    float nearD=nearPair[i%4][i/4];
    // A projecting shoulder casts a short shadow on the coat. Depth
    // discontinuities on the exposed upper side pick up a fine edge light.
    occlusion+=smoothstep(.004,.019,d)*(1.-smoothstep(.086,.18,d))*(1.+.45*dir.y);
    occlusion+=.68*smoothstep(.003,.012,nearD);
    rim+=smoothstep(.006,.026,-nearD)*max(0.,dir.y-.44*dir.x);
  }
  // A bounded detail pass inside the silhouette. No color bleed from
  // the transparent border into dark hair, hats or weapon tips.
  vec3 details=vec3(0.);
  for(int i=0;i<8;i+=2){
    vec4 sampleColor=texture(albedo,uv+.0036*dirs[i]);
    details+=(pixel.rgb*sampleColor.a-sampleColor.rgb);
  }
  vec3 color=pixel.rgb+clamp(.065*details,vec3(-.045),vec3(.055));
  color*=1.-min(.48,occlusion*.046);
  color+=vec3(.066,.082,.108)*rim;
  result=vec4(color*(1.-.235*crease),1.);
}`;

// Queue the whole program before querying status. A shader status query
// immediately after compileShader stalls the UI thread on the GPU process.
function submit(gl,vs,fs){
  const program=gl.createProgram();
  for(const [kind,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const sh=gl.createShader(kind);gl.shaderSource(sh,src);gl.compileShader(sh);
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  gl.linkProgram(program);
  return program;
}

function verify(gl,program){
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    const logs=gl.getAttachedShaders(program)?.map(sh=>gl.getShaderInfoLog(sh))||[];
    throw Error([gl.getProgramInfoLog(program),...logs].join("\n"));
  }
  return program;
}

export function link(gl,vs,fs){
  return verify(gl,submit(gl,vs,fs));
}

export async function linkAsync(gl,vs,fs){
  const parallel=gl.getExtension("KHR_parallel_shader_compile");
  const program=submit(gl,vs,fs);
  if(parallel){
    gl.flush();
    while(!gl.isContextLost()&&!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR)){
      await new Promise(resolve=>setTimeout(resolve,12));
    }
  }
  verify(gl,program);
  return program;
}

export function portraitPass(gl,size,program,charged=false,fire=false){
  const resolve=link(gl,screenVertex,screenFragment(fire));
  gl.useProgram(resolve);
  gl.uniform1i(gl.getUniformLocation(resolve,"depths"),1);
  gl.uniform1i(gl.getUniformLocation(resolve,"charged"),charged?1:0);
  const showcase=gl.getUniformLocation(resolve,"showcase");
  const fidelity=gl.getUniformLocation(resolve,"fidelity");
  const ink=gl.getUniformLocation(resolve,"inkWidth");
  const blur=gl.getUniformLocation(resolve,"shadowBlur");
  const coals=fire&&gl.getUniformLocation(resolve,"coals[0]");
  const crop=fire&&gl.getUniformLocation(resolve,"crop");
  let magnification;
  const buffer=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
  const side=size<=512?size*2:size;
  function attachment(format,point,filter){
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texStorage2D(gl.TEXTURE_2D,1,format,side,side);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,point,gl.TEXTURE_2D,tex,0);
    return tex;
  }
  const hdr=(charged||fire)&&gl.getExtension("EXT_color_buffer_float");
  const color=attachment(hdr?gl.RGBA16F:gl.RGBA8,gl.COLOR_ATTACHMENT0,gl.LINEAR);
  const depth=attachment(gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT,gl.NEAREST);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Captain framebuffer");
  gl.useProgram(program);
  return {
    begin(zoom=1){
      magnification=zoom;
      gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
      const span=side*zoom,edge=(side-span)/2;
      gl.viewport(edge,edge,span,span);gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    },
    finish(speed=0,angle=0,centres,quality=0,span=320){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.disable(gl.DEPTH_TEST);
      gl.useProgram(resolve);gl.bindVertexArray(null);
      if(fire){
        gl.uniform4fv(coals,centres);
        gl.uniform1f(crop,magnification);
      }
      gl.uniform1i(showcase,gl.drawingBufferWidth>size&&!quality?1:0);
      gl.uniform1i(fidelity,quality);
      gl.uniform1f(ink,Math.max(.00135,Math.min(.0047,1.08/Math.max(1,span))));
      gl.uniform2f(blur,.071*speed*Math.cos(angle),-.071*speed*Math.sin(angle));
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,color);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.useProgram(program);
    }
  };
}
