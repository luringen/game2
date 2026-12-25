import {link} from "./captain-pass.js";
import {noiseTile} from "./ascended.js";

// The Ember Sentinel atlas has narrow ochre seams and a much wider painted
// falloff. Compare them on the original UVs before adding any cast lighting.
export const lavaMaterial=`
uniform vec4 grips[8];
uniform float ascend;
uniform sampler2D eddies;
vec3 kindle(vec3 lit,vec3 base,vec3 N,float rim){
  float t=storm.x;
  vec3 bounce=vec3(0.);
  for(int i=0;i<8;i+=4){
    vec3 toFire=mix(grips[i].xyz,grips[i+1].xyz,.4)-world;
    float d2=dot(toFire,toFire);
    float diffuse=max(0.,dot(N,toFire)*inversesqrt(d2+.0001));
    float pool=(1.-smoothstep(.012,.205,d2))*(.15+.85*diffuse);
    bounce+=pool*(.77+.34*grips[i].w)*vec3(.39,.115,.019)*(.38+base);
  }
  lit+=ascend*vec3(1.,.254,.012)*(.84*rim*rim+.17*rim+.052*base.r);
  if(ascend>0.){
    vec2 cell=vec2(13.*rest.x+6.*rest.y,9.*rest.z-3.1*t);
    vec2 warp=textureLod(eddies,cell/64.,0.).rg;
    float flare=textureLod(eddies,(cell*2.1+warp*3.)/64.,0.).g;
    lit+=ascend*vec3(1.38,.29,.012)*smoothstep(.42,.86,flare)*(.17+rim*rim);
  }
  float cover=smoothstep(.15,.83,handWeight)*(1.-smoothstep(.215,.284,rest.z));
  if(cover<=0.)return lit+bounce;
  float power=rest.x<0.?grips[0].w:grips[4].w;
  float slope=smoothstep(-.23,.117,-rest.z);
  float mask=textureLod(skinMap,tex,3.).g;
  float crest=base.g+.61*(base.g-mask);
  float seam=smoothstep(.265,.64,crest)*smoothstep(.18,.49,base.r-base.b);
  // Only distal phalanges, including the shorter, opposed thumb.
  float thumb=1.-smoothstep(.026,.052,length(vec3(abs(rest.x),rest.y,rest.z)-vec3(.367,-.142,-.068)));
  float tips=max(thumb,smoothstep(.085,.156,-rest.z))*smoothstep(.19,.62,base.g);
  vec2 p=vec2(16.*rest.y+11.*rest.x,15.*rest.z-1.42*t);
  vec2 n=textureLod(eddies,p/64.,0.).rg;
  float wave=textureLod(eddies,(p*1.83+1.9*n+vec2(.73*t,-t))/64.,0.).g;
  float heat=.72+.32*ascend+.32*wave+.15*sin(t*2.7+rest.z*21.+5.*n.r)+.48*power;
  vec3 magma=vec3(1.38,.282,.008)*seam*(.72+1.21*slope);
  magma+=vec3(.68,.27,.012)*seam*seam*slope;
  magma+=vec3(1.37,1.11,.31+.45*tips)*tips;
  vec3 scale=lit*mix(vec3(.71,.61,.62),vec3(.91,.83,.72),slope);
  scale+=vec3(.16,.035,.005)*rim+heat*magma;
  return mix(lit+bounce,scale,cover);
}`;

