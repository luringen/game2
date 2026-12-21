import {DM_LAGOONS,DM_CENTER} from "./map.js";

// The same clock drives the live deck, its offshore reflection and the replay.
export const chapters=[
  {name:"THE CURSED SHIP",zenith:"#052a29",deck:"#047966",sea:"#044d48",light:"#52ffad",mist:"#46ecbb",wind:12},
  {name:"INFERNAL AWAKENING",zenith:"#6b210e",deck:"#ed7a2c",sea:"#6c3320",light:"#ffbf47",mist:"#ff6426",wind:35},
  {name:"KRAKEN STORM",zenith:"#110c42",deck:"#1a3e95",sea:"#131454",light:"#80cfff",mist:"#8864ff",wind:175},
  {name:"BLOOD MOON",zenith:"#490822",deck:"#a41a3b",sea:"#440d3d",light:"#ff4764",mist:"#f11e48",wind:26}
];
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>x*x*(3-2*x);
function blend(a,b,k){
  if(k===0)return a;
  const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16);
  let rgb=0;
  for(const n of [16,8,0])rgb=rgb*256+Math.round(((x>>n)&255)*(1-k)+((y>>n)&255)*k);
  return "#"+rgb.toString(16).padStart(6,"0");
}

export function voyage(g){
  if((g.mode!=="dm"&&!g.port)||g.place!=="arena"||g.chase)return null;
  // Map the Harbor milestones to the same four Deathmatch lighting chapters.
  const elapsed=Math.max(0,600-(g.remaining??600));
  const times=[0,120,240,420,600],stage=g.port?.stage??0;
  const clock=g.port?75*(stage+clamp((elapsed-times[stage])/(times[stage+1]-times[stage]))):
    g.phaseName==="play"?300-g.remaining:g.matchTime;
  const age=g.phaseName==="ready"?0:g.phaseName==="freeze"?300:Math.max(0,clock||0);
  // Start on natural oak, then fade in the curse like the other chapters.
  const onset=g.port ? 1 : smooth(clamp(age/12));
  const strength=g.port ? .56 : .44*onset;
  const i=Math.min(3,Math.floor((age+4)/75));
  const a=chapters[Math.max(0,i-1)],b=chapters[i];
  const k=i===0?0:smooth(clamp((age+4-i*75)/8));
  const t=g.calm?0:age, end=clamp((age-225)/75);
  const flash=!g.calm&&g.weather?Math.pow(Math.max(0,1-(g.weather[0]%6)*3),3):0;
  const mix=key=>blend(a[key],b[key],k);
  return {a,b,k,t,end,strength,flash,light:blend("#ffb04e",mix("light"),onset),sea:mix("sea"),zenith:mix("zenith"),deck:mix("deck"),
    wind:a.wind*(1-k)+b.wind*k,pulse:.5+.5*Math.sin(t*(2+end*2.7))};
}

export function tideSky(c,s,x,y,w,h){
  if(!s)return;
  c.save();
  c.globalAlpha=s.strength;
  const sky=c.createLinearGradient(0,y,0,y+h);
  sky.addColorStop(0,s.zenith+"ca");sky.addColorStop(.46,s.sea+"81");sky.addColorStop(1,s.zenith+"ae");
  c.fillStyle=sky;c.fillRect(x,y,w,h);
  c.globalCompositeOperation="screen";
  c.strokeStyle=s.light;c.lineWidth=1.6;
  c.globalAlpha=s.strength*(.27+s.flash*.4);
  c.beginPath();
  for(let i=0;i<70;i++){
    const u=x+w*((i*.618+s.t*.013)%1),v=y+h*((i*.372+s.t*.05)%1);
    const r=6+Math.sin(i*8+s.t)*5+s.wind*.08;
    c.moveTo(u-r,v);c.quadraticCurveTo(u,v-r*.36,u+r,v);
  }
  c.stroke();c.restore();
}

// Pools are drawn after the base deck, so relight their moving surface here.
export function tideWater(c,g){
  const s=g.sky;if(!s||g.port)return;
  c.save();
  c.globalAlpha=s.strength;
  for(const p of DM_LAGOONS){
    c.beginPath();c.ellipse(p.x,p.y,p.rx,p.ry,0,0,Math.PI*2);
    c.fillStyle=s.sea+"94";c.fill();
    c.strokeStyle=s.light+"99";c.lineWidth=2;c.stroke();
    c.fillStyle=s.light+"84";
    for(let i=0;i<10;i++){
      const y=i*7-32,x=Math.sin(i*3+s.t*1.6)*23;
      c.fillRect(p.x+x-12,p.y+y,16+9*Math.sin(i+s.t*2),1.6);
    }
  }
  c.restore();
}

