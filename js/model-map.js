import {ModelRenderer,coverOutline} from "./model-mesh.js";
import {panRaster} from "./world-raster.js";
import {loadWatch} from "./tidebound.js";
import {inside,CampaignField} from "./harbor-collision.js";
import {zoneEditor,localEditorLink,editorEntry} from "./model-zones.js";

function path(points,shape=new Path2D()){
  shape.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)shape.lineTo(...points[i]);
  shape.closePath();
  return shape;
}

// Both effect passes also update animation state. Track the paint operations
// on this private surface so an empty pass costs no full-screen composites.
function effectSurface(){
  const c=document.createElement("canvas").getContext("2d");
  for(const name of ["drawImage","fill","fillRect","fillText","stroke","strokeRect","strokeText","putImageData"]){
    const paint=c[name];
    c[name]=function(...args){
      c.painted=true;
      return paint.apply(c,args);
    };
  }
  return c;
}

export function elevation(planes,x,y){
  for(const [ring,a,b,c] of planes)if(inside(x,y,ring))return a*x+b*y+c;
  return 0;
}

export function arenaWalkFactor(model,x,y){
  const {entries,stepSpeed}=model.arena;
  const planes=model.planes;
  return inside(x,y,planes[entries.north][0])||inside(x,y,planes[entries.south][0])?stepSpeed:1;
}

// Invert the same sloped surfaces used for movement and rendering.
export function unproject(planes,x,screenY){
  for(const [poly,a,b,c] of planes){
    const y=(screenY+a*x+c)/(1-b);
    if(inside(x,y,poly)&&Math.abs(y-elevation(planes,x,y)-screenY)<.01)return y;
  }
  return screenY;
}

