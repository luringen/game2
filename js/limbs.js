// Painted joint pieces in local bone space. Bake once at portrait resolution,
// then articulate them around the same footfall and weapon anchors each frame.
// sleeve, shadow, trim, leather, inlay, build, boot length, motif
const styles={
  jet:   ["#657533","#202133","#d6ae5b","#46302a","#b4f54a",.91,1,"leaf"],
  wick:  ["#355560","#15172a","#dea455","#613328","#56ffc2",.98,1.05,"bars"],
  hex:   ["#794889","#271739","#e2ad58","#493054","#eb8aff",1.14,.96,"curl"],
  pearl: ["#a73562","#391936","#f6c477","#582539","#ffc4df",.84,1.08,"lace"],
  rook:  ["#a12530","#361527","#ffc158","#5a3024","#ffed99",1.1,1.08,"braid"],
  brine: ["#5377bb","#292858","#c2eaff","#475388","#64ffff",.88,.97,"ice"],
  dredge:["#886443","#352524","#de9c54","#654230","#85cac0",1.25,1.13,"dive"],
  jarl:  ["#733532","#211a29","#e59646","#432b32","#ff5726",1.24,1.11,"lava"],
  astra: ["#b43d2c","#24213d","#ffc157","#44302a","#6798ff",.97,1.04,"wing"],
  echo:  ["#764598","#281938","#d7ab73","#463155","#dc9cff",1,.99,"bone"]
};
const cache=new Map();
const ink="#130e1d";
function bake(key){
  const [base,dark,gold,hide,gem,build,length,motif]=styles[key]??styles.rook;
  const atlas=document.createElement("canvas");
  const cell=112;
  atlas.width=cell*4;atlas.height=cell*3;
  const c=atlas.getContext("2d");
  c.lineCap=c.lineJoin="round";
  function tile(i){
    c.setTransform(4,0,0,4,(i%4+.5)*cell,(Math.floor(i/4)+.5)*cell);
  }
  function shade(a,b,...stops){
    const g=c.createLinearGradient(0,a,0,b);
    stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));
    return g;
  }
  function paint(path,color,border=ink,w=.65){
    const p=new Path2D(path);
    c.fillStyle=color;c.fill(p);
    if(w){c.lineWidth=w;c.strokeStyle=border;c.stroke(p)}
  }
  function etch(path,color,w=.5){
    c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(path));
  }
  function rivet(x,y,r,color=gold){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
    c.strokeStyle=ink;c.lineWidth=.36;c.stroke();
    c.fillStyle="#fff6ca";c.fillRect(x-r*.55,y-r*.6,r*.67,r*.6);
  }
  // Armor decoration follows the limb, never the screen.
  function motifPlate(){
    switch(motif){
      case "leaf":case "wing":
        for(let i=0;i<3;i++){
          c.save();c.translate(-1+i*.7,-2+i*1.65);c.rotate((i-1)*.38);
          paint("M-3 0 Q0 -3 5 0 Q0 2 -3 0",motif==="wing"?gem:base,dark,.42);
          etch("M-2 0L3 0",motif==="wing"?gold:gem,.36);c.restore();
        }break;
      case "curl":
        etch("M-4 2Q3 6 3 0C3 -4 -3 -4 -2 0Q-1 2 1 0",dark,2);
        etch("M-4 2Q3 6 3 0C3 -4 -3 -4 -2 0Q-1 2 1 0",gold,.65);
        rivet(0,0,1,gem);break;
      case "lava":case "ice":
        paint("M-4 0L-1 -4L3 -2L5 1L0 4Z",base);
        paint("M-4 0L-1 -4L1 0Z",gold,ink,0);
        etch("M-4 2L1 0L0 -2L3 -3M1 0L3 3",gem,1);break;
      case "dive":
        rivet(0,0,3.8);rivet(0,0,2.7,dark);rivet(0,0,1.35,gem);
        for(let i=0;i<4;i++){rivet(3.2,0,.4);c.rotate(Math.PI/2)}break;
      case "bone":
        paint("M-2 2Q-5 -3 0 -3Q5 -3 2 2L1 3H-1Z","#e0cba3");
        rivet(-1.25,-.4,.86,dark);rivet(1.25,-.4,.86,dark);break;
      case "braid":case "lace":
        for(let i=-2;i<=2;i+=2)etch("M"+(i-1)+" -2l2 2 -2 2",gold,.86);
        rivet(2,0,1,gem);break;
      case "bars":
        etch("M-3 -3V3M3 -3V3",gold,1.3);
        etch("M-1 -2V2M1 -2V2",gem,.74);break;
    }
  }
  // Upper sleeve, vambrace, thigh and greave. Both ends overlap at the joint.
  for(let i=0;i<4;i++){
    tile(i);
    const metal=shade(-4,4,"#fff2c0",gold,hide,gold,dark);
    const cloth=shade(-4,4,dark,i===2?hide:base,i===2?dark:base,dark,ink);
    paint("M-7 -3 Q-4 -5 1 -3.8 L6 -3 Q9 0 6 3 L-2 4 Q-8 4 -7 -3Z",cloth);
    for(let n=-4;n<5;n+=2){
      etch("M"+n+" -3q2 2 0 5","#12091870",.48);
      etch("M"+n+" -3l.6 1.8","#fff6ca49",.4);
    }
    if(i===1||i===3){
      paint("M-5 -4 Q0 -5 5 -3L5 3Q0 5 -5 4L-3 0Z",shade(-4,4,base,hide,dark,hide,ink));
      etch("M-5 -4L-3 0L-5 4M4 -3Q3 0 4 3",metal,1.15);
      c.save();c.scale(.74,.82);motifPlate();c.restore();
    }else{
      etch("M3 -3Q2 0 3 3",metal,1.3);
      rivet(3,-1,.76);
    }
  }
  tile(4);
  paint("M-5 -1Q-5 -6 1 -5L5 -3L4 3L0 5L-5 3Z",shade(-5,5,gold,base,dark,hide,ink));
  etch("M-4 -2Q-3 -5 1 -4L4 -2",gold,.75);
  motifPlate();
  // Profile and front views share a heel pivot. Blend at the turn
  // so the toe never flips from one side of the leg to the other.
  tile(5);
  const heavy=build>1.05;
  paint(heavy?"M-5 -5H3L4 -2Q9 -2 8 4H-5Z":"M-5 -5H3Q3 -1 8 0L7 3Q4 4 -5 3Z",shade(-5,4,base,hide,dark,hide,ink));
  etch("M-5 2Q3 4 7 2",ink,2);
  etch("M-5 1.7Q3 3.7 7 1.7",gold,.49);
  paint("M1 1Q3 -3 7 -.7L8 1Q4 2 1 1",shade(-2,2,gold,heavy?gold:hide,dark));
  etch("M-5 -4L2 -3M-5 -2L1 -1",gold,.7);
  rivet(-1.5,-2,1.4,gold);rivet(-1.5,-2,.75,gem);
  if(motif==="wing"||motif==="leaf"){
    paint("M-3 -3L-7 -7Q-2 -7 0 -3Z",base);
    etch("M-5 -6L-2 -4",gold);
  }else if(motif==="lava"||motif==="ice"){
    etch("M-4 0L-2 -1L0 1L4 -1",gem,.85);
  }else if(motif==="dive"||motif==="braid"){
    for(const x of [-4,1,4])rivet(x,.4,.6);
  }else if(motif==="lace"||motif==="curl"){
    etch("M1 0Q5 -3 7 0Q6 1 5 0",gold,.62);
  }
  tile(8);
  paint("M-4 -5Q0 -7 4 -5L5 2Q5 5 0 5Q-5 5 -5 2Z",shade(-5,5,base,hide,dark,hide,ink));
  etch("M-4 -4Q0 -2 4 -4",gold,1);
  rivet(0,-2,1.3,gem);
  paint("M-4 2Q0 -2 4 2Q0 5 -4 2Z",shade(0,4,heavy?gold:base,hide,dark));
  etch("M-4 3Q0 5 4 3",gold,.55);
  tile(9);
  paint("M-4 -5Q0 -7 4 -5L4 3Q0 5 -4 3Z",shade(-5,4,base,hide,dark,hide,ink));
  etch("M-4 -4Q0 -2 4 -4M-4 2Q0 3 4 2",gold,.65);
  etch("M0 -3V2",dark,1);
  rivet(0,-2,.7);
  // Folded fingers and a separate release pose for thrown weapons.
  for(let i=0;i<2;i++){
    tile(6+i);
    paint("M-4 -2Q-1 -4 2 -3L3 2Q0 4 -4 2Z",shade(-3,3,base,hide,dark));
    for(let j=0;j<4;j++){
      c.save();c.translate(0,(j-1.5)*1.62);c.rotate((j-1.5)*(.08+i*.1));
      c.scale([1,1.1,1,.8][j]*(1+i*.75),1);
      paint("M-1 -.8Q1 -1.3 2.8 -.7Q4 .1 2.6 .8H-1Z",hide,ink,.42);
      etch("M-.5 -.45L1 -.6L2 -.25",gold,.45);
      etch("M1.5 -.6L1.3 .5",dark,.38);c.restore();
    }
    paint("M-3 -2Q-2 -5 1 -3L2 -1Q1 0 -1 -1Z",base);
    etch("M-2 -3L0 -3L1 -2",gold,.5);
    rivet(-2,.4,1,gem);
  }
  const kit={atlas,build,length,cell};
  cache.set(key,kit);return kit;
}
function part(c,k,i,x,y,a,w,h){
  c.save();c.translate(x,y);c.rotate(a);
  c.drawImage(k.atlas,i%4*k.cell+16,Math.floor(i/4)*k.cell+24,80,64,-10*w,-8*h,20*w,16*h);
  c.restore();
}
function bone(c,k,i,x,y,u,v,width){
  const dx=u-x,dy=v-y;
  part(c,k,i,(x+u)/2,(y+v)/2,Math.atan2(dy,dx),Math.max(.4,Math.hypot(dx,dy)/12),width);
}
export function leg(c,key,d,x,y,kneeX,kneeY,toe,lift,swing,forward){
  const k=cache.get(key)??bake(key),b=k.build;
  const ankle=y+2.7,hip=d*5;
  x+=d*(.45+Math.max(0,b-1)*2);
  bone(c,k,2,hip,3,kneeX,kneeY,b);
  bone(c,k,3,kneeX,kneeY,x,ankle,b*.94);
  part(c,k,4,kneeX,kneeY,0,.77*b,.74*b);
  const facing=toe*.85+.15*d;
  const angle=-swing*.22+facing*lift*.22;
  const blend=Math.max(0,Math.min(1,(Math.abs(facing)-.18)*2.6));
  const opacity=c.globalAlpha;
  if(blend<1)part(c,k,forward<-.4?9:8,x,ankle,angle,.96*b,.9*b);
  if(blend>0){
    c.globalAlpha=opacity*blend;
    part(c,k,5,x+facing,ankle,angle,Math.sign(facing)*.82*k.length,.93*b);
    c.globalAlpha=opacity;
  }
}
export function arm(c,key,x,y,side,open,down,sx=6,showHand=true){
  const k=cache.get(key)??bake(key),b=k.build;
  const sy=3*down+side*6,dx=x-sx,dy=y-sy,d=Math.max(1,Math.hypot(dx,dy));
  const bend=side*Math.sqrt(Math.max(0,121-d*d*.25))*.62;
  const ex=sx+dx*.5-dy*bend/d,ey=sy+dy*.5+dx*bend/d;
  bone(c,k,0,sx,sy,ex,ey,b);
  part(c,k,4,sx,sy,0,.79*b,.78*b);
  part(c,k,4,ex,ey,0,.67*b,.67*b);
  bone(c,k,1,ex,ey,x,y,b*.9);
  if(showHand)grip(c,key,x,y,side,open,Math.atan2(y-ey,x-ex));
}
export function grip(c,key,x,y,side=1,open=0,a=0){
  const k=cache.get(key)??bake(key);
  if(open<=0||open>=1){
    part(c,k,open>=1?7:6,x,y,a,k.build,side*k.build);
    return;
  }
  const opacity=c.globalAlpha;
  c.globalAlpha=opacity*(1-open);
  part(c,k,6,x,y,a,k.build,side*k.build);
  c.globalAlpha=opacity*open;
  part(c,k,7,x,y,a,k.build,side*k.build);
  c.globalAlpha=opacity;
}
