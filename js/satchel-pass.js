import {linkAsync} from "./captain-pass.js";
import {captainLight} from "./captain-light.js";
import {satchelMesh} from "./satchel-mesh.js";
import {packFrame} from "./satchel.js";

const vertex=`#version 300 es
layout(location=0) in vec3 closed;
layout(location=1) in vec3 full;
layout(location=2) in vec4 info;
uniform mat4 socket;
uniform vec3 path[22];
uniform vec2 view;
uniform float projection;
uniform vec4 cargo;
uniform float drop;
out vec3 world;
out vec2 uv;
out vec3 local;
flat out int kind;
flat out float item;
vec3 curve(float s,int base){
  float t=clamp(s,0.,1.)*10.;
  int i=min(9,int(t));
  t-=float(i);
  vec3 a=path[base+max(0,i-1)],b=path[base+i],c=path[base+i+1],d=path[base+min(10,i+2)];
  return b+.5*t*(c-a+t*(2.*a-5.*b+4.*c-d+t*(3.*(b-c)+d-a)));
}
void main(){
  uv=info.xy; kind=int(info.z);item=info.w;
  float fill=cargo.x,open=cargo.y;
  vec3 p=mix(closed,full,fill);
  if(kind==2){
    // Roll the lid back about the inner seam instead of scaling up into the neck.
    float inside=mix(.026,.052,fill);
    float v=clamp((p.y-inside)/mix(.136,.31,fill),0.,1.);
    float curl=smoothstep(.04,1.,open);
    p.y=mix(p.y,inside+.06*v+.015*sin(v*3.14),curl);
    p.z+=.089*curl*sin(v*2.35)+.022*open*v;
    p.x*=1.-.19*curl;
  }else if(kind==4||kind==5){
    float rise=kind==4?smoothstep(.30+.015*item,.46+.015*item,fill)
                      :smoothstep(item-.88,item,cargo.z);
    if(rise<.001){gl_Position=vec4(3.,3.,3.,1.);return;}
    p.z-=.16*(1.-rise)+.094*(1.-open);
    if(kind==5){
      p.y+=.043*(1.-fill);
      p.x*=mix(.78,1.,fill);
    }
  }
  local=p;
  if(kind==6){
    int base=closed.z>0.?11:0;
    float t=uv.y;
    vec3 along=normalize(curve(t+.008,base)-curve(t-.008,base));
    // Parallel across the collar, upright around the ribs. Re-orthogonalise
    // in the posed frame so neither strap stretches across its width.
    float under=smoothstep(.48,.78,t);
    vec3 ref=mat3(socket)*mix(vec3(closed.z,0.,0.),vec3(0.,0.,1.),under);
    vec3 normal=normalize(cross(along,ref));
    vec3 width=cross(normal,along);
    p=curve(t,base)+width*closed.x*cargo.w+normal*closed.y*.0055;
    uv.x=closed.x;
  }else p=(socket*vec4(p,1.)).xyz;
  p.z-=drop;
  float f=dot(p.xy,view);
  world=vec3(dot(p.xy,vec2(view.y,-view.x)),.875*p.z+.484*f,.484*p.z-.875*f);
  gl_Position=vec4(world.xy*projection/2.5,-world.z/4.,1.);
}`;

const fragment=`#version 300 es
precision highp float;
uniform sampler2D hideMap;
uniform vec2 storm,harborDir;
uniform vec3 harborTint;
uniform float drop,flash,vanish;
in vec3 world;
in vec2 uv;
in vec3 local;
flat in int kind;
flat in float item;
out vec4 result;
${captainLight}
void main(){
  if(drop>0.&&.875*world.y+.484*world.z < -1.04)discard;
  if(vanish>0.&&.5+.25*sin(27.*local.y+storm.x*5.)+.25*cos(18.*local.x+local.z*15.)<vanish)discard;
  vec3 N=normalize(cross(dFdx(world),dFdy(world)));
  float key=dot(N,normalize(vec3(-.44,.68,.65)));
  float rim=pow(1.-abs(N.z),2.);
  float spot=max(0.,dot(N,normalize(vec3(-.32,.44,1.))));
  vec3 leather=vec3(.243,.138,.093),base=leather;
  float metal=0.;
  if(kind==0){
    base=texture(hideMap,uv,-.39).rgb;
    metal=smoothstep(.26,.64,base.r)*smoothstep(.046,.22,base.r-base.b);
    base=mix(base*vec3(1.61,1.27,1.13),base*vec3(1.32,1.04,.68),metal);
  }else if(kind==1){
    base*=uv.y<.53?1.31:.44;
  }else if(kind==2){
    vec3 grain=texture(hideMap,vec2(.17*uv.x,.39+.47*uv.y)).rgb;
    base=leather*.47+grain;
    float seam=1.-smoothstep(.028,.073,abs(uv.y-.89));
    base+=vec3(.46,.29,.12)*seam*smoothstep(-.37,.19,sin(144.51*uv.x));
  }else if(kind==3){
    base=vec3(.52,.325,.159)*(.87+.22*sin(144.51*uv.y+6.283*uv.x));
  }else if(kind==4){
    base=mix(vec3(.69,.255,.016),vec3(1.09,.772,.095),smoothstep(.11,.61,uv.y));
    metal=.89;
  }else if(kind==5){
    base=item<1.5?vec3(.024,.98,1.):item<2.5?vec3(.08,.51,1.1):vec3(1.,.04,.43);
    metal=.56;
  }else if(kind==7){
    float seam=1.-smoothstep(.025,.081,abs(uv.y-.47));
    base=leather*(.62+.49*uv.y)+vec3(.39,.26,.10)*seam*smoothstep(-.4,.15,sin(144.51*uv.x));
  }else{
    float stitch=smoothstep(-.32,.31,sin(uv.y*244.));
    float edge=1.-smoothstep(.035,.099,abs(abs(uv.x)-.338));
    base+=vec3(.51,.32,.13)*stitch*edge;
    base*=1.-.45*smoothstep(.4,.5,abs(uv.x));
    float buckle=1.-smoothstep(.01,.019,abs(abs(uv.y-.52)-.032));
    metal=max(buckle,step(.39,abs(uv.x))*(1.-step(.038,abs(uv.y-.52))));
    base=mix(base,vec3(.86,.56,.208),metal);
  }
  vec3 lit=base*(.66+.62*smoothstep(-.64,.85,key))+
           (.039+.41*metal)*pow(spot,16.)+vec3(.096,.074,.061)*rim;
  if(kind==4||kind==5){
    float gleam=pow(.5+.5*cos(item*4.6+storm.x*2.35),13.);
    lit+=base*(.19+gleam*.25)+vec3(.47,.43,.33)*pow(spot,5.)*gleam;
    if(kind==5)lit+=vec3(.55,.64,.65)*smoothstep(.66,.93,key);
  }
  lit=paintLight(lit,N,vec2(.81-.45*metal,metal),key,rim);
  result=vec4(finishDye(mix(lit,vec3(1.,.86,.8),flash*.7),N),1.);
}`;

