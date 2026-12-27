// Local Z runs up the shaft. The striking faces start above the last
// metal collar. Keep the handle, butt, grip sockets and UVs untouched.
export const neck=.745,headWidth=1.56,headDepth=1.464,headHeight=1.416;
export const headZ=z=>neck+(z-neck)*headHeight;
export const headCenter=headZ(.95);

// Operate once on the decoded, rigid 24-byte weapon stream, before GPU
// upload. Correct normals with the inverse transpose of the head scale.
export function shapeHammer(bytes){
  const mesh=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  for(let i=0;i<mesh.byteLength;i+=24){
    const z=mesh.getInt16(i+4,true)/16384;
    if(z<neck)continue;
    mesh.setInt16(i,Math.round(mesh.getInt16(i,true)*headWidth),true);
    mesh.setInt16(i+2,Math.round(mesh.getInt16(i+2,true)*headDepth),true);
    mesh.setInt16(i+4,Math.round(headZ(z)*16384),true);
    const x=mesh.getInt8(i+6)/headWidth,y=mesh.getInt8(i+7)/headDepth,n=mesh.getInt8(i+8)/headHeight;
    const k=127/(Math.hypot(x,y,n)||1);
    mesh.setInt8(i+6,Math.round(k*x));
    mesh.setInt8(i+7,Math.round(k*y));
    mesh.setInt8(i+8,Math.round(k*n));
  }
}
