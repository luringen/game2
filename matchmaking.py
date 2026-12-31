"""FFA search. One ticket per party, one deadline per prospective match."""
from dataclasses import dataclass, field
from random import uniform
from secrets import token_hex


PICK_SECONDS = 30


@dataclass
class HeroSelect:
    ids: list
    deadline: float
    token: str = field(default_factory=lambda: token_hex(8))
    choices: dict = field(default_factory=dict)


@dataclass(frozen=True)
class Ticket:
    ids: tuple
    started: float
    deadline: float


class Matchmaker:
    def __init__(self, size=4):
        self.size = size
        self.tickets = []
        self.groups = []
        self.searching = {}
        self.picking = {}
        self.queue_event = self.selection_event = float("inf")

    @property
    def next_event(self):
        return min(self.queue_event, self.selection_event)

    def __contains__(self, pid):
        return pid in self.searching or pid in self.picking

    def start_selection(self, ids, now):
        match = HeroSelect(list(ids), now + PICK_SECONDS)
        self.picking.update(dict.fromkeys(ids, match))
        self.selection_event = min(self.selection_event, match.deadline)
        return match

    def lock(self, pid, token, look, skin, now):
        match = self.picking.get(pid)
        if not match or token != match.token or now >= match.deadline or pid in match.choices:
            return
        match.choices[pid] = (look, skin)
        if len(match.choices) == len(match.ids):
            self.selection_event = 0

    def take_selections(self, now):
        ready = []
        self.selection_event = float("inf")
        for pid, match in list(self.picking.items()):
            if pid != match.ids[0]:
                continue
            if len(match.choices) < len(match.ids) and now < match.deadline:
                self.selection_event = min(self.selection_event, match.deadline)
                continue
            ready.append(match)
            for member in match.ids:
                del self.picking[member]
        return ready

    def enter(self, ids, now):
        ids = tuple(dict.fromkeys(ids))
        if not 0 < len(ids) <= self.size or any(pid in self for pid in ids):
            return False
        self.tickets.append(Ticket(ids, now, now + uniform(60, 120)))
        self._group(now)
        return True

    def cancel(self, pid, now):
        match = self.picking.pop(pid, None)
        if match:
            match.ids.remove(pid)
            match.choices.pop(pid, None)
            self.selection_event = 0
            return (pid,)
        for ticket in self.tickets:
            if pid in ticket.ids:
                self.tickets.remove(ticket)
                self._group(now)
                return ticket.ids
        return ()

    def _group(self, now):
        # Reserve opponents progressively, but only humans take capacity.
        # The oldest ticket in a group owns its timer through every refill.
        groups = []
        pending = self.tickets[:]
        # A solo followed by two duos must not keep the two duos waiting.
        # Find complete groups of real players before assigning partial ones.
        while pending:
            choices = {0: ()}
            for ticket in pending:
                for count, party in list(choices.items()):
                    size = count + len(ticket.ids)
                    if size <= self.size:
                        choices.setdefault(size, party + (ticket,))
                if self.size in choices:
                    break
            else:
                break
            full = choices[self.size]
            groups.append(([pid for t in full for pid in t.ids], full[0]))
            pending = [t for t in pending if t not in full]
        for ticket in pending:
            for ids, first in groups:
                if len(ids) + len(ticket.ids) <= self.size:
                    ids.extend(ticket.ids)
                    break
            else:
                groups.append((list(ticket.ids), ticket))
        self.groups = groups
        self.searching = {}
        self.queue_event = float("inf")
        for ids, first in groups:
            slots = len(ids)
            wake = 0 if slots == self.size else first.deadline
            for delay, minimum in ((30, 2), (45, 3)):
                if slots >= minimum or minimum >= self.size:
                    continue
                if now < first.started + delay:
                    wake = min(wake, first.started + delay)
                    break
                slots = minimum
            self.queue_event = min(self.queue_event, wake)
            self.searching.update(dict.fromkeys(ids, slots))

    def pop_ready(self, now):
        if now < self.queue_event:
            return []
        ready = [ids for ids, first in self.groups if len(ids) == self.size or now >= first.deadline]
        taken = {pid for ids in ready for pid in ids}
        self.tickets = [t for t in self.tickets if t.ids[0] not in taken]
        self._group(now)
        return ready