// A wrist, palm, elbow and thumb on each side, all in the same camera
// coordinates as the skinned mesh. Keep its depth test for every strip.
const vertex=`#version 300 es
uniform vec4 grips[8],history[10];
uniform vec2 wind;
uniform float time,ascend;
uniform int layer;
out vec2 uv;
out vec3 style;
const vec3 up=vec3(0.,.875,.484);
float hash(float n){return fract(sin(19.73*n+1.73)*17543.71);}
void main(){
  int side=gl_InstanceID%2,k=side*4;
  int lane=gl_InstanceID/2;
  float i=float(gl_InstanceID),seed=hash(i),t=time;
  float x=float(gl_VertexID%2)*2.-1.,u=float(gl_VertexID/2);
  vec3 palm=grips[k].xyz,wrist=grips[k+1].xyz,elbow=grips[k+2].xyz,thumb=grips[k+3].xyz;
  float power=grips[k].w;
  vec3 q;
  float alpha=1.;
  float kind=0.;
  if(layer==5){
    // Offset successive roots around the silhouette from boots to crown.
    u/=16.;
    float z=-.94+1.68*hash(i+76.);
    float a=i*2.4+t*.81+u*.44;
    float radius=.28+.13*exp(-16.*(z-.41)*(z-.41));
    float flicker=sin(seed*21.+t*5.4-6.*u);
    float depth=radius*sin(a);
    q=up*(z+u*(.31+.24*seed+.078*flicker));
    q+=vec3(cos(a)*radius+.05*u*flicker,-.484*depth,.875*depth);
    q.x+=x*(.085+.047*seed)*(1.-.75*u);
    q.xy-=wind*u*u;
    alpha=ascend*(.72+.24*flicker);
  }else if(layer==3){
    // Rising, asymmetric sails of fire. Their front and rear arcs run
    // through the existing character depth test, never a screen overlay.
    kind=3.;
    u/=52.;
    float a=6.9*u+1.79*t+i*2.39+.32*sin(u*7.+t*.88+i);
    float rad=.67+.086*sin(a*2.-t+i)+.037*x;
    float z=-.92+1.69*u+.103*x+.115*sin(2.4*a-t)+.21*seed;
    float along=sin(a)*rad;
    q=vec3(cos(a)*rad,.875*z-.484*along,.484*z+.875*along);
    // Retain a tapered width on the turn where the ribbon is nearly edge-on.
    q.x+=.057*x*cos(a);
    q.xy-=wind*(u*.81);
    alpha=ascend*(.71+.29*seed)*sin(u*3.14159);
  }else if(layer==4){
    kind=4.;
    u/=72.;
    float a=u*6.2831853;
    float r=.565+.144*x;
    q=vec3(r*cos(a),-.824-.484*r*sin(a),-.456+.875*r*sin(a));
    alpha=ascend;
  }else if(layer==1){
    kind=2.;
    float life=fract(t*(1.74+.61*seed)+hash(i+37.));
    float a=i*2.4+t*.6+life;
    q=mix(palm,wrist,seed)+vec3(cos(a),sin(a),sin(2.7*a))*(.068+life*.059);
    q+=up*(.29+seed*.11)*life;
    q.xy-=wind*life*.83;
    alpha=sin(3.14159*life)*(.55+.55*power);
    q.xy+=vec2(x,2.*u-1.)*vec2(.012,.019)*(.69+.72*seed);
  }else if(layer==2){
    kind=1.;
    int j=side*5+int(u);
    vec4 samplePoint=history[j];
    vec2 tangent=history[min(side*5+4,j+1)].xy-history[max(side*5,j-1)].xy;
    u*=.25;
    q=samplePoint.xyz;
    q.xy+=vec2(tangent.y,-tangent.x)/max(.001,length(tangent))*x*.082*(1.-u*.88);
    alpha=samplePoint.w*(1.-u);
  }else{
    u/=16.;
    // Sweep each tongue around its own section of the limb. Soft trailing
    // tips peel off in world up, even as the arm swings across the chest.
    bool cuff=lane>=4;
    vec3 axis=normalize(cuff?elbow-wrist:wrist-palm);
    vec3 across=normalize(cross(axis,thumb-wrist));
    vec3 front=cross(axis,across);
    float phase=seed*6.28+t*(3.52+1.28*seed);
    float twist=float(lane)*(cuff?2.0944:1.5708)+.51*sin(phase*.47)+u*(1.21+.53*seed);
    vec3 radial=cos(twist)*front+sin(twist)*across;
    vec3 root=cuff?mix(wrist,elbow,.14+.32*seed):mix(palm,thumb,lane==0?.95:.14);
    float reach=(cuff?.144:.197)*(.86+.37*seed+.21*sin(phase))*(1.+.42*power);
    float curl=sin(7.*u-phase+.68*sin(u*6.-t*3.));
    q=root+radial*((cuff?.076:.043)+.028*sin(3.14*u)+u*.033*curl);
    q+=reach*u*(up+.41*axis)+.041*u*sin(phase+u*5.)*across;
    q.xy-=wind*u*u*(cuff?.71:1.);
    vec2 along=(up+.41*axis).xy*reach-2.*wind*u;
    vec2 width=vec2(along.y,-along.x)/max(.05,length(along));
    q.xy+=x*width*(.039+.016*seed+.016*power)*(1.-.86*u);
    alpha=(.84+.16*sin(phase+u*3.))*(cuff?.68:1.);
  }
  gl_Position=vec4(q.xy/2.5,-q.z/4.,1.);
  uv=vec2(x,u);
  style=vec3(kind,alpha,i);
}`;

