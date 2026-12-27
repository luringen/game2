"""Shared locomotion tuning. Never change hit radii or spell velocities here."""
from math import atan2, cos, dist, exp, hypot, sin, tau
from pathlib import Path
import json

TUNING = json.loads((Path(__file__).parent / "js" / "movement.js").read_text(
    encoding="utf8").split("=", 1)[1].strip().rstrip(";"))
PLAYER = TUNING["player"]
BOT = TUNING["bot"]
CREW = TUNING["crew"]


def turn(a, goal, limit):
    delta = atan2(sin(goal-a), cos(goal-a))
    return a + max(-limit, min(limit, delta))


def steer(unit, angle, speed, dt, now, tuning):
    """Bound travel heading independently from weapon aim and timed casts."""
    if now - unit.get("stepped", -1e6) > dt*1.6:
        unit.update(heading=angle, pace=0)
    heading = turn(unit["heading"], angle, tuning["turnLimit"]*dt)
    old = unit["pace"]
    rate = tuning.get("braking", tuning["acceleration"]) if old > speed else tuning["acceleration"]
    pace = old + (speed-old)*(1-exp(-rate*dt))
    unit.update(stepped=now, heading=heading, pace=pace)
    return heading, pace*dt


class Neighbours:
    """Include crews from adjacent camps. Rebuild once per 20 Hz step."""
    def __init__(self, units):
        self.bins = {}
        self.claims = {}
        self.span = CREW["avoidance"]+16
        for u in units:
            cell = int(u["x"]//self.span), int(u["y"]//self.span)
            self.bins.setdefault(cell, []).append(u)

    def near(self, x, y, exclude):
        i, j = int(x//self.span), int(y//self.span)
        for a in range(i-1, i+2):
            for b in range(j-1, j+2):
                for u in self.bins.get((a,b), ()):
                    if exclude is not u and u["hp"]:
                        dx, dy = x-u["x"], y-u["y"]
                        gap = hypot(dx, dy)
                        if gap < CREW["avoidance"]:
                            yield u, dx, dy, gap

    def approach(self, v, target, nav, now):
        """Find a free melee position. Hold a second rank if all are taken."""
        tx, ty = target
        x, y = v["x"], v["y"]
        stop, spacing = CREW["meleeStop"], CREW["spacing"]
        close = [(-rx,-ry) for _,rx,ry,gap in self.near(tx,ty,v) if gap <= stop+3]
        claimed = self.claims.setdefault(target, [])
        # A fighter behind the front rank should not keep sidestepping
        # between two occupied points while waiting for an opening.
        bearing = a = atan2(y-ty,x-tx)
        if (now < v.get("flankUntil",0) and v.get("flankTarget")==v["quarry"]
                and dist(target,v["flankPoint"]) < 40):
            a = v["approach"]
        else:
            v["flankPoint"]=target
        occupied = close+claimed
        for i in range(24):
            theta = a + ((i+1)//2)*(1 if i%2 else -1)*tau/24
            u,w = (stop-.5)*cos(theta),(stop-.5)*sin(theta)
            if any(hypot(u-dx,w-dy)<spacing+.4 for dx,dy in occupied):
                continue
            if not nav.walkable(tx+u,ty+w):
                continue
            claimed.append((u,w))
            v.update(approach=theta,flankUntil=now+.25,flankTarget=v["quarry"])
            gap = atan2(sin(theta-bearing), cos(theta-bearing))
            # Hysteresis prevents shuttling between the approach ring and
            # the attack slot when a neighbour deflects a stride sideways.
            v["circling"]=abs(gap)>(.32 if v.get("circling") else .82)
            if v["circling"]:
                # First skirt the occupied ring, then close in. A direct
                # chord to the far side would run into the front rank.
                corner = bearing+max(-.68,min(.68,gap))
                radius = stop+spacing+7
                return tx+radius*cos(corner),ty+radius*sin(corner)
            return tx+u, ty+w
        return None

    def separate(self, v, nav, magic, dt):
        """Recover from forced overlaps during recovery, never during a tell."""
        x,y = v["x"],v["y"]
        spacing = CREW["spacing"]
        nearby = list(self.near(x,y,v))
        sx=sy=0
        for _,dx,dy,gap in nearby:
            if gap>=spacing-.1:
                continue
            if gap<.01:
                dx,dy=cos(v["phase"]),sin(v["phase"])
            weight = (spacing-gap)/max(1,gap)
            sx+=dx*weight
            sy+=dy*weight
        strength = hypot(sx,sy)
        if strength<.01:
            return
        step = min(CREW["speed"][v["npc"]]*dt*.65,strength*.5)
        to = x+step*sx/strength,y+step*sy/strength
        if (all(dist(to,(u["x"],u["y"]))>=min(gap,spacing) for u,_,_,gap in nearby)
                and nav.clear((x,y),to) and not magic.crossed((x,y),to,20)):
            v["x"],v["y"]=to


def waypoint(nav, v, goal, now):
    """Hold the selected side of a tree until the next corner is visible."""
    here = v["x"], v["y"]
    path = v.get("course", [])
    # Keep a valid route back to a stationary camp across planning ticks.
    # A deflection or moving destination must still permit a fresh route.
    replan=now >= v.get("planAt", 0)
    if replan and path and goal==v.get("destination") and not v.get("blocked") and nav.clear(here,path[0]):
        v["planAt"]=now+CREW["replan"]
        replan=False
    if replan or dist(goal,v.get("destination", goal)) > 68 or v.get("blocked", 0) == 3:
        path = [] if nav.clear(here, goal) else nav.smooth(
            here, nav.route(here, goal, connected=True))
        v.update(course=path, planAt=now+CREW["replan"], destination=goal)
    if path:
        path[-1] = goal
        while len(path)>1 and nav.clear(here, path[1]):
            path.pop(0)
    return path[0] if len(path)>1 else goal


def advance(nav, magic, v, goal, crew, speed, dt, now, modifier):
    """Steer towards a visible waypoint, then sweep a collision-safe stride."""
    here = x,y = v["x"],v["y"]
    u,w = waypoint(nav, v, goal, now)
    dx,dy = u-x,w-y
    d = hypot(dx,dy)
    if d < .001:
        return
    ax,ay = dx/d,dy/d
    sx=sy=0
    neighbours=[]
    for other,rx,ry,gap in crew.near(x,y,v):
        # A spell may have pulled several pirates to exactly the same point.
        # Separate deterministically without pushing a rooted neighbour.
        if gap < .01:
            rx,ry = (1 if v["id"]>other["id"] else -1),0
        else:
            rx,ry = rx/gap,ry/gap
        strength = min(1.7,(CREW["avoidance"]-gap)/(CREW["avoidance"]-CREW["spacing"]))
        sx += rx*strength
        sy += ry*strength
        neighbours.append((other["x"],other["y"],min(gap,CREW["spacing"])))
    # Side-stepping stays on the same flank even in a dense pursuit.
    cross = ax*sy-ay*sx
    if abs(cross)>.22 or "flank" not in v:
        v["flank"] = 1 if cross>0 or (cross==0 and v["phase"]%4) else -1
    side = v["flank"]
    avoid = max(0, min(1,-ax*sx-ay*sy))
    bias = max(-.55,min(.55,cross*.44+side*avoid*.53))
    angle = atan2(ay+bias*ax,ax-bias*ay)
    speed *= max(.28,1-avoid*.47)
    heading, travel = steer(v, angle, speed, dt, now, CREW)
    # Turn at a corner rather than overshooting it and orbiting the waypoint.
    travel = min(d,travel)
    if v.get("blocked",0):
        heading = atan2(ay,ax)
    # A returning guard may have to go around a neighbour already on its
    # post. Allow lateral travel until it can resume making forward progress.
    bypass = neighbours and v.get("state")=="return" and d>CREW["spacing"] and v.get("blocked",0)>=3
    offsets=(0, .49, -.49, .98, -.98, 1.36, -1.36, 1.55, -1.55)
    if bypass:offsets+= (1.8, -1.8, 2.12, -2.12)
    for offset in offsets:
        a = heading + offset*side
        cx,cy = cos(a),sin(a)
        step = travel*modifier(cx,cy)
        nx,ny = x+cx*step,y+cy*step
        # Reject nearly tangential shuffles that only close a fraction
        # of a pixel. They otherwise alternate sides in a packed crowd.
        if neighbours and not bypass and (nx-u)**2+(ny-w)**2 >= (d-step*.11)**2:
            continue
        if any(hypot(nx-bx,ny-by)<gap for bx,by,gap in neighbours):
            continue
        if not nav.clear(here,(nx,ny)) or magic.crossed(here,(nx,ny),20):
            continue
        v.update(x=nx,y=ny,blocked=0)
        return a
    v["blocked"] = v.get("blocked",0)+1
    v["pace"] *= .5
