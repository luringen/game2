const designs = [
  ["ducky","Disco Duck","#ffce27","#e18b19","#ff7432"],
  ["octo","Inky","#9c62ff","#6938b8","#ffb5eb"],
  ["melon","Melonhead","#f34157","#b82249","#8ff553"],
  ["bunny","Cannon Bunny","#f3acff","#b752bd","#fff0ab"],
  ["pirate","Captain Cork","#da3841","#872139","#ffcd51"],
  ["frog","Frogzilla","#8cd93a","#489529","#fff5a2"],
  ["unicorn","Glitter Hoof","#71f2ed","#339fac","#ff8ac2"],
  ["burger","Burger Bob","#ed9d48","#a95227","#ffe351"],
  ["viking","Bath Bear","#7599ce","#44568d","#ffd379"],
  ["bee","Bzzz","#ffe65a","#ca8225","#cbfaff"],
  ["alien","Ufo-Ulla","#29eb81","#178d69","#cc9dff"],
  ["cat","Meow Thai","#ff805f","#bf3544","#ffedca"],
  ["cactus","Spike","#0cbd87","#087269","#ff678d"],
  ["donut","Donut-Doris","#ff49b3","#b52781","#fff8ab"],
  ["robot","Tin Can","#32bdfb","#265a96","#fff76c"],
  ["bat","Midnight Snack","#856aff","#463687","#fd8dda"],
  ["mushroom","Mushroom Max","#ff5140","#b72c31","#fff3ce"],
  ["puffer","Puff Pete","#ffa91b","#bd5918","#fff19c"],
  ["wizard","Wizard Will","#5363ed","#36218b","#ffe36e"],
  ["palm","Koko Loko","#21d8cb","#08778a","#beef59"],
];

export const crew = Object.fromEntries(designs.map(([key,name,body,shade,accent],i) =>
  [key,{key,name,body,shade,accent,costume:key,cloth:shade,boot:"#302339",
    visor:accent,gun:"#343047",gunTrim:accent,pack:shade,
    skin:["#ffd0a1","#a96841","#df9264","#794633"][i%4]}]));

