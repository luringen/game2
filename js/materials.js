import {hullPlanes} from "./map.js";
// A tileable tangent-space height field. Bake the directional light once per
// plank atlas, so the same relief works on both static decks and mobile.
let oak;
function buildOak(){
  const w=512,h=224,tile=document.createElement("canvas");
  tile.width=w;tile.height=h;
  const c=tile.getContext("2d"),im=c.createImageData(w,h);
  const height=new Float32Array(w*h),normal=new Int8Array(w*h*3);
  let seed=8127;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x*Math.PI/256,v=y+2*Math.sin(u*2+y*.04)+.8*Math.sin(5*u+y*.25);
    const knot=Math.hypot((x%256-100-38*Math.sin(Math.floor(y/56)*3))*.37,y%56-28);
    const grain=v+Math.sin(knot*.78)*Math.exp(-knot*.08)*3;
    height[y*w+x]=Math.sin(grain*1.6)+.6*Math.sin(grain*.47)+.4*rand()-3*Math.exp(-knot*.4);
  }
  for(let i=0;i<height.length;i++){
    const dx=height[i]-height[i%w?i-1:i+w-1],dy=height[i]-height[i<w?i+w*(h-1):i-w];
    const k=125/Math.hypot(dx,dy,2);
    normal.set([-dx*k,-dy*k,2*k],3*i);
    const light=normal[i*3]*.35+normal[i*3+1]*.78+normal[i*3+2]*.45;
    const bright=light>50;
    im.data.set(bright?[255,208,129,(light-50)*.71]:[34,8,24,(50-light)*.48],4*i);
  }
  c.putImageData(im,0,0);
  return tile;
}
export function relief(c,w,h,pitch){
  oak??=buildOak();
  c.save();
  c.fillStyle=c.createPattern(oak,"repeat");c.fillRect(0,0,w,h);
  for(let i=0;i<h/pitch;i++){
    const y=i*pitch,x=(i*317+43)%w;
    c.fillStyle="#130c2550";c.fillRect(0,y,w,2);
    c.fillStyle="#ffdda53b";c.fillRect(0,y+2,w,1);
    c.strokeStyle="#29132377";c.lineWidth=1;
    c.beginPath();c.moveTo(x,y+3);c.lineTo(x+29,y+6);c.lineTo(x+40,y+5);c.lineTo(x+68,y+9);c.stroke();
    for(let j=12;j<w;j+=248){
      c.fillStyle="#efb47780";c.fillRect(j,y+8,3,2);
      c.fillStyle="#251422";c.fillRect(j,y+6,3,3);
    }
  }
  c.restore();
}