let source;
async function load(){
  const url=ext=>new URL("../img/satchel."+ext,import.meta.url);
  const [file,image]=await Promise.all([fetch(url("bin")),fetch(url("png"))]);
  if(!file.ok||!image.ok)throw Error("Missing satchel asset");
  const mesh=satchelMesh(new Int16Array(await file.arrayBuffer()));
  const atlas=await createImageBitmap(await image.blob(),{premultiplyAlpha:"none"});
  return {mesh,atlas};
}

export function preloadSatchel(){
  return source??=load().catch(error=>{
    source=null;
    console.warn("Satchel assets unavailable",error);
    return null;
  });
}

export function preparePack(gl,hero,anchors,main){
  const fit=packFrame(hero,anchors);
  if(!fit)return;
  let draw;
  // No program or WebGL objects are shared across character contexts.
  // Mesh decode and texture decode happen once across the whole party.
  Promise.all([preloadSatchel(),linkAsync(gl,vertex,fragment)]).then(([assets,program])=>{
    if(!assets||gl.isContextLost()){gl.deleteProgram(program);return}
    const {mesh,atlas}=assets;
    const loc=name=>gl.getUniformLocation(program,name);
    const socket=loc("socket"),nodes=loc("path[0]"),cargo=loc("cargo"),drop=loc("drop");
    const storm=loc("storm"),view=loc("view"),dir=loc("harborDir"),tint=loc("harborTint");
    const flash=loc("flash"),vanish=loc("vanish");
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    for(const [type,raw] of [[gl.ARRAY_BUFFER,mesh.vertices],[gl.ELEMENT_ARRAY_BUFFER,mesh.indices]]){
      gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,raw,gl.STATIC_DRAW);
    }
    for(let i=0;i<3;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?4:3,gl.FLOAT,false,40,12*i);
    }
    gl.bindVertexArray(null);
    const texture=gl.createTexture();
    gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(program);
    gl.uniform1i(loc("hideMap"),7);
    gl.uniform1f(loc("projection"),hero==="wraith"?.75:1);
    gl.useProgram(main);

    draw=(p,motion,a,t,field,depth,hit)=>{
      const {box,guides}=fit(motion.pose,p);
      const c=Math.cos(a),s=Math.sin(a);
      const open=Math.min(1,Math.max((p.fill-.14)/.63,.88*Math.min(1,p.stones)));
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.uniformMatrix4fv(socket,false,box);
      gl.uniform3fv(nodes,guides);
      gl.uniform4f(cargo,p.fill,open,p.stones,hero==="rogue"?.044:.052);
      gl.uniform2f(storm,t,8);
      gl.uniform2f(view,c,s);
      gl.uniform1f(drop,depth);gl.uniform1f(flash,hit||0);
      gl.uniform1f(vanish,motion.dissolve||0);
      gl.uniform2f(dir,field?.x||0,field?.y||0);
      if(field)gl.uniform3f(tint,field.red/255,field.green/255,field.blue/255);
      else gl.uniform3f(tint,0,0,0);
      gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);
      gl.activeTexture(gl.TEXTURE2);gl.useProgram(main);
      const y=.093+.12*p.fill;
      const X=box[12]+y*box[4],Y=box[13]+y*box[5],Z=box[14]+y*box[6]-depth;
      p.target=[31.2*(s*X-c*Y),-8-31.2*(.875*Z+.484*(c*X+s*Y))];
    };
  }).catch(e=>console.warn("Satchel unavailable",e));
  return (...args)=>draw?.(...args);
}
