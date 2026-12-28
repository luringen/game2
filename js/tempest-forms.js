// The number is both the server form ID and its key on the skill bar.
export const tempestForms=[
  {id:1,name:"White",bonus:"White form",halo:"#709fe8",arc:"#c9e6ff",core:"#f5fbff"},
  {id:2,name:"Blue",bonus:"+5 HP / 5s",halo:"#045bff",arc:"#00bbff",core:"#a5faff"},
  {id:3,name:"Gold",bonus:"+10% Move",halo:"#ff7806",arc:"#ffbd31",core:"#fff3ba"}
];

export function tempestForm(f){
  return tempestForms[(f.hero?.tempestForm??f.replayForm)-1]??tempestForms[0];
}

export function formCooldown(f,time){
  return Math.max(0,(f.hero?.formCd||0)-Math.max(0,time-(f.heroAt??time)));
}
