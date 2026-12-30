// Build the Model Map wall material planes at native 4096 resolution.
// Four packed PNGs hold independent full-frame scalar maps. A fifth holds
// the stair lantern in RGBA. Only the two brush sources are bitmaps.
// Sample their painted grain at its original texel density.
const fs=require("node:fs");
const {crc32,deflateSync}=require("node:zlib");
const {chromium}=require("playwright-core");
const N=4096;

async function paint({name,size,images}){
  const c=document.createElement("canvas");
  c.width=c.height=size;
  const g=c.getContext("2d",{willReadFrequently:true,alpha:false});
  const field=new Uint8Array(size*size*4);
  const grey=t=>"rgb("+t+" "+t+" "+t+")";
  function gradient(r,...points){
    for(const [t,value] of points)r.addColorStop(t,grey(value));
    return r;
  }
  const vertical=(...stops)=>gradient(g.createLinearGradient(0,0,0,256),...stops);
  const horizontal=(...stops)=>gradient(g.createLinearGradient(0,0,128,0),...stops);
  const color=p=>typeof p==="number"?grey(p):p;
  function paintPath(d,p,edge,line=1){
    const path=typeof d==="string"?new Path2D(d):d;
    if(p!==null){g.fillStyle=color(p);g.fill(path)}
    if(edge!=null){g.lineWidth=line;g.strokeStyle=color(edge);g.stroke(path)}
  }
  function dot(x,y,r,p){
    const path=new Path2D();path.arc(x,y,r,0,Math.PI*2);paintPath(path,p);
  }
  function shadow(y,blur,draw){
    g.save();g.shadowColor="#000b";g.shadowBlur=blur*size/256;g.shadowOffsetY=y*size/256;
    draw();g.restore();
  }
  function channel(i,fn){
    g.setTransform(size/128,0,0,size/256,0,0);
    g.fillStyle="black";g.fillRect(0,0,128,256);g.lineJoin="round";g.lineCap="round";
    fn();
    const raw=g.getImageData(0,0,size,size).data;
    for(let n=i;n<field.length;n+=4)field[n]=raw[n-i];
  }
  // Chamfered faces. Margins are designed for the aspect of each stone
  // as seen in the orthographic camera, including a hand-cut arris.
  function slab(top,body,foot,w,h,glint,chipped=true){
    const p=new Path2D();p.roundRect(0,0,128,256,[{x:w*2,y:h*2}]);
    paintPath(p,vertical([0,top],[.48,body],[1,foot]));
    g.save();g.clip(p);g.globalCompositeOperation="multiply";
    g.fillStyle=horizontal([0,103],[.036,216],[.12,254],[.47,243],[.83,253],[.962,210],[1,118]);
    g.fillRect(0,0,128,256);g.restore();
    const inset=new Path2D();inset.roundRect(w,h,128-2*w,256-2*h,[{x:w*1.6,y:h*1.5}]);
    paintPath(inset,null,vertical([0,glint],[.12,body+6],[.63,foot],[.96,foot-23],[1,42]),w*1.4);
    g.save();g.scale(1,h/w);
    // The full-width stair nosing has a clean edge. Repeating the same
    // few nicks on every tread would form a vertical dotted line.
    if(chipped){
      paintPath("M2 1.1 L20 1.1 22 1.9 23 1.2 42 1.3 46 2.4 47.1 1.3 85 1.3 86 1.9 90 1.15 116 1.1 117.3 2 118 1.1 126 1.3",
        null,glint,w*.66);
    }
    g.restore();
  }
  if(name==="blocks"){
    channel(0,()=>slab(64,104,89,1.15,7,158));
    channel(1,()=>slab(115,75,47,.87,10,218));
    channel(2,()=>{
      slab(47,104,64,2.1,2.3,124);
      paintPath("M4 20 L5 104 8 109 4 108 3 182 M123 66 L122 186 119 189 123 188 124 237",null,151,.84);
    });
    channel(3,()=>slab(134,93,65,.66,14,211));
  }
  if(name==="crowns"){
    channel(0,()=>{
      slab(134,159,175,1.15,4,203);
      paintPath("M2 248 L33 249 38 244 41 249 68 249 71 245 73 249 103 249 107 239 108 245 112 248 126 249",null,236,1.54);
    });
    channel(1,()=>{
      slab(149,168,181,1.9,3,226);
      paintPath("M3 252 L24 251 29 247 30 242 32 251 48 251 52 247 54 251 84 252 96 245 99 250 122 251",null,243,1.88);
      paintPath("M3 248 L4 210 8 202 4 201 3 74",null,229,1.1);
    });
    channel(2,()=>slab(57,147,123,.37,11,190,false));
    channel(3,()=>{
      paintPath("M0 0 H128 V256 H0Z",horizontal([0,159],[.19,227],[.41,149],[.61,181],[.88,88],[1,209]));
      paintPath("M15 0 L50 256 49 14 56 229 108 0",null,246,3);
    });
  }
  if(name==="carving"){
    // Wide frieze, in its own 6:1 drawing plane.
    channel(0,()=>{
      slab(52,88,68,.65,6,98);
      g.scale(.25,256/82);
      const curl="M-5 25 C67 100 109 6 169 6 C211 6 222 41 203 44 C193 46 190 34 180 33 C134 29 69 119 -5 47 Z";
      function roll(){
        shadow(6,7,()=>paintPath(curl,64,27,3));
        paintPath(curl,gradient(g.createLinearGradient(0,6,5,72),[0,190],[.25,99],[.33,169],[.56,101],[.81,122],[1,54]),73,1);
        paintPath("M-4 26 C67 100 109 6 169 6 C198 6 217 26 207 40",null,211,2);
        paintPath("M-4 38 C64 114 130 12 171 18 Q193 17 200 33",null,172,1.6);
      }
      g.save();g.translate(512,0);g.scale(-1,1);roll();g.restore();
      const long="M149 43 C194 109 299 -44 383 25 C418 54 504 61 492 28 Q483 13 468 28 C473 7 507 4 510 33 C513 72 445 91 366 52 C281 12 183 135 149 43Z";
      shadow(6,7,()=>paintPath(long,69,32,3));
      paintPath(long,gradient(g.createLinearGradient(0,9,0,78),[0,194],[.39,124],[.56,169],[.8,94],[1,52]));
      paintPath("M153 48 C203 101 299 -44 383 25 C418 54 500 60 493 30 M470 24 Q496 0 508 26",null,207,2);
      paintPath("M160 53 C217 109 300 -15 379 35 C422 62 498 68 502 32",null,105,4);
      paintPath("M163 53 C220 104 300 -18 379 33 C422 60 498 66 501 32",null,196,1.6);
      roll();
    });
    // The breakers are separate overlapping ridges, with a bright crest,
    // a shaded undercut and a narrow highlight along the rolling edge.
    channel(1,()=>{
      slab(47,101,64,2,2,109);
      g.translate(0,23);g.scale(1,233/256);
      const ridge=(d,glint,fill)=>{
        shadow(4,7,()=>paintPath(d,fill,37,2.5));
        paintPath(d,fill);paintPath(glint,null,208,2.2);
        g.save();g.translate(.45,1.9);paintPath(glint,null,145,1);g.restore();
      };
      ridge("M1 256 L1 147 Q0 83 40 95 C-4 56 101 60 117 112 C81 123 86 171 132 183 L132 256Z",
        "M2 175 Q-3 85 40 95 C10 66 94 58 116 112",
        vertical([.28,188],[.46,73],[.76,131],[1,62]));
      ridge("M130 236 C79 196 23 119 89 108 C73 135 82 176 132 193Z",
        "M130 207 C77 181 72 136 89 108",horizontal([.3,54],[.69,107],[.83,157],[1,74]));
      ridge("M81 256 C-14 208 6 105 93 111 C48 136 70 179 126 221 L131 261Z",
        "M127 233 C54 175 55 131 93 111",horizontal([.08,58],[.39,143],[.65,79],[1,137]));
      ridge("M31 256 C-24 185 -6 92 65 87 C109 79 133 122 109 136 Q93 143 84 125 C37 123 15 200 103 258 Z",
        "M4 195 C-6 125 23 85 71 86 C104 83 128 115 109 133",
        vertical([.32,199],[.44,124],[.56,57],[.76,140],[.99,51]));
      ridge("M75 256 C-5 208 0 110 75 101 C98 98 110 114 103 126 C67 93 5 186 115 258Z",
        "M68 252 C-7 196 13 108 74 101 Q99 99 103 119",
        horizontal([.11,198],[.36,134],[.67,92],[1,43]));
      paintPath("M107 252 C21 193 40 117 85 114",null,174,2);
    });
    channel(2,()=>{
      g.translate(92,63);g.rotate(.26);g.scale(.55,1.10);
      const leaf="M0 -46 L9 -21 19 -29 14 -6 33 -21 30 -9 46 -11 31 6 36 10 13 14 21 29 1 17 -16 29 -15 17 -39 15 -31 9 -49 -6 -32 -8 -33 -20 -10 -6 -12 -32 -6 -23Z";
      shadow(2,2,()=>paintPath(leaf,vertical([0,179],[.15,101])));
      for(const [x,y] of [[0,-46],[19,-29],[46,-11],[21,29],[-16,29],[-49,-6],[-12,-32]]){
        paintPath("M0 10L"+x+" "+y+"L"+(x-1)+" "+(y+6)+"Z",233);
        paintPath("M0 10L"+x+" "+y,null,113,1);
      }
      paintPath("M0 -38Q-4 5 2 44",null,202,2);
      g.translate(-64,105);g.rotate(-1.3);g.scale(.58,.58);
      shadow(2,2,()=>paintPath(leaf,166,96,1));
      paintPath("M0 -38Q-4 5 2 44 M-44 -5L0 9 44 -8",null,237,2);
    });
    channel(3,()=>{
      let seed=45;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      g.scale(1,2);
      for(let j=0;j<4;j++){
        for(let i=0;i<800;i++){
          const x=rnd()*128;
          const bank=3.1+3.1*Math.cos(x*.054)+2.*Math.cos(x*.39);
          if(rnd()<.48)dot(x,bank+rnd()*3,rnd()*1.14,155+rnd()*100);
          dot(x,rnd()*bank,rnd()*2.75,121+rnd()*134);
        }
        g.translate(128,0);g.rotate(Math.PI/2);
      }
    });
  }
  if(name==="mineral"){
    for(const [layer,src] of images.entries()){
      const img=new Image();img.src=src;await img.decode();
      // Feather 1:1 brush impressions at different offsets. Their 160px
      // overlap is inside the painting, including the outermost edges.
      channel(layer,()=>{
        g.resetTransform();
        const n=948,stride=788;
        if(img.width<n||img.height<n)throw Error("Need a 1:1 brush source");
        const tile=document.createElement("canvas");tile.width=tile.height=n;
        const t=tile.getContext("2d",{willReadFrequently:true});
        for(let j=-1;j*stride<size;j++)for(let i=-1;i*stride<size;i++){
          const ox=(i*173+j*157+2200)%(img.width-n),oy=(j*237+i*211+1735)%(img.height-n);
          t.drawImage(img,-ox,-oy);
          const data=t.getImageData(0,0,n,n);
          for(let k=0;k<data.data.length;k+=4){
            const x=k/4%n,y=Math.floor(k/4/n);
            const f=Math.min(1,x/(n-stride),y/(n-stride));
            data.data[k+3]=255*f*f*(3-2*f);
            data.data[k]=data.data[k+1];
          }
          t.putImageData(data,0,0);
          g.drawImage(tile,stride*i,stride*j);
        }
      });
    }
    channel(2,()=>{
      const diamond="M64 2 L95 54 64 105 33 54Z";
      shadow(6,5,()=>paintPath(diamond,83,3,4));
      paintPath(diamond,horizontal([.22,21],[.34,88],[.48,52],[.56,36],[.7,79],[.81,30]),22,1.2);
      paintPath("M34 54L64 3 94 54",null,159,1.48);
      paintPath("M34 54L64 103 94 54",null,91,.99);
      paintPath("M64 17L85 54 64 90 43 54Z",16,132,1.2);
      for(const [x,y] of [[64,12],[64,95],[39,54],[89,54]]){
        dot(x,y,3.54,17);dot(x,y,2.77,100);dot(x-.3,y-.88,1.87,205);dot(x,y,.94,54);
      }
    });
    channel(3,()=>{
      paintPath("M64 21L83 54 64 86 45 54Z",128);
      for(const [d,z] of [["M45 54L64 21 59 51Z",192],["M59 51L64 21 69 51Z",247],
          ["M64 21L83 54 69 51Z",171],["M45 54L59 51 64 86Z",95],["M83 54L69 51 64 86Z",66],
          ["M59 51L69 51 64 86Z",151]])paintPath(d,z);
      paintPath("M45 54L64 21 83 54 M45 54L59 51 69 51 83 54 M59 51L64 86",null,253,1.15);
      dot(61,46,2.55,255);
    });
  }
  if(name==="lantern"){
    // Straight alpha for the iron cage. Paint the panes and the hardware
    // directly at level zero, independently of the lamps on the wooden decks.
    const glass=document.createElement("canvas");
    glass.width=glass.height=size;
    const c=glass.getContext("2d",{willReadFrequently:true});
    c.scale(size/150,size/250);
    c.lineJoin="round";c.lineCap="round";
    function path(d,fill,stroke="#0c121b",width=3){
      const shape=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(shape)}
      if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(shape)}
    }
    function blend(r,...colors){
      colors.forEach((v,i)=>r.addColorStop(i/(colors.length-1),v));
      return r;
    }
    const steel=blend(c.createLinearGradient(22,0,131,0),
      "#0a101d","#434956","#23252d","#575863","#232533","#0a0c12","#4b4d55");
    const bronze=blend(c.createLinearGradient(19,0,132,0),
      "#33232a","#986747","#ede1ab","#a27442","#422424","#99613c");
    const pane=blend(c.createRadialGradient(69,162,0,70,153,59),
      "#ffffdd","#ffe991","#ffbd44","#ff7b08","#9b3005");
    function pin(x,y,r){
      c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=bronze;c.fill();
      c.strokeStyle="#251918";c.lineWidth=1;c.stroke();
      c.beginPath();c.arc(x-r*.31,y-r*.38,r*.31,0,7);c.fillStyle="#fff4be";c.fill();
    }
    // Bracket and forged suspension ring
    path("M125 9 L144 4 144 116 125 110 119 100 119 19Z",steel);
    pin(133,17,5);pin(133,104,5);
    path("M67 52 C51 25 78 -6 99 24 Q111 42 122 29 L126 47 Q109 54 89 33 Q72 19 75 50Z",steel);
    path("M61 32 Q70 4 95 25",null,"#838588",2);
    path("M68 35 A19 19 0 1 1 67.9 35",null,"#0b0e1a",11);
    path("M68 35 A19 19 0 1 1 67.9 35",null,bronze,6);
    // Hexagonal foot and hood, drawn from the game camera
    path("M43 213 L69 243 94 214Z",steel);
    pin(68,234,6);
    path("M11 202 L122 202 118 216 90 225 44 225 15 215Z",steel);
    path("M9 199 L124 199 122 208 92 217 42 217 10 208Z",bronze);
    path("M14 101 L121 101 118 202 88 211 44 211 18 204Z",steel);
    path("M21 115 L39 124 40 200 23 195Z",pane,"#512509");
    path("M46 125 H89 V204 H46Z",pane,"#7f4516");
    path("M97 124 L115 115 112 194 97 200Z",pane,"#612612");
    path("M49 193 V129 H86 M100 194 V129 L111 123 M25 187 L24 122 36 129",null,"#ffe7a0",2.5);
    path("M67 139 Q70 155 79 168 Q84 193 67 196 Q52 193 57 170 Q64 163 67 139Z","#fffbd1",null);
    path("M8 106 Q7 98 18 92 L57 65 78 65 117 92 Q130 99 126 107 L94 120 39 120Z",steel);
    path("M13 100 L58 69 37 108Z","#5f5e63","#988361",1.3);
    path("M39 109 L59 70 H75 L92 109Z","#323541","#87817b",2);
    path("M78 70 L117 96 95 109Z","#131823","#55473c",1.6);
    path("M8 98 L39 110 94 110 126 98 126 105 93 118 39 118 8 105Z",bronze);
    path("M47 64 L51 58 H84 L88 64 84 73 51 73Z",steel);
    path("M42 117 H93 M40 210 H94",null,"#ac8153",2.3);
    for(const x of [19,43,93,116])for(const y of [114,205])pin(x,y,3.8);
    field.set(c.getImageData(0,0,size,size).data);
  }
  window.field=field;
}