// Draw in face-forward coordinates. Head rotation, recoil and bob come from the player.
export function costume(c,style,suit,trim,sway,blob,patch,dot) {
  c.save();
  c.rotate(-Math.PI/2);
  const ink="#242238", snow="#fff8db", gold="#ffbf37", pink="#ff709a";
  const oval=(x,y,w,h,color,a=0,line=1.5)=>blob(c,x,y,w,h,a,color,line);
  const pair=fn=>{ for(const d of [-1,1]) fn(d); };
  const eye=(x,y)=>{
    oval(x,y,5,5,snow);
    dot(x+1,y+1,2.7,ink);
    dot(x,y,.9,"white");
  };
  switch(style) {
    case "ducky":
      oval(0,14,9,4,trim);
      pair(d=>dot(d*3,14,1,ink));
      for(let i=-1;i<=1;i++) oval(i*4,-13,3,6,gold,i*.6+sway*.2);
      break;
    case "octo":
      for(let i=-3;i<=3;i++) {
        const x=i*6, y=-17+Math.abs(i)*5+Math.sin(i*2)*sway*3;
        oval(x,y,4,7,suit,i*.48);
        dot(x,y,2,trim);
      }
      oval(0,14,4,3,pink);
      dot(0,14,1.6,ink);
      break;
    case "melon":
      oval(0,-3,15,13,trim);
      oval(0,-2,13,11,snow,0,.8);
      oval(0,-1,12,10,suit,0,.8);
      for(let i=-2;i<=2;i++) oval(i*4,-7+Math.abs(i)*1.6,1,2,ink,i*.35,.5);
      break;
    case "bunny":
      pair(d=>{
        const a=d*.34+sway*.12;
        oval(d*8,-16,5,12,suit,a);
        oval(d*8,-16,2.5,8,pink,a,.7);
        oval(d*2,14,2,3,snow,0,1);
      });
      oval(0,11,3,2,pink);
      break;
    case "pirate":
      patch(ink,[-17,-14],[-9,-13],[0,-21],[9,-13],[17,-14],[13,0],[-13,0]);
      oval(0,-1,17,2,trim);
      oval(0,-10,5,4,snow);
      pair(d=>dot(d*2,-10,1.3,ink));
      patch(snow,[-2,-8],[2,-8],[2,-5],[-2,-5]);
      oval(14,5,2,4,gold);
      break;
    case "frog":
      pair(d=>{
        oval(d*9,-10,7,7,suit);
        eye(d*9,-11);
        dot(d*11,7,2,pink);
      });
      oval(0,13,7,2,trim);
      break;
    case "unicorn":
      for(let i=-2;i<=2;i++) oval(i*6,-11,5,7,[pink,gold,snow,trim,"#a288ff"][i+2],i*.4);
      patch(gold,[-5,-5],[sway*2,-27],[5,-5]);
      patch(snow,[-3,-12],[2,-16],[3,-12]);
      oval(0,13,6,3,trim);
      break;
    case "burger":
      oval(0,-6,16,6,"#74ce3b");
      oval(0,-9,16,6,"#76332c");
      patch(trim,[-17,-10],[17,-10],[8,-3],[2,-7],[-7,-2]);
      oval(0,-13,16,7,suit);
      for(let i=-2;i<=2;i++) oval(i*5,-14+i%2*2,1.5,.7,snow,i,.4);
      break;
    case "viking":
      pair(d=>patch(snow,[d*9,-6],[d*21,-10],[d*22,-21],[d*16,-15],[d*9,-15]));
      oval(0,-8,14,10,"#899caf");
      oval(0,-10,3,9,trim);
      oval(0,-2,16,3,trim);
      for(let i=-2;i<=2;i++) dot(i*6,-2,1,ink);
      break;
    case "bee":
      pair(d=>{
        oval(d*15,-8,6,10,trim,d*(.7+sway*.2));
        oval(d*6,-15,1,6,ink,d*.5);
        oval(d*9,-20,3,3,suit);
      });
      oval(0,-6,13,2,ink);
      break;
    case "alien":
      pair(d=>{
        oval(d*8,-13,2,8,suit,d*.52);
        oval(d*12,-20+sway,4,4,trim);
      });
      eye(0,-7);
      break;
    case "cat":
    case "bat":
      pair(d=>{
        patch(suit,[d*2,-9],[d*14,-20],[d*15,-2]);
        patch(trim,[d*8,-9],[d*12,-14],[d*12,-7]);
        if(style==="bat") {
          patch("#53378b",[d*11,2],[d*18,-9],[d*25,-11+sway*3],[d*22,2],[d*17,1],[d*15,8]);
          patch(snow,[d*2,12],[d*4,18],[d*6,12]);
        } else {
          oval(d*4,13,4,3,trim);
          for(let i=0;i<2;i++) oval(d*14,9+i*4,6,.6,ink,d*i*.3,.5);
        }
      });
      oval(0,11,2,1.5,pink);
      break;
    case "cactus":
      pair(d=>{
        oval(d*14,-6,5,3,suit);
        oval(d*18,-10,3,7,suit);
        for(let i=0;i<3;i++) dot(d*(3+i*3),-5-i,1,snow);
      });
      for(let i=0;i<5;i++) oval(5*Math.sin(i*1.257),-15+5*Math.cos(i*1.257),3,3,trim);
      dot(0,-15,3,gold);
      break;
    case "donut":
      oval(0,-7,16,12,"#f0a54b");
      oval(0,-8,15,10,suit);
      oval(0,-8,6,4,"#873746");
      for(let i=0;i<12;i++) oval(Math.cos(i*.524)*11,-8+Math.sin(i*.524)*7,2,.8,[trim,"#60ffef",snow][i%3],i*2,.4);
      break;
    case "robot":
      oval(0,-15,1,7,ink);
      oval(0,-22,4,4,trim);
      pair(d=>oval(d*14,0,4,7,"#accee5"));
      patch("#485383",[-12,-11],[12,-11],[12,-1],[-12,-1]);
      for(let j=-2;j<=2;j++) dot(j*4,-6,1.5,j<1?trim:suit);
      break;
    case "mushroom":
      oval(0,-10,19,12,suit);
      oval(0,-2,18,3,trim);
      for(const i of [-1,0,1]) oval(i*11,i?-10:-15,4,4,trim,0,1);
      break;
    case "puffer":
      for(let i=-3;i<=3;i++) {
        c.save();
        c.rotate(i*.55);
        patch(trim,[-4,-11],[0,-21+sway*2],[4,-11]);
        c.restore();
      }
      for(let j=-1;j<=1;j++) dot(6*j,-6,2,"#a64c27");
      oval(0,14,4,4,pink);
      dot(0,14,2,ink);
      break;
    case "wizard":
      patch(suit,[-13,-3],[-4,-22],[10+sway*2,-26],[6,-19],[13,-3]);
      oval(0,-3,19,3,trim);
      for(const [x,y,r] of [[-4,-10,2],[3,-15,1.6],[6,-9,1]]) dot(x,y,r,trim);
      break;
    case "palm":
      for(let i=-2;i<=2;i++) oval(i*7,-18+Math.abs(i)*4,4,10,i%2?"#18ad62":trim,i*.68+sway*.13);
      for(let i=-1;i<=1;i++) oval(i*6,-8+i*i*2,4,4,"#be6635");
      break;
  }
  c.restore();
}
