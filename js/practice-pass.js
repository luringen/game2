import {link} from "./captain-pass.js";
import {vertex} from "./quay-shaders.js";
import {practiceFragment,teakFragment} from "./practice-shaders.js";
import {cabin} from "./cabin.js";
import {bakeProbe,bakeLocal,contactArea} from "./practice-light.js";
import {readKit,bindKit,addProps} from "./practice-materials.js";

export async function makePractice(gl){
  const kit=await readKit();
  const floorOnly=!!kit.tiles;
  const program=link(gl,vertex,floorOnly?teakFragment:practiceFragment),loc=k=>gl.getUniformLocation(program,k);
  gl.useProgram(program);
  const names=["stone","colors","harbor","properties","brdfTable","depths","artwork","cells",
    "inlayAtlas","grainMaps","slate","timber","shipLight","roomProbe","lampDepth","closeContact"];
  names.forEach((s,i)=>gl.uniform1i(loc(s),i));
  gl.uniform1i(loc("lounge"),1);
  if(floorOnly)gl.uniform1i(loc("orm"),6);
  else gl.uniform1iv(loc("layers[0]"),kit.ids);
  gl.uniform4fv(loc("contactArea"),contactArea);
  gl.uniform1f(loc("exposure"),kit.exposure);
  gl.uniform1f(loc("opacity"),1);
  const sampler=bindKit(gl,kit);
  const {lut,saved}=bakeProbe(gl);
  if(gl.getError()!==gl.NO_ERROR)throw Error("Practice texture or probe upload failed");
  const frame=["view","time","broken","flash[0]","flashColor[0]"].map(loc);
  const left=cabin.range.upperJamb[0]+cabin.range.upperJamb[2],right=cabin.range.east[0];
  const top=cabin.range.north[1],bottom=cabin.range.south[1]+cabin.range.south[3]/2;
  let shadows,original,count;
  const floor=gl.createBuffer();
  return {
    floorOnly,
    attach(mesh){return addProps(mesh,kit.props)},
    bake(mesh,extent,draw){
      shadows?.dispose();
      if(floorOnly){
        const deck=[];
        for(let i=mesh.cabinEnd;i<mesh.oceanStart;i+=3){
          if(mesh.vertices[mesh.indices[i]*13+11]===5)deck.push(mesh.indices[i],mesh.indices[i+1],mesh.indices[i+2]);
        }
        count=deck.length;
        original=gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,floor);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(deck),gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,original);
      }
      shadows=bakeLocal(gl,mesh,()=>{
        draw();
        if(mesh.propStart)gl.drawElements(gl.TRIANGLES,mesh.indices.length-mesh.propStart,gl.UNSIGNED_INT,4*mesh.propStart);
      });
      const ids=new Int32Array(128).fill(-1);
      shadows.ids.forEach((light,i)=>{ids[light]=i});
      gl.useProgram(program);
      gl.uniform4iv(loc("localLights[0]"),ids);
      gl.uniform4fv(loc("extent"),extent);
      gl.uniform4fv(loc("lights[0]"),new Float32Array(mesh.lights.flat()));
    },
    visible(x,y,w,h){return floorOnly?x<right&&x+w>left&&y<bottom&&y+h>top:x<3380&&x+w>2632&&y<960&&y+h>-53},
    begin(x,y,w,h,t,broken,positions,colors){
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,lut);
      gl.bindSampler(11,sampler);
      gl.uniform4f(frame[0],x,y,w,h);
      gl.uniform1f(frame[1],t);gl.uniform1i(frame[2],broken);
      gl.uniform4fv(frame[3],positions);gl.uniform3fv(frame[4],colors);
    },
    drawDeck(x,y,w,h,width,height){
      // Reuse the ship's exact triangles. LESS rejects the old coplanar
      // deck inside this scissor while the original pass fills the outside.
      const X=v=>Math.round(width*(v-x)/w),Y=v=>Math.round(height*(1-(v-y)/h));
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(X(left),Y(bottom),X(right)-X(left),Y(top)-Y(bottom));
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,floor);
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,original);
      gl.disable(gl.SCISSOR_TEST);
    },
    end(){
      gl.bindSampler(11,null);
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,saved);
    }
  };
}
