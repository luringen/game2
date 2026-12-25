// Run with node tools/render_tempest.mjs [optional-preview.wav].
// Offline stereo sound design. Only the rendered clips are needed by the game.
import {readFileSync,writeFileSync} from "node:fs";
import {studio} from "./sfx-studio.mjs";
const {clips,random,layer,arc,gust,render,wav,rate,tau,stereo,frames,fade}=
  studio(new URL("../sfx/tempest/",import.meta.url));

// Resonant air and gliding partials around a common fifth.
function veil(at,duration,volume,freq,glide=0){
  for(const [i,ratio] of [1,1.497,2.01,3.012,4.14].entries()){
    const amp=[1,.64,.41,.19,.09][i]*volume*1.35;
    for(const dir of [-1,1]){
      const hz=freq*ratio*(1+.0041*dir);
      let phase=random()*.9;
      layer(at+.004*i,duration*(1-.073*i),.027+.009*i,amp*.62,dir*.44,(t,u)=>{
        phase+=tau/rate*hz*(1+glide*Math.exp(-9*u)+.007*Math.sin(t*21+i));
        return Math.exp(-.6*u)*Math.sin(phase+.25*Math.sin(t*53+i))*(.86+.14*Math.sin(t*35+i));
      });
    }
  }
}

// A fleeting FM filament, softened by the same filter as the wind bed.
function filament(at,duration,volume,pitch){
  let phase=0;
  layer(at,duration,.012,volume,0,(t,u)=>{
    phase+=tau/rate*pitch*(.55+1.15*Math.exp(-4.4*u));
    const fm=Math.sin(phase*1.41+.36*Math.sin(phase*.75));
    return Math.sin(phase+fm*(2.1-u))*(.6+.24*Math.sin(t*249)+.16*Math.sin(t*378));
  });
}

function sparks(at,span,count,volume){
  for(let i=0;i<count;i++){
    const u=(i+random())/count;
    const t=at+span*u,level=volume*(1-.74*u)*(.4+.6*random()),p=(random()-.5)*.8;
    gust(t,.014+.046*random(),.003,level,1500+random()*2600,540,1.15,p);
    arc(t+.002,.05,.002,level,800+random()*900,215,p);
  }
}

// A trailing corona of very short, irregular electrical discharges.
function corona(at,duration,volume){
  for(let i=0;i<17;i++){
    const u=random(),pitch=510+random()*970;
    const t=at+u*duration*.71,p=(random()-.5)*.98;
    const g=volume*(1-u)*(.54+random()*.42);
    arc(t,duration*.28,.004,g,pitch*1.5,pitch*.68,p);
    gust(t,duration*.19,.003,g*.75,3490,pitch,.85,p);
  }
}

function roll(at,duration,volume){
  gust(at,duration,.07,volume,148,72,.71);
  for(const p of [-.48,.48])gust(at+.034,duration*.86,.11,volume*.43,280,113,1,p);
  for(let i=0;i<8;i++){
    const u=i/9;
    arc(at+duration*.69*u,.16+duration*.16,.011,volume*1.35*(1-u),120+random()*96,53+random()*39);
  }
}

// Three breaths of the same lightning bolt, with different air and filaments.
for(const [i,pitch] of [1,.93,1.055].entries()){
  render("storm-bolt-"+(i+1),.63,.105,.48,()=>{
    gust(0,.139,.041,.44,425,1830,1.32);
    gust(.016,.225,.02,.56,2110*pitch,245,1.24,0,.62);
    gust(.02,.28,.04,.62,405,132,.95);
    arc(.02,.24,.021,.73,290*pitch,121*pitch);
    filament(.004,.124,.74,840*pitch);
    veil(.042,.55,.30,370*pitch,.19);
    corona(.035,.38,.32);
    gust(.064,.36,.027,.29,3200,1280,2.4,-.23);
    sparks(.019,.198,11,.45);
    gust(.061,.32,.052,.25,830,502,3.8,.26);
  });
}

render("thunderpiercer",.94,.163,.42,()=>{
  gust(0,.128,.043,.9,470,2770,1.85);
  filament(.022,.215,1.49,690);
  veil(.08,.83,.98,221,.09);
  corona(.07,.55,.86);
  gust(.18,.48,.034,.64,2350,370,1.93,.36);
  sparks(.024,.27,20,.8);
  arc(.035,.22,.006,1.2,1970,296);
  arc(.042,.355,.009,1.75,384,84);
  gust(.035,.355,.012,1.8,2670,176,1.1,0,.56);
  gust(.056,.41,.035,1.04,890,182,2.1,(t,u)=>.45*Math.sin(u*tau));
  roll(.038,.72,1.03);
});

render("storm-spiral",1.22,.127,.37,()=>{
  const orbit=(t,u)=>.58*Math.sin(tau*(2.25*u-.35*u*u));
  gust(0,.88,.15,.85,206,405,.73);
  veil(.046,.954,.46,295,-.19);
  veil(.32,.82,.38,440,-.13);
  for(const [i,at] of [0,.182,.407,.663].entries()){
    const gain=1-i*.18;
    gust(at,.335,.078,.94*gain,360,1380-i*140,2.22,(t,u)=>orbit(t,(t+at)));
    gust(at+.047,.336,.046,gain,850,165,1.23,(t,u)=>orbit(t,(t+at)));
    arc(at+.056,.27,.04,.62*gain,230,131+i*9);
    sparks(at+.048,.09,4,.22*gain);
  }
  gust(.24,.74,.18,.23,380,970,7);
});