// Project the sky onto the grain, then add drifting vapour and sparks in world space.
export function deckSky(c,g,x,y,w,h,pool){
  const s=g.sky,{t,end,pulse}=s;
  const [cx,cy]=g.port?g.layout[4]:g.mode==="dm"?DM_CENTER:[1220,1139];
  const sx=g.port?g.room.width/2440:1,sy=g.port?g.room.height/2278:1;
  c.save();
  const sky=c.createLinearGradient(0,0,0,g.room.height);
  sky.addColorStop(0,s.zenith+"d6");sky.addColorStop(.45,s.deck+"c4");sky.addColorStop(1,s.zenith+"b5");
  c.globalAlpha=s.strength;
  c.globalCompositeOperation="multiply";c.fillStyle=sky;c.fillRect(x,y,w,h);
  c.globalCompositeOperation="screen";
  if(s.flash){
    c.globalAlpha=s.flash*.12;c.fillStyle="#bbdfff";c.fillRect(x,y,w,h);
    c.globalAlpha=s.flash*.65;c.strokeStyle="#caf6ff";c.lineWidth=2;
    const seed=Math.floor(g.weather[0]/6);
    c.beginPath();
    for(let i=0;i<18;i++){
      const u=x+w*(.23+.46*(seed%2))-.2*i*w/18+24*Math.sin(i*12.7+seed+i*i);
      const v=y+h*i/26;
      c.lineTo(u,v);
      if(i%6===4){c.lineTo(u+35,v+11);c.lineTo(u+49,v+35);c.moveTo(u,v)}
    }
    c.stroke();c.globalAlpha=1;
  }
  if(g.port){
    // Light catches the engraved compass and the brass inlay on each platform.
    c.save();c.translate(cx,cy);c.strokeStyle=s.light;
    c.globalAlpha=s.strength*(.38+.21*pulse+.19*end);c.lineWidth=1.6;
    c.beginPath();
    for(let i=0;i<64;i++){
      c.rotate(Math.PI/32);c.moveTo(0,91);c.lineTo(0,i%8?95:108);
    }
    c.stroke();c.beginPath();c.arc(0,0,85,0,Math.PI*2);c.stroke();
    c.restore();
  }
  for(const yy of g.port?[875,2060]:[]){
    c.strokeStyle=s.light;c.lineWidth=2;c.globalAlpha=s.strength*(.28+.23*pulse);
    c.beginPath();c.arc(cx,yy,82,0,Math.PI*2);c.stroke();
  }
  const low=g.detail<2||g.input?.touch;
  for(const [phase,weight] of [[s.a,(1-s.k)*s.strength],[s.b,s.k*s.strength]]){
    if(!weight)continue;
    const fire=phase===chapters[1],moon=phase===chapters[3];
    for(let i=0;i<(low?7:13);i++){
      const u=((i*457+t*phase.wind)%(3000*sx))-280,v=80+(i*617)%(2120*sy)+55*Math.sin(i+t*.45);
      if(u<x-410||u>x+w+410||v<y-210||v>y+h+210)continue;
      c.save();c.translate(u,v);c.scale(1,fire?.23:.44);
      pool(c,0,0,390,phase.mist,weight*(.18+pulse*.11+end*.13));c.restore();
    }
    if(!fire){
      c.save();c.translate(cx,cy);c.rotate(t*.14);c.scale(1,.21);
      pool(c,0,0,370,phase.mist,.21*weight);c.restore();
    }
    const intensity=moon?.16+end*.17+pulse*.21:.19+.07*pulse;
    pool(c,cx,cy,570,phase.light,weight*intensity);
    if(g.calm)continue;
    c.fillStyle=phase.light;
    for(let i=0;i<(low?65:155);i++){
      const life=(i*.382+t*(fire?.31:.14))%1;
      const u=(i*313+phase.wind*t+14*Math.sin(t+i))%(2480*sx);
      const v=(i*97+2390-life*(fire?247:105))%(2310*sy);
      if(u<x||u>x+w||v<y||v>y+h)continue;
      c.globalAlpha=weight*Math.sin(life*Math.PI)*.8;
      c.fillRect(u,v,1.3+i%3,fire?5:2);
    }
  }
  c.restore();
}