const names={upper:"Upper height",lower:"Lower drop",width:"Stair width",run:"Stair run",wall:"Wall height",scale:"Map scale"};
const percent=new Set(["width","run","scale"]);
function panel(g,scene){
  const root=document.createElement("details");
  root.id="terrain-tools";
  root.innerHTML='<summary>Model Map <kbd>F6</kbd></summary><section><header>Terrain <output class="elevation"></output></header></section>';
  const content=root.querySelector("section");
  const sliders={},values={},status=root.querySelector("output");
  const test=document.createElement("label");
  test.innerHTML='<input type="checkbox" name="monsters">Test monsters';
  let timer=0,dirty=false;
  function refresh(cfg){
    if(dirty)return;
    test.firstChild.checked=cfg.monsters;
    for(const [k,input] of Object.entries(sliders)){
      input.value=cfg[k];values[k].value=cfg[k]+(percent.has(k)?"%":"");
    }
  }
  function apply(){
    dirty=false;
    const values=Object.fromEntries(Object.entries(sliders).map(([k,input])=>[k,input.valueAsNumber]));
    values.monsters=test.firstChild.checked;
    g.net.send({t:"model_terrain",values});
  }
  const m=g.layout[7].model;
  if(g.layout[7].editable){
    for(const [key,label] of Object.entries(names)){
      const [,min,max,step]=m.controls[key],line=document.createElement("label");
      line.innerHTML=label+'<input type="range"><output></output>';
      const input=sliders[key]=line.querySelector("input");
      Object.assign(input,{min,max,step,name:key});
      values[key]=line.querySelector("output");
      input.oninput=()=>{
        values[key].value=input.value+(percent.has(key)?"%":"");
        if(!dirty){dirty=true;timer=setTimeout(apply,115)}
      };
      content.append(line);
    }
    refresh(m.settings);
    const reset=document.createElement("button");
    reset.textContent="Reset terrain";reset.type="button";
    reset.onclick=()=>{
      clearTimeout(timer);dirty=false;
      refresh({monsters:true,...Object.fromEntries(Object.entries(m.controls).map(([k,[v]])=>[k,v]))});
      timer=setTimeout(apply,120);
    };
    test.firstChild.onchange=()=>{
      clearTimeout(timer);dirty=true;
      timer=setTimeout(apply,100);
    };
    content.append(reset,test);
  }
  const paint=document.createElement("label");
  paint.innerHTML='<input type="checkbox" name="materials" checked>2K materials';
  paint.firstChild.onchange=e=>{
    scene.renderer.textured=e.target.checked;
    scene.renderer.last=scene.chart=null;
  };
  scene.renderer.onLoad=()=>{
    scene.chart=null;
    paint.firstChild.disabled=!scene.renderer.loaded;
    if(!scene.renderer.loaded){
      paint.firstChild.checked=false;
      paint.lastChild.textContent="2K materials unavailable";
    }
  };
  content.append(paint);
  for(const [key,label] of [["collisions","Collision surfaces"],["heights","Height levels"],["walk","Navigable areas"],["overview","Full model"]]){
    const line=document.createElement("label");
    line.innerHTML='<input type="checkbox" name="'+key+'">'+label;
    line.firstChild.onchange=e=>{scene[key]=e.target.checked;scene.chart=null};
    content.append(line);
  }
  const editorLink=localEditorLink(location);
  if(g.layout[7].editable&&g.layout[7].zoneState){
    scene.editor=zoneEditor(scene,root,content);
    if(editorEntry(location))root.open=true;
  }else if(editorLink){
    const launch=document.createElement("div");
    launch.className="zone-tools";
    launch.innerHTML=`<header>Walkability <span>Shared world</span></header>
      <a target="_blank" rel="noopener noreferrer">Open local editor ↗</a>
      <p>Edit a separate map as a guest in a new tab.</p>`;
    launch.querySelector("a").href=editorLink;
    content.prepend(launch);
  }
  root.addEventListener("toggle",()=>{if(!root.open)g.canvas.focus({preventScroll:true})});
  for(const type of ["pointerdown","click","mousedown","wheel"])root.addEventListener(type,e=>e.stopPropagation());
  root.addEventListener("keydown",e=>{
    if(e.code==="Escape"){root.open=false;g.canvas.focus();e.stopPropagation()}
    if(e.code.startsWith("Arrow"))e.stopPropagation();
  });
  document.body.append(root);
  return {root,status,refresh,dispose(){clearTimeout(timer);root.remove()}};
}

