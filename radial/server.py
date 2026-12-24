"""HTTP server: static files, a small JSON API, and a live event stream.

    GET /api/stations?bbox=w,s,e,n&hours=h&trails=1   stations in view
    GET /api/station?name=...                         everything about one
    GET /api/search?q=...                             find by name
    GET /api/person?call=...                          one station, or all of a person's (W1AW-*)
    GET /api/stream?bbox=w,s,e,n&track=call           server-sent events
    GET /api/status                                   feed health
"""

from __future__ import annotations

import asyncio
import gzip
import json
import logging
import time
from collections import deque
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from . import __version__
from .feed import Feed
from .parser import ParseError, parse
from .store import Store, View, belongs_to

log = logging.getLogger("radial.server")

WEB = Path(__file__).parent / "web"
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
         ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml"}
MAX_STATIONS = 20000  # per response, most recently heard first
MAX_CLIENTS = 500
REASONS = {200: "OK", 400: "Bad Request", 404: "Not Found",
           405: "Method Not Allowed", 503: "Service Unavailable"}


def dumps(obj) -> str:
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=False)


class Client:
    def __init__(self, view: View, track: str = ""):
        self.view = view
        self.track = track.upper()  # a callsign to report on wherever it goes
        self.queue: asyncio.Queue[str] = asyncio.Queue(maxsize=30)