// WebGL2 only shades water. No full-size readback of the game or HUD.
let sea;
function createSea(){
  const canvas=document.createElement("canvas");
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,powerPreference:"low-power"});
  if(!gl)return false;
  const program=gl.createProgram();
  function stage(type,src){
    const sh=gl.createShader(type);gl.shaderSource(sh,"#version 300 es\n"+src);gl.compileShader(sh);
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  stage(gl.VERTEX_SHADER,`out vec2 uv;
  void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}`);
  stage(gl.FRAGMENT_SHADER,`precision highp float;
  in vec2 uv;out vec4 color;
  uniform vec4 view,deck;uniform float clock,night;uniform bool harbor,lobby,flagship,enhanced;uniform vec3 cuts[${hullPlanes.length}];
  void main(){
    vec2 p=view.xy+view.zw*uv;
    vec2 q=max(deck.xy-p,p-deck.zw);
    if(flagship && !lobby){
      float coast=-10000.;
      for(int i=0;i<${hullPlanes.length};i++)coast=max(coast,dot(cuts[i].xy,p)+cuts[i].z);
      q=vec2(coast-42.,-10000.);
    }
    if(lobby && !flagship){
      float bow=clamp(1.-p.x/976.,0.,1.);
      q.y+=350.*bow*bow;
    }
    if(!harbor && max(q.x,q.y)<-8.){color=vec4(0.,.31,.43,1.);return;}
    float d=harbor ? 176.+42.*sin(p.x*.006+p.y*.009) : length(max(q,0.));
    float t=clock;
    if(flagship){
      // Cross two moving swells, then refract the finer ripples through both.
      vec2 uvSea=p*.024;
      uvSea+=1.3*sin(uvSea.yx*.64+clock*.28)+.56*cos(uvSea*1.35+uvSea.yx*.62-clock*.42);
      uvSea+=.18*sin(uvSea.yx*3.23+clock*.57);
      float a=sin(dot(uvSea,vec2(.72,.68))+t*.82);
      float b=sin(dot(uvSea,vec2(-.83,1.3))-t*.67+a);
      float ripple=sin(dot(uvSea,vec2(2.2,-1.7))+b*2.+t*1.6);
      float cap=sin(dot(uvSea,vec2(3.2,3.8))+a*2.+b+ripple-t*1.4);
      if(lobby){
        // Below the waterline the swells cast moving caustics instead of surface foam.
        float caustic=smoothstep(1.48,2.,a+b)*(.35+.25*cap+.2*ripple);
        vec3 water=mix(vec3(.002,.047,.097),vec3(.006,.21,.25),exp(-d*.006));
        color=vec4(water+vec3(.04,.31,.32)*caustic+vec3(.0,.017,.024)*(a+b+ripple),1.);
        return;
      }
      float edge=abs(d-13.-a*7.-b*8.-ripple*3.);
      float frost=(1.-smoothstep(0.,13.,edge))*(.44+.25*cap+.17*ripple);
      float sparkle=smoothstep(2.5,3.8,a+b+ripple+cap)*(.65+.35*sin(uvSea.y*11.+cap*4.));
      float beam=abs(mod(p.x-1400.+ripple*10.+167.,334.)-167.);
      vec3 deep=mix(vec3(.006,.115,.18),vec3(.008,.31,.36),exp(-d*.005));
      deep+=vec3(.009,.058,.056)*(a+b+.65*ripple+.32*cap);
      deep+=vec3(.42,.21,.045)*exp(-beam*.023-d*.009)*max(0.,cap+.5*ripple);
      if(enhanced){
        // A second moving crest curls back from the rail. Break the moon's
        // reflection into slivers along wave peaks instead of a uniform tint.
        float lace=sin(p.x*.23+p.y*.19+2.*cap+t*1.1);
        float curl=abs(d-34.-a*8.-b*5.-3.*lace);
        frost+=.28*(1.-smoothstep(0.,8.,curl))*smoothstep(-.6,.6,cap+lace);
        float moon=pow(max(0.,.48*a+.32*ripple+.2*cap),6.);
        deep+=vec3(.21,.57,.72)*moon;
        deep+=vec3(.75,.32,.07)*exp(-beam*.028-d*.012)*max(0.,cap+lace*.5);
        // Long, broken mirror streaks, with a darker trough beneath the foam.
        float facets=sin(uvSea.x*2.7+uvSea.y*5.2+lace+clock*1.35);
        float glint=smoothstep(1.46,2.,facets+cap)*smoothstep(-.4,.74,b);
        float ribbon=sin(uvSea.x*.24+uvSea.y*.17+clock*.18);
        deep=mix(deep*vec3(.54,.65,.83),deep,smoothstep(-1.,1.,ribbon));
        deep+=vec3(.38,.88,1.)*glint*(.38+.36*ribbon);
        deep*=.72+.28*smoothstep(0.,58.,d);
      }
      color=vec4((deep+vec3(.33,.9,.82)*(frost+sparkle))*(1.-night*.46),1.);
      return;
    }
    float swell=sin(p.x*.027+p.y*.014+t)+sin(p.y*.084-t*1.35+sin(p.x*.011));
    float chop=sin(p.y*.22+swell*2.+t*1.8)+sin(dot(p,vec2(.068,.31))-t*1.65);
    float crest=sin(p.y*.46+chop+swell+t);
    float foam=1.-smoothstep(2.,11.,abs(d-12.-swell*6.-chop*3.));
    vec3 cyan=vec3(.014,.42,.41),blue=vec3(.006,.085,.17);
    vec3 sea=mix(cyan,blue,smoothstep(0.,320.,d+35.*swell));
    sea+=vec3(.02,.067,.064)*(swell+.38*chop);
    float crossWave=sin(p.x*.081-p.y*.056+swell*1.4-t*.72);
    float ridge=smoothstep(1.35,2.25,swell+crossWave*.64+.28*chop);
    sea+=vec3(.14,.46,.39)*ridge*(.54+.35*crest);
    foam+=ridge*smoothstep(.22,.9,crest+crossWave*.46);
    float lamp=abs(mod(p.x-deck.x-128.+197.+chop*9.,394.)-197.);
    if(!harbor)sea+=vec3(.7,.31,.072)*exp(-lamp*.042-d*.009)*max(0.,crest+.46*chop);
    sea*=1.-.53*exp(-d*.042);
    float sun=pow(max(0.,.42*crest+.29*chop),10.);
    sea=mix(sea,sea*vec3(.43,.39,.61),night);
    sea+=foam*(.46+.18*chop)*vec3(.68,1.,1.)+sun*vec3(1.,.94,.72)*(.9-.55*night);
    color=vec4(sea,1.);
  }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){console.warn(gl.getProgramInfoLog(program));return false}
  gl.useProgram(program);
  const loc=n=>gl.getUniformLocation(program,n);
  const ship=loc("flagship"),enhanced=loc("enhanced");
  gl.uniform3fv(loc("cuts[0]"),new Float32Array(hullPlanes.flatMap(({nx,ny,x,y})=>[-nx,-ny,nx*x+ny*y])));
  const lobby=loc("lobby"),port=loc("harbor"),v=loc("view"),d=loc("deck"),t=loc("clock"),n=loc("night");
  canvas.addEventListener("webglcontextrestored",()=>{sea=undefined});
  // Keep a world-space guard band so camera motion stays at display rate
  // even when the wave simulation refreshes at a lower rate.
  const buffer=document.createElement("canvas"),paint=buffer.getContext("2d");
  let cache;
  return (ctx,x,y,w,h,time,g)=>{
    if(gl.isContextLost())return false;
    const width=[384,576,832,1152][g.detail],height=Math.max(1,Math.min(1440,Math.round(width*h/w)));
    const duration=1/[20,30,45,60][g.detail];
    const night=g.chase?1:g.weather?Math.max(0,Math.min(1,(g.weather[0]-4)/3,((g.weather[3]??40)-g.weather[0])/3))*.58:0;
    const v2=!!g.v2&&g.detail>0;
    if(cache&&cache.v2===v2&&cache.grounded===g.grounded&&cache.mode===g.mode&&cache.place===g.place&&cache.width===width&&cache.height===height&&time>=cache.time&&time-cache.time<duration&&
       x>=cache.x&&x+w<=cache.x+cache.w&&y>=cache.y&&y+h<=cache.y+cache.h){
      ctx.drawImage(buffer,cache.x,cache.y,cache.w,cache.h);return true;
    }
    x-=42;y-=42;w+=84;h+=84;
    gl.uniform1i(enhanced,v2?1:0);
    cache={v2,grounded:g.grounded,mode:g.mode,place:g.place,width,height,x,y,w,h,time};
    if(canvas.width!==width||canvas.height!==height){canvas.width=buffer.width=width;canvas.height=buffer.height=height;gl.viewport(0,0,width,height)}
    gl.uniform4f(v,x,y,w,h);gl.uniform4f(d,g.grounded?1030:g.bank,0,g.room.width-g.bank,g.room.height);
    gl.uniform1i(ship,g.grounded||(g.mode==="dm"&&g.place==="arena"&&!g.port)?1:0);
    gl.uniform1i(lobby,g.place==="hub"?1:0);gl.uniform1i(port,g.port?1:0);gl.uniform1f(t,time%4096);gl.uniform1f(n,night);
    gl.drawArrays(gl.TRIANGLES,0,3);
    paint.drawImage(canvas,0,0);ctx.drawImage(buffer,x,y,w,h);return true;
  };
}
export function ocean(c,x,y,w,h,t,g){
  if(!g||!g.detail)return false;
  sea??=createSea();
  return sea&&sea(c,x,y,w,h,t,g);
}
