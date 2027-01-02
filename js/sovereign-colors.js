// Reuse the four matching network slots so existing clients and saved
// selections keep their colour family. Art and materials are local.
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
function variant(id,name,ink,silk,metal,accent,highlight){
  const face="img/"+name.toLowerCase().replaceAll(" ","-")+"-face.webp?v=2";
  return {id,name,accent,face,rim:rgb(accent),silk:rgb(silk),metal:rgb(metal),
    palette:[ink,silk,accent,highlight]};
}
export const sovereigns=[
  variant("emerald_sovereign","Tidebound","#021b25","#087483","#edaa65","#10e3e3","#ceffff"),
  variant("violet_sovereign","Night Orchid","#1d092b","#743c89","#e3aa91","#cc57ff","#ffdbff"),
  variant("crimson_sovereign","Cinder Rose","#29060f","#982033","#f2a854","#ff501d","#ffdf90"),
  variant("azure_sovereign","Stormglass","#041833","#1554a3","#c9d6ec","#159aff","#b6f5ff")
];
const colors=new Map(sovereigns.map(item=>[item.id,item]));
export const sovereign=skin=>colors.get(skin);
export const bowLight=skin=>sovereign(skin)?.accent;
