import {DM_X,DM_W,DM_H,DM_CENTER,DM_PLATFORMS,DM_LANDING,DM_TIMBER,DM_HOOK_WALLS,DM_BASTIONS} from "./map.js";

// One repeat is twelve courses of masonry, in world units. Shared with WebGL.
export const STONE_PERIOD=384;
const [cx,cy]=DM_CENTER;
const {width,height,gap,stairs}=DM_LANDING;
const sides=[-1,1];
const lamps=DM_TIMBER.map(b=>[b.y+b.h/2,DM_H-b.x-b.w/2]);
const braziers=DM_PLATFORMS.flatMap(p=>sides.map(s=>[p.cx+s*119,p.cy+Math.sign(cy-p.cy)*87]));
const guardians=sides.flatMap(s=>[
  [cx+s*925,cy+207,300,571,-s],
  [cx+s*483,cy-372,136,291,-s]
]);

// All paths, soft shadows and the directional window light are baked once.
// The floor is never rotated into the ship's transverse coordinate system.
function pool(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,"transparent");
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function shade(c,blur,x=0,y=0,color="#01040cee"){
  c.shadowBlur=blur;c.shadowOffsetX=x;c.shadowOffsetY=y;c.shadowColor=blur?color:"transparent";
}
function paving(c,art,hullPath){
  const tile=c.createPattern(art.paving,"repeat"),k=STONE_PERIOD/art.paving.width;
  tile.setTransform(new DOMMatrix().translate(DM_X,0).scale(k));
  c.fillStyle=tile;c.fillRect(DM_X,0,DM_W,DM_H);
  c.fillStyle="#090c160d";c.fillRect(DM_X,0,DM_W,DM_H);
  for(const s of sides){
    pool(c,cx+720*s,cy,515,760,"#1d233030");
    for(const d of sides)pool(c,cx+970*s,cy+d*730,620,740,"#050b197d");
  }
  c.save();
  c.lineJoin="round";
  for(const [w,color] of [[204,"#0204161a"],[122,"#02051333"],[77,"#0204126b"],[66,"#775333"],[64,"#0c101b"],[55,"#302931"],[42,"#080813"],[36,"#95683b"],[32,"#221c1d"],[22,"#61513e"],[19,"#10131c"]]){
    c.strokeStyle=color;c.lineWidth=w;c.stroke(hullPath);
  }
  c.restore();
}
function inlay(c,art){
  c.save();c.translate(cx,cy);
  shade(c,5,-2,4,"#00030bc0");c.globalAlpha=.6;
  c.drawImage(art.rose,-501,-493,1002,986);
  shade(c,13,-4,9);c.globalAlpha=1;
  c.drawImage(art.kraken,-165,-165,330,330);
  shade(c,0);
  c.fillStyle="#210d1738";c.fillRect(-151,-150,302,300);
  c.lineWidth=1;c.strokeStyle="#bd8146";c.strokeRect(-129,-129,258,258);
  const scroll=new Path2D("M0 -68V-35Q0 0 -35 0H-68 M-10 -40Q-31 -26 -12 -12Q-28 -31 -40 -10 M-64 0C-53 0 -55 -13 -64 -10Q-69 -8 -65 -5 M0 -64C0 -53 -13 -55 -10 -64Q-8 -69 -5 -65");
  for(const sx of sides)for(const sy of sides){
    c.save();c.scale(sx,sy);c.translate(129,129);
    c.strokeStyle="#331430";c.lineWidth=4;c.stroke(scroll);
    c.strokeStyle="#d8994e";c.lineWidth=1.6;c.stroke(scroll);c.restore();
  }
  c.restore();
}
function lightShaft(c,x,y,d,length,w,power){
  c.save();c.translate(x,y);c.scale(d,1);c.rotate(.77);
  c.globalCompositeOperation="screen";
  const gradient=c.createLinearGradient(0,0,length,0);
  gradient.addColorStop(0,"#ffdda000");gradient.addColorStop(.17,"#ffe4b9ad");gradient.addColorStop(.46,"#ffd7af65");gradient.addColorStop(1,"#e8dcff00");
  c.fillStyle=gradient;
  for(let i=0;i<9;i++){
    const a=w*(.12+i*.045);
    c.globalAlpha=power/6;
    c.beginPath();c.moveTo(0,-a*.52);c.lineTo(length,-a*1.35);
    c.lineTo(length,a*1.35);c.lineTo(0,a*.52);c.fill();
  }
  c.restore();
}
// Repeat a shadowed gallery beneath the arena. Let it run beyond the bounds
// of the room texture, even with a wide window and the camera against a wall.
function gallery(art){
  const panel=document.createElement("canvas");
  panel.width=455;panel.height=660;
  const c=panel.getContext("2d");
  c.drawImage(art.paving,0,0,455,660);
  const wash=c.createLinearGradient(0,0,0,660);
  wash.addColorStop(0,"#010511f9");wash.addColorStop(.8,"#0509199c");wash.addColorStop(1,"#010511f9");
  c.fillStyle=wash;c.fillRect(0,0,455,660);
  shade(c,28,-52,19);
  c.drawImage(art.guard,894,10,373,865,124,70,207,488);
  shade(c,0);
  c.fillStyle="#04091777";c.fillRect(0,0,455,660);
  c.drawImage(art.guard,1435,428,170,438,283,371,64,165);
  pool(c,317,401,128,171,"#ffab433a");
  lightShaft(c,310,410,-1,205,100,.21);
  return panel;
}
export function outerHall(c,room,left,top,w,h){
  if(left>438&&top>232&&left+w<2422&&top+h<2208)return;
  c.save();
  c.translate(cx-227.5,-322);
  c.fillStyle=c.createPattern(room.temple.gallery,"repeat");
  c.fillRect(left-cx+227.5,top+322,w,h);
  c.restore();
}
function sanctuary(c,art,hullPath){
  c.save();c.translate(-DM_X,0);
  c.save();c.clip(hullPath);
  paving(c,art,hullPath);
  for(const [x,y,w,h,d] of guardians){
    pool(c,x,y-h*.09,w*.84,h*.27,"#02040be6");
    pool(c,x-d*68,y-h*.32,w*.87,h*.5,"#03081783");
  }
  for(const {cx:x,cy:y} of DM_PLATFORMS){
    const s=Math.sign(x-cx);
    pool(c,x,y+22,280,351,"#01030ce3");
    const towardCentre=Math.sign(cy-y);
    pool(c,x,y+towardCentre*157,325,246,"#ffc79032");
    for(const d of sides){
      pool(c,x+135*d,y+towardCentre*133,126,126,"#ffaf5645");
      lightShaft(c,x+121*d,y+towardCentre*113,-s,267,59,.43);
    }
    lightShaft(c,x+132*s,y+83,-s,332,112,.36);
    lightShaft(c,x-85*s,y+105,-s,273,102,.41);
    lightShaft(c,x+141*s,y+167,-s,261,40,.28);
    lightShaft(c,x+91*s,y+110,-s,295,36,.25);
    lightShaft(c,x+105*s,y+156,-s,258,25,.45);
  }
  for(const s of sides){
    pool(c,cx+832*s,cy+109,204,115,"#ffc98957");
    lightShaft(c,cx+s*900,cy-7,-s,234,100,.38);
    lightShaft(c,cx+s*902,cy+88,-s,247,72,.25);
    lightShaft(c,cx+s*960,cy-500,-s,534,153,.48);
    lightShaft(c,cx+s*1032,cy-590,-s,483,68,.79);
    lightShaft(c,cx+s*960,cy-432,-s,428,64,.38);
    lightShaft(c,cx+s*893,cy-508,-s,400,51,.29);
  }
  inlay(c,art);
  c.restore();c.restore();
}
function landing(c,{cx:x,cy:y},art){
  const left=-width/2,top=-height/2;
  c.save();c.translate(x,y);c.scale(1,y<cy?1:-1);
  // Keep the side faces inside the landing and the open stair lanes gap-wide.
  const stair=()=>{
    c.drawImage(art.dais,217,790,820,450,-gap/2,-top,gap,stairs);
    if(c.getTransform().d<0){
      c.save();shade(c,0);
      for(const s of sides){
        // Re-orient the small newel lights on the north-facing stair.
        c.save();c.translate(s*89,-top+stairs*.605);c.scale(1,-1);
        c.drawImage(art.dais,s<0?237:941,1001,76,108,-10,-14,20,27);
        c.restore();
      }
      c.restore();
    }
  };
  c.save();shade(c,14,-6,9);stair();c.scale(1,-1);stair();c.restore();
  // A deep return on either side of the stairs under the platform cap.
  for(const s of sides){
    const x=s*width/2-(s>0?40:0);
    c.drawImage(art.dais,s>0?985:131,813,132,265,x,-top-9,40,58);
    c.fillStyle="#0a0b1587";c.fillRect(x,-top-9,40,58);
  }
  shade(c,14,-6,7);
  c.drawImage(art.dais,107,14,1040,776,left,top,width,height);
  shade(c,0);
  // Continue the treads into the rear entrance, with no lip across the lane.
  c.drawImage(art.dais,286,80,681,46,-gap/2,top,gap,21);
  for(const s of sides){
    const u=s*119;
    pool(c,u,87,83,104,"#ff8b282e");
    if(y>cy){
      // Flip only the architecture. Fire, bowls and feet of the torches stay upright.
      c.save();c.translate(u,88);c.scale(1,-1);
      c.drawImage(art.dais,s<0?144:976,568,134,193,-19,-31,38,61);
      c.restore();
    }
  }
  c.restore();
}
function cover(c,b,art){
  const {w,h}=b.local;
  c.save();c.translate(b.cx,b.cy);c.rotate(b.angle);
  // The balustrade uses a cut of the same dressed stone as the XP rails.
  c.rotate(-Math.PI/2);
  shade(c,11,-7,14);
  c.fillStyle="#0a0a13";c.fillRect(2-h/2,2-w/2,h-4,w-4);
  shade(c,0);
  // Pair the capped ends so a single gem falls at the collision centre.
  for(const d of sides){
    c.save();c.scale(1,d);
    c.drawImage(art.dais,121,15,151,361,-h/2,-w/2,h,w/2+1);
    c.restore();
  }
  c.drawImage(art.dais,153,333,85,90,-h*.34,-h*.36,h*.68,h*.72);
  c.restore();
}

