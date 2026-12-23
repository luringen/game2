import {deckGuns} from "./ship.js";

// Set the two carriages below the masts slightly inboard to clear the
// flared mast shoes. All four wheel contacts stay inside the original box.
const port=deckGuns.filter(([, ,sign])=>sign<0);
const lobbyMounts=deckGuns.map(gun=>{
  const [x,y,sign]=gun;
  return gun===port[0]||gun===port.at(-1)?[x,y+17,sign]:gun;
});

// Shared layout for both the quay's default VAO and the battery VAO.
export function bindMesh(gl){
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  for(const [i,n,offset] of [[0,3,0],[1,3,3],[2,2,6],[3,3,8],[4,2,11]]){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,n,gl.FLOAT,false,52,offset*4);
  }
}

// One indexed mesh and one short list of centres and facing signs. Upload
// only when the set changes. Static shadow passes use the same instances.
export function makeBattery(gl,{vertices,indices},rise,mountsOnDeck=lobbyMounts){
  const vao=gl.createVertexArray(),instances=gl.createBuffer();
  const prev=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  gl.bindVertexArray(vao);
  bindMesh(gl);
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  const mounts=new Float32Array(mountsOnDeck.length*4);
  gl.bindBuffer(gl.ARRAY_BUFFER,instances);
  gl.bufferData(gl.ARRAY_BUFFER,mounts.byteLength,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(5);
  gl.vertexAttribPointer(5,4,gl.FLOAT,false,16,0);
  gl.vertexAttribDivisor(5,1);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER,prev);

  let width=0,depth=0,height=0,mask=0,count=0;
  for(let i=0;i<vertices.length;i+=13){
    width=Math.max(width,Math.abs(vertices[i]));
    depth=Math.max(depth,Math.abs(vertices[i+1]));
    height=Math.max(height,vertices[i+2]);
  }
  return {
    select(left=-Infinity,top=-Infinity,right=Infinity,bottom=Infinity,projected=false){
      if(projected)bottom+=height*rise;
      let next=0,n=0;
      for(let i=0;i<mountsOnDeck.length;i++){
        const [x,y,sign]=mountsOnDeck[i];
        if(x+width<left||x-width>right||y+depth<top||y-depth>bottom)continue;
        mounts[n++]=x;mounts[n++]=y;mounts[n++]=0;mounts[n++]=sign;
        next|=1<<i;
      }
      if(next&&next!==mask){
        gl.bindBuffer(gl.COPY_WRITE_BUFFER,instances);
        gl.bufferSubData(gl.COPY_WRITE_BUFFER,0,mounts,0,n);
        gl.bindBuffer(gl.COPY_WRITE_BUFFER,null);
      }
      mask=next;
      count=n/4;
      return count;
    },
    draw(){
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0,count);
      gl.bindVertexArray(null);
    }
  };
}
