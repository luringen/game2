// Bind-space masks follow the existing rig. All dyes sample the original
// albedo, normal and packed roughness at the existing UVs.
export const wardenArmor=`
if(dye.w>0.){
  bool frost=dye.w==3.;
  vec3 dark=frost?vec3(.061,.108,.179):dye.w==2.?vec3(.075,.052,.11):vec3(.067,.047,.060);
  vec3 metal=frost?vec3(.56,.69,.83):dye.w==2.?vec3(.49,.43,.57):vec3(.44,.35,.36);
  float relief=clamp(steel*.24+trim*.59+value*.47,.0,1.1);
  float bevel=smoothstep(.22,.62,value)*(.28+.72*rim);
  vec3 shell=mix(dark,metal,relief)*(.53+.53*enamel)*(.66+.46*smoothstep(-.4,.9,key));
  shell+=metal*(.28*sheen+.26*rim+.17*bevel);
  float phase=sin(14.*rest.z+5.*rest.x-3.1*storm.x);
  float vents=smoothstep(.015,.074,green)*smoothstep(.056,.18,base.g);
  float edge=smoothstep(.29,.82,abs(rest.x))*smoothstep(-.3,.04,-rest.z);
  shell+=dye.rgb*(.058*rim+.065*bevel+.44*edge*(rim+.38*trim)+.52*vents)*pulse;
  if(frost)shell+=vec3(.32,.43,.54)*smoothstep(.44,.9,N.y)*(.24+.54*trim);
  vec3 core=dye.w==1.?vec3(1.,.62,.12):mix(dye.rgb,vec3(1.),.64);
  energy=mix(dye.rgb*1.35,core,max(eye,smoothstep(.49,1.,base.g)*.62));
  lit=mix(shell,energy*(pulse+.095*phase+.28*light.y),max(max(aura,magic),vents*.85));
}`;

export const infernaCloth=`
if(dye.w>0.){
  bool jade=dye.w==2.,sky=dye.w==3.;
  vec3 trim=jade?vec3(1.,.72,.27):sky?vec3(1.,.74,.37):vec3(.84,.72,.92);
  vec3 lapel=jade?vec3(.032,.35,.236):sky?vec3(1.37,1.31,1.21):vec3(.19,.084,.295);
  vec3 under=jade?vec3(.035,.12,.112):sky?vec3(.053,.102,.23):vec3(.092,.066,.135);
  float v=dot(base,vec3(.53,.34,.13));
  float red=smoothstep(.046,.22,base.r-base.g)*smoothstep(.08,.31,base.r-base.g*1.65);
  float band=smoothstep(.29,.65,base.b)*(1.-smoothstep(.09,.24,base.r-base.b));
  float folds=clamp(.25+base.r*1.23+base.g*.38,0.,1.38);
  float sun=clamp(.48+.69*smoothstep(-.56,.86,key)+.24*glint,.17,1.19);
  float seam=smoothstep(.16,.38,base.g)*smoothstep(.1,.24,base.g-base.b)*smoothstep(.09,.28,base.r-base.b);
  // Only cloth and fittings. Exclude the face and both bare upper arms.
  float belt=1.-smoothstep(.02,.21,rest.z);
  float chest=1.-smoothstep(.19,.32,abs(rest.x));
  float gear=max(belt,chest*(1.-smoothstep(.56,.64,rest.z)));
  float wrap=max(gear,smoothstep(.08,.19,base.r-2.15*base.g));
  vec3 panel=mix(under,lapel,smoothstep(.09,.67,base.r));
  lit=mix(lit,panel*folds*sun+trim*.09*rim,max(red*wrap,smoothstep(.065,.19,base.r-2.46*base.g)));
  lit=mix(lit,under*(.55+v*1.4)*sun,band*gear);
  float gilding=seam*max(belt,handWeight);
  float shoulder=smoothstep(.13,.21,-rest.x)*(1.-smoothstep(.35,.48,-rest.x))*smoothstep(.39,.48,rest.z);
  lit=mix(lit,mix(under,trim,clamp(v*v*1.5+rim*.4,0.,1.))*sun,shoulder*smoothstep(.05,.21,base.r-base.b)*smoothstep(.05,.14,base.g-base.b));
  lit=mix(lit,trim*(.31+v)*sun+vec3(.26*glint+.13*rim),gilding);
  float shadow=smoothstep(.0,.075,v)*(1.-smoothstep(.12,.22,v));
  lit+=under*shadow*gear*.44;
  lit+=dye.rgb*rim*(.052+.10*light.y);
}`;

export const tidalSilk=`
if(dye.w>0.){
  bool pearl=dye.w==2.,jade=dye.w==3.;
  vec3 silk=pearl?vec3(.94,.93,.91):jade?vec3(.036,.39,.357):vec3(.058,.203,.34);
  vec3 navy=pearl?vec3(.102,.216,.382):jade?vec3(.035,.118,.123):vec3(.033,.073,.152);
  vec3 trim=pearl?vec3(1.,.837,.59):jade?vec3(.97,.718,.36):vec3(.74,.664,.53);
  float v=dot(base,vec3(.205,.606,.189));
  float sun=.57+.62*smoothstep(-.5,.9,key);
  float aqua=smoothstep(.043,.235,base.g-base.r)*smoothstep(.033,.177,base.b-base.r);
  float violet=smoothstep(.009,.058,base.b-base.g)*smoothstep(.015,.092,base.b-base.r*.81);
  float gold=smoothstep(.082,.235,base.g-base.b)*smoothstep(.102,.36,base.r-base.b);
  vec3 brocade=mix(navy,silk,smoothstep(.06,.68,v));
  brocade*=sun*(.57+.65*v);
  brocade+=dye.rgb*smoothstep(.61,.97,base.g)*(.17+.37*rim+crest*.48);
  lit=mix(lit,navy*sun*(.61+v*2.15)+rim*silk*.24,violet);
  lit=mix(lit,brocade,aqua);
  lit+=dye.rgb*aqua*.12*rim;
  lit=mix(lit,trim*sun*(.22+v)+glint*.26+rim*.09,gold);
  lit+=dye.rgb*rim*rim*(.082+.24*light.y);
}`;
