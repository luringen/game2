import {linkAsync} from "./captain-pass.js";
import {vertex} from "./quay-shaders.js";
import {RISE} from "./quay-geometry.js";
import {shipFragment,teakFragment,seaFragment,displayFragment} from "./ship-shaders.js";
import {bakeProbe,bakeLocal,prepareProbe} from "./pbr-light.js";
import {bindKit,addProps,shipBatches} from "./ship-materials.js";
import {matchDeck} from "./lobby-plan.js";
import {makeBattery} from "./ship-battery.js";
import {makeBloom,prepareBloom} from "./ship-bloom.js";
import {makeSparks,prepareSparks} from "./ship-sparks.js";

const dark=[0,0,0];
function pipeline(gl,fragment,exposure,program){
  const loc=k=>gl.getUniformLocation(program,k);
  gl.useProgram(program);
  const names=["albedoMaps","colors","surfaceMaps","properties","brdfTable","depths","orm","cells",
    "inlayAtlas",null,"slate",null,"shipLight","roomProbe","lampDepth","cabinArt"];
  names.forEach((s,i)=>{if(s)gl.uniform1i(loc(s),i)});
  // Sampler arrays and 2D textures occupy distinct units in each program.
  if(fragment!==teakFragment){
    gl.uniform1i(loc("harbor"),11);
    gl.uniform1i(loc("artwork"),6);
  }
  gl.uniform1i(loc("lounge"),1);
  gl.uniform1f(loc("exposure"),exposure);
  const quality=loc("loungeQuality"),refit=loc("refit");
  const frame=["view","time","flash[0]","flashColor[0]"].map(loc);
  const lid=loc("lid"),opening=loc("vaultOpening"),emissive=loc("selfLit");
  const slots=["style","axis","tint","tile","factors","mapped","channels"].map(loc);
  return {
    setup(extent,lights,duel){
      gl.useProgram(program);
      gl.uniform1i(loc("duelDeck"),duel);
      gl.uniform4fv(loc("extent"),extent);
      gl.uniform4fv(loc("lights[0]"),lights);
    },
    begin(x,y,w,h,t,positions,colors,pose,detail,refitted){
      gl.useProgram(program);
      gl.uniform1i(refit,refitted);
      if(quality)gl.uniform1i(quality,detail);
      gl.uniform4f(frame[0],x,y,w,h);
      gl.uniform1f(frame[1],t);
      gl.uniform4fv(frame[2],positions);gl.uniform3fv(frame[3],colors);
      if(lid)gl.uniform4fv(lid,pose.hinge);
      if(opening)gl.uniform1f(opening,pose.amount);
    },
    set(m){
      gl.uniform1i(slots[0],m.type);gl.uniform1i(slots[1],m.axis);
      gl.uniform3fv(slots[2],m.tint);gl.uniform2fv(slots[3],m.repeat);
      gl.uniform4fv(slots[4],m.params);
      gl.uniform1i(slots[5],m.layer>=0?1:0);
      if(m.channels)gl.uniform4iv(slots[6],m.channels);
      if(emissive)gl.uniform3fv(emissive,m.emissive??dark);
    }
  };
}

export async function prepareShipPass(gl){
  const sources=[shipFragment,teakFragment,seaFragment,displayFragment];
  const [programs,bloom,probe,sparks]=await Promise.all([
    Promise.all(sources.map(fs=>linkAsync(gl,vertex,fs))),
    prepareBloom(gl),prepareProbe(gl),prepareSparks(gl)
  ]);
  return kit=>{
    const passes=sources.map((fs,i)=>pipeline(gl,fs,kit.exposure,programs[i]));
    return makeShipPass(gl,kit,{bloom,probe,sparks},...passes);
  };
}

