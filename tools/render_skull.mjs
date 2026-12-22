// node tools/render_skull.mjs
import {studio} from "./sfx-studio.mjs";

const {render,layer,arc,gust,rate,tau}=studio(new URL("../sfx/",import.meta.url));

// Match the shutters' 1.2 s travel. Broad, unpitched air folds into the
// centre, leaving the moment of contact to the following cue.
render("update/SkullClose",1.2,.063,.12,()=>{
  for(const side of [-1,1]){
    const pan=(t,u)=>side*.72*(1-u);
    gust(0,1.2,.58,.34,138,260,.75,pan);
    gust(.07,1.12,.52,.19,620,195,.84,pan);
    gust(.13,.93,.43,.048,1450,560,.75,pan);
  }
  gust(.64,.56,.34,.16,280,112,.88);
});

render("update/SkullGlow",2.08,.102,.41,()=>{
  // The halves meet. A muffled hull resonance under the sea air.
  arc(0,.66,.022,.82,128,54);
  gust(0,.58,.035,.38,385,95,.83);
  gust(.014,.93,.12,.19,195,84,1.4);

  // The sockets clear at .85 s. The spectral overlay crests at 1.05 s.
  // Two drifting voices share an open fifth and spread out into the reveal.
  for(const side of [-1,1]){
    const pan=(t,u)=>side*(.14+.57*u);
    gust(.04,1.77,.84,.145,291,1260,2.2,pan);
    gust(.29,1.72,.72,.084,2140,630,1.05,pan);
    gust(.18,1.8,.78,.071,450,735,10,pan);
    gust(.51,1.47,.5,.035,2250,1310,4.2,pan);
    gust(.47,1.52,.54,.041,825,1190,28,pan);
    for(const [hz,amp,delay] of [[98,.18,.01],[147,.101,.09],[196,.09,.15],[294,.14,.26],[392,.089,.36],[588,.06,.46],[784,.024,.51]]){
      let phase=0;
      layer(delay,2.08-delay,1.05-delay,amp,pan,(t,u)=>{
        const pitch=1+side*.004+.003*Math.sin(10*t+side)-.041*Math.exp(-4.3*t);
        phase+=tau*hz*pitch/rate;
        const air=1+.1*Math.sin(t*16+side)+.04*Math.sin(t*27);
        return air*(Math.sin(phase)+.063*Math.sin(phase*3+.4*Math.sin(7*t)));
      });
    }
  }
});
