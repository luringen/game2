// The number is both the server form ID and its key on the skill bar.
export const tempestForms=[
  {id:1,name:"White",bonus:"Faster M1",halo:"#709fe8",arc:"#c9e6ff",core:"#f5fbff",
    portrait:"grayscale(1) sepia(.34) hue-rotate(176deg) brightness(1.38)"},
  {id:2,name:"Blue",bonus:"+5 HP / 5s",halo:"#045bff",arc:"#00bbff",core:"#a5faff",
    portrait:"hue-rotate(-32deg) saturate(1.28)"},
  {id:3,name:"Gold",bonus:"+10% Move",halo:"#ff7806",arc:"#ffbd31",core:"#fff3ba",
    portrait:"grayscale(1) sepia(.93) saturate(2.4) brightness(1.24)"}
];

export function tempestForm(f){
  return tempestForms[(f.hero?.tempestForm??f.replayForm)-1]??tempestForms[0];
}

export function formCooldown(f,time){
  return Math.max(0,(f.hero?.formCd||0)-Math.max(0,time-(f.heroAt??time)));
}
