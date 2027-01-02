// The server sends only the equipped id. The same profile drives the preview,
// skinned mesh, spell passes and lights. Four stops run from shadow to foam.
function outfit(id,name,ink,shade,accent,highlight){
  const rim=[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16)/255);
  return {id,name,accent,rim,face:"img/"+id+"-face.webp?v=2",palette:[ink,shade,accent,highlight]};
}
export const collections={
  monk:[outfit("eclipse_monk","Eclipse Monk","#17151F","#39234F","#925BFF","#E4D8FF")],
  wick:[
    outfit("obsidian_inferno","Obsidian Inferno","#280912","#922219","#ff3810","#ffce68"),
    outfit("void_emperor","Void Emperor","#190a2b","#60158c","#c23aff","#f4afff"),
    outfit("frost_tyrant","Frost Tyrant","#051731","#145194","#13ccff","#d4fbff")
  ],
  ember:[
    outfit("inferna_void_emperor","Void Emperor","#160724","#631797","#bb44ff","#f6caff"),
    outfit("jade_dragon","Jade Dragon","#021d1b","#08664c","#3af69c","#cbffdb"),
    outfit("celestial_wrath","Celestial Wrath","#081334","#213f9e","#367eff","#d4f6ff")
  ],
  siren:[
    outfit("abyssal_tide","Abyssal Tide","#04162c","#074776","#00bcec","#a9ffff"),
    outfit("pearl_empress","Pearl Empress","#10214b","#365ba6","#80ccff","#fffaf1"),
    outfit("jade_current","Jade Current","#041c24","#04675f","#25e5bd","#beffec")
  ]
};
const all=new Map();
for(const [hero,items] of Object.entries(collections)){
  items.forEach((v,i)=>{
    v.hero=hero;
    v.dye=new Float32Array([...v.rim,i+1]);
    all.set(v.id,v);
  });
}
export const legendary=id=>id?all.get(id):undefined;
export const noDye=new Float32Array(4);

// Linear energy profile for additive spells. Keep white cores and dark gaps.
export const magicShader=`
uniform vec4 dye;
vec3 enchantedLight(vec3 rgb){
  if(dye.w==0.)return rgb;
  float peak=max(rgb.r,max(rgb.g,rgb.b));
  float white=min(rgb.r,min(rgb.g,rgb.b));
  return (peak-white)*dye.rgb+white;
}`;