const fragment=`#version 300 es
precision highp float;
uniform float time,gain;
uniform sampler2D eddies;
in vec2 uv;
in vec3 style;
out vec4 result;
void main(){
  float x=uv.x,u=uv.y,seed=style.z,k=gain*style.y;
  if(style.x>3.5){
    float a=u*6.2831853+time*.41;
    float folds=abs(sin(4.*a));
    float lace=abs(abs(x)-.54*folds);
    float lines=exp(-19.*abs(abs(x)-.74))+.81*exp(-20.*lace);
    float knot=exp(-6.*(abs(abs(x)-.34)+folds));
    float heat=k*(.15*(1.-x*x)+lines+1.5*knot);
    result=vec4(vec3(1.38,.35,.035)*heat,heat*.31);
    return;
  }
  if(style.x>1.5&&style.x<2.5){
    vec2 p=vec2(x,u*2.-1.);
    float spark=exp(-dot(p,p)*2.8)*k*1.44;
    result=vec4(vec3(1.83,.73,.11)*spark,spark*.39);
    return;
  }
  vec2 p=vec2(1.51*x+seed*3.72,4.35*u-time*(4.8+.46*sin(seed)));
  vec2 n=texture(eddies,p/64.).rg-.5;
  n+=.48*(texture(eddies,(2.43*p+1.86*n+vec2(time*.54,-time*1.1))/64.).gr-.5);
  if(style.x>2.5){
    n+=.32*(texture(eddies,vec2(4.*x,28.*u-time*3.+seed*21.)/64.).rg-.5);
    float warp=x+.93*n.x+.26*sin(15.*u-time*4.+seed);
    float feather=1.-smoothstep(.06,1.,abs(x));
    float silk=exp(-3.9*warp*warp)*(.56+.86*n.y);
    float core=exp(-14.*abs(warp-.15))+.38*exp(-21.*abs(warp+.31+.25*n.y));
    vec3 rgb=vec3(.93,.083,.002)*silk+vec3(1.57,.57,.035)*core*(1.+n.x);
    result=vec4(rgb, .24*silk)*k*feather;
    return;
  }
  float d=abs(x+n.x*(.47+.38*u));
  float taper=1.-smoothstep(.58,1.,u+.24*n.y);
  float soft=(1.-smoothstep(.12,1.,abs(x)))*smoothstep(0.,.19,u)*taper;
  float body=1.-smoothstep(.12,.79,d+.16*u-.44*n.y);
  float heart=exp(-6.*d)*(.82+.55*n.y)*(1.-u);
  if(style.x>.5){
    soft=(1.-smoothstep(.12,.97,abs(x)));
    heart*=.54;
  }
  vec3 fire=vec3(.34,.028,.001)+body*vec3(.95,.205,.005)+heart*vec3(1.54,1.10,.19);
  float energy=k*soft*(.47+.75*body);
  result=vec4(fire*energy,energy*.39);
}`;

// Extract the same transform as the vertex shader, including torso twists,
// fingers and the final foot-plane correction. Reuse the output every frame.
export function handSockets(anchors){
  const names=Object.keys(anchors),out=new Float32Array(32);
  const sockets=["Right","Left"].flatMap(side=>
    ["HandMiddle1","Hand","ForeArm","HandThumb3"].map(name=>{
      const key=side+name;
      return [16*names.indexOf(key),...anchors[key]];
    }));
  return ({pose:m,rightHeat,leftHeat},angle)=>{
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let i=0;i<8;i++){
      const [j,x,y,z]=sockets[i];
      const X=m[j]*x+m[j+4]*y+m[j+8]*z+m[j+12];
      const Y=m[j+1]*x+m[j+5]*y+m[j+9]*z+m[j+13];
      const Z=m[j+2]*x+m[j+6]*y+m[j+10]*z+m[j+14];
      const f=c*X+s*Y;
      out[4*i]=s*X-c*Y;
      out[4*i+1]=.875*Z+.484*f;
      out[4*i+2]=.484*Z-.875*f;
      out[4*i+3]=i<4?rightHeat:leftHeat;
    }
    return out;
  };
}

