import {noDye} from "./legendary.js";
import {linkAsync} from "./captain-pass.js";

// Local axes: muzzle forward, chin down, near cheek towards the camera.
// A single static mesh, two hinges and painted bands along each swept horn.
export function drakeMesh(){
  const data=[];
  const oxide=[.19,.028,.021],coal=[.038,.012,.028],scale=[.68,.105,.038],
    ember=[1.11,.24,.048],brass=[1.26,.59,.14],ivory=[1.9,1.53,.81],
    fire=[3.4,1.74,.19],ruby=[1.26,.042,.006];
  const sub=(a,b)=>a.map((x,j)=>x-b[j]);
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const norm=a=>a.map(x=>x/(Math.hypot(...a)||1));
  let jaw=0;
  function tri(a,b,c,col){
    const n=norm(cross(sub(b,a),sub(c,a)));
    for(const v of [a,b,c])data.push(...v,...n,...col,jaw);
  }
  // Loft a series of elliptical ribs. The local orthogonal basis also
  // lets us sweep vertical fangs and hooked antlers with the same tool.
  function loft(n,rows,axis=[0,0,1]){
    let prior;
    for(let i=0;i<rows.length;i++){
      const [x,y,z,w,h,color]=rows[i],ring=[];
      const dir=norm(sub(rows[Math.min(i+1,rows.length-1)].slice(0,3),rows[Math.max(i-1,0)]));
      const b=norm(cross(axis,dir)),d=cross(dir,b);
      for(let j=0;j<n;j++){
        const a=2*Math.PI*j/n;
        ring.push([x,y,z].map((p,k)=>p+b[k]*w*Math.cos(a)+d[k]*h*Math.sin(a)));
      }
      if(prior)for(let j=0;j<n;j++){
        const k=(j+1)%n;
        if(w)tri(prior[j],ring[j],ring[k],color);
        if(rows[i-1][3])tri(prior[j],ring[k],prior[k],color);
      }
      prior=ring;
    }
  }
  // Skull, bridge, upper muzzle and enamelled ridge.
  loft(12,[[-48,-17,0,0,0],[-36,-16,0,18,21,oxide],[-16,-16,0,22,25,scale],
    [-1,-13,0,14,20,ember],[15,-11,0,9,15,scale],[30,-14,0,12,16,ember],
    [37,-13,0,9,12,scale],[40,-12,0,0,0,oxide]]);
  loft(7,[[-39,-38,0,0,0],[-18,-38,0,6,8,brass],[3,-24,0,3,7,ember],[25,-22,0,0,0,brass]]);
  for(let j=0;j<4;j++){
    const x=-9-10*j,y=-29-2*j;
    loft(6,[[x,y+5,0,0,0],[x-3,y,0,8,8,oxide],[x-6,y-5,0,6,6,brass],
      [x-10,y-12,0,4,4,ember],[x-18,y-18-j*1.5,0,0,0,brass]]);
  }
  for(const s of [-1,1]){
    // Horns and a fan of overlapping cheek scales.
    loft(10,[[-18,-28,s*13,0,0],[-24,-32,s*18,10,9,oxide],[-29,-36,s*22,9,9,brass],
      [-35,-39,s*25,8,8,oxide],[-39,-41,s*27,7,7,brass],[-54,-45,s*31,5,5,ivory],
      [-68,-53,s*34,3,3,brass],[-78,-68,s*35,0,0,ivory]]);
    for(let j=0;j<4;j++){
      const y=-22+j*9;
      loft(7,[[-11,y,s*19,0,0],[-20,y-1,s*22,9,7,oxide],[-27,y,s*24,8,6,brass],
        [-35,y,s*22,7,5,ember],[-49,y+j-4,s*20,5,4,scale],
        [-69+j*3,y-17+j*7,s*16,0,0,j===1?brass:ember]]);
    }
    // Eye socket, incandescent iris, slit pupil, brow and nostril.
    for(const [z,h,col] of [[22,6,coal],[24,3.8,fire]]){
      loft(8,[[-22,-24,s*z,0,0],[-11,-20,s*z,h,2,col],[-4,-18,s*(z-1),h*.67,2,col],[2,-17,s*(z-4),0,0,col]]);
    }
    loft(6,[[-8,-22,s*26,0,0],[-8,-19,s*26,1,1,coal],[-8,-16,s*26,0,0,coal]]);
    loft(7,[[-34,-35,s*23,0,0],[-21,-29,s*25,5,5,brass],[-7,-23,s*23,3,4,ember],[4,-17,s*20,0,0,brass]]);
    loft(8,[[22,-16,15*s,0,0],[29,-17,s*16,3,2,coal],[34,-16,s*15,0,0,coal]]);
    loft(6,[[23,-20,9*s,0,0],[26,-24,9*s,4,3,brass],[23,-34,11*s,0,0,ivory]]);
    loft(6,[[-14,-3,s*21,0,0],[-6,-4,s*21,3,3,oxide],[19,-4,s*16,2,2,brass],[37,-6,10*s,0,0,brass]]);
    for(let j=0;j<6;j++){
      const x=-2+6.6*j,z=s*(17-j*.95);
      loft(6,[[x,-7,z,0,0],[x,-4,z,3.4,2.4,brass],[x-1,0,z,2.6,1.8,ivory],
        [x-3,j===4?12:5-j%2, z,0,0,ivory]]);
    }
  }
  jaw=1;
  loft(10,[[-28,1,0,0,0],[-21,4,0,9,19,oxide],[0,7,0,7,18,scale],[23,7,0,6,13,ember],[34,5,0,0,0,brass]]);
  loft(8,[[-20,-1,0,0,0],[-4,-1,0,3,16,ruby],[18,1,0,2,11,fire],[28,2,0,0,0,ember]]);
  for(const s of [-1,1]){
    loft(6,[[-25,12,s*15,0,0],[0,10,s*16,3,3,brass],[24,9,s*10,0,0,brass]]);
    for(let j=0;j<5;j++){
      const x=1+6*j,z=s*(16-j);
      loft(6,[[x,7,z,0,0],[x,3,z,3.1,2.5,brass],[x-2,j===4?-7:-3,z,0,0,ivory]]);
    }
  }
  return new Float32Array(data);
}

