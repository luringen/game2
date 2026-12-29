import {linkAsync} from "./captain-pass.js";

// Local projection in gameplay units. CPU submits effect parameters only.
// The two halves of each resolved tile carry absorption and emission separately.
// This preserves a genuinely dark core over bright floors and HDR highlights
// over dark ones without a copy or readback of the whole game canvas.
export const tile={width:320,height:180,x:230,y:90};
const triangle=`#version 300 es
out vec2 st;
void main(){
  st=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(st*2.-1.,0.,1.);
}`;
const resolve=`#version 300 es
precision highp float;
uniform sampler2D lightMap;
uniform float gain;
in vec2 st;
out vec4 result;
void main(){
  vec2 uv=vec2(st.x,fract(2.*st.y));
  vec2 edge=min(uv,1.-uv);
  float mask=smoothstep(.018,.075,min(edge.x,edge.y));
  vec4 raw=textureLod(lightMap,uv,0.);
  if(st.y>.5){
    result=vec4(vec3(.008,.003,.022)*raw.a,raw.a)*mask;
    return;
  }
  // The emissive buffer stores 0..4 and never samples the HUD or world.
  vec3 shoulder=textureLod(lightMap,uv,2.1).rgb*1.22+
     textureLod(lightMap,uv,3.8).rgb*1.32+textureLod(lightMap,uv,5.).rgb*1.55;
  vec3 light=raw.rgb*4.+shoulder*gain*(1.-.91*raw.a);
  result=vec4(1.-exp(-light),1.)*mask;
}`;

// Indexed parametric surfaces share their seam vertices across passes.
export function gridMesh(gl,cols,rows,point){
  const vertices=[],faces=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const u=j/cols,v=i/rows;
    vertices.push(...point(u,v),u,v);
    if(i&&j){
      const k=i*(cols+1)+j,a=k-cols-2;
      faces.push(a,a+1,k,k,k-1,a);
    }
  }
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
  return count=>{
    gl.bindVertexArray(vao);
    gl.drawElementsInstanced(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0,count);
  };
}

function target(gl,w,h){
  const buffer=gl.createFramebuffer(),color=gl.createTexture(),depth=gl.createRenderbuffer();
  gl.bindTexture(gl.TEXTURE_2D,color);
  gl.texStorage2D(gl.TEXTURE_2D,6,gl.RGBA8,w,h);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,5);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("VFX framebuffer");
  return {w,h,color,buffer};
}

export async function effectPass(images,createEmitter){
  const canvas=document.createElement("canvas");
  canvas.width=1024;canvas.height=1152;
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,depth:false,premultipliedAlpha:true});
  if(!gl)throw Error("No WebGL2 for VFX");
  let emit,post,gain,large,small,field,compact,stream;
  async function setup(){
    emit=null;
    images.forEach((source,index)=>{
      gl.activeTexture(gl.TEXTURE0+index);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    });
    [emit,post]=await Promise.all([createEmitter(gl),linkAsync(gl,triangle,resolve)]);
    gl.activeTexture(gl.TEXTURE7);
    large=target(gl,512,288);small=target(gl,288,162);
    field=compact=stream=null;
    gl.useProgram(post);
    gl.uniform1i(gl.getUniformLocation(post,"lightMap"),7);
    gain=gl.getUniformLocation(post,"gain");
  }
  canvas.addEventListener("webglcontextlost",e=>e.preventDefault());
  canvas.addEventListener("webglcontextrestored",()=>setup().catch(console.warn));
  await setup();
  return (ctx,batch,detail,calm)=>{
    if(!emit||gl.isContextLost())return false;
    // A ground field has a square footprint, unlike a projectile with a long
    // tail. Both reuse this context, resolve program and texture allocation.
    const square=batch[0].extent>0;
    gl.activeTexture(gl.TEXTURE7);
    // A standard Darkfall wave can have three live seals overlapping two
    // prior impacts. Hold the same resolution across that transition.
    const reduced=batch.length>(batch[0].shadow?5:2)||detail<2;
    const {w,h,color,buffer}=batch[0].element==="wrath"&&!reduced?
      (stream??=target(gl,1024,144)):square?
      (reduced?(compact??=target(gl,256,256)):(field??=target(gl,512,512))):
      (reduced?small:large);
    gl.bindTexture(gl.TEXTURE_2D,color);
    const columns=canvas.width/w|0,capacity=columns*(canvas.height/(2*h)|0);
    for(let start=0;start<batch.length;start+=capacity){
      const count=Math.min(capacity,batch.length-start);
      for(let j=0;j<count;j++){
        gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
        gl.viewport(0,0,w,h);
        gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
        emit(batch[start+j],detail,calm,batch.length);
        gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.viewport((j%columns)*w,canvas.height-(1+Math.floor(j/columns))*2*h,w,2*h);
        gl.useProgram(post);gl.uniform1f(gain,calm?.22:.78);
        gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
      }
      for(let j=0;j<count;j++){
        const fx=batch[start+j],x=(j%columns)*w,y=Math.floor(j/columns)*2*h;
        ctx.save();ctx.translate(fx.x,fx.y);ctx.rotate(fx.a);
        ctx.imageSmoothingEnabled=true;
        const r=fx.extent,frame=fx.frame||tile;
        const left=fx.frame?frame.x:r||tile.x,top=fx.frame?frame.y:r||tile.y;
        const width=fx.frame?frame.width:r?2*r:tile.width,height=fx.frame?frame.height:r?2*r:tile.height;
        ctx.drawImage(canvas,x,y,w,h,-left,-top,width,height);
        // Projected terrain carries emission separately. Alpha in this half
        // is the edge mask, not the opacity of the spell.
        const glow=ctx.terrainLight?.()??ctx;
        glow.globalCompositeOperation="lighter";
        glow.drawImage(canvas,x,y+h,w,h,-left,-top,width,height);
        ctx.restore();
      }
    }
    return true;
  };
}