export function paintTemple(c,art,hullPath){
  const seal=document.createElement("canvas");
  seal.width=seal.height=1440;
  const stamp=seal.getContext("2d");
  stamp.scale(4/3,4/3);stamp.translate(540-cx,540-cy);
  inlay(stamp,art);
  c.canvas.temple={guard:art.guard,gallery:gallery(art),cargo:art.platform,inlay:seal};
  c.imageSmoothingQuality="high";
  sanctuary(c,art,hullPath);
  c.save();c.translate(-DM_X,0);c.clip(hullPath);
  for(const p of DM_PLATFORMS)landing(c,p,art);
  for(const b of DM_HOOK_WALLS)cover(c,b,art);
  for(const b of DM_BASTIONS)cover(c,b,art);
  for(const [x,y] of lamps){
    pool(c,x,y,120,128,"#ffa63d36");
    c.save();shade(c,7,-4,7);
    c.drawImage(art.lantern,x-18,y-41,36,80);c.restore();
  }
  c.restore();
}

// Decorative reliefs have no collision volume. Expose the tiles below them
// on approach, including for networked players and replay actors.
function reveal(g,x,y,w,h){
  let alpha=1;
  for(const f of g.fighters){
    if(f.respawn>0||f.hero?.hidden)continue;
    const dx=Math.abs(f.x-x)-w*.44,dy=Math.abs(f.y-y+h/2)-h*.5;
    alpha=Math.min(alpha,Math.max(.09,Math.max(dx,dy)/148));
  }
  return alpha;
}
export function templeLight(c,g,left,top,w,h){
  if(g.v2)return;
  const {guard}=g.room.temple;
  const t=g.calm?0:g.time;
  c.save();
  for(const [x,y,a,b,d] of guardians){
    if(x+a/2<left||x-a/2>left+w||y<top||y-b>top+h)continue;
    c.save();c.translate(x,y);c.scale(d,1);
    c.globalAlpha=reveal(g,x,y,a,b);
    c.drawImage(guard,190,0,562,887,-a/2,-b,a,b);
    if(b>400){
      c.drawImage(guard,1435,428,170,438,81,-233,52,134);
      pool(c,107,-209,78,88,"#ffb93859");
    }
    c.restore();
  }
  c.globalCompositeOperation="lighter";
  for(const group of [lamps,braziers]){
    for(const [x,y] of group){
      if(x+130<left||x-130>left+w||y+130<top||y-130>top+h)continue;
      const phase=t*5+x+y*7,pulse=.88+.08*Math.sin(phase)+.04*Math.sin(phase*2.7);
      c.globalAlpha=pulse;
      pool(c,x,y,36,49,"#ff9b353e");
      if(!g.v2)pool(c,x,y,122,131,"#ff963a40");
      if(g.calm||!g.detail)continue;
      c.fillStyle="#ffd671";
      for(let j=0;j<4;j++){
        const life=(t*.55+x*.14+y*.7+j*.26)%1;
        c.globalAlpha=(1-life)*.65;
        c.fillRect(x+Math.sin(j*23+phase*.31)*(6+life*9),y-6-life*40,1.3,1.8);
      }
    }
  }
  c.restore();
}
