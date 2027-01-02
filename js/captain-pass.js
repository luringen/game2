import {actorSources,bindActorLights} from "./captain-light.js";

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
${actorSources}
uniform highp sampler2D depths;
uniform sampler2D albedo;
uniform bool showcase;
uniform int fidelity;
uniform float inkWidth;
uniform int bloom;
#ifdef EMBER
uniform vec4 coals[2];
uniform vec3 handTint;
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
  // Skip the trim filter in empty space. The outer ink still samples
  // depth, so the narrow end of a blade keeps its coverage.
  if((showcase||fidelity>=3)&&pixel.a>0.){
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
      if(handTint.b>0.)hot+=min(2.,max(0.,max(tap.g,tap.b)-.83));
      else hot+=min(2.,max(0.,tap.r-.83)*smoothstep(.11,.46,tap.g));
    }
    hot*=.032*nearHeat;
    float penumbra=.19*nearHeat*exp(-48.*dot(d,d))*(1.-pixel.a);
    pixel.rgb+=(handTint.b>0.?handTint*.68:vec3(.79,.194,.019))*(hot+penumbra);
    pixel.a=min(1.,pixel.a+.17*(hot+penumbra));
    vec3 excess=max(pixel.rgb-.78,0.);
    pixel.rgb=min(pixel.rgb,vec3(.78))+.22*(1.-exp(-4.54*excess));
  }
#endif
  if(bloom!=0&&(pixel.a>.001||(bloom<4&&fidelity<2))){
    // Sample only the active enchantment hue. Exclude silver and skin.
    vec2 d=vec2(.0105);
    vec3 hot=vec3(0.);
    for(int i=0;i<8;i++){
      float a=float(i)*.785398;
      vec3 tap=texture(albedo,uv+d*vec2(cos(a),sin(a))*(i%2==0?.62:1.55)).rgb;
      if(bloom>=4){
        // Keep the low-energy obsidian, skin and antique brass out of bloom.
        vec3 radiance=max(tap-.71,0.);
        float chroma=max(tap.r,tap.g)-min(tap.r,tap.b);
        if(bloom==6)chroma=max(max(tap.r,tap.g),tap.b)-min(min(tap.r,tap.g),tap.b);
        hot+=radiance*smoothstep(.18,.48,chroma);
      }else if(bloom==3)hot+=max(0.,tap.g-tap.r-.28)*vec3(.042,1.48,.61);
      else if(bloom==2)hot+=max(0.,tap.r-max(tap.b,.58)-.18)*vec3(1.,.38,.021);
      else hot+=max(0.,tap.b-tap.r-.47)*vec3(.025,.29,1.);
    }
    pixel.rgb+=hot*(bloom==6?.085:bloom>=4?.039:fidelity>=2?.044:.062);
    pixel.a=min(1.,pixel.a+.012*max(bloom==6?hot.r:0.,max(hot.g,hot.b)));
    vec3 excess=max(pixel.rgb-.74,0.);
    pixel.rgb=min(pixel.rgb,vec3(.74))+.26*(1.-exp(-3.85*excess));
  }
  const vec2 dirs[4]=vec2[](vec2(1,0),vec2(.707,.707),vec2(0,1),vec2(-.707,.707));
  const vec2 cardinal[4]=vec2[](vec2(1,0),vec2(0,1),vec2(-1,0),vec2(0,-1));
  // Only solid fragments write depth. The additive trails, fire and bloom
  // share this colour buffer but must never contribute to a silhouette.
  float z=texture(depths,uv).r;
  if(z>=.99999){
    // Coverage over eight directions on the supersampled silhouette.
    // Composite behind premultiplied VFX and partially covered edges.
    float taps=0.;
    for(int i=0;i<4;i+=2){
      vec2 d=dirs[i]*inkWidth;
      taps+=2.-step(.99999,texture(depths,uv+d).r)-step(.99999,texture(depths,uv-d).r);
    }
    if(taps==0.){result=pixel;return;}
    for(int i=1;i<4;i+=2){
      vec2 d=dirs[i]*inkWidth;
      taps+=2.-step(.99999,texture(depths,uv+d).r)-step(.99999,texture(depths,uv-d).r);
    }
    float ink=(1.-pixel.a)*smoothstep(0.,2.8,taps)*.94;
    result=pixel+vec4(.048,.054,.062,1.)*ink;
    return;
  }
  // Opposite samples cancel smooth slopes. Compare a short radius for
  // overlaps with a second radius for soft contact in deeper cavities.
  float ao=0.,crease=0.;
  vec2 horizon=vec2(0.);
  vec3 detail=vec3(0.);
  for(int i=0;i<4;i++){
    vec2 d=dirs[i]*inkWidth*.81;
    vec2 h=z-vec2(texture(depths,uv+d).r,texture(depths,uv-d).r);
    vec2 nearH=smoothstep(.004,.023,h);
    vec2 drop=smoothstep(.012,.049,-h);
    horizon+=dirs[i]*(drop.x-drop.y);
    float cavity=smoothstep(.003,.019,h.x+h.y);
    crease=max(crease,cavity*smoothstep(.013,.036,max(h.x,h.y)));
    ao+=cavity*(nearH.x+nearH.y);
    if(fidelity>=2){
      vec2 stepUV=dirs[i]*.014;
      vec2 farH=z-vec2(texture(depths,uv+stepUV).r,texture(depths,uv-stepUV).r);
      vec2 contact=smoothstep(.008,.04,farH)*(1.-smoothstep(.085,.17,farH));
      ao+=.73*dot(contact,vec2(1.))*smoothstep(-.004,.036,farH.x+farH.y);
    }
    vec4 tap=texture(albedo,uv+.0039*cardinal[i]);
    detail+=pixel.rgb*tap.a-tap.rgb;
  }
  bool cabin=sources[2].w>.5;
  vec3 pigment=pixel.rgb+clamp((cabin?.064:.092)*detail,vec3(-.042),vec3(.048));
  float lit=1.-smoothstep(.51,.91,max(pigment.b,max(pigment.r,pigment.g)));
  pigment*=1.-min(.36,ao*(fidelity>=2?.079:.119))*(.44+.56*lit);
  pigment*=1.-(cabin?.19:.255)*crease;
  // A small cut of reflected colour on the lit edge. Deep shade on
  // the back of a silhouette stays neutral. No rim on the empty side.
  vec2 facing=horizon*.42;
  float amber=clamp(dot(facing,sources[0].xy),0.,1.)*sources[0].w;
  float magic=clamp(dot(facing,sources[1].xy),0.,1.)*sources[1].w;
  float sky=clamp(dot(facing,vec2(-.51,.76)),0.,1.);
  pigment+=(vec3(.045,.056,.067)*sky+vec3(.71,.376,.095)*amber+
    .34*sources[2].rgb*magic)*(.35+.65*lit)*(1.-.51*crease)*(cabin?.61:1.);
  result=vec4(pigment,1.);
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

