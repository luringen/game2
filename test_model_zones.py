"""Local Model Map edits use the same physical field as online play."""
import asyncio
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import time
import unittest
from unittest.mock import patch

import harbor
import model_zones
import server


class ModelZones(unittest.TestCase):
    wall = ["block", 4800, 4700, 5200, 5300]
    gap = ["open", 4750, 4910, 5250, 5090]

    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        path = patch.object(model_zones, "FILE", Path(temp.name) / "zones.json")
        path.start()
        self.addCleanup(path.stop)
        model_zones.save([])
        self.room = self.start()
        self.port = self.room["portgame"]

    def start(self):
        room = server.fresh_room()
        player = server.new_player(room, "p", "Tempest", (0, 0))
        player.update(look="jarl")
        room["players"]["p"] = player
        server.begin_match(room, "model", time.monotonic())
        return room

    def edit(self, action, zone=None):
        self.port.edit_zone(dict(version=self.port.zone_version, action=action, zone=zone))

    def test_returning_guard_replans_immediately_after_map_change(self):
        guard = self.room["battle"].units[0]
        guard["x"] += 65
        now = self.room["started"] + .05
        server.update_match(self.room, .05, now)
        self.assertEqual(guard["state"], "return")
        for change in (lambda: self.edit("draw", self.wall),
                       lambda: self.edit("undo"),
                       lambda: self.port.change_model({"scale": 125})):
            now += .05
            deadline = guard["planAt"]
            self.assertGreater(deadline, now)
            change()
            server.update_match(self.room, .05, now)
            self.assertEqual(guard["destination"], guard["home"])
            self.assertGreater(guard["planAt"], deadline)

    def test_wall_caps_and_existing_wall_cut(self):
        chart = self.port.chart
        center = chart.size/2
        for side in (-1, 1):
            x = center+side*101*chart.model["k"]
            for row, offset in ((350, 60), (878, 150)):
                y = center+(row-606.5)*chart.model["sy"]
                self.assertFalse(chart.nav.walk(x, y-offset))
                self.assertTrue(chart.nav.walk(x, y+80))
        self.edit("draw", ["open", *(round(v*10000/chart.size)
                                      for v in (x-60, y-220, x+60, y+80))])
        self.assertTrue(self.port.walk(x, y-150))
        self.assertEqual(self.port.nav.slide((x, y-215), (x, y+80)), (x, y+80))
        self.edit("undo")
        self.assertFalse(self.port.walk(x, y-150))

    def test_sweeps_history_and_scale(self):
        c = self.port.chart.size/2
        start, end = (c-200, c), (c+200, c)
        self.edit("draw", self.wall)
        self.assertNotEqual(self.port.nav.slide(start, end), end)
        self.edit("draw", self.gap)
        self.assertEqual(self.port.nav.slide(start, end), end)
        self.assertFalse(self.port.walk(c, c+95))
        self.edit("undo")
        self.assertFalse(self.port.walk(c, c))
        self.edit("redo")
        self.port.change_model({"scale": 125})
        c = self.port.chart.size/2
        self.assertTrue(self.port.walk(c, c))
        self.assertFalse(self.port.walk(c, c+140))
        self.assertEqual(self.port.layout()[7]["collision"][0]["zones"], [self.wall, self.gap])

    def test_relocate_and_persist_only_on_save(self):
        actor = self.room["players"]["p"]
        self.port.move(actor, self.port.chart.center)
        self.edit("draw", self.wall)
        self.assertTrue(self.port.walk(actor["x"], actor["y"]))
        self.assertEqual(model_zones.load(), [])
        self.edit("save")
        self.assertFalse(self.port.zone_state()["dirty"])
        restored = self.start()["portgame"]
        self.assertFalse(restored.walk(*restored.chart.center))
        restored.edit_zone(dict(version=0, action="undo"))
        self.assertTrue(restored.walk(*restored.chart.center))

    def test_diagonal_wall_and_opening(self):
        wall = ["block", 5250, 4750, 4750, 5250, 80]
        gap = ["open", 4870, 4870, 5130, 5130, 160]
        self.edit("draw", wall)
        c = self.port.chart.size / 2
        start, end = (c-90, c-90), (c+90, c+90)
        self.assertFalse(self.port.walk(c, c))
        self.assertTrue(self.port.walk(*start))
        self.assertNotEqual(self.port.nav.slide(start, end), end)
        self.edit("draw", gap)
        self.assertEqual(self.port.nav.slide(start, end), end)
        for offset in (-110, 110):
            self.assertFalse(self.port.walk(c+offset, c-offset))
        self.edit("undo")
        self.assertFalse(self.port.walk(c, c))
        self.edit("redo")
        self.edit("save")
        self.assertEqual(model_zones.load(), [wall, gap])
        for ffa in (True, False):
            chart = harbor.model_chart({"scale": 125}, model_zones.load(), ffa=ffa)
            mid = chart.size / 2
            self.assertTrue(chart.nav.walk(mid, mid))
            self.assertFalse(chart.nav.walk(mid+120, mid-120))

    def test_diagonal_cut_on_sloped_rectangle(self):
        solids = [["cliff", 0, 0, 200, 0, 200, 200, 0, 200]]
        floors = [[0, 100, 300, 200]]
        model_zones.apply(solids, floors, 10000, [["open", 50, 50, 150, 150, 30]], None)
        area = 0
        for (_, *xy), heights in zip(solids, floors):
            points = list(zip(xy[::2], xy[1::2]))
            self.assertEqual(len(heights), len(points))
            for i, ((x, y), z) in enumerate(zip(points, heights)):
                self.assertAlmostEqual(z, x/2+y)
                u, v = points[i-1]
                area += (u*y-v*x)/2
        self.assertAlmostEqual(area, 200**2-30*2**.5*100)

    def test_edit_past_128_then_reopen_in_editor_and_ffa(self):
        # Alternate a wall and a gap. Each operation is still undoable.
        model_zones.save([self.wall, self.gap] * 64)
        self.port = self.start()["portgame"]
        c = self.port.chart.size / 2
        self.assertTrue(self.port.walk(c, c))
        self.edit("draw", ["block", 4900, 4900, 5100, 5100, 80])
        self.assertFalse(self.port.walk(c, c))
        self.edit("undo")
        self.assertTrue(self.port.walk(c, c))
        self.edit("redo")
        self.edit("save")
        self.assertEqual(len(model_zones.load()), 129)
        self.assertFalse(self.start()["portgame"].walk(c, c))
        self.assertFalse(harbor.model_chart({}, model_zones.load(), ffa=True).nav.walk(c, c))
        self.edit("draw", self.gap)
        self.assertTrue(self.port.walk(c, c))

    def test_excess_geometry_leaves_editor_usable(self):
        self.edit("draw", self.wall)
        version = self.port.zone_version
        with patch.object(model_zones, "MAX_POLYGONS", len(self.port.nav.data["solids"])):
            with self.assertRaisesRegex(ValueError, "wall pieces"):
                self.edit("draw", self.wall)
            self.assertEqual(self.port.zone_version, version)
            self.edit("save")
            self.assertEqual(model_zones.load(), [self.wall])
            self.edit("undo")
            self.assertEqual(self.port.zones, [])

    def test_bad_edits_leave_the_field_untouched(self):
        nav = self.port.nav
        for zone in (None, ["open", 0, False, 900, 999], ["block", -4, 50, 900, 999],
                     ["block", 0, 0, 10000, 10000], ["open", 3, 5, 5, 8],
                     ["open", 90, 90, 90, 90, 40], ["block", 5, 5, 110, 110, 60],
                     ["block", 20, 20, 40, 40, 2], ["open", 40, 40, 20, 20, 8.5]):
            with self.assertRaises(ValueError):
                self.edit("draw", zone)
        with self.assertRaises(ValueError):
            self.port.edit_zone(dict(version=1, action="draw", zone=self.wall))
        self.assertIs(self.port.nav, nav)
        self.assertEqual(self.port.zone_version, 0)

    def test_only_local_editor_can_change_collision(self):
        raw = json.dumps(dict(t="model_zone", version=0, action="draw", zone=self.wall))
        with patch.dict(server.rooms, {"test": self.room}), patch.object(server, "broadcast") as send:
            for local, trusted in ((False, True), (True, False), (True, True)):
                with patch.object(server, "LOCAL_ONLY", local):
                    session = dict(room="test", id="p", local_editor=trusted)
                    asyncio.run(server.handle_message(session, None, "", raw))
                    self.assertEqual(self.port.zone_version, int(local and trusted))
            send.assert_called_once()
            self.assertEqual(send.call_args.args[1]["collision"]["zones"], [self.wall])
