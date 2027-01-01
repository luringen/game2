import {linkAsync} from "./captain-pass.js";
import {campaign} from "./campaign-rules.js";
import {crewAsset,loadGuard,loadGillblaster,loadTideclaw} from "./gillblaster.js";
import {watchRig} from "./watch-rig.js";

// One instance per visible actor. The island name determines the livery even
// while chasing across a border.
const liveries=[
  0x9652ba,0x505887,0xa12a5c, 0x7db346,0x27baa1,0x19a6c4,
  0xf55c46,0xca2047,0xee8d36, 0x4275e0,0x4caacf,0x8687ed
];
const guards={
  jade:[7,[.16,.94,.61]],frost:[9,[.42,.77,1.]],
  ember:[7,[1.,.24,.12]],amethyst:[9,[.79,.33,1.]]
};
export function tideLook(id,role,camps){
  const camp=parseInt(id.slice(4),10),gun=role==="gunner";
  const fallback=gun?0:2;
  const clan=camps?.[camp]?.clan;
  if(guards[clan]){
    const [first,tint]=guards[clan];
    return {model:first+(gun?0:1),clan,fallback,tint};
  }
  const pigment=liveries[camp]??0x539ac8;
  return {model:gun?5:6,fallback,tint:[pigment>>16,(pigment>>8)&255,pigment&255].map(n=>n/255)};
}

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 paint;
layout(location=3) in vec4 slot;
layout(location=4) in vec4 motion;
layout(location=5) in vec4 outfit;
layout(location=6) in vec4 light;
layout(location=7) in vec3 incident;
uniform int model;
uniform vec2 grid;
out vec3 N,base,glint,fill;
flat out vec3 source;
out float cavity,metal,glow;
out vec2 local;
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void main(){
  vec3 p=position/30000.,n=normal;
  float t=slot.w,stepPhase=motion.x,run=motion.y,attack=motion.z,fall=motion.w;
  float arm=paint.z/255.,side=sign(p.x);
  float leg=(1.-arm)*(1.-smoothstep(.17,.43,p.z));
  float heavy=model==4?1.:0.,torso=smoothstep(.22,.74,p.z);
  float bob=sin(t)*(.016+.009*heavy);
  float breath=sin(t-.62)*(.031+.009*heavy)*(1.-run);
  p.y-=breath*torso*(1.-smoothstep(.76,.97,p.z));
  p.x+=.018*torso*sin(t*.71)*(1.-run);
  if(model==1){
    // Wisp floats with its trident held high. Cloth trails behind the hood.
    p.z+=.048+.036*sin(t)+run*.025*sin(stepPhase);
    p.y+=leg*(.096*run+.044*sin(t*1.6+p.z*6.));
    p.x+=leg*.032*cos(t+p.z*7.);
  }else{
    // A nearly linear support stroke and a fast, eased return. Distances
    // are derived from crew stride / drawn height, in rest-mesh units.
    float u=fract(stepPhase/6.2831853+(side<0.?.5:0.));
    float flight=clamp((u-.41)/.59,0.,1.);
    float stride=clamp(u/.41,0.,1.)-smoothstep(0.,1.,flight)-.5;
    float span=model==3?.397:model==4?.399:model==0?.506:.425;
    float lift=sin(3.14159*flight);
    p.y+=run*stride*span*(leg-.42*arm);
    p.z+=leg*lift*lift*run*(.105-.033*heavy);
    p.z+=run*(.021-.006*heavy)*cos(2.*stepPhase+1.22)*smoothstep(.06,.32,p.z);
    p.x+=run*sin(stepPhase+.3)*.035*smoothstep(.08,.38,p.z);
  }
  // Lead with the hips, counter-rotate the chest and draw the blade back.
  float twist=.14*run*sin(stepPhase-.49)*(1.-2.*torso)
              +torso*(.032*sin(.79*t)-attack*(model==3?.36:.18));
  mat2 twistQ=rot(twist);
  p.xy=twistQ*p.xy;n.xy=twistQ*n.xy;
  mat2 bank=rot(.16*light.w*torso);
  p.xz=bank*p.xz;n.xz=bank*n.xz;
  p.z+=bob*smoothstep(.04,.55,p.z);
  // Bend around the shoulder on the same timeline as windup and contact.
  float bend=arm*(.055*sin(t+side)+side*.13*run*sin(stepPhase-.5)-attack*(model==3?1.01:.74));
  mat2 swing=rot(bend);
  p.yz=swing*(p.yz-vec2(0.,.61))+vec2(0.,.61);n.yz=swing*n.yz;
  p.x-=side*arm*attack*(model==3?.101:.045);
  float upper=smoothstep(.16,.68,p.z);
  p.y-=upper*(.095*run+attack*(model==0?-.077:.095));
  p.z-=abs(attack)*upper*.057;
  float buckle=sin(fall*3.14159);
  p.z-=.16*buckle*upper;
  p.x+=.14*fall*upper*sin(t*.71);
  mat2 lean=rot(1.33*fall-outfit.w*.24*upper);
  p.yz=lean*p.yz;n.yz=lean*n.yz;
  p.z-=.055*fall;
  // Rest pose looks down -Y in Blender, positive chart Y goes south.
  mat2 turn=rot(1.57079633-slot.z);
  p.xy=turn*p.xy;n.xy=turn*n.xy;
  p.yz=rot(-1.095)*p.yz;n.yz=rot(-1.095)*n.yz;
  N=n;fill=light.rgb;source=incident;
  local=vec2(p.x,p.y-.41)*grid.y;
  vec2 at=slot.xy+vec2(.5)+local;
  gl_Position=vec4(2.*at/grid.x-1.,-p.z*.48,1.);
  vec3 clan=outfit.rgb;
  int m=int(paint.x+.5);
  vec3 skin=mix(vec3(.24,.54,.60),clan,.22);
  if(model==4)skin=vec3(.39,.46,.54);
  base=m==0?skin:m==1?clan:m==2?vec3(1.,.63,.24):m==3?vec3(.91,.83,.68):
       m==4?vec3(.38,1.,.99):m==5?mix(vec3(.19,.235,.32),clan,.2):
       m==6?clan*.42:m==7?vec3(.067,.029,.081):vec3(.50,.25,.13);
  glint=mix(vec3(.66,.93,1.),clan,.34);
  metal=m==5||m==2?1.:.11;glow=m==4?1.:0.;cavity=paint.y/255.;
  base*=.77+.28*smoothstep(-.04,.8,position.z/30000.);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 N,base,glint,fill;
flat in vec3 source;
in float cavity,metal,glow;
in vec2 local;
out vec4 result;
void main(){
  if(max(abs(local.x),abs(local.y))>.493)discard;
  vec3 n=normalize(N),L=normalize(vec3(-.48,.78,.62));
  float rim=pow(1.-clamp(n.z,0.,1.),2.);
  float key=smoothstep(-.28,.86,dot(n,L));
  float shine=max(0.,dot(n,normalize(L+vec3(0.,0.,1.))));
  // Keep the entire camp in one atlas. Its baked recesses and a narrow
  // inward edge replace the captains' per-pixel neighbourhood resolve.
  float facing=smoothstep(-.13,.68,dot(n.xy,source.xy));
  vec3 lit=base*(vec3(.42,.45,.52)+vec3(.81,.75,.66)*key);
  lit+=fill*source.z*facing*(.25*base+.065+.41*rim);
  lit+=pow(shine,mix(9.,19.,metal))*mix(vec3(.067),vec3(.46,.395,.32),metal);
  lit+=rim*key*.24*glint+.075*metal*max(0.,-n.y);
  lit*=cavity*cavity*.73+.27;
  lit*=.86+.095*max(0.,n.y);
  lit=mix(lit,vec3(.048,.054,.062),.73*smoothstep(.61,.98,rim));
  lit+=smoothstep(.2,.92,glow)*vec3(.22,1.14,1.02);
  result=vec4(lit,1.);
}`;

export function tideMeshes(buffer){
  const info=new DataView(buffer);
  if(info.getUint32(0)!==0x54494445)throw Error("Tidebound mesh header");
  let offset=4;
  return Array.from({length:5},()=>{
    const count=info.getUint32(offset,true),size=info.getUint32(offset+4,true);
    offset+=8;
    const vertices=new Uint8Array(buffer,offset,count*16);
    offset+=vertices.byteLength;
    const triangles=new Uint16Array(buffer,offset,size);
    offset+=triangles.byteLength;
    return {vertices,triangles};
  });
}
let render,loading,watch,installWatch;
const capacity=144;
// Only Model Map uses the guard clans. The other modes keep their
// original two actors and never request the extra skins or weapons.
export function loadWatch(){
  if(!watch)watch=crewAsset("verdant")
    .then(bow=>Promise.all(["lizard","jade","feline","frostguard"].map((name,i)=>
      loadGuard(name,watchRig,[0,0,-.95],1.9,i%2?null:bow))))
    .catch(error=>{console.warn("Camp meshes unavailable",error);return []});
  return loadTidebound().then(()=>installWatch?.());
}
export function loadTidebound(fallback){
  return loading??=Promise.all([loadGillblaster(),loadTideclaw()]).catch(async error=>{
    console.warn("Using original Tidebound crew",error);
    const response=await fetch("img/harbor/tidebound.json");
    if(!response.ok)throw Error("Missing Tidebound mesh");
    const {mesh}=await response.json();
    const data=Uint8Array.fromBase64?Uint8Array.fromBase64(mesh).buffer:
      Uint8Array.from(atob(mesh),v=>v.charCodeAt(0)).buffer;
    return [null,null,tideMeshes(data)];
  }).then(async ([gill,claw,legacy])=>{
    const canvas=document.createElement("canvas");
    const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,preserveDrawingBuffer:true});
    if(!gl)throw Error("WebGL2 unavailable");
    canvas.width=canvas.height=1536;
    async function build(){
      const program=legacy?await linkAsync(gl,vertex,fragment):null;
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      const model=program&&gl.getUniformLocation(program,"model");
      const stride=19;
      const instances=new Float32Array(capacity*stride);
      const bodies=legacy??Array(5);
      if(gill)bodies.push(await gill(gl,capacity),await claw(gl,capacity));
      function upload({vertices,triangles,program:shader=program,animate},i){
        if(legacy&&i!==0&&i!==2)return null;
        const vao=gl.createVertexArray();gl.bindVertexArray(vao);
        const v=gl.ARRAY_BUFFER;
        gl.bindBuffer(v,gl.createBuffer());gl.bufferData(v,vertices,gl.STATIC_DRAW);
        const attrs=animate?
          [[0,3,gl.SHORT,false,0],[1,3,gl.BYTE,true,6],[2,2,gl.UNSIGNED_SHORT,true,10],
           [8,4,gl.UNSIGNED_BYTE,false,14],[9,4,gl.UNSIGNED_BYTE,true,18]]:
          [[0,3,gl.SHORT,false,0],[1,3,gl.BYTE,true,6],[2,3,gl.UNSIGNED_BYTE,false,10]];
        for(const [j,n,type,unit,offset] of attrs){
          gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,n,type,unit,animate?24:16,offset);
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,triangles,gl.STATIC_DRAW);
        const poses=gl.createBuffer();
        gl.bindBuffer(v,poses);gl.bufferData(v,instances.byteLength,gl.DYNAMIC_DRAW);
        for(let i=0;i<5;i++){
          gl.enableVertexAttribArray(i+3);
          gl.vertexAttribPointer(i+3,i===4?3:4,gl.FLOAT,false,stride*4,i*16);gl.vertexAttribDivisor(i+3,1);
        }
        return {vao,poses,count:triangles.length,group:[],shader,animate,grid:gl.getUniformLocation(shader,"grid")};
      }
      const meshes=bodies.map(upload);
      let installed;
      const shared=new Map();
      installWatch=()=>installed??=watch.then(async guards=>{
        if(!gill)return;
        for(const [i,create] of guards.entries())meshes[7+i]=upload(await create(gl,capacity,shared),7+i);
      }).catch(e=>console.warn("Using original camp guards",e));
      if(watch&&gill)await installWatch();
      // One filtered silhouette atlas follows the same animated geometry.
      const mask=document.createElement("canvas");
      mask.width=mask.height=384;
      const pen=mask.getContext("2d");
      let resting,restTick,restDetail,restCalm;
      return (actors,g)=>{
        if(!actors.length||gl.isContextLost()){
          resting=null;
          for(const f of actors)f.tile=null;
          return;
        }
        // Reuse the guard atlas and its shadow for a single ambient tick.
        // Camera translation, hit effects and health bars remain full rate.
        const tick=Math.floor(g.time*40);
        const idle=g.model&&actors.every(f=>f.skin.clan&&meshes[f.skin.model]&&
          f.pose==="idle"&&f.actionTime===Infinity&&f.run<.005&&f.speed<1&&
          f.fell==null&&!f.blocked&&!(f.holdUntil>g.time)&&g.time-f.hurt>.18);
        if(idle&&restTick===tick&&restDetail===g.detail&&restCalm===g.calm&&
           resting?.length===actors.length&&actors.every((f,i)=>f===resting[i]&&f.tile))return;
        resting=idle?actors:null;
        restTick=tick;restDetail=g.detail;restCalm=g.calm;
        const cols=Math.ceil(Math.sqrt(actors.length));
        const cell=Math.min([128,192,256,320][g.detail]??192,4*Math.floor(384/cols));
        const px=cell*cols;
        for(const m of meshes)if(m)m.group.length=0;
        for(const actor of actors){
          const index=actor.skin.model;
          (meshes[index]??meshes[gill?(actor.role==="gunner"?5:6):actor.skin.fallback]).group.push(actor);
        }
        gl.viewport(0,0,px,px);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,px,px);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        let cursor=0;
        for(const [i,m] of meshes.entries()){
          if(!m?.group.length)continue;
          const zoom=[.59,.66,.68,.59,.63,.54,.63,.57,.51,.57,.51][i];
          let offset=0;
          for(const f of m.group){
            const x=cursor%cols,y=Math.floor(cursor/cols),l=f.light;
            const hurt=g.calm?0:Math.max(0,1-(g.time-f.hurt)/.17);
            const fall=f.fell==null?0:Math.min(1,Math.max(0,g.time-Math.max(f.fell,f.holdUntil??0))/campaign.effects.death);
            const held=f.holdUntil>g.time;
            const t=f.fell??(held?f.hurt:g.time);
            const sway=g.calm?0:t*(i===4?2.45:3.72)*(.89+.22*f.seed)+6.28*f.seed;
            // Write the existing 19 floats directly into the instanced VBO staging
            // array. Hit-stop freezes only the three pose parameters.
            const pose=f.freezePose??=[f.step*6.283,f.run,f.swing];
            if(!held){pose[0]=f.step*6.283;pose[1]=f.run;pose[2]=f.swing}
            const tint=f.skin.tint,j=offset;
            instances[j]=x;instances[j+1]=y;instances[j+2]=f.meshAngle??f.angle;instances[j+3]=sway;
            instances[j+4]=pose[0];instances[j+5]=pose[1];instances[j+6]=pose[2];
            instances[j+7]=fall*fall*(3-2*fall);
            instances[j+8]=tint[0];instances[j+9]=tint[1];instances[j+10]=tint[2];instances[j+11]=hurt;
            instances[j+12]=(l?.red||0)/255;instances[j+13]=(l?.green||0)/255;
            instances[j+14]=(l?.blue||0)/255;instances[j+15]=f.bank||0;
            instances[j+16]=l?.x||0;instances[j+17]=-(l?.y||0);instances[j+18]=l?.power||0;
            offset+=stride;cursor++;
            const tile=f.tile??={};
            tile.x=x*cell;tile.y=canvas.height-(y+1)*cell;tile.cell=cell;tile.zoom=zoom;
            tile.canvas=canvas;tile.mask=mask;tile.model=i;
          }
          gl.useProgram(m.shader);
          if(m.animate)m.animate(m.group,g);
          else gl.uniform1i(model,i);
          gl.uniform2f(m.grid,cols,zoom);
          gl.bindVertexArray(m.vao);gl.bindBuffer(gl.ARRAY_BUFFER,m.poses);
          gl.bufferSubData(gl.ARRAY_BUFFER,0,instances,0,offset);
          gl.drawElementsInstanced(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0,m.group.length);
        }
        pen.globalCompositeOperation="copy";pen.filter="blur(1.4px)";
        pen.drawImage(canvas,0,1536-px,px,px,0,384-px/4,px/4,px/4);
        pen.filter="none";pen.globalCompositeOperation="source-in";pen.fillStyle="#04051972";pen.fillRect(0,384-px/4,px/4,px/4);
      };
    }
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();render=null;fallback?.()});
    canvas.addEventListener("webglcontextrestored",async ()=>{
      try{render=await build()}catch(error){console.warn("Crew atlas retained",error)}
    });
    render=await build();
    return true;
  }).catch(e=>console.warn("Tidebound models unavailable, using crew atlas",e));
}

export function tideBatch(actors,g){
  for(let i=render?capacity:0;i<actors.length;i++)actors[i].tile=null;
  if(render)render(actors.length>capacity?actors.slice(0,capacity):actors,g);
}

export function drawTide(c,f,height,shadow=false){
  const {canvas,x,y,cell,zoom,mask}=f.tile;
  const size=height/zoom,top=-size*.5-height*.41;
  c.save();
  c.translate(0,height*.17);
  if(shadow){
    const l=f.light;
    c.transform(1,0,.53*(l?.x??-.48),.36*(l?.y??-.85),0,0);
    c.drawImage(mask,x/4,y/4,cell/4,cell/4,-size*.5,top,size,size);
  }else c.drawImage(canvas,x,y,cell,cell,-size*.5,top,size,size);
  c.restore();
}