function png(bytes){
  const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b};
  function chunk(name,data){
    const body=Buffer.concat([Buffer.from(name),data]);
    return Buffer.concat([u32(data.length),body,u32(crc32(body))]);
  }
  // Sub filter preserves every data byte, including RGB under zero alpha.
  const stride=4*N,raw=Buffer.alloc(N*(stride+1));
  for(let y=0;y<N;y++){
    const start=y*stride,dest=start+y;
    raw[dest]=1;
    for(let x=0;x<stride;x++)raw[dest+x+1]=bytes[start+x]-(x>=4?bytes[start+x-4]:0);
  }
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk("IHDR",Buffer.concat([u32(N),u32(N),Buffer.from([8,6,0,0,0])])),
    chunk("IDAT",deflateSync(raw)),chunk("IEND",Buffer.alloc(0))]);
}
(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try{
    const page=await browser.newPage();
    for(const name of ["blocks","crowns","carving","mineral","lantern"]){
      if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue;
      const images=name==="mineral"?["cleft-basalt","silver-slate"].map(key=>
        "data:image/png;base64,"+fs.readFileSync("art/model-map/"+key+".png").toString("base64")):[];
      await page.evaluate(paint,{name,size:N,images});
      const parts=[];
      for(let i=0;i<N*N*4;i+=1<<22){
        const encoded=await page.evaluate(offset=>{
          let part="";
          for(let j=0;j<1<<22;j+=32768)part+=String.fromCharCode(...window.field.subarray(offset+j,offset+j+32768));
          return btoa(part);
        },i);
        parts.push(Buffer.from(encoded,"base64"));
      }
      const file=png(Buffer.concat(parts));
      fs.writeFileSync("img/model-map/basalt-"+name+".png",file);
      console.log(name,N,N,file.length);
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
