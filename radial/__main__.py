"""Command line: python -m radial --callsign YOURCALL"""

import argparse
import asyncio
import logging
import os
import re

from .feed import AprsIs, Demo
from .server import App
from .store import Store


def main() -> None:
    env = os.environ.get
    ap = argparse.ArgumentParser(
        prog="radial", description="Real-time APRS mapping.",
        epilog="Every option can also be set as an environment variable, "
               "for example RADIAL_CALLSIGN.")
    ap.add_argument("--callsign", default=env("RADIAL_CALLSIGN"),
                    help="your amateur callsign, used to log in to APRS-IS (receive only)")
    ap.add_argument("--demo", action="store_true", default=env("RADIAL_DEMO") == "1",
                    help="show simulated stations; no callsign or network feed needed")
    ap.add_argument("--filter", default=env("RADIAL_FILTER", "t/poimqstunw"),
                    help="APRS-IS filter; the default is worldwide. "
                         "r/39.7/-105/500 means within 500 km of a point")
    ap.add_argument("--server", default=env("RADIAL_SERVER", "rotate.aprs2.net:14580"),
                    help="APRS-IS server (default %(default)s)")
    ap.add_argument("--host", default=env("RADIAL_HOST", "127.0.0.1"),
                    help="address to listen on; 0.0.0.0 to allow other machines")
    ap.add_argument("--port", type=int, default=int(env("RADIAL_PORT", "8073")))
    ap.add_argument("--hours", type=float, default=float(env("RADIAL_HOURS", "24")),
                    help="how long to keep stations (default %(default)s)")
    ap.add_argument("--db", default=env("RADIAL_DB", "radial.db"),
                    help="history file (default %(default)s)")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    if args.demo:
        feed, db = Demo(), None
    else:
        call = (args.callsign or "").upper()
        if not re.fullmatch(r"(?=.*\d)[A-Z0-9]{3,7}(-[A-Z0-9]{1,2})?", call) or call.startswith("N0CALL"):
            ap.error("APRS-IS needs a real callsign: use --callsign YOURCALL, "
                     "or --demo to look around without one")
        if not args.filter.isprintable() or not args.filter.isascii():
            ap.error("--filter must be plain ASCII")
        host, _, port = args.server.partition(":")
        feed, db = AprsIs(host, int(port or 14580), call, args.filter), args.db

    try:
        asyncio.run(App(Store(db, args.hours), feed).serve(args.host, args.port))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
