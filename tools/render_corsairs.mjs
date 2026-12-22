// node tools/render_corsairs.mjs [preview.wav]
import {writeFileSync} from "node:fs";
import {studio} from "./sfx-studio.mjs";

const {clips,random,layer,arc,gust,render,wav,rate,tau,stereo,frames}=
  studio(new URL("../sfx/",import.meta.url));

// Damped, inharmonic modes of wood or steel. Slight bend on the attack.
function modes(at,length,base,tones,amp,pan=0,attack=.003,bend=.06){
  for(const [i,[ratio,gain,decay]] of tones.entries()){
    let phase=random()*.48;
    layer(at,length,attack,amp*gain,pan,(t,u)=>{
      phase+=tau/rate*base*ratio*(1+bend*Math.exp(-t*79)+.004*Math.sin(29*t+i));
      return Math.sin(phase)*Math.exp(-u*decay);
    });
  }
}
const oak=[[1,1,7],[1.84,.71,10],[3.1,.55,14],[4.56,.36,20],[7.38,.22,29]];
const steel=[[1,.56,4.7],[1.55,1,3.8],[2.43,.44,6],[3.91,.26,7.6],[5.3,.16,9]];
function flecks(at,span,count,vol,root=440){
  for(let i=0;i<count;i++){
    const u=(i+random())/count,p=random()-.5;
    const t=at+span*u,v=vol*(1-u)*(.48+random()*.7),hz=root*(.58+2*random());
    gust(t,.061,.003,v*1.14,hz*2.7,hz,.97,p);
    modes(t,.14,hz,oak,v,p);
  }
}

// A short padded wooden switch. No bell, pitch ladder or click on hover.
render("update/OakTap",.19,.084,.085,()=>{
  gust(0,.044,.005,.73,1390,413,.78);
  gust(0,.073,.008,.59,575,164,1);
  modes(.002,.124,188,oak,.88,.01,.004);
  modes(.013,.109,312,oak,.37,-.08,.005);
  gust(.016,.11,.019,.19,405,140,.8);
});

// The two doors glide inwards from the sides. Their latch meets at 1.20s.
render("update/OakSeal",1.98,.126,.31,()=>{
  for(const dir of [-1,1]){
    const pan=(t,u)=>dir*.51*(1-u);
    gust(0,1.19,.63,.40,115,319,1.24,pan);
    gust(.064,1.15,.42,.23,434,155,.90,pan);
    gust(.17,.95,.45,.071,1410,479,1.08,pan);
    let wood=0;
    layer(.073,1.09,.5,.16,pan,(t,u)=>{
      wood+=tau/rate*(82+dir*5+13*Math.sin(5.2*t)+4*Math.sin(t*19));
      return (Math.sin(wood)+.55*Math.sin(1.92*wood))*(.33+.21*Math.sin(17*t+dir)+random()*.18);
    });
  }
  gust(.79,.43,.305,.48,138,313,1.04);
  modes(1.18,.37,89,oak,.88,-.17,.012);
  gust(1.18,.27,.019,.71,445,117,.88);
  modes(1.203,.54,68,oak,1.23,.1,.009);
  gust(1.202,.68,.028,.70,163,72,.72);
  modes(1.248,.19,187,oak,.43,.06);
  gust(1.26,.46,.026,.13,649,183,1);
});

