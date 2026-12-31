"""Navigation for the beach arena. Only the server plans bot movement."""
import heapq
import math
from functools import lru_cache


class Navigation:
    step = 32
    cache_size = 4096

    def __init__(self, walkable):
        self.walkable = walkable
        # A shared method LRU retains finished maps and evicts hot routes
        # whenever another room warms its geometry.
        self.valid = lru_cache(maxsize=self.cache_size)(self.valid)
        self.neighbors = lru_cache(maxsize=self.cache_size)(self.neighbors)

    def valid(self, cell):
        return self.walkable(*cell)

    def closest(self, pos, connected=False):
        x, y = (round(v / self.step) * self.step for v in pos)
        if self.valid((x, y)) and (not connected or self.clear(pos, (x, y))):
            return x, y
        near = [(x + a*self.step, y + b*self.step)
                for a in range(-2, 3) for b in range(-2, 3)]
        return next((p for p in sorted(near, key=lambda p: math.dist(p, pos))
                     if self.valid(p) and (not connected or self.clear(pos, p))), None)

    def clear(self, start, end):
        count = max(1, math.ceil(math.dist(start, end) / 10))
        x, y = start
        return all(self.walkable(x + (end[0]-x)*i/count, y + (end[1]-y)*i/count)
                   for i in range(1, count+1))

    def slide(self, start, end):
        """Retain the valid component of a short blocked player step."""
        if self.clear(start, end):
            return end
        if math.dist(start,end) > 40:
            return start
        x,y = start
        u,v = end
        options = [(u,y), (x,v)]
        if abs(v-y)>abs(u-x):
            options.reverse()
        return next((p for p in options if p!=start and self.clear(start,p)),start)

    def link_clear(self, cell, dest):
        return self.step <= 32 or self.clear(cell, dest)

    def neighbors(self, cell):
        x, y = cell
        options = []
        for dx in (-self.step, 0, self.step):
            for dy in (-self.step, 0, self.step):
                dest = (x + dx, y + dy)
                if dest == cell or not self.valid(dest):
                    continue
                if dx and dy and not (self.valid((x+dx, y)) and self.valid((x, y+dy))):
                    continue
                if not self.link_clear(cell, dest):
                    continue
                options.append((dest, math.hypot(dx, dy)))
        return options

    def smooth(self, pos, path):
        """Pull visible corners taut without cutting through a wall."""
        result = []
        i = 0
        while i < len(path):
            last = i
            while last+1 < len(path) and self.clear(pos, path[last+1]):
                last += 1
            pos = path[last]
            result.append(pos)
            i = last+1
        return result

    def route(self, pos, goal, *, connected=False):
        start, end = self.closest(pos, connected), self.closest(goal, connected)
        if not start or not end:
            return []
        if math.dist(pos, goal) < 280 and self.clear(pos, goal):
            return [goal]
        queue = [(0, start, 0)]
        cost = {start: 0}
        parent = {start: None}
        while queue:
            _, current, spent = heapq.heappop(queue)
            if spent != cost[current]:
                continue
            if current == end:
                path = []
                while current:
                    path.append(current)
                    current = parent[current]
                path.reverse()
                if self.clear(end, goal):
                    path.append(goal)
                return path
            for nxt, distance in self.neighbors(current):
                total = spent + distance
                if total < cost.get(nxt, math.inf):
                    cost[nxt] = total
                    parent[nxt] = current
                    heapq.heappush(queue, (total + math.dist(nxt, end), nxt, total))
        return []
