import asyncio
import json
import tempfile
import unittest
from pathlib import Path

from radial.feed import AprsIs, Demo
from radial.parser import parse
from radial.server import App
from radial.store import Store, View

HERE = "N0CALL-9>APRS,qAR,GATE:!4903.50N/07201.75W>"
THERE = "N0CALL-9>APRS,qAR,GATE:!4904.50N/07201.75W>"


class StoreTest(unittest.TestCase):
    def test_trail_ignores_jitter(self):
        st = Store(None, 24)
        for i, line in enumerate((HERE, HERE, THERE)):
            st.apply(parse(line), 1000 + i)
        s = st.stations["N0CALL-9"]
        self.assertEqual((s.count, len(s.trail)), (3, 2))

    def test_kill_removes_only_objects(self):
        st = Store(None, 24)
        st.apply(parse(HERE), 0)
        kill = parse("X1Y>APRS:;N0CALL-9 _092345z4903.50N/07201.75W>")
        self.assertIsNone(st.apply(kill, 1))
        st.apply(parse("X1Y>APRS:;LEADER   *092345z4903.50N/07201.75W>"), 0)
        self.assertEqual(st.apply(parse("X1Y>APRS:;LEADER   _092345z4903.50N/07201.75W>"), 1), "remove")

    def test_expiry(self):
        st = Store(None, 1)
        st.apply(parse(HERE), 0)
        st.expire(3601)
        self.assertEqual(st.stations, {})

    def test_survives_restart(self):
        import time
        with tempfile.TemporaryDirectory() as d:
            path = str(Path(d) / "t.db")
            a = Store(path, 24)
            a.apply(parse(HERE), time.time())
            a.write(a.pending_writes())
            a.db.close()
            b = Store(path, 24)
            self.assertEqual(b.stations["N0CALL-9"].raw[0][1], HERE)
            b.db.close()

    def test_person_prefers_the_station_that_moved(self):
        st = Store(None, 24)
        st.apply(parse(HERE), 1000)
        st.apply(parse(THERE), 1010)
        for i in range(3):  # home station: heard later, never moves
            st.apply(parse(HERE.replace("N0CALL-9", "N0CALL")), 2000 + i)
        st.apply(parse(HERE.replace("N0CALL-9", "N0CALLX-9")), 3000)  # someone else
        self.assertEqual([r["n"] for r in st.person("n0call-*")], ["N0CALL-9", "N0CALL"])
        self.assertEqual([r["n"] for r in st.person("n0call-9")], ["N0CALL-9"])  # one station only
        self.assertEqual([r["n"] for r in st.person("n0call")], ["N0CALL"])
        self.assertEqual(st.person("NOPE-*"), [])

    def test_search_finds_names_in_comments(self):
        st = Store(None, 24)
        st.apply(parse(HERE.replace("N0CALL-9", "X1Y") + "Alice mobile"), 5)
        st.apply(parse(HERE.replace("N0CALL-9", "AL1CE")), 1)
        self.assertEqual([s.name for s in st.search("alice")], ["X1Y"])
        self.assertEqual([s.name for s in st.search("al")], ["AL1CE"])  # too short for comments

    def test_view_across_antimeridian(self):
        v = View("170,-10,190,10")
        self.assertTrue(v.contains(175, 0) and v.contains(-175, 0))
        self.assertFalse(v.contains(0, 0))
        self.assertTrue(View("-200,-90,200,90").contains(5, 5))


class DemoTest(unittest.TestCase):
    def test_every_demo_packet_parses(self):
        demo = Demo()
        for u in demo.units:
            for dt in (0, 60):
                p = parse(demo.packet(u, dt).decode("latin-1"))
                self.assertAlmostEqual(p.lat, u["lat"], 3)
                self.assertAlmostEqual(p.lon, u["lon"], 3)


class HttpTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.app = App(Store(None, 24), Demo())
        self.app.store.apply(parse(HERE), __import__("time").time())
        self.server = await asyncio.start_server(self.app.handle, "127.0.0.1", 0)
        self.port = self.server.sockets[0].getsockname()[1]

    async def asyncTearDown(self):
        self.server.close()

    async def get(self, path):
        r, w = await asyncio.open_connection("127.0.0.1", self.port)
        w.write(f"GET {path} HTTP/1.1\r\nHost: x\r\n\r\n".encode())
        data = await asyncio.wait_for(r.read(), 5)
        w.close()
        head, _, body = data.partition(b"\r\n\r\n")
        return int(head.split()[1]), body

    async def test_api(self):
        code, body = await self.get("/api/stations?bbox=-80,40,-70,50")
        self.assertEqual((code, json.loads(body)["stations"][0]["n"]), (200, "N0CALL-9"))
        _, body = await self.get("/api/stations?bbox=0,0,1,1")
        self.assertEqual(json.loads(body)["total"], 0)
        _, body = await self.get("/api/search?q=n0c")
        self.assertEqual(len(json.loads(body)), 1)
        self.assertEqual((await self.get("/api/station?name=NOPE"))[0], 404)
        self.assertEqual((await self.get("/api/stations?bbox=nan,1,2,3"))[0], 400)

    async def test_static_stays_in_web_folder(self):
        for path in ("/../server.py", "/%2e%2e/server.py", "/..%5cserver.py", "/C:/Windows/win.ini"):
            self.assertEqual((await self.get(path))[0], 404, path)

    async def test_stream(self):
        task = asyncio.create_task(self.app.run_broadcast())
        r, w = await asyncio.open_connection("127.0.0.1", self.port)
        w.write(b"GET /api/stream?bbox=-80,40,-70,50 HTTP/1.1\r\n\r\n")
        await r.readuntil(b"retry: 3000\n\n")
        self.app.changed["N0CALL-9"] = "update"
        event = await asyncio.wait_for(r.readuntil(b"\n\n"), 5)
        self.assertEqual(json.loads(event[6:])["stations"][0]["n"], "N0CALL-9")
        w.close()
        task.cancel()

    async def test_stream_tracks_a_person_outside_the_view(self):
        task = asyncio.create_task(self.app.run_broadcast())
        r, w = await asyncio.open_connection("127.0.0.1", self.port)
        w.write(b"GET /api/stream?bbox=0,0,1,1&track=n0call-* HTTP/1.1\r\n\r\n")
        await r.readuntil(b"retry: 3000\n\n")
        self.app.changed["N0CALL-9"] = "update"
        event = json.loads((await asyncio.wait_for(r.readuntil(b"\n\n"), 5))[6:])
        self.assertEqual((event["stations"], event["person"][0]["n"]), ([], "N0CALL-9"))
        w.close()
        task.cancel()


class AprsIsTest(unittest.IsolatedAsyncioTestCase):
    async def fake(self, reply):
        self.login = asyncio.get_running_loop().create_future()

        async def handle(r, w):
            w.write(b"# aprsc test\r\n")
            self.login.set_result(await r.readline())
            w.write(reply)
            await w.drain()
        server = await asyncio.start_server(handle, "127.0.0.1", 0)
        self.addCleanup(server.close)
        return AprsIs("127.0.0.1", server.sockets[0].getsockname()[1], "T3ST", "t/p")

    async def test_login_and_receive(self):
        feed = await self.fake(b"# logresp T3ST unverified, server FAKE\r\n" + HERE.encode() + b"\r\n")
        lines = feed.lines()
        self.assertEqual(await asyncio.wait_for(anext(lines), 5), HERE.encode() + b"\r\n")
        self.assertEqual((feed.state, feed.server), ("live", "FAKE"))
        self.assertTrue((await self.login).startswith(b"user T3ST pass -1 vers"))
        await lines.aclose()

    async def test_refused_login(self):
        feed = await self.fake(b"# Login by user not allowed\r\n")
        task = asyncio.create_task(anext(feed.lines()))
        with self.assertLogs("radial.feed"):
            for _ in range(50):
                await asyncio.sleep(0.02)
                if feed.state == "refused":
                    break
        self.assertEqual(feed.state, "refused")
        task.cancel()


if __name__ == "__main__":
    unittest.main()