// Ghoststep: air shearing along the axe, the vibrating steel and an
// undertone of distant voices. Nothing is triggered by target damage.
const ghost=(name,...args)=>render("ghoststep/"+name,...args);
function breath(at,duration,volume,base,rise=0){
  for(const side of [-1,1]){
    let phase=0;
    layer(at,duration,duration*.19,volume,side*.4,(t,u)=>{
      phase+=tau/rate*base*(1+side*.012+rise*u+.013*Math.sin(29*t+side));
      const flicker=.8+.15*Math.sin(20*t)+.05*Math.cos(44*t);
      return flicker*(.63*Math.sin(phase)+.35*Math.sin(phase*1.502)+
        .43*Math.sin(phase*2+.6*Math.sin(phase*3.007))+.15*Math.sin(phase*5.003));
    });
    gust(at,duration,duration*.21,volume*.75,base*4.4,base*2.4,4.8,side*.32);
  }
}
function slash(offset,len,amp,sign,pitch){
  const pan=(t,u)=>sign*.51*Math.sin(u*4.61-1);
  gust(offset,len*.55,len*.27,amp*.68,185,1730*pitch,1.53,pan);
  gust(offset+len*.17,len*.69,len*.11,amp,1590*pitch,117,.96,pan,.69);
  gust(offset+len*.14,len*.86,len*.14,amp*.89,471*pitch,81,1.54,pan);
  arc(offset+len*.23,len*.48,.016,amp*.8,221*pitch,64);
  modes(offset+len*.27,len*.85,428*pitch,steel,amp*.46,sign*.24,.011,-.025);
}
for(const [i,pitch] of [1,.88,1.092].entries()){
  ghost("swing-"+(i+1),.76,.124,.25,()=>{
    const sign=i%2?-1:1;
    gust(0,.22,.07,.29,320,168,.91,-.17*sign);
    gust(.048,.158,.037,.14,910,622,1.38);
    modes(.088,.37,347*pitch,steel,.14,-sign*.17,.023,.1);
    gust(.102,.15,.058,.22,2180,1407,2.4,-sign*.26);
    slash(.105,.45,1.18,sign,pitch);
    breath(.175,.49,.37,144*pitch,-.42);
    flecks(.206,.16,5,.12,611);
  });
}
ghost("shockwave",1.04,.146,.35,()=>{
  slash(0,.36,1.1,1,1.26);
  arc(.035,.48,.015,1.37,266,72);
  gust(.02,.42,.052,.75,2100,208,.88);
  for(const dir of [-1,1]){
    gust(.08,.75,.05,.48,1140,206,3.29,(t,u)=>dir*.69*u);
    modes(.054,.71,374+dir*3,steel,.31,dir*.4,.014,.025);
  }
  breath(.05,.93,.54,190,-.62);
  flecks(.09,.34,10,.23);
});
ghost("upheaval",1.34,.148,.34,()=>{
  gust(0,.38,.26,.7,496,121,1.8);
  modes(.03,.27,132,oak,.45);
  arc(.32,.43,.014,1.44,235,61);
  gust(.33,.51,.025,1.41,451,94,.85);
  flecks(.336,.3,18,.58,313);
  for(const i of [0,1,2]){
    gust(.298+i*.074,.52,.11,.59,186,1720+i*320,2.1,(t,u)=>.53*Math.sin(7*u+i));
  }
  breath(.337,.93,.58,132,.78);
  modes(.352,.85,366,steel,.4,-.23,.012);
});
ghost("groundbreaker",1.51,.153,.38,()=>{
  gust(0,.32,.045,.66,215,1190,1.65);
  breath(0,.54,.35,143,.62);
  gust(.22,.31,.234,.89,1270,124,.95);
  modes(.49,.52,87,oak,1.58);
  arc(.492,.59,.009,1.86,242,56);
  gust(.492,.77,.021,1.15,586,99,.9);
  for(const dir of [-1,1]){
    gust(.54,.89,.06,.65,197,72,1.33,dir*.45);
    modes(.512,.61,293+dir*8,steel,.23,dir*.54,.008);
  }
  flecks(.49,.63,29,.72,245);
});
ghost("shipbreaker",2.32,.161,.46,()=>{
  breath(0,.86,.54,91,.56);
  gust(0,.62,.47,.69,102,794,1.83);
  gust(.17,.43,.23,.49,416,1400,3.81,-.32);
  gust(.27,.34,.19,.38,1180,348,1.61,.3);
  // A brief silence under the axe, then snapping timbers and rolling low air.
  for(const [i,at] of [.643,.718,.827].entries()){
    const v=1-i*.27;
    modes(at,.67,73+i*25,oak,v*1.46,(i-1)*.25);
    arc(at,.71,.009,v*2.1,198-i*23,50);
    gust(at,1.12,.032,1.21*v,307,61,.96);
    gust(at,.31,.008,.74*v,1340,130,1.35);
  }
  flecks(.64,.77,37,.79,351);
  breath(.75,1.48,.61,111,-.47);
  for(const dir of [-1,1]){
    gust(.68,1.45,.12,.89,183,72,1.17,dir*.42);
    modes(.662,1.2,189+dir*2.8,steel,.55,dir*.34,.02);
  }
});
ghost("hellrush",.98,.14,.29,()=>{
  gust(0,.29,.084,1.25,289,1342,1.26);
  gust(.045,.45,.064,1.11,714,133,.77);
  arc(.022,.32,.026,1.21,281,73);
  breath(.099,.84,.42,143,-.56);
  flecks(.052,.59,36,.57,535);
  gust(.20,.72,.066,.57,450,86,.88);
});
ghost("veil-step",.53,.1,.29,()=>{
  gust(0,.22,.064,.91,207,670,.85,(t,u)=>u-.5);
  gust(.029,.36,.078,.79,888,123,1.18);
  breath(.022,.48,.59,174,-.61);
});
render("wick/soul-prison",1.73,.125,.51,()=>{
  breath(0,1.61,.64,126,-.17);
  gust(0,.52,.18,.89,192,761,1.38);
  arc(.185,.72,.028,1.25,197,59);
  for(let i=0;i<6;i++){
    const pan=(i/5-.5)*1.12;
    const at=.13+i*.027;
    modes(at,.66,463+random()*184,steel,.43,pan,.004);
    gust(at,.126,.013,.63,2080,249,1.16,pan);
  }
  for(const dir of [-1,1])gust(.217,1.43,.16,.29,804,209,3.5,dir*.52);
});

// Short flaring exhalation. A turbulent low growl opens into two sprays of embers.
render("ember/dragon-breath",.93,.134,.22,()=>{
  gust(0,.27,.043,.91,255,1090,.91);
  gust(.035,.49,.063,1.3,823,134,.8);
  arc(.043,.46,.033,.82,168,61);
  for(const dir of [-1,1]){
    gust(.064,.63,.084,.89,423,110,.78,dir*.44);
    gust(.07,.53,.077,.32,1880,473,1.14,dir*.55);
  }
  flecks(.09,.55,30,.56,410);
  gust(.26,.65,.08,.54,390,78,.92);
});

if(process.argv[2]){
  const effects=[...clips].filter(([key])=>key.startsWith("ghoststep/"));
  const mix=stereo(11.25);
  let start=frames(.12);
  for(const [,data] of effects){
    for(const [ch,src] of data.entries())mix[ch].set(src,start);
    start+=data[0].length+frames(.105);
  }
  writeFileSync(process.argv[2],wav(mix));
}