export class ModelMap {
  constructor(game){
    this.g=game;this.renderer=new ModelRenderer();
    this.panel=panel(game,this);
    this.fx=effectSurface();
    this.fx.terrainLight=()=>{
      const f=this.fx,l=this.light??=document.createElement("canvas").getContext("2d");
      if(!this.lit){
        if(f.canvas.width!==l.canvas.width||f.canvas.height!==l.canvas.height){
          l.canvas.width=f.canvas.width;l.canvas.height=f.canvas.height;
        }else{
          l.resetTransform();l.clearRect(0,0,l.canvas.width,l.canvas.height);
        }
        this.lit=true;
      }
      l.setTransform(f.getTransform());l.globalAlpha=f.globalAlpha;
      return l;
    };
  }
  install(layout){
    this.layout=layout;
    this.actorMasks=new WeakMap();
    const world=layout[7];
    this.planes=world.model.planes;
    if(world.model.settings.monsters)loadWatch();
    this.footprints=null;
    this.panel.refresh(world.model.settings);
    this.editor?.update();
    this.renderer.upload(layout);
    this.chart=null;this.camZ=null;this.grid=null;
    this.regions=this.planes.map(([points,a,b,c])=>{
      const projected=points.map(([x,y])=>[x,y-a*x-b*y-c]);
      const xx=points.map(p=>p[0]),yy=[...points,...projected].map(p=>p[1]);
      return {points,projected,a,b,c,clip:path(projected),
        l:Math.min(...xx),r:Math.max(...xx),t:Math.min(...yy),d:Math.max(...yy)};
    });
    this.pad=Math.ceil(Math.max(...this.regions.map(r=>r.a||r.b?0:Math.abs(r.c))))+4;
  }
  updateZones(msg){
    const g=this.g,world=this.layout[7];
    if(!msg.error){
      world.collision[0]=msg.collision;
      world.model.floors=msg.floors;
      world.zoneState=msg.state;
      g.portCollision[0]=g.islandCollision=g.gateCollision=new CampaignField(msg.collision);
      this.footprints=this.grid=this.chart=null;
    }else this.panel.refresh(world.model.settings);
    this.editor?.update(msg.error||(msg.saved?"Saved for future games":null));
  }
  dispose(){
    this.editor?.dispose();
    this.panel.dispose();this.renderer.dispose();
    this.fx.canvas.width=this.fx.canvas.height=1;
    if(this.light)this.light.canvas.width=this.light.canvas.height=1;
  }
  toggle(){
    this.panel.root.open=!this.panel.root.open;
    this.g.canvas.focus({preventScroll:true});
  }
  height(x,y){return elevation(this.planes,x,y)}
  projectActor(c,f){
    const {x,y}=f.leap??f;
    const size=this.layout[2],painted=this.renderer.textured&&this.renderer.loaded;
    const walls=this.renderer.obstacles;
    let entry=this.actorMasks.get(f);
    if(entry&&entry.x===x&&entry.y===y&&entry.walls===walls&&entry.painted===painted){
      for(const mask of entry.masks)c.clip(mask,"evenodd");
      c.translate(0,-entry.z);
      return;
    }
    // Stationary guards otherwise rebuild identical partial outlines at
    // display rate. Reuse storage while moving, never round depth or feet.
    const z=this.height(x,y),foot=y-z;
    if(!entry)this.actorMasks.set(f,entry={masks:[]});
    entry.x=x;entry.y=y;entry.z=z;entry.walls=walls;entry.painted=painted;
    entry.masks.length=0;
    for(const wall of walls){
      if(y>=wall.front||wall.left>x+210||wall.right<x-210||
        wall.top>foot+150||wall.bottom<foot-230||(painted?wall.grey:wall.painted))continue;
      // Intersect inverse masks one at a time so overlapping piers cannot
      // punch holes in the wall. Only a partial side view needs a new path.
      let mask=y<=wall.rear&&wall.mask;
      if(!mask){
        mask=new Path2D();
        mask.rect(-size,-size,size*3,size*3);
        path(coverOutline(wall,y),mask);
        if(y<=wall.rear)wall.mask=mask;
      }
      entry.masks.push(mask);
      c.clip(mask,"evenodd");
    }
    c.translate(0,-z);
  }
  walkFactor(x,y){return arenaWalkFactor(this.layout[7].model,x,y)}
  aim(x,y){return unproject(this.planes,x,y)}
  follow(view){
    if(this.editor?.view)return this.editor.view;
    const p=this.g.player,t=this.g.time,z=this.height(p.x,p.y);
    // Time-based, even if input asks for the view repeatedly within one tick.
    if(this.camZ==null||this.life!==p.life)this.camZ=z;
    else this.camZ+=(z-this.camZ)*(1-Math.exp(-Math.max(0,t-this.camTime)*18));
    this.life=p.life;this.camTime=t;
    return {...view,camY:view.camY-this.camZ};
  }
  terrain(c,x,y,right,bottom){
    const w=right-x,h=bottom-y;
    this.frame={x,y,w,h};
    const panel=this.panel;
    const hide=this.layout[7].island!=="model"||!!(this.g.loading||this.g.victory||this.g.menuOpen);
    if(panel.root.hidden!==hide)panel.root.hidden=hide;
    if(panel.root.open){
      const p=this.g.player;
      const z="Z "+Math.round(this.height(p.x,p.y));
      if(panel.status.value!==z)panel.status.value=z;
    }
    this.drawMonsters=null;
    this.visible=this.regions.filter(r=>(r.a||r.b||r.c)&&r.l<right&&r.r>x&&r.t<bottom&&r.d>y);
    const dpr=this.g.detail>0?1:.8;
    this.renderer.calm=this.g.calm;
    const p=this.g.port;
    // The animated chest is drawn with the actors. Only its reflected
    // light changes the cached arena floor.
    const claim=p.hunt!=null?0:p.taken?1:-1;
    if(this.renderer.claim!==claim){
      this.renderer.claim=claim;
      this.chart=this.renderer.last=null;
    }
    const [u,v,s,t,W,H]=this.raster=panRaster(this.raster,x,y,w,h,
      Math.round(c.canvas.width*dpr),Math.round(c.canvas.height*dpr));
    const {impacts,gl}=this.renderer,b=this.g.blood;
    const marks=impacts&&b?.level?b.marks.n:0;
    const spray=impacts&&b?.level&&b.drops.n;
    // Spray modifies the colour buffer again after actors are drawn.
    // Ground stains can share the terrain clock, but never blend twice.
    if(spray)this.renderer.last=null;
    const previous=this.renderer.last;
    const layer=this.renderer.render(W,H,u,v,s,t,marks);
    if((marks||spray)&&previous!==this.renderer.last){
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      impacts.ground(b,this.g,{x:u,y:v,w:s,h:t,model:true,bias:3,floor:(a,b)=>this.height(a,b)});
      if(spray)this.renderer.last=null;
    }
    c.drawImage(layer,u,v,s,t);
  }
  // Existing effects are issued in XY. Project the transparent effect pass
  // piecewise onto each visible plane. Rigs are drawn separately, unwarped.
  start(c){
    if(!this.visible.length)return c;
    this.base=c;this.lit=false;
    const f=this.fx,mat=c.getTransform(),pad=Math.ceil(this.pad*mat.d);
    const w=c.canvas.width,h=c.canvas.height+2*pad;
    if(f.canvas.width!==w||f.canvas.height!==h){f.canvas.width=w;f.canvas.height=h}
    if(f.painted){
      f.resetTransform();f.clearRect(0,0,w,h);
      f.painted=false;
    }
    f.setTransform(mat.a,0,0,mat.d,mat.e,mat.f+pad);
    this.padding=pad/mat.d;
    return f;
  }
  floorLayer(c,marks){
    // Footsteps are the first effects drawn. Paint small prints directly
    // when their full rotated bounds clear both sides of every projection.
    if(c!==this.fx||!marks.length)return c;
    for(const m of marks){
      if(m.type!=="print")return c;
      for(const r of this.visible){
        if(m.x+30>=r.l&&m.x-30<=r.r&&m.y+30>=r.t&&m.y-30<=r.d)return c;
      }
    }
    return this.base;
  }
  finish(f){
    if(f!==this.fx)return f;
    const c=this.base,{x,y,w,h}=this.frame;
    if(!f.painted&&!this.lit)return c;
    const draw=()=>{
      if(f.painted)c.drawImage(f.canvas,x,y-this.padding,w,h+2*this.padding);
      if(this.lit){
        c.globalCompositeOperation="lighter";
        c.drawImage(this.light.canvas,x,y-this.padding,w,h+2*this.padding);
        c.globalCompositeOperation="source-over";
      }
    };
    c.save();
    // Subtract source surfaces and projected surfaces independently. Do
    // not project a ground marker twice where a terrace overlaps itself.
    for(const r of this.visible){
      for(const points of [r.points,r.projected]){
        const cut=path(points);cut.rect(x-1,y-1,w+2,h+2);c.clip(cut,"evenodd");
      }
    }
    draw();c.restore();
    for(const r of this.visible){
      c.save();c.clip(r.clip,"evenodd");c.transform(1,-r.a,0,1-r.b,0,-r.c);
      draw();c.restore();
    }
    return c;
  }
  front(ctx){
    const blood=this.g.blood;
    if(blood?.frame&&this.renderer.impacts){
      this.renderer.gl.clearColor(0,0,0,0);
      this.renderer.impacts.front(blood,ctx);
    }
  }
  debug(c){
    if(!(this.heights||this.walk||this.collisions))return;
    c.save();
    if(this.walk){
      if(!this.grid){
        const dots=this.grid=new Path2D(),size=this.layout[2],nav=this.g.portCollision[0];
        for(let x=0;x<size;x+=42)for(let y=0;y<size;y+=42){
          if(nav.walk(x,y))dots.rect(x-7,y-this.height(x,y)-7,14,14);
        }
      }
      c.fillStyle="#1267519c";c.fill(this.grid);
    }
    if(this.heights){
      for(const r of this.regions){
        c.fillStyle=r.a||r.b?"#d0953188":r.c>0?"#1a8b7b77":"#3f488177";
        c.fill(r.clip,"evenodd");
        if(r.a||r.b)continue;
        c.fillStyle="#171b20";c.font="bold 44px sans-serif";c.textAlign="center";
        c.fillText("Z "+Math.round(r.c),(r.l+r.r)/2,(r.t+r.d-r.c)/2);
      }
    }
    if(this.collisions){
      const data=this.g.portCollision[0].data;
      // Only real movement blockers are red, never the projected artwork.
      c.strokeStyle="#fb4263";c.lineWidth=3;c.fillStyle="#c0184880";
      this.footprints??=data.solids.map((solid,i)=>{
        const z=this.layout[7].model.floors[i];
        return path(Array.from({length:(solid.length-1)/2},(_,j)=>
          [solid[j*2+1],solid[j*2+2]-(Array.isArray(z)?z[j]:z)]));
      });
      for(const p of this.footprints){c.fill(p);c.stroke(p)}
      c.stroke(path(data.boundary.map(([x,y])=>{
        const r=this.regions.find(r=>r.points.some(([u,v])=>Math.abs(u-x)+Math.abs(v-y)<.02));
        return [x,y-(r?r.a*x+r.b*y+r.c:0)];
      })));
    }
    c.restore();
    if(!this.overview)this.editor?.preview(c);
  }
  overviewBounds(){
    const size=this.layout[2],{upper,lower,run,scale}=this.layout[7].model.settings;
    // Same projection for the preloaded FFA chart and the live terrain render.
    const width=scale/100*(6560+Math.max(0,upper-240,lower-240+(run-100)*2.65)*2);
    const height=width*1510/1536/.91;
    return {width,height,left:(size-width)/2,top:(size-height)/2};
  }
  overviewImage(){
    if(!this.chart){
      const canvas=this.chart=document.createElement("canvas");
      canvas.width=1536;canvas.height=1510;
      const c=canvas.getContext("2d");
      this.overviewFrame=this.overviewBounds();
      const {width:frameWidth,height:h,left:x,top:y}=this.overviewFrame;
      c.drawImage(this.renderer.render(canvas.width,canvas.height,x,y,frameWidth,h),0,0);
      c.scale(canvas.width/frameWidth,canvas.height/h);c.translate(-x,-y);
      this.debug(c);
    }
    return this.chart;
  }
  showOverview(c){
    const img=this.overviewImage(),g=this.g;
    const h=Math.min(g.cssH,g.cssW*img.height/img.width),w=h*img.width/img.height;
    c.save();c.fillStyle="#191919";c.fillRect(0,0,g.cssW,g.cssH);
    c.drawImage(img,(g.cssW-w)/2,(g.cssH-h)/2,w,h);
    const frame=this.overviewFrame;
    frame.w=w;frame.h=h;
    c.translate((g.cssW-w)/2,(g.cssH-h)/2);c.scale(w/frame.width,h/frame.height);
    c.translate(-frame.left,-frame.top);this.editor?.preview(c);c.restore();
  }
}