// The canvas is supersampled. Measure width in CSS pixels at the final
// projection so high-DPI displays and Ultra use the same narrow stroke.
export function outlineWidth(span){
  return Math.max(.00125,Math.min(.006,1.59/Math.max(1,span)));
}

export const preparePortrait=(gl,fire=false)=>linkAsync(gl,screenVertex,screenFragment(fire));

export function portraitPass(gl,size,program,resolve,bloom=0,fire=false){
  gl.useProgram(resolve);
  gl.uniform1i(gl.getUniformLocation(resolve,"depths"),1);
  const enchantment=gl.getUniformLocation(resolve,"bloom");
  const showcase=gl.getUniformLocation(resolve,"showcase");
  const fidelity=gl.getUniformLocation(resolve,"fidelity");
  const illuminate=bindActorLights(gl,resolve);
  const ink=gl.getUniformLocation(resolve,"inkWidth");
  const blur=gl.getUniformLocation(resolve,"shadowBlur");
  const tint=fire&&gl.getUniformLocation(resolve,"handTint");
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
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,point,gl.TEXTURE_2D,tex,0);
    return tex;
  }
  const floating=gl.getExtension("EXT_color_buffer_float");
  const hdr=(bloom||fire)&&floating;
  let color=attachment(hdr?gl.RGBA16F:gl.RGBA8,gl.COLOR_ATTACHMENT0,gl.LINEAR);
  let wide=!!hdr;
  const depth=attachment(gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT,gl.NEAREST);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Captain framebuffer");
  gl.useProgram(program);
  return {
    begin(zoom=1,enchanted=false){
      magnification=zoom;
      gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
      if(enchanted&&!wide){
        wide=true;
        if(floating){
          const previous=color;
          color=attachment(gl.RGBA16F,gl.COLOR_ATTACHMENT0,gl.LINEAR);
          gl.deleteTexture(previous);
        }
      }
      const span=side*zoom,edge=(side-span)/2;
      gl.viewport(edge,edge,span,span);gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    },
    finish(speed=0,angle=0,centres,quality=0,span=320,field=null,glow=bloom,dye){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.disable(gl.DEPTH_TEST);
      gl.useProgram(resolve);gl.bindVertexArray(null);
      gl.uniform1i(enchantment,glow);
      if(fire){
        gl.uniform3f(tint,dye?.[0]??0,dye?.[1]??0,dye?.[2]??0);
        gl.uniform4fv(coals,centres);
        gl.uniform1f(crop,magnification);
      }
      gl.uniform1i(showcase,gl.drawingBufferWidth>size&&!quality?1:0);
      gl.uniform1i(fidelity,quality);
      illuminate(field);
      gl.uniform1f(ink,outlineWidth(span));
      gl.uniform2f(blur,.071*speed*Math.cos(angle),-.071*speed*Math.sin(angle));
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,color);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.useProgram(program);
    }
  };
}
