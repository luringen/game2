import {fleet} from "./fleet.js";
// Source rectangles in the two-row transparent atlas, ending at each belt.
const designs = [
  ["rook",  "#ff385c","#881c39","#ffd569","#ad613b", 30,  8,360,374],
  ["brine", "#549fff","#274478","#ffcc44","#7097cb",428,34,336,346],
  ["wick",  "#ff8c35","#77341e","#ffdb76","#59ffc5",810, 8,320,372],
  ["pinch", "#ff5929","#9a2919","#ffc359","#f44824",1202,70,344,326],
  ["pearl", "#ff42b0","#891252","#ffcb6e","#ed9967",1604,10,352,372],
  ["dredge","#ffaf35","#854527","#fff29c","#af672c",24,410,344,348],
  ["hex",   "#b26aff","#52208e","#ff94ea","#aa4ac4",430,410,336,356],
  ["gull",  "#effbff","#234783","#ffbd37","#f3efff",810,414,332,350],
  ["reef",  "#acfa41","#216448","#fcdf6d","#89bc50",1196,398,360,364],
  ["mimic", "#ffdb32","#70302a","#ff5486","#a35431",1598,410,366,352],
];

export const crew = Object.fromEntries(designs.map(([key,body,cloth,accent,skin,...frame],index) =>
  [key,{key,name:({brine:"Rime",dredge:"Fuse"})[key]||key[0].toUpperCase()+key.slice(1),body,cloth,accent,skin,frame,index,
    boot:key==="gull"?"#f69923":"#492738",gun:"#343047",gunTrim:accent}]));

fleet.forEach(([name,gun,spell,hex,form,effect,cd,profile],i)=>{
  const key=name.toLowerCase(),body="#"+hex;
  const cloth="#"+hex.match(/../g).map(v=>Math.round(parseInt(v,16)*.42).toString(16).padStart(2,"0")).join("");
  crew[key]={key,name,body,cloth,accent:"#ffcd74",skin:"#ca854c",boot:"#482933",
    gun:"#272432",gunTrim:body,fleet:50+i,form,effect,profile,frame:[i%2*624,Math.floor(i/2)*624,624,624]};
});

// The front and all seven rotated poses share a belt anchor.
for(const [row,key] of ["jarl","jet","astra","echo","brine","dredge"].entries())
  crew[key].row=row;
Object.assign(crew.brine,{cloth:"#25307f",body:"#769fff",accent:"#c891ff",skin:"#898cff"});
Object.assign(crew.jarl,{body:"#ff521d",cloth:"#572022",skin:"#593237"});
Object.assign(crew.jet,{body:"#aeed29",cloth:"#313226",skin:"#91ba25"});
Object.assign(crew.astra,{body:"#f24330",cloth:"#263b84",skin:"#cb4726"});
Object.assign(crew.echo,{body:"#b462ff",cloth:"#40186d",skin:"#9149ca"});
