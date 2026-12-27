import {arch,cascade,firs,falls,rootSpur,rushes} from "./forest-groves.js";
import {cliffFace} from "./forest-cedar.js";

// Fixed landmarks, measured from the compass. Always supply the facing so the
// procedural garden's random stream is independent of these compositions.
export function dressHeadlands(cx,cy,plant,waterlines){
  function ledge(id,x,y,z,w,h,flip=false){
    plant(id,cx+x,cy+y,z,w,h,flip);
    if(id===falls||id===cascade){
      // Only the toe of the apron stirs the water, not the entire cliff.
      waterlines.push([[-.31,-.09],[0,-.038],[.27,-.11],[.04,-.15]]
        .map(([u,v])=>[cx+x+w*u,cy+y+h*v]));
    }
  }
  ledge(arch,110,-564,0,112,98);
  ledge(cascade,-149,-551,0,87,96);
  ledge(firs,-83,-558,10,75,77,true);
  ledge(firs,-233,-561,6,54,56);
  ledge(firs,201,-557,9,65,68,true);
  ledge(falls,-141,608,0,79,66);
  ledge(falls,73,623,0,85,71,true);
  ledge(falls,217,598,0,55,46);
  // Stagger the basalt buttresses in front of the spillways to break
  // the straight outer edge and vary the exposed width of each fall.
  for(const [x,y,i,w] of [[-181,597,2,47],[-103,611,3,41],[32,624,4,50],[118,602,2,46],[240,594,3,34]]){
    cliffFace(plant,i,cx+x,cy+y,1,w,x<0);
  }
  for(const s of [-1,1]){
    const east=s>0;
    for(const [x,y,w,i] of [[581,east?-61:-70,49,2],[587,east?196:178,58,4],[573,east?369:346,68,3]]){
      ledge(falls,s*x,y,0,w,.84*w,east===(i===2));
      cliffFace(plant,i,cx+s*(x+w*.37),cy+y-4,2,w*.57,!east);
      cliffFace(plant,3,cx+s*(x-w*.38),cy+y+8,1,w*.62,east);
    }
    ledge(firs,118*s,-308,16,east?59:47,east?61:49,east);
    ledge(firs,357*s,-511,12,east?41:50,east?43:52,!east);
    // On the existing crags only. Leave the entire east-west cut between
    // the north landing and the small grove open, even at canopy height.
    for(const v of [-1,1]){
      ledge(rootSpur,s*148,v*134+21,2,37,58,east);
      ledge(rootSpur,s*218,v*47+29,3,33,52,!east);
      ledge(rootSpur,s*535,v*307+17,1,29,46,east);
      ledge(rootSpur,s*344,v*219+17,2,26,41,!east);
      ledge(rushes,s*160,v*304,1,26,22,east);
      ledge(rushes,s*319,v*446,0,22,18,!east);
    }
  }
}