class App:
    def __init__(self, store: Store, feed: Feed):
        self.store, self.feed = store, feed
        self.clients: set[Client] = set()
        self.changed: dict[str, str] = {}  # name -> 'update' or 'remove'
        self.received = self.undecoded = 0
        self.rate: deque[int] = deque([0], maxlen=30)

    # ------------------------------------------------------------ background

    async def run_feed(self) -> None:
        async for line in self.feed.lines():
            self.received += 1
            self.rate[-1] += 1
            try:
                packet = parse(line.decode("latin-1"))
            except ParseError:
                self.undecoded += 1
                continue
            except Exception:
                self.undecoded += 1
                log.exception("parser bug on %r", line)
                continue
            if result := self.store.apply(packet, time.time()):
                self.changed[packet.name] = result

    async def run_broadcast(self) -> None:
        """Once a second, send each client the changes inside its view."""
        while True:
            await asyncio.sleep(1)
            changed, self.changed = self.changed, {}
            self.rate.append(0)
            if not self.clients:
                continue
            removed = [n for n, what in changed.items() if what == "remove"]
            live = [s for n in changed if (s := self.store.stations.get(n))]
            encoded = [(s.lon, s.lat, dumps(s.summary())) for s in live]
            status = dumps(self.status())
            people = {}
            for call in {c.track for c in self.clients if c.track}:
                if any(belongs_to(name, call) for name in changed):
                    people[call] = dumps(self.store.person(call))
            for c in list(self.clients):
                person = f'"person":{people[c.track]},' if c.track in people else ""
                rows = ",".join(j for lon, lat, j in encoded if c.view.contains(lon, lat))
                event = (f'data: {{"status":{status},{person}"stations":[{rows}],'
                         f'"removed":{dumps(removed)}}}\n\n')
                try:
                    c.queue.put_nowait(event)
                except asyncio.QueueFull:
                    self.clients.discard(c)  # too slow; the browser reconnects

    async def run_saver(self) -> None:
        while True:
            await asyncio.sleep(30)
            await self.save()

    async def save(self) -> None:
        self.store.expire(time.time())
        await asyncio.to_thread(self.store.write, self.store.pending_writes())

    # ------------------------------------------------------------------ API

    def status(self) -> dict:
        full = list(self.rate)[:-1]
        return {"feed": self.feed.state, "server": self.feed.server,
                "stations": len(self.store.stations),
                "rate": round(sum(full) / len(full), 1) if full else 0}

    def api(self, path: str, q: dict[str, str]):
        if path == "/api/status":
            return self.status() | {"received": self.received, "undecoded": self.undecoded,
                                    "hours": self.store.keep / 3600, "version": __version__}
        if path == "/api/search":
            text = q["q"].strip()
            return [s.summary() | {"k": s.comment or ""}
                    for s in self.store.search(text)] if text else []
        if path == "/api/person":
            return self.store.person(q["call"])
        if path == "/api/station":
            s = self.store.stations.get(q["name"])
            return s.detail() if s else None
        if path == "/api/stations":
            since = time.time() - min(max(float(q.get("hours", 1)), 0.05), 168) * 3600
            hits = self.store.in_view(View(q["bbox"]), since)
            total = len(hits)
            if total > MAX_STATIONS:
                hits.sort(key=lambda s: -s.last)
                hits = hits[:MAX_STATIONS]
            rows = []
            for s in hits:
                row = s.summary()
                if q.get("trails") == "1" and len(trail := s.trail_since(since)) > 1:
                    row["tr"] = trail
                rows.append(row)
            return {"total": total, "stations": rows, "status": self.status()}
        return None

    # ----------------------------------------------------------------- HTTP

    async def handle(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        try:
            head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 15)
            request, *header_lines = head.decode("latin-1").split("\r\n")
            method, target, _ = request.split(" ", 2)
            headers = {k.strip().lower(): v.strip() for k, _, v in
                       (h.partition(":") for h in header_lines)}
            url = urlsplit(target)
            query = {k: v[0] for k, v in parse_qs(url.query).items()}
            gz = "gzip" in headers.get("accept-encoding", "")
            if method != "GET":
                await self.respond(writer, 405, b"GET only", "text/plain")
            elif url.path == "/api/stream":
                await self.stream(writer, query)
            elif url.path.startswith("/api/"):
                try:
                    body = self.api(url.path, query)
                except (KeyError, ValueError):
                    await self.respond(writer, 400, b'{"error":"bad parameters"}',
                                       "application/json")
                    return
                data = b'{"error":"not found"}' if body is None else dumps(body).encode()
                await self.respond(writer, 404 if body is None else 200, data,
                                   "application/json", gz)
            else:
                await self.static(writer, unquote(url.path), gz)
        except (OSError, ValueError, asyncio.TimeoutError, asyncio.IncompleteReadError,
                asyncio.LimitOverrunError):
            pass  # the browser went away, or sent nonsense
        finally:
            writer.close()

    async def static(self, writer, path: str, gz: bool) -> None:
        file = (WEB / (path.lstrip("/") or "index.html")).resolve()
        if not file.is_relative_to(WEB.resolve()) or not file.is_file():
            await self.respond(writer, 404, b"Not found", "text/plain")
            return
        await self.respond(writer, 200, file.read_bytes(),
                           TYPES.get(file.suffix, "application/octet-stream"), gz)

    async def respond(self, writer, status: int, body: bytes, type_: str,
                      gz: bool = False) -> None:
        head = [f"HTTP/1.1 {status} {REASONS[status]}", f"Content-Type: {type_}",
                "Cache-Control: no-cache", "X-Content-Type-Options: nosniff",
                "Connection: close"]
        if gz and len(body) > 1000:
            body = await asyncio.to_thread(gzip.compress, body, 5)
            head += ["Content-Encoding: gzip", "Vary: Accept-Encoding"]
        head.append(f"Content-Length: {len(body)}")
        writer.write("\r\n".join(head).encode() + b"\r\n\r\n" + body)
        await asyncio.wait_for(writer.drain(), 60)

    async def stream(self, writer, query: dict[str, str]) -> None:
        if len(self.clients) >= MAX_CLIENTS:
            await self.respond(writer, 503, b"Too many viewers", "text/plain")
            return
        try:
            client = Client(View(query["bbox"]), query.get("track", ""))
        except (KeyError, ValueError):
            await self.respond(writer, 400, b"bad bbox", "text/plain")
            return
        writer.write(b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\n"
                     b"Cache-Control: no-store\r\nX-Accel-Buffering: no\r\n"
                     b"Connection: close\r\n\r\nretry: 3000\n\n")
        self.clients.add(client)
        try:
            while client in self.clients:
                writer.write((await client.queue.get()).encode())
                await asyncio.wait_for(writer.drain(), 20)
        finally:
            self.clients.discard(client)

    async def serve(self, host: str, port: int) -> None:
        server = await asyncio.start_server(self.handle, host, port)
        log.info("open http://%s:%d", "localhost" if host in ("127.0.0.1", "0.0.0.0") else host, port)
        try:
            async with server, asyncio.TaskGroup() as tasks:
                for job in (self.run_feed, self.run_broadcast, self.run_saver):
                    tasks.create_task(job())
        finally:
            self.store.write(self.store.pending_writes())
