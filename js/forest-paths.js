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

// Spread the four outer camps between tidal sand and palm coves.
// Only three of the inland clearings have the darker bent grass.
export const tideLine=390;
export const palmCamps=new Set(["bilge-rats","salt-dogs"]);
export const sandCamps=new Set(["violet-mutiny","red-knives"]);
export const grassCamps=new Set(["black-sails","emerald-guard","blue-marauders"]);

// The same banks cut the shore mask, seed the foam and bound navigation.
// Only the side channels are solid. The entire plank span stays walkable.
export function bridgeInlets(x,y,w,d){
  return [-1,1].map(q=>[[0,-.43],[8,-.4],[15,-.22],[18,.05],[14,.29],[6,.41],[0,.43]]
    .map(([u,v])=>[x+q*(w/2+u),y+d*v]));
}

export function terrainPlan({challenge,hero,center:[cx,cy],bases,camps,runes,footings}){
  const road=new Path2D(),flags=new Path2D(),moss=new Path2D(),roots=new Path2D();
  const sand=new Path2D(),grass=new Path2D(),shortGrass=new Path2D();
  for(const [x,y,a,b,kind] of footings){
    if(kind==="base"||Math.hypot(x-cx,(y-cy)/.754)<179)continue;
    const skirt=kind==="grove"?15:kind==="ruin"?6:10;
    const lean=Math.sin(.04*x+.07*y);
    pool(roots,x+4*lean,y+2,a*.54+skirt,b*.52+skirt,.17*lean);
    if(kind==="grove"||kind==="rock")pool(moss,x-5*lean,y+4,a*.59+24,b*.55+19,-.32*lean);
  }
  if(challenge){
    // Wide stone promenade around the crater. Keep the four inner
    // parties on the dark slate compass and the outer ranks on grass.
    for(const [x,y,w,h] of camps){
      if(Math.abs(x-cx)<115)continue;
      const lean=Math.sign((x-cx)*(y-cy));
      pool(moss,x,y,w*.55,h*.53,.22*lean);
      pool(flags,x,y,w*.42,h*.43,.14*lean);
      pool(grass,x,y,w*.44,h*.4,.21*lean);
      pool(grass,x+w*.25,y-h*.09*lean,w*.23,h*.28,-.38*lean);
      pool(shortGrass,x-w*.26,y+h*.08*lean,w*.24,h*.32,.4*lean);
    }
    for(const {court:[x,y]} of bases)pool(road,x,y,102,86);
    for(const [x,y] of runes)pool(road,x,y,67,61);
    for(const sx of [-1,1])for(const sy of [-1,1]){
      if(hero){
        bank(road,cx,cy,sx,sy,[[0,282,58],[112,327,37],[194,328,34],[284,335,35],[338,371,45],[413,392,61]]);
        bank(road,cx,cy,sx,sy,[[399,369,46],[380,301,43],[296,282,34],[292,190,38],[291,120,31],[291,0,50]]);
        bank(road,cx,cy,sx,sy,[[374,0,45],[326,0,35],[267,0,34]]);
        bank(road,cx,cy,sx,sy,[[0,130,48],[0,235,66],[0,310,48],[0,384,39]]);
        bank(moss,cx,cy,sx,sy,[[253,117,18],[275,148,19],[349,179,26]]);
        bank(road,cx,cy,sx,sy,[[237,315,30],[224,244,36],[200,201,23]]);
        continue;
      }
      bank(road,cx,cy,sx,sy,[[0,223,56],[88,218,49],[185,212,37],[247,246,29],[324,289,57]]);
      bank(road,cx,cy,sx,sy,[[284,0,53],[279,69,34],[247,136,36],[224,186,29],[231,227,35]]);
      bank(road,cx,cy,sx,sy,[[0,142,40],[0,226,64],[0,315,38]]);
      bank(moss,cx,cy,sx,sy,[[51,344,22],[85,314,26],[135,290,18]]);
      bank(moss,cx,cy,sx,sy,[[376,176,21],[340,139,32],[349,62,20]]);
    }
    return {road,flags,moss,roots,sand,grass,shortGrass};
  }
  for(const [x,y,a,b,id] of camps){
    const lean=Math.sign((x-cx)*(y-cy));
    pool(flags,x,y,a*.35,b*.39,.18*lean);
    pool(moss,x,y,a*.47,b*.49,.14*lean);
    if(sandCamps.has(id)||grassCamps.has(id)||palmCamps.has(id)){
      const cover=sandCamps.has(id)?sand:grass;
      pool(cover,x,y,a*.48,b*.47,.11*lean);
      pool(cover,x-.22*a,y+.09*b*lean,a*.26,b*.35,-.32*lean);
      pool(cover,x+.23*a,y-.08*b*lean,a*.25,b*.31,.22*lean);
      // Let the moss beneath the long blades and tidal sand show through
      // in curved swathes, merging into the short grass at the path edge.
      const sx=Math.sign(x-cx),sy=Math.sign(y-cy);
      if(sandCamps.has(id)||palmCamps.has(id)){
        bank(shortGrass,x,y,sx,sy,[[-45,-52,14],[-27,-26,34],[4,-9,45],[28,14,30],[37,32,8]]);
      }else if(sx<0){
        bank(shortGrass,x,y,sx,sy,[[-47,16,12],[-12,8,35],[24,-3,44],[61,12,24],[83,7,9]]);
      }
    }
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
    }
  }
  return {road,flags,moss,roots,sand,grass,shortGrass};
}

// The lower half of blue protects the portals. Use the upper half for
// local ground cover, feathered back to moss at the same roots as before.
export function paintZones(c,plan,runes){
  const {width:w,height:h}=c.canvas;
  c.fillStyle="#000080";c.fillRect(0,0,w,h);
  c.globalCompositeOperation="lighter";
  c.filter="blur(7px)";
  c.fillStyle="#f00";c.fill(plan.road);
  c.fillStyle="#006800";c.fill(plan.moss);
  c.fillStyle="#00d600";c.fill(plan.flags);
  c.fillStyle="#00007f";c.fill(plan.sand);c.fill(plan.grass);
  // Lower only blue, retaining the road and clearing channels beneath.
  c.globalCompositeOperation="darken";
  c.filter="blur(12px)";
  c.fillStyle="#ffff80";c.fill(plan.shortGrass);
  c.globalCompositeOperation="source-over";
  c.filter="blur(7px)";
  c.fillStyle="#000080";c.fill(plan.roots);
  c.filter="none";
  for(const [x,y] of runes){
    const portal=new Path2D();
    pool(portal,x,y-5.5,31,19);
    c.fillStyle="#ff0000";c.fill(portal);
  }
}
