// Opaque painted colour only. Tangent normals, masks and alpha-tested
// cutouts stay uncompressed. BC7 mode 6 uses two RGBA endpoints and one
// four-bit weight per texel (three bits for the first texel).
function blocks(src,n,dst,at){
  const weights=new Int32Array(16);
  const step=Math.min(4,n);
  for(let y=0;y<n;y+=step)for(let x=0;x<n;x+=step){
    let lo=1024,hi=-1,a=0,b=0,j=0;
    for(let v=0;v<4;v++)for(let u=0;u<4;u++){
      const k=4*((y+v%step)*n+x+u%step);
      const l=src[k]+2*src[k+1]+src[k+2];
      weights[j++]=l;
      if(l<lo){lo=l;a=k}
      if(l>hi){hi=l;b=k}
    }
    // Orient the colour line so that the anchor's top bit is always 0.
    if(2*weights[0]>lo+hi){const p=a;a=b;b=p;const q=lo;lo=hi;hi=q}
    const r=src[a]>>1,g=src[a+1]>>1,b0=src[a+2]>>1;
    const R=src[b]>>1,G=src[b+1]>>1,B=src[b+2]>>1;
    dst[at++]=64|(r<<7)|(R<<14)|(g<<21)|(G<<28);
    dst[at++]=(G>>4)|(b0<<3)|(B<<10)|0xfffe0000;
    const scale=hi===lo?0:15/(hi-lo);
    let first=1,last=0;
    for(let i=0;i<8;i++){
      const s=i*4;
      first|=Math.round((weights[i]-lo)*scale)<<(s||1);
      last|=Math.round((weights[i+8]-lo)*scale)<<s;
    }
    dst[at++]=first;dst[at++]=last;
  }
}

// Each level contains all layers, so one transfer and one GL upload per
// level suffice. Downsample the uncompressed painting, never BC7 output.
export function compressColor(n,count){
  const levels=[];
  let bytes=0;
  for(let d=n;d;d>>=1){
    const stride=Math.max(4,d)**2;
    levels.push({d,stride,start:bytes});
    bytes+=count*stride;
  }
  const data=new Uint8Array(bytes),words=new Uint32Array(data.buffer);
  function write(src,layer){
    for(const {d,stride,start} of levels){
      blocks(src,d,words,(start+stride*layer)/4);
      if(d===1)break;
      for(let y=0,j=0;y<d;y+=2)for(let i=4*y*d;i<4*(y+1)*d;i+=8){
        const k=i+d*4;
        for(let c=0;c<3;c++)src[j+c]=(src[i+c]+src[i+c+4]+src[k+c]+src[k+c+4]+2)>>2;
        j+=4;
      }
    }
  }
  return {data,levels,write};
}
