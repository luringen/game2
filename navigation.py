"""Navigation for the beach arena. Only the server plans bot movement."""
import heapq
import math
from functools import lru_cache


class Navigation:
    step = 32

    def __init__(self, walkable):
        self.walkable = walkable

    @lru_cache(maxsize=4096)
    def valid(self, cell):
        return self.walkable(*cell)

    def closest(self, pos):
        x, y = (round(v / self.step) * self.step for v in pos)
        if self.valid((x, y)):
            return x, y
        near = [(x + a*self.step, y + b*self.step)
                for a in range(-2, 3) for b in range(-2, 3)]
        return min(filter(self.valid, near), key=lambda p: math.dist(p, pos), default=None)

    def clear(self, start, end):
        count = max(1, math.ceil(math.dist(start, end) / 10))
        x, y = start
        return all(self.walkable(x + (end[0]-x)*i/count, y + (end[1]-y)*i/count)
                   for i in range(1, count+1))

    @lru_cache(maxsize=4096)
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
                options.append((dest, math.hypot(dx, dy)))
        return options

    def route(self, pos, goal):
        start, end = self.closest(pos), self.closest(goal)
        if not start or not end:
            return []
        if math.dist(pos, goal) < 280 and self.clear(pos, goal):
            return [goal]
        queue = [(0, start)]
        cost = {start: 0}
        parent = {start: None}
        while queue:
            _, current = heapq.heappop(queue)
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
                total = cost[current] + distance
                if total < cost.get(nxt, math.inf):
                    cost[nxt] = total
                    parent[nxt] = current
                    heapq.heappush(queue, (total + math.dist(nxt, end), nxt))
        return []