function makeShipPass(gl,kit,programs,solid,deck,sea,display){
  const {setMaps,finishes,prepareTeak}=bindKit(gl,kit);
  const lobbyGuns=kit.gun&&makeBattery(gl,kit.gun,RISE);
  const matchGuns=kit.matchGun&&makeBattery(gl,kit.matchGun,RISE,matchDeck.battery);
  const gunMaterial=kit.gun&&kit.library.materials.get(kit.gun.name);
  gl.activeTexture(gl.TEXTURE2);
  const harbor=gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.activeTexture(gl.TEXTURE11);gl.bindTexture(gl.TEXTURE_2D,harbor);
  const {lut,saved}=bakeProbe(gl,programs.probe);
  const bloom=makeBloom(gl,programs.bloom);
  // Only the lounge inlay atlas needs this sampler. Leave the shared
  // texture's original sampling state intact for the match deck.
  const cloth=gl.createSampler();
  gl.samplerParameteri(cloth,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const aniso=gl.getExtension("EXT_texture_filter_anisotropic");
  if(aniso)gl.samplerParameterf(cloth,aniso.TEXTURE_MAX_ANISOTROPY_EXT,
    Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const sparks=makeSparks(gl,programs.sparks);
  if(gl.getError()!==gl.NO_ERROR)throw Error("Ship PBR texture or probe upload failed");
  let shadows,batches,battery,duel;
  return {
    lut,bloom,
    attach(mesh,isMatch,moored=false){
      if(isMatch||moored)prepareTeak();
      duel=isMatch;
      battery=duel?matchGuns:lobbyGuns;
      return mesh.batches?mesh:shipBatches(addProps(mesh,kit.props),RISE);
    },
    castShadows(){
      if(battery?.select())battery.draw();
    },
    bake(mesh,extent,detail){
      if(shadows)gl.deleteTexture(shadows);
      // Static map, allocated once when the room loads. Cap the array at
      // roughly 32 MiB for ships with many independent light sources.
      const size=!duel&&detail>=2&&mesh.lights.length<=95?(detail===3?168:144):128;
      shadows=bakeLocal(gl,mesh,battery,size);
      const lights=new Float32Array(mesh.lights.flat());
      sparks.setup(lights,duel);
      for(const p of [solid,deck,sea,display])p.setup(extent,lights,duel);
      batches=mesh.batches.map(group=>{
        const material=kit.library.materials.get(group.name);
        if(!material&&group.name!=="deck")throw Error("Missing material "+group.name);
        const shader=group.name==="deck"?deck:group.name==="sea"?sea:material.type===15?display:solid;
        return {...group,material,shader};
      });
    },
    draw(x,y,w,h,t,positions,colors,clock,open,moored=false,detail=0){
      const refitted=!duel&&!moored;
      gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_2D_ARRAY,finishes);
      gl.bindSampler(8,detail>=2?cloth:null);
      const pose=kit.vault(clock,open);
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,lut);
      let current,previous;
      if(battery?.select(x-12,y-12,x+w+12,y+h+12,true)){
        current=solid;
        solid.begin(x,y,w,h,t,positions,colors,pose,detail,refitted);
        solid.set(gunMaterial);setMaps(gunMaterial.layer);
        battery.draw();
      }
      const visible=b=>b.left<=x+w+12&&b.right>=x-12&&b.top<=y+h+12&&b.bottom>=y-12;
      for(let i=0;i<batches.length;i++){
        const batch=batches[i];
        if(moored&&batch.shader===sea)continue;
        if(!visible(batch))continue;
        if(batch.shader!==current){
          current=batch.shader;
          current.begin(x,y,w,h,t,positions,colors,pose,detail,refitted);
        }
        const m=batch.material;
        if(m&&m!==previous){
          current.set(m);setMaps(m.layer);previous=m;
        }
        // Adjacent visible zones share one sorted index buffer. Combine
        // their ranges without rebuilding a draw list or submitting gaps.
        let count=batch.count;
        if(refitted&&m)while(i+1<batches.length){
          const next=batches[i+1];
          if(next.material!==m||!visible(next))break;
          count+=next.count;
          i++;
        }
        gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,4*batch.start);
      }
      sparks.draw(x,y,w,h,t,pose,refitted);
      gl.bindSampler(8,null);
      bloom(x,y,w,h,moored,positions,detail,false,refitted);
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,saved);
    }
  };
}