export async function makeDrake(gl,header){
  const program=await linkAsync(gl,header+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 color;
layout(location=3) in float jaw;
out vec3 paint,N,space;
void main(){
  float age=anim.x,t=anim.y;
  float arrive=smoothstep(.0,.11,age),depart=smoothstep(.46,.69,age);
  vec3 p=position,n=normal;
  float open=jaw*(.08+.54*arrive*(1.-depart)+.048*sin(29.*t));
  p.xy=turn(open)*(p.xy+vec2(15.,0.))-vec2(15.,0.);
  n.xy=turn(open)*n.xy;
  float tilt=-.20+.14*arrive+.036*sin(t*16.);
  p.xy=turn(tilt)*p.xy;n.xy=turn(tilt)*n.xy;
  p.yz=turn(.21)*p.yz;n.yz=turn(.21)*n.yz;
  p.xz=turn(-.21)*p.xz;n.xz=turn(-.21)*n.xz;
  space=p;paint=color;N=n;
  p*=.92+.32*arrive-.24*depart;
  p.x+=39.+42.*arrive-12.*depart;
  p.y=(p.y-5.+4.*sin(12.*t))*params.y;
  p.z+=135.;
  gl_Position=project(p);
}`,header+`
in vec3 paint,N,space;
out vec4 result;
void main(){
  vec3 normal=normalize(N);
  if(normal.z<0.)normal=-normal;
  float lit=dot(normal,normalize(vec3(.39,-.91,.54)));
  float bands=.47+.21*smoothstep(-.4,.15,lit)+.29*smoothstep(.46,.6,lit);
  float reflection=pow(sat(dot(normal,normalize(vec3(.45,-.66,.64)))),10.);
  float heat=bell(space.y/15.)*smoothstep(-15.,34.,space.x);
  float grain=sin(space.x*.54+space.z*.31+1.4*sin(space.y*.31))*.058;
  float alpha=smoothstep(.0,.08,anim.x)*(1.-smoothstep(.48,.69,anim.x));
  vec3 c=paint*(bands+grain+reflection*.45);
  if(paint.r>2.)c=paint;
  else if(paint.r>.12){
    c+=vec3(.98,.27,.025)*heat+vec3(.6,.22,.036)*pow(1.-normal.z,3.);
    c+=vec3(.82,.61,.32)*reflection;
    c*=.64+.36*smoothstep(.02,.36,normal.z);
  }
  result=vec4(enchantedLight(c)*.25*alpha,alpha);
}`);
  const data=drakeMesh();
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(let j=0;j<4;j++){
    gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,j===3?1:3,gl.FLOAT,false,40,j*12);
  }
  const loc=n=>gl.getUniformLocation(program,n);
  const dye=loc("dye"),frame=loc("frame"),anim=loc("anim"),params=loc("params");
  return ({age,sign,look},box,calm)=>{
    gl.useProgram(program);gl.bindVertexArray(vao);
    gl.uniform4fv(dye,look?.dye??noDye);
    gl.uniform4f(frame,box.x,box.y,box.width,box.height);
    gl.uniform4f(anim,age,calm?0:age,0,0);gl.uniform4f(params,0,sign,0,0);
    gl.depthMask(true);
    gl.drawArrays(gl.TRIANGLES,0,data.length/10);
  };
}
