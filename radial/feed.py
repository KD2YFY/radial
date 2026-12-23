"""Packet sources: the APRS-IS network, and a simulator for demo mode."""

from __future__ import annotations

import asyncio
import logging
import math
import random
import time
from typing import AsyncIterator

from . import __version__

log = logging.getLogger("radial.feed")


class Feed:
    state = "connecting"  # connecting, live, demo, refused
    server = ""

    def lines(self) -> AsyncIterator[bytes]:
        raise NotImplementedError


class AprsIs(Feed):
    """Receive-only APRS-IS client. Never transmits anything but its login."""

    def __init__(self, host: str, port: int, callsign: str, filter_: str):
        self.host, self.port = host, port
        self.login = (f"user {callsign} pass -1 vers radial {__version__} "
                      f"filter {filter_}\r\n").encode("ascii")

    async def lines(self) -> AsyncIterator[bytes]:
        delay = 5
        while True:
            writer = None
            try:
                self.state = "connecting"
                reader, writer = await asyncio.wait_for(
                    asyncio.open_connection(self.host, self.port, limit=8192), 20)
                writer.write(self.login)
                await writer.drain()
                while True:
                    # Servers send a comment line about every 20 s, so silence
                    # means the connection is dead.
                    line = await asyncio.wait_for(reader.readline(), 90)
                    if not line:
                        raise ConnectionError("server closed the connection")
                    if line.startswith(b"#"):
                        text = line.decode("latin-1").strip("# \r\n")
                        if "not allowed" in text or "Invalid" in text:
                            self.state = "refused"
                            log.error("APRS-IS refused the login: %s", text)
                            delay = 300
                            raise ConnectionError(text)
                        if text.startswith("logresp"):
                            self.state, delay = "live", 5
                            self.server = text.rsplit("server ", 1)[-1]
                            log.info("connected to APRS-IS server %s", self.server)
                        continue
                    yield line
            except (OSError, ValueError, asyncio.TimeoutError) as e:
                if self.state != "refused":
                    self.state = "connecting"
                log.warning("feed lost (%s), retrying in %d s", e or type(e).__name__, delay)
            finally:
                if writer:
                    writer.close()
            await asyncio.sleep(delay)
            delay = min(delay * 2, 300)


class Demo(Feed):
    """Made-up stations around a few cities, sent as real packet text."""

    state = "demo"
    server = "simulated data"
    CITIES = [(39.74, -104.99), (41.88, -87.63), (33.75, -84.39), (47.61, -122.33),
              (32.78, -96.80), (40.71, -74.0), (51.5, -0.12), (52.52, 13.4),
              (48.85, 2.35), (35.68, 139.7), (-33.87, 151.2), (59.33, 18.06)]
    FIXED = [("/-", "Home station, 2 m vertical"), ("/#", "PHG5360 W2 digipeater"),
             ("\\&", "RX iGate"), ("/r", "146.940MHz T100 -060 repeater"),
             ("/_", ""), ("/_", ""), ("I&", "LoRa iGate"), ("/`", "Satellite ground station")]
    MOBILE = [("/>", 60), ("/>", 90), ("/k", 80), ("/u", 95), ("/b", 18), ("/[", 5),
              ("/v", 70), ("/<", 85), ("/Y", 10), ("/'", 210), ("/O", 40)]

    def __init__(self, seed: int = 7, per_city: int = 45):
        rnd = self.rnd = random.Random(seed)
        self.units = []
        for city, (lat, lon) in enumerate(self.CITIES):
            for i in range(per_city):
                moving = i % 3 == 0
                symbol, extra = rnd.choice(self.MOBILE if moving else self.FIXED)
                r, a = 0.45 * math.sqrt(rnd.random()), rnd.random() * math.tau
                self.units.append({
                    "call": f"DM{city:X}{chr(65 + i // 26)}{chr(65 + i % 26)}"
                            + (f"-{rnd.choice((7, 9))}" if moving else ""),
                    "lat": lat + r * math.sin(a),
                    "lon": lon + r * math.cos(a) / math.cos(math.radians(lat)),
                    "symbol": symbol, "extra": extra, "moving": moving,
                    "course": rnd.randrange(360), "temp": rnd.uniform(35, 75),
                    "alt": rnd.randrange(1000, 60000) if symbol in ("/O", "/'") else 0})

    def packet(self, u: dict, dt: float) -> bytes:
        rnd, table, code = self.rnd, *u["symbol"]
        if u["moving"]:
            u["course"] = (u["course"] + rnd.gauss(0, 18)) % 360
            kmh = max(0, rnd.gauss(u["extra"], u["extra"] / 6))
            d, a = kmh * dt / 3600 / 111, math.radians(u["course"])
            u["lat"] += d * math.cos(a)
            u["lon"] += d * math.sin(a) / math.cos(math.radians(u["lat"]))
            body = f"{int(u['course']) or 360:03d}/{int(kmh / 1.852):03d}"
            body += f"/A={u['alt']:06d}" if u["alt"] else ""
            body += "Simulated station"
        elif code == "_":
            u["temp"] += rnd.gauss(0, 0.6)
            body = (f"{rnd.randrange(360):03d}/{rnd.randrange(15):03d}g{rnd.randrange(12, 28):03d}"
                    f"t{int(u['temp']):03d}r000p004h{rnd.randrange(40, 80)}"
                    f"b{rnd.randrange(10080, 10180):05d}Simulated weather")
        else:
            body = u["extra"]

        def dm(v: float, width: int) -> str:
            v = round(abs(v) * 6000)
            return f"{v // 6000:0{width}d}{v % 6000 / 100:05.2f}"

        pos = (f"{dm(u['lat'], 2)}{'N' if u['lat'] >= 0 else 'S'}{table}"
               f"{dm(u['lon'], 3)}{'E' if u['lon'] >= 0 else 'W'}{code}")
        via = "WIDE1-1,WIDE2-1,qAR,DEMO-10" if rnd.random() < 0.7 else "TCPIP*,qAC,DEMO"
        return f"{u['call']}>APZDMO,{via}:!{pos}{body}\r\n".encode()

    async def lines(self) -> AsyncIterator[bytes]:
        for u in self.units:
            yield self.packet(u, 0)
        while True:
            await asyncio.sleep(0.05)
            u = self.rnd.choice(self.units)
            now = time.monotonic()
            # Movement is sped up so that trails appear within a minute or two.
            dt = min(120.0, (now - u.get("seen", now - 5)) * 4)
            u["seen"] = now
            yield self.packet(u, dt)
