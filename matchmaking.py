"""FFA search. One ticket per party, one deadline per prospective match."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Ticket:
    ids: tuple
    started: float


class Matchmaker:
    def __init__(self, size=4, wait=20):
        self.size = size
        self.wait = wait
        self.tickets = []
        self.searching = {}
        self.deadline = float("inf")

    def enter(self, ids, now):
        ids = tuple(dict.fromkeys(ids))
        if not 0 < len(ids) <= self.size or any(pid in self.searching for pid in ids):
            return False
        self.tickets.append(Ticket(ids, now))
        self._group()
        return True

    def cancel(self, pid):
        for ticket in self.tickets:
            if pid in ticket.ids:
                self.tickets.remove(ticket)
                self._group()
                return ticket.ids
        return ()

    def _group(self):
        # Repack in arrival order on membership changes only. A later party
        # can fill an earlier search but never extend its original deadline.
        groups = []
        for ticket in self.tickets:
            for ids, end in groups:
                if len(ids) + len(ticket.ids) <= self.size:
                    ids.extend(ticket.ids)
                    break
            else:
                groups.append((list(ticket.ids), ticket.started + self.wait))
        self.groups = groups
        self.searching = {pid: (len(ids), end) for ids, end in groups for pid in ids}
        self.deadline = min((0 if len(ids) == self.size else end for ids, end in groups),
                            default=float("inf"))

    def pop_ready(self, now):
        if now < self.deadline:
            return []
        ready = [ids for ids, end in self.groups if len(ids) == self.size or now >= end]
        taken = {pid for ids in ready for pid in ids}
        self.tickets = [t for t in self.tickets if t.ids[0] not in taken]
        self._group()
        return ready
