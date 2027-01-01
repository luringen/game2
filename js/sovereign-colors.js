// Palette only. Every variant shares Shadowgem's two fitted UV masks, smoke
// field, rig and spell programs. Keep the display colors separate from HDR.
function variant(id,name,ink,shade,accent,highlight){
  const rgb=[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16)/255);
  return {id,name,accent,rim:rgb,face:"img/"+id+"-face.webp",palette:[ink,shade,accent,highlight]};
}
export const sovereigns=[
  variant("crimson_sovereign","Crimson Sovereign","#1d040a","#9b0a23","#ff1731","#ffdbcf"),
  variant("lime_sovereign","Lime Sovereign","#081800","#3a7900","#91ff08","#edffb4"),
  variant("azure_sovereign","Azure Sovereign","#021125","#005398","#00aeff","#aff7ff"),
  variant("violet_sovereign","Violet Sovereign","#180321","#66039c","#c526ff","#ffd4ff")
];
const colors=new Map(sovereigns.map(item=>[item.id,item]));
export const sovereign=skin=>colors.get(skin);
export const bowLight=skin=>colors.get(skin)?.accent??(skin==="emerald_sovereign"?"#00e5c3":skin==="netherwing"?"#24ff83":undefined);
