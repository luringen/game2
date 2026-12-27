import {cedars,basalt,coastalFern,spire} from "./forest-groves.js";
import {RISE} from "./quay-geometry.js";

// Widths in chart units. Heights are projected spans before the camera's
// vertical compression. Lower roots sit down the front of the supporting rock.
const forms=[[0,64,.79],[1,61,.87],[3,65,.76],[2,55,.98],[1,56,.91]];
const shelves=[.59,.78,1.04,.94,.81,.67];

export function cliffFace(plant,i,x,y,z,width,flip){
  plant(basalt+i,x,y,z,width,width*shelves[i],flip);
}

export function shoreFern(plant,x,y,z,width,short,flip){
  plant(coastalFern+Number(short),x,y,z,width,width*(short?.67:.84),flip);
}

export function growCedar({foliage,glimmers,trees},peak,side,variant,scale,ledge=null){
  const [x,y,z]=peak;
  const [cell,span,aspect]=forms[variant];
  const h=ledge?60*scale:span*scale*aspect;
  const w=h/(ledge||cell===0||cell===3?1.12:1.02);
  const flip=(side<0)!==(variant===4);
  const reach=Math.min(10,h*.21);
  const offset=side*(cell===0?-2:1);
  const foot=Math.max(3,z-5);
  if(ledge){
    const [u,v]=ledge;
    foliage.push([spire+(variant===2||variant===3?1:0),u,v,-.8,w,h,side<0]);
  }else foliage.push([cedars[cell],x+offset,y+reach,foot,w,h,flip]);
  // On spires the painting starts at ground level, below the summit.
  const crownZ=ledge?-.8+h*.76:foot+h*.66;
  trees.push({x,y,z,variant,scale,side,w,h,crownZ});
  glimmers.push([x,y-RISE*(z+13*scale),61*scale]);
}