// Thunderfall has a separate one-second tell so its release follows the server.
render("gather",1,.081,.23,()=>{
  gust(0,.96,.78,1,112,654,1.32);
  veil(.19,.79,.41,368,-.09);
  veil(.48,.49,.42,552,-.11);
  gust(.09,.88,.73,.47,280,1420,3,-.25,1.6);
  gust(.13,.825,.64,.47,206,1066,3,.25,1.3);
  gust(0,.41,.044,.46,568,221,2.4);
  sparks(.38,.47,12,.19);
  gust(.61,.35,.27,.63,250,1800,1.1);
});

render("thunderfall",1.32,.172,.39,()=>{
  arc(0,.34,.008,1.78,490,86);
  gust(.002,.25,.012,1.28,2480,277,.91,0,.53);
  gust(.026,.36,.033,.95,1610,270,1.38);
  sparks(.006,.38,24,.75);
  filament(.012,.19,1.3,482);
  veil(.09,1,.69,147,.04);
  corona(.04,.77,.71);
  roll(.006,1.19,1.32);
  gust(.097,.82,.16,.25,440,185,4,.3);
});

// A gathering breath, a transformer-like arc and a rolling, airy release.
// Two wandering carriers avoid a static buzz during the 2.4s sustain.
render("storm-beam",3.42,.155,.38,()=>{
  gust(0,.46,.32,.88,190,1540,1.35);
  veil(.015,.51,.45,293,-.29);
  sparks(.07,.31,21,.29);
  arc(.39,.66,.017,1.76,315,68);
  filament(.39,.27,.87,660);
  gust(.4,.36,.025,1.21,2010,193,1);
  roll(.4,1.15,.85);
  for(const side of [-1,1]){
    let carrier=0,mod=0;
    layer(.36,2.54,.064,.56,side*.4,(t,u)=>{
      const gate=fade((2.54-t)/.15);
      carrier+=tau/rate*(109+side*.86+2.3*Math.sin(13*t)+.85*Math.sin(61*t));
      mod+=tau/rate*(217+6*Math.sin(t*7+side));
      const field=carrier+(.65+.25*Math.sin(t*22))*Math.sin(mod);
      const current=Math.sin(4*field+1.25*Math.sin(mod*1.48)+.45*Math.sin(t*125));
      return gate*.46*current+gate*(.81+.16*Math.cos(t*31)+.03*Math.sin(t*177))*
        (Math.sin(field)+.57*Math.sin(2*field)+.3*Math.sin(3*field+.2*Math.cos(t*129)));
    });
    for(let i=0;i<9;i++){
      const at=.31+.256*i+side*.072+.028*random();
      gust(at,.66,.23,.27,310,175,1.12,side*.49);
      gust(at,.64,.19,.24,1130+i*53,340,1.91,-side*.61);
      gust(at,.59,.19,.12,2900,860,1.2,side*.62);
      corona(at+.057,.48,.46);
    }
  }
  sparks(.4,2.4,180,.69);
  arc(2.77,.35,.024,.91,190,64);
  gust(2.74,.44,.071,.65,1402,162,1.2);
  veil(2.79,.58,.21,219,.1);
});

// Centre the cropped Sound transient over the first stride and let a
// stereo corona taper off as the two-second sprint ends.
const air=readFileSync(new URL("./stormflight-air.wav",import.meta.url));
render("stormflight",2.01,.108,.29,()=>{
  layer(0,.465,.009,1.34,0,t=>air.readInt16LE(44+2*frames(t))/3800);
  arc(0,.27,.005,.96,235,77);
  gust(0,.205,.016,.43,3500,510,1.22);
  filament(.009,.17,.28,895);
  sparks(.002,.17,16,.42);
  roll(.058,.54,.128);
  for(const p of [-.54,.54]){
    gust(.064,1.77,.16,.29,176,422,.92,p);
    gust(.17,1.64,.18,.18,1110,237,1.48,-p);
    gust(.73,1.24,.33,.15,484,1478,.95,p);
  }
  for(const at of [.15,.38,.79,1.01,1.47,1.72]){
    corona(at,.22,.36);
    sparks(at,.12,8,.25);
    filament(at+.017,.15,.084,870+random()*450);
  }
  gust(1.63,.35,.08,.23,1240,284,1.26);
  arc(1.76,.21,.012,.39,317,109);
});

render("slipstream",.52,.115,.26,()=>{
  veil(.026,.48,.42,440,.21);
  gust(0,.16,.052,.74,230,1580,1.1);
  gust(.01,.26,.052,.88,1200,154,1.05);
  gust(.009,.34,.063,1.14,352,98,.86);
  arc(.008,.22,.04,.97,206,99);
  sparks(.041,.074,5,.22);
});

if(process.argv[2]){
  const preview=stereo(12.85);
  for(const [t,name] of [[.13,"storm-bolt-1"],[.83,"storm-bolt-2"],[1.53,"storm-bolt-3"],
      [2.41,"thunderpiercer"],[3.57,"storm-spiral"],[4.99,"gather"],[5.99,"thunderfall"],
      [7.33,"storm-beam"],[10.62,"stormflight"],[12.23,"slipstream"]]){
    for(const [ch,data] of clips.get(name).entries()){
      for(let i=0;i<data.length;i++)preview[ch][frames(t)+i]+=data[i];
    }
  }
  writeFileSync(process.argv[2],wav(preview));
}
