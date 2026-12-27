// Distances in chart units, measured outwards from the compass.
// A stroke is specified by its centreline and changing half widths. Smooth
// both banks independently so a sandbar can taper into just one of them.
function bank(path,cx,cy,sx,sy,points){
  const sides=[[],[]];
  for(let i=0;i<points.length;i++){
    const [x,y,r]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],s=r/Math.hypot(dx,dy);
    for(const j of [0,1]){
      const f=j?s:-s;
      sides[j].push([cx+sx*(x+dy*f),cy+sy*(y-dx*f)]);
    }
  }
  const rim=sides[0].concat(sides[1].reverse());
  // All subpaths use the same winding, including mirrored crossings.
  if(sx*sy>0)rim.reverse();
  const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  path.moveTo(...mid(rim.at(-1),rim[0]));
  for(let i=0;i<rim.length;i++)path.quadraticCurveTo(...rim[i],...mid(rim[i],rim[(i+1)%rim.length]));
  path.closePath();
}

function pool(path,x,y,a,b,angle=0){
  path.moveTo(x+a*Math.cos(angle),y+a*Math.sin(angle));
  path.ellipse(x,y,a,b,angle,0,Math.PI*2);
  path.closePath();
}

export function terrainPlan({center:[cx,cy],bases,camps,runes,footings}){
  const road=new Path2D(),flags=new Path2D(),moss=new Path2D(),reef=new Path2D(),roots=new Path2D();
  for(const [x,y,a,b,kind] of footings){
    if(kind==="base"||Math.hypot(x-cx,(y-cy)/.754)<179)continue;
    const skirt=kind==="grove"?15:kind==="ruin"?6:10;
    const lean=Math.sin(.04*x+.07*y);
    pool(roots,x+4*lean,y+2,a*.54+skirt,b*.52+skirt,.17*lean);
    if(kind==="grove"||kind==="rock")pool(moss,x-5*lean,y+4,a*.59+24,b*.55+19,-.32*lean);
  }
  for(const [x,y,a,b] of camps){
    const lean=Math.sign((x-cx)*(y-cy));
    pool(flags,x,y,a*.35,b*.39,.18*lean);
    pool(moss,x,y,a*.47,b*.49,.14*lean);
  }
  for(const {court:[x,y]} of bases)pool(road,x,y,102,84);
  for(const [x,y] of runes)pool(road,x,y,66,50);

  // The narrows at either end of the sunken arena open into a paved
  // junction. Let the north and south banks meander independently.
  for(const sy of [-1,1]){
    bank(road,cx,cy,1,sy,[[0,115,55],[0,203,62],[sy*7,241,78],
      [-sy*5,301,40],[sy*4,372,59],[0,431,46],[0,530,48]]);
  }
  for(const sx of [-1,1]){
    bank(road,cx,cy,sx,1,[[280,0,26],[333,0,65],[397,7*sx,47],[492,0,60],[535,0,34]]);
    for(const sy of [-1,1]){
      const draw=(layer,...p)=>bank(layer,cx,cy,sx,sy,p);
      const north=sy<0,east=sx>0;
      // The long promenade breaks at the treasury and sweeps down the
      // coast, leaving two smaller entrances into the guarded coves.
      draw(road,[-48,384,51],[61,379,53],[144,north?389:399,32],[215,400,40],
        [277,399,east?54:39],[350,389,57],[384,456,43],[422,482,47],[498,448,65]);
      draw(road,[483,494,51],[492,406,46],[479,358,37],[409,346,56],
        [396,264,east?43:53],[396,192,41],[345,124,67],[325,43,51],[337,-32,45]);
      draw(road,[324,405,32],[367,377,57],[404,326,44],[421,303,18]);
      // Bend around the capes. The approach to each admiral splits
      // away from the fast lane, rejoining it under the old aqueduct.
      draw(road,[-30,225,48],[76,243,48],[138,218,north?41:51],[208,182,43],
        [272,157,49],[334,160,63],[401,183,42],[466,155,27]);
      draw(flags,[214,388,10],[206,432,21],[237,456,33],[241,511,25]);
      draw(flags,[91,233,17],[172,267,26],[241,265,36],[259,201,19],[275,153,16]);
      draw(flags,[390,191,12],[461,178,24],[487,212,32],[438,271,13],[392,291,8]);
      // Short pieces of the old parade courts survive under the lamps.
      draw(road,[137,530,7],[183,539,22],[237,539,17],[277,532,7]);
      draw(road,[399,310,25],[442,297,29],[490,297,17],[521,310,0]);
      draw(road,[167,325,8],[209,325,18],[270,328,18],[342,298,8]);
      draw(moss,[65,390,13],[117,434,31],[172,463,20]);
      draw(moss,[158,379,21],[206,348,27],[256,311,31]);
      draw(moss,[244,29,30],[265,92,42],[301,133,26]);
      draw(moss,[379,420,15],[399,403,41],[424,362,14]);
      draw(moss,[62,308,46],[108,301,28],[168,293,19]);
      draw(moss,[369,102,17],[437,79,44],[481,14,9]);
      // The exposed strata run into specific roots and parapets. Keep
      // their tips short at the side paths and away from the portal art.
      if(north){
        draw(reef,[46,431,0],[104,434,12],[150,440,10],[180,428,6],[221,429,0]);
        draw(reef,[206,352,0],[245,358,8],[282,345,15],[320,350,10],[347,371,0]);
        draw(reef,[426,342,0],[465,338,14],[534,350,24],[560,331,0]);
        draw(reef,[263,89,0],[275,129,16],[326,137,9],[358,105,0]);
      }else{
        draw(reef,[56,383,0],[84,355,11],[126,354,19],[178,372,0]);
        draw(reef,[228,427,0],[295,439,17],[354,418,7],[373,388,0]);
        draw(reef,[412,294,0],[434,313,10],[470,305,21],[511,326,0]);
        draw(reef,[159,143,0],[194,151,15],[238,128,14],[297,125,0]);
      }
      if(east){
        draw(reef,[351,18,0],[402,50,12],[453,61,24],[524,54,0]);
        draw(reef,[383,378,0],[423,395,17],[453,421,14],[464,454,0]);
        draw(reef,[39,251,0],[77,274,16],[108,290,13],[142,273,0]);
      }else{
        draw(reef,[234,13,0],[260,34,11],[274,78,17],[310,96,0]);
        draw(reef,[376,259,0],[359,267,19],[321,241,14],[306,201,0]);
        draw(reef,[6,318,0],[43,325,12],[83,302,18],[131,309,0]);
      }
    }
  }
  return {road,flags,moss,reef,roots};
}

// RGB encodes the outline of each connected surface, never the material
// itself. The negative half of the blue channel protects the portal art.
export function paintZones(c,plan,runes){
  const {width:w,height:h}=c.canvas;
  c.fillStyle="#000080";c.fillRect(0,0,w,h);
  c.globalCompositeOperation="lighter";
  c.filter="blur(7px)";
  c.fillStyle="#f00";c.fill(plan.road);
  c.fillStyle="#006800";c.fill(plan.moss);
  c.fillStyle="#00d600";c.fill(plan.flags);
  c.globalCompositeOperation="source-over";
  c.fillStyle="#000080";c.fill(plan.roots);
  c.globalCompositeOperation="lighter";
  c.filter="blur(4px)";
  c.fillStyle="#00007f";c.fill(plan.reef);
  c.filter="none";c.globalCompositeOperation="source-over";
  for(const [x,y] of runes){
    const portal=new Path2D();
    pool(portal,x,y-5.5,31,19);
    c.fillStyle="#ff0000";c.fill(portal);
  }
}