// A five-point trail per hand, sampled by elapsed time. The newest point
// always stays on the hand. Don't bridge a respawn or a skipped render.
export function trackHands(track,points,t,actor){
  const x=actor.x||0,y=actor.y||0;
  const dt=t-track.at;
  const reset=!(dt>=0&&dt<.11)||actor.respawn>0||actor.fallen||Math.hypot(x-track.x,y-track.y)>90;
  const path=track.path;
  const advance=reset||t-track.sample>=.018;
  for(let i=0;i<2;i++){
    const j=i*20,k=i*16;
    if(advance)path.copyWithin(j+4,j,j+16);
    path.set(points.subarray(k,k+4),j);
    if(reset)for(let l=j+4;l<j+20;l+=4)path.copyWithin(l,j,j+4);
    else for(let l=j+4;l<j+20;l+=4){
      path[l+3]=Math.max(0,path[l+3]-dt*6.8);
      // Bound the tongue length on large casting poses and sharp turns.
      const distance=Math.hypot(path[l]-path[j],path[l+1]-path[j+1],path[l+2]-path[j+2]);
      if(distance>.36)path[l+3]*=Math.max(0,1-(distance-.36)*4.);
    }
  }
  if(advance)track.sample=t;
  track.at=t;track.x=x;track.y=y;
}

export function fireGauntlets(gl,body,anchors){
  const program=link(gl,vertex,fragment),tile=noiseTile(gl);
  const project=handSockets(anchors),trails=new WeakMap();
  const names=Object.keys(anchors);
  const [grips,history,time,gain,wind,layer]=["grips[0]","history[0]","time","gain","wind","layer"].map(k=>gl.getUniformLocation(program,k));
  const contact=gl.getUniformLocation(body,"grips[0]");
  const casting=gl.getUniformLocation(body,"ascend"),vortex=gl.getUniformLocation(program,"ascend");
  gl.useProgram(body);
  gl.uniform4fv(gl.getUniformLocation(body,"gloveBones"),
    ["LeftForeArm","LeftHandThumb3","RightForeArm","RightHandThumb3"].map(n=>names.indexOf(n)));
  gl.uniform1i(gl.getUniformLocation(body,"eddies"),3);
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program,"eddies"),3);
  gl.useProgram(body);
  const resolve=new Float32Array(8);
  let quiet=false,streak=false,ascend=0;
  return {resolve,
    prepare(f,motion,a,t,calm){
      const hands=project(motion,a);
      let track=trails.get(f);
      if(!track){
        track={path:new Float32Array(40)};
        trails.set(f,track);
      }
      trackHands(track,hands,t,f);
      const clock=calm?0:t;
      const strength=1-Math.min(1,(f.fallPhase||0)*4);
      quiet=!!calm;
      streak=!quiet&&track.path.some((v,i)=>i%4===3&&v>.03);
      for(let i=0;i<2;i++){
        const j=i*16,k=4*i;
        for(let l=0;l<3;l++)resolve[k+l]=.72*hands[j+l]+.28*hands[j+4+l];
        resolve[k+3]=i?clock:strength;
      }
      gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tile);
      ascend=Math.max(0,Math.min(1,(9-motion.inferno)*8,motion.inferno*4))*strength;
      gl.uniform1f(casting,ascend);
      gl.uniform4fv(contact,hands);
      gl.useProgram(program);
      gl.uniform1f(vortex,ascend);
      gl.uniform4fv(grips,hands);
      if(streak)gl.uniform4fv(history,track.path);
      gl.uniform1f(time,clock);
      gl.uniform1f(gain,(quiet?.38:.86)*strength*(.94+.08*Math.sin(2.35*clock)+.37*motion.power));
      gl.uniform2f(wind,.171*(f.trailX||0),-.117*(f.trailY||0));
      gl.useProgram(body);
    },
    draw(){
      gl.useProgram(program);gl.bindVertexArray(null);
      gl.depthMask(false);gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      if(ascend>0){
        gl.uniform1i(layer,4);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,146);
        gl.uniform1i(layer,5);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,34,quiet?12:38);
        gl.uniform1i(layer,3);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,106,quiet?2:4);
      }
      gl.uniform1i(layer,0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,34,14);
      if(!quiet){
        if(streak){
          gl.uniform1i(layer,2);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,10,2);
        }
        gl.uniform1i(layer,1);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,12);
      }
      gl.disable(gl.BLEND);gl.depthMask(true);gl.activeTexture(gl.TEXTURE0);
      gl.useProgram(body);
    }
  };
}
