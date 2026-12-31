import contextlib
import io
import json
import tempfile
import time
import unittest
from unittest.mock import patch, AsyncMock

import host_activity
import server


class ActivityTests(unittest.TestCase):
    def setUp(self):
        self.directory = self.enterContext(tempfile.TemporaryDirectory())
        self.visits = host_activity.Visits(self.directory)

    def test_visit_survives_menu_to_match_and_restart_without_bots_or_tokens(self):
        s = dict(id=None, room=None, account="Gäst", address="192.0.2.1", menu_id="m", password="secret")
        player = dict(look="rift", party={"m","n"}, resume="token")
        now = int(time.time()) - 25
        for elapsed in (0, 2):
            self.visits.observe(1, s, {}, {"m":player}, {} if not elapsed else {"m":3}, now+elapsed)
        s.update(id=s.pop("menu_id"), room="demo")
        room = dict(mode="hero", place="arena", players={"m":player, "x":dict(bot=True), "y":dict(absent=1)})
        self.visits.observe(1, s, {"demo":room}, {}, {}, now+7)
        with patch("host_activity.time.time", return_value=now+23):
            self.assertEqual(self.visits.sample({1:s, 2:{}}, {"demo":room}, {}, {}), 1)
        self.assertEqual(len(self.visits.live), 1)
        self.assertEqual(self.visits.live[1]["humans"], 1)
        self.visits.close(1)
        with contextlib.redirect_stdout(io.StringIO()):
            self.visits.publish(*self.visits.packet())
        data = self.visits.path.read_text()
        for bad in ("secret","token","192.0.2.1","demo"):
            self.assertNotIn(bad, data)
        reloaded = host_activity.Visits(self.directory)
        self.assertEqual(reloaded.live, {})
        row, = reloaded.history
        self.assertEqual((row["rounds"],row["played"],row["party"]), (1,16,2))
        self.assertEqual((row["name"],row["account"],row["hero"]), ("Gäst",False,"Bloodfang"))
        self.assertEqual([change[1] for change in row["transitions"]], ["Huvudmeny","Söker 4 FFA","4 FFA"])

    def test_abandoned_body_and_expired_history(self):
        s = dict(id="x", room="r", account="Ada", user="ada")
        self.visits.observe(1, s, {}, {}, {}, 1)
        self.assertTrue(self.visits.live[1]["account"])
        self.visits.observe(1, s, {"r":dict(players={"x":dict(bot=True)})}, {}, {}, 4)
        self.assertNotIn(1,self.visits.live)
        self.assertTrue(self.visits.history)
        self.visits.sample({}, {}, {}, {})
        self.assertFalse(self.visits.history)
        self.visits.path.write_text(json.dumps([{"end":time.time()}]*600))
        self.assertEqual(len(host_activity.Visits(self.directory).history), 500)


class PanelAccess(unittest.IsolatedAsyncioTestCase):
    async def test_pause_only_affects_new_logins(self):
        with tempfile.TemporaryDirectory() as directory:
            sessions = host_activity.Visits(directory)
            session = dict(room=None,id=None)
            with patch.object(server,"visits",sessions), patch.object(server,"send_json",new_callable=AsyncMock) as send:
                sessions.paused = True
                await server.handle_message(session,None,"localhost",'{"t":"guest"}')
                self.assertIn("Maintenance",send.await_args.args[1]["msg"])
                self.assertNotIn("account",session)
                await server.handle_message(session,None,"localhost",json.dumps(dict(t="resume", heroProtocol=server.HERO_PROTOCOL)))
                self.assertEqual(send.await_args.args[1]["t"],"no_resume")
                sessions.paused = False
                await server.handle_message(session,None,"localhost",'{"t":"guest"}')
                self.assertTrue(session.get("account"))
