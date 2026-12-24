"""In-memory station state, with an SQLite copy so restarts keep history."""

from __future__ import annotations

import json
import math
import sqlite3
import time
from collections import deque

from .parser import Packet

TRAIL_POINTS = 400
RAW_PACKETS = 15
MIN_MOVE_KM = 0.05  # smaller moves are GPS jitter


def distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    a, b = math.radians(lat1), math.radians(lat2)
    h = (math.sin((b - a) / 2) ** 2
         + math.cos(a) * math.cos(b) * math.sin(math.radians(lon2 - lon1) / 2) ** 2)
    return 12742 * math.asin(math.sqrt(min(1.0, h)))


def belongs_to(name: str, call: str) -> bool:
    """Whether tracking `call` covers this station. W1AW-* covers W1AW and every W1AW-n."""
    name = name.upper()
    if call.endswith("-*"):
        return name == call[:-2] or name.startswith(call[:-1])
    return name == call


class Station:
    __slots__ = ("name", "src", "kind", "lat", "lon", "symbol", "first", "last",
                 "count", "course", "speed", "altitude", "ambiguity", "phg",
                 "range_km", "comment", "status", "mice", "device", "rf", "igate",
                 "path", "weather", "trail", "raw")

    def __init__(self, name: str):
        for slot in self.__slots__:
            setattr(self, slot, None)
        self.name = name
        self.count = 0
        self.weather = {}
        self.trail = deque(maxlen=TRAIL_POINTS)  # (lon, lat, time)
        self.raw = deque(maxlen=RAW_PACKETS)  # (time, line)

    def summary(self) -> dict:
        """The short form that is sent for every station on the map."""
        d = {"n": self.name, "p": [round(self.lon, 5), round(self.lat, 5)],
             "s": self.symbol, "t": int(self.last), "r": int(bool(self.rf))}
        if self.course:
            d["c"] = self.course
        if self.speed:
            d["v"] = round(self.speed, 1)
        if len(self.trail) > 1:
            d["m"] = 1
        if "temp" in self.weather:
            d["w"] = round(self.weather["temp"], 1)
        return d

    def trail_since(self, since: float) -> list:
        return [p for p in self.trail if p[2] >= since]

    def detail(self) -> dict:
        d = {k: getattr(self, k) for k in self.__slots__}
        for k in ("trail", "raw"):
            d[k] = list(d[k])
        return d

    @classmethod
    def restore(cls, d: dict) -> Station:
        s = cls(d["name"])
        for k, v in d.items():
            if k in ("trail", "raw"):
                getattr(s, k).extend(v)
            elif k in cls.__slots__:
                setattr(s, k, v)
        return s


class Store:
    def __init__(self, path: str | None, keep_hours: float):
        self.keep = keep_hours * 3600
        self.stations: dict[str, Station] = {}
        self.unsaved: set[str] = set()
        self.db = None
        if path:
            self.db = sqlite3.connect(path, check_same_thread=False)
            self.db.execute("PRAGMA journal_mode=WAL")
            self.db.execute("CREATE TABLE IF NOT EXISTS stations"
                            " (name TEXT PRIMARY KEY, last REAL, data TEXT)")
            cutoff = time.time() - self.keep
            for (data,) in self.db.execute(
                    "SELECT data FROM stations WHERE last >= ?", (cutoff,)):
                s = Station.restore(json.loads(data))
                self.stations[s.name] = s

    def apply(self, p: Packet, now: float) -> str | None:
        """Merge a packet. Returns 'update', 'remove', or None if nothing to show."""
        if not p.alive:
            s = self.stations.get(p.name)
            if s and s.kind in ("object", "item"):
                del self.stations[p.name]
                self.unsaved.add(p.name)
                return "remove"
            return None

        s = self.stations.get(p.name)
        if s is None:
            if p.lat is None:
                return None  # nowhere to draw it yet
            s = self.stations[p.name] = Station(p.name)
            s.first = now
        s.last = now
        s.count += 1
        s.src, s.path, s.rf, s.igate = p.src, p.path, p.rf, p.igate
        s.device = p.device or s.device
        s.raw.append((int(now), p.raw))
        s.status = p.status or s.status

        if p.lat is not None:
            s.kind = p.kind
            s.lat, s.lon, s.symbol = p.lat, p.lon, p.symbol
            s.course, s.speed, s.altitude = p.course, p.speed, p.altitude
            s.ambiguity, s.phg, s.range_km = p.ambiguity, p.phg, p.range_km
            s.comment, s.mice = p.comment, p.mice
            last = s.trail[-1] if s.trail else None
            if last is None or distance_km(last[1], last[0], p.lat, p.lon) >= MIN_MOVE_KM:
                s.trail.append((round(p.lon, 5), round(p.lat, 5), int(now)))

        if p.weather:
            s.weather = {k: round(v, 1) for k, v in p.weather.items()}
        self.unsaved.add(p.name)
        return "update"

    def expire(self, now: float) -> None:
        cutoff = now - self.keep
        for name in [n for n, s in self.stations.items() if s.last < cutoff]:
            del self.stations[name]
            self.unsaved.add(name)

    def pending_writes(self) -> list[tuple]:
        """Rows to save, serialised here so that write() can run in a thread."""
        rows = []
        for name in self.unsaved:
            s = self.stations.get(name)
            rows.append((name, s.last, json.dumps(s.detail(), ensure_ascii=False))
                        if s else (name, None, None))
        self.unsaved.clear()
        return rows

    def write(self, rows: list[tuple]) -> None:
        if not self.db or not rows:
            return
        with self.db:
            self.db.executemany("DELETE FROM stations WHERE name = ?",
                                [(r[0],) for r in rows if r[2] is None])
            self.db.executemany("INSERT OR REPLACE INTO stations VALUES (?, ?, ?)",
                                [r for r in rows if r[2] is not None])

    def in_view(self, view: View, since: float) -> list[Station]:
        return [s for s in self.stations.values()
                if s.last >= since and view.contains(s.lon, s.lat)]

    def search(self, q: str, limit: int = 12) -> list[Station]:
        """Match names first, then comments, where many people put their own name."""
        q = q.upper()
        hits = [s for s in self.stations.values() if q in s.name.upper()
                or (len(q) > 2 and q in (s.comment or "").upper())]
        hits.sort(key=lambda s: (s.name.upper() != q, not s.name.upper().startswith(q),
                                 q not in s.name.upper(), -s.last))
        return hits[:limit]

    def person(self, call: str) -> list[dict]:
        """The station named, or for CALL-* everything one person has on the air.

        The one that moved last comes first, so that a car or handheld is
        preferred to a home station that merely transmits more often.
        """
        call = call.upper()
        rows = [s.summary() | {"mt": s.trail[-1][2] if len(s.trail) > 1 else 0}
                for s in self.stations.values() if belongs_to(s.name, call)]
        rows.sort(key=lambda r: (-r["mt"], -r["t"], r["n"]))
        return rows


class View:
    """A map viewport: west, south, east, north. May cross the antimeridian."""

    def __init__(self, text: str):
        w, s, e, n = (float(x) for x in text.split(","))
        if not all(map(math.isfinite, (w, s, e, n))):
            raise ValueError("bbox must be finite")
        self.south, self.north = s, n
        self.all_lon = e - w >= 360
        self.west = (w + 180) % 360 - 180
        self.east = (e + 180) % 360 - 180

    def contains(self, lon: float, lat: float) -> bool:
        if not self.south <= lat <= self.north:
            return False
        if self.all_lon:
            return True
        if self.west <= self.east:
            return self.west <= lon <= self.east
        return lon >= self.west or lon <= self.east
