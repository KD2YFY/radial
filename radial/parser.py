"""APRS packet parser.

Turns one raw TNC2-format line, as received from APRS-IS, into a Packet.
Follows the APRS Protocol Reference 1.0.1, plus the 1.1/1.2 additions that are
common on air (DAO, Mic-E device suffixes). Everything is returned in metric.

Lines are handled as latin-1 so that every byte maps to exactly one character;
free text is re-read as UTF-8 at the end.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

KNOT = 1.852  # km/h
MPH = 1.609344  # km/h
FOOT = 0.3048  # m
MILE = 1.609344  # km


class ParseError(ValueError):
    """The packet is malformed or of a kind this parser does not decode."""


@dataclass
class Packet:
    src: str
    dest: str
    path: list[str]
    raw: str
    kind: str = "other"  # position, object, item, weather, status, message, other
    name: str = ""  # what is on the map: the object name, or src
    alive: bool = True  # False when an object or item has been killed
    lat: float | None = None
    lon: float | None = None
    symbol: str = ""  # table (or overlay) character + code character
    course: int | None = None  # degrees, 1-360
    speed: float | None = None  # km/h
    altitude: float | None = None  # m
    ambiguity: int = 0  # digits masked by the sender, 0-4
    phg: dict | None = None
    range_km: float | None = None
    comment: str = ""
    status: str = ""
    mice: str = ""  # Mic-E status message
    device: str = ""
    rf: bool = False  # heard over the air, not injected from the internet
    igate: str = ""
    weather: dict = field(default_factory=dict)


# ---------------------------------------------------------------- helpers

def _text(s: str) -> str:
    raw = s.encode("latin-1", "replace")
    try:
        s = raw.decode("utf-8")
    except UnicodeDecodeError:
        pass
    return "".join(c for c in s if c.isprintable()).strip()


def _b91(s: str) -> int:
    n = 0
    for c in s:
        v = ord(c) - 33
        if not 0 <= v <= 90:
            raise ParseError("bad base-91 digit")
        n = n * 91 + v
    return n


def _minutes(s: str) -> tuple[float, int]:
    """'MM.hh' with trailing digits possibly blanked -> centre value, blanks."""
    blanks = s.count(" ")
    if blanks == 0:
        return float(s), 0
    first = s.index(" ")
    if first == 0:
        return 30.0, blanks
    s = s[:first] + "5" + s[first + 1:]
    return float(s.replace(" ", "0")), blanks


def _set_position(p: Packet, lat: float, lon: float) -> None:
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ParseError("position out of range")
    if abs(lat) < 0.01 and abs(lon) < 0.01:
        raise ParseError("null island: no GPS fix")
    p.lat, p.lon = lat, lon


# ---------------------------------------------------------------- positions

_PLAIN = re.compile(
    r"(\d\d)([0-5 ][\d ]\.[\d ]{2})([NnSs])(.)(\d{3})([0-5 ][\d ]\.[\d ]{2})([EeWw])(.)",
    re.S,
)
_COMPRESSED = re.compile(r"[/\\A-Za-j][!-{]{8}[!-~][ -~]{3}", re.S)


def _position(p: Packet, s: str) -> None:
    m = _PLAIN.match(s)
    if m:
        lat_min, blanks = _minutes(m[2])
        lon_min, _ = _minutes(m[6])
        lat, lon = int(m[1]) + lat_min / 60, int(m[5]) + lon_min / 60
        if m[3] in "Ss":
            lat = -lat
        if m[7] in "Ww":
            lon = -lon
        _set_position(p, lat, lon)
        p.ambiguity = blanks
        p.symbol = m[4] + m[8]
        _extension(p, s[m.end():])
        return

    if _COMPRESSED.match(s):
        table = s[0]
        if "a" <= table <= "j":  # numeric overlays are sent as letters
            table = chr(ord(table) - 49)
        _set_position(p, 90 - _b91(s[1:5]) / 380926, -180 + _b91(s[5:9]) / 190463)
        p.symbol = table + s[9]
        c, v, t = ord(s[10]) - 33, ord(s[11]) - 33, ord(s[12]) - 33
        wx_wind = None
        if s[10] != " " and v >= 0:
            if t >= 0 and t & 0x18 == 0x10:
                p.altitude = 1.002 ** (c * 91 + v) * FOOT
            elif s[10] == "{":
                p.range_km = 2 * 1.08 ** v * MILE
            elif 0 <= c <= 89:
                knots = 1.08 ** v - 1
                if p.symbol[1] == "_":
                    wx_wind = (c * 4, knots * KNOT)
                else:
                    p.course, p.speed = c * 4 or 360, knots * KNOT
        rest = s[13:]
        if p.symbol[1] == "_":
            if wx_wind:
                p.weather["wind_dir"], p.weather["wind"] = wx_wind
            rest = _weather(p, rest)
        _comment(p, rest)
        return

    raise ParseError("unrecognised position")


_COURSE = re.compile(r"([\d. ]{3})/([\d. ]{3})")
_PHG = re.compile(r"PHG(\d)([0-~])(\d)(\d)")
_RNG = re.compile(r"RNG(\d{4})")
_DIRS = ["omni", "NE", "E", "SE", "S", "SW", "W", "NW", "N"]


def _extension(p: Packet, s: str) -> None:
    """The optional 7-byte data extension after an uncompressed position."""
    if m := _COURSE.match(s):
        s = s[7:]
        a, b = (int(x) if x.isdigit() else None for x in m.groups())
        if p.symbol[1] == "_":
            if a is not None:
                p.weather["wind_dir"] = a % 360
            if b is not None:
                p.weather["wind"] = b * MPH
        else:
            if a and a <= 360:
                p.course = a
            if b is not None:
                p.speed = b * KNOT
    elif m := _PHG.match(s):
        s = s[7:]
        p.phg = {
            "watts": int(m[1]) ** 2,
            "height": 10 * 2 ** (ord(m[2]) - 48) * FOOT,
            "gain": int(m[3]),
            "dir": _DIRS[int(m[4])] if m[4] != "9" else "omni",
        }
    elif m := _RNG.match(s):
        s = s[7:]
        p.range_km = int(m[1]) * MILE
    if p.symbol[1] == "_":
        s = _weather(p, s)
    _comment(p, s)


_ALT = re.compile(r"/A=(-\d{5}|\d{6})")
_DAO = re.compile(r"!([\x21-\x7a])([\x21-\x7b ])([\x21-\x7b ])!")
_TELEMETRY = re.compile(r"\|[!-{]{4,14}\|")


def _comment(p: Packet, s: str) -> None:
    if m := _ALT.search(s):
        p.altitude = int(m[1]) * FOOT
        s = s[:m.start()] + s[m.end():]
    if m := _DAO.search(s):
        if _apply_dao(p, *m.groups()):
            s = s[:m.start()] + s[m.end():]
    s = _TELEMETRY.sub("", s)
    p.comment = _text(s).lstrip("/ ")


def _apply_dao(p: Packet, d: str, a: str, o: str) -> bool:
    """Extra position digits: !W12! (one digit) or !w:]! (base-91)."""
    if d.isupper() and a.isdigit() and o.isdigit():
        dlat, dlon = int(a) / 1000, int(o) / 1000
    elif d.islower() and a != " " and o != " ":
        dlat, dlon = (ord(a) - 33) / 9100, (ord(o) - 33) / 9100
    else:
        return d.isalpha() and a == o == " "
    if p.lat is not None and p.ambiguity == 0:
        p.lat += (dlat if p.lat >= 0 else -dlat) / 60
        p.lon += (dlon if p.lon >= 0 else -dlon) / 60
    return True


# ---------------------------------------------------------------- weather

_WX = re.compile(r"([csgtrpPLl])([\d .\-]{3})|(h)([\d .]{2})|(b)([\d .]{5})")


def _weather(p: Packet, s: str) -> str:
    """Consume weather fields from the front of s; return what is left."""
    wx = p.weather
    pos = 0
    while m := _WX.match(s, pos):
        pos = m.end()
        key = m[1] or m[3] or m[5]
        try:
            v = int(m[2] or m[4] or m[6])
        except ValueError:
            continue  # dots or blanks: sensor not fitted
        if key == "c":
            wx["wind_dir"] = v % 360
        elif key == "s" and "wind" not in wx:
            wx["wind"] = v * MPH
        elif key == "g":
            wx["gust"] = v * MPH
        elif key == "t":
            wx["temp"] = (v - 32) / 1.8
        elif key == "r":
            wx["rain_1h"] = v * 0.254
        elif key == "p":
            wx["rain_24h"] = v * 0.254
        elif key == "P":
            wx["rain_day"] = v * 0.254
        elif key == "h":
            wx["humidity"] = v or 100
        elif key == "b" and 8000 < v < 11000:
            wx["pressure"] = v / 10
        elif key == "L":
            wx["solar"] = v
        elif key == "l":
            wx["solar"] = v + 1000
    return s[pos:]


# ---------------------------------------------------------------- Mic-E

_MICE_STATUS = ["Emergency", "Priority", "Special", "Committed",
                "Returning", "In service", "En route", "Off duty"]
_MICE_DEVICE = {
    '_"': "Yaesu FTM-350", "_#": "Yaesu VX-8G", "_$": "Yaesu FT1D",
    "_%": "Yaesu FTM-400DR", "_)": "Yaesu FTM-100D", "_(": "Yaesu FT2D",
    "_0": "Yaesu FT3D", "_1": "Yaesu FTM-300D", "_2": "Yaesu FTM-200D",
    "_3": "Yaesu FT5D", "_5": "Yaesu FTM-500D", "_ ": "Yaesu VX-8",
    "(5": "AnyTone D578UV", "(8": "AnyTone D878UV",
    "|3": "Byonics TinyTrak3", "|4": "Byonics TinyTrak4",
}


def _mic_e(p: Packet, s: str) -> None:
    dest = p.dest.split("-")[0]
    if len(dest) != 6 or len(s) < 9:
        raise ParseError("short Mic-E packet")
    digits, bits, custom = "", 0, False
    for i, c in enumerate(dest):
        if c.isdigit():
            d, bit = c, 0
        elif "A" <= c <= "J":
            d, bit, custom = chr(ord(c) - 17), 1, True
        elif "P" <= c <= "Y":
            d, bit = chr(ord(c) - 32), 1
        elif c == "K":
            d, bit, custom = " ", 1, True
        elif c == "L":
            d, bit = " ", 0
        elif c == "Z":
            d, bit = " ", 1
        else:
            raise ParseError("bad Mic-E destination")
        digits += d
        if i < 3:
            bits = bits << 1 | bit
    if " " in digits[:2]:
        raise ParseError("bad Mic-E latitude")
    minutes, p.ambiguity = _minutes(digits[2:4] + "." + digits[4:])
    lat = int(digits[:2]) + minutes / 60
    if dest[3] < "P":
        lat = -lat

    v = [ord(c) - 28 for c in s[1:7]]
    deg = v[0] + (100 if dest[4] >= "P" else 0)
    if 180 <= deg <= 189:
        deg -= 80
    elif 190 <= deg <= 199:
        deg -= 190
    lon_min = v[1] - 60 if v[1] >= 60 else v[1]
    if not (0 <= deg <= 180 and 0 <= lon_min < 60 and 0 <= v[2] < 100):
        raise ParseError("bad Mic-E longitude")
    lon = deg + (lon_min + v[2] / 100) / 60
    if dest[5] >= "P":
        lon = -lon
    _set_position(p, lat, lon)

    speed = v[3] * 10 + v[4] // 10
    course = v[4] % 10 * 100 + v[5]
    speed -= 800 if speed >= 800 else 0
    course -= 400 if course >= 400 else 0
    if 0 <= speed < 800:
        p.speed = speed * KNOT
    if 0 < course <= 360:
        p.course = course
    p.symbol = s[8] + s[7]
    if not custom:
        p.mice = _MICE_STATUS[bits]

    rest = s[9:]
    lead = rest[:1]
    if lead and lead in "`'>]":
        rest = rest[1:]
        body = rest.rstrip("\r\n")
        if lead == ">":
            p.device = {"=": "Kenwood TH-D72", "^": "Kenwood TH-D74",
                        "&": "Kenwood TH-D75"}.get(body[-1:], "Kenwood TH-D7")
            rest = body[:-1] if body[-1:] in tuple("=^&") else body
        elif lead == "]":
            p.device = "Kenwood TM-D710" if body.endswith("=") else "Kenwood TM-D700"
            rest = body[:-1] if body.endswith("=") else body
        elif body[-2:] in _MICE_DEVICE:
            p.device = _MICE_DEVICE[body[-2:]]
            rest = body[:-2]
    if len(rest) >= 4 and rest[3] == "}":
        try:
            p.altitude = _b91(rest[:3]) - 10000
            rest = rest[4:]
        except ParseError:
            pass
    _comment(p, rest)


# ---------------------------------------------------------------- NMEA

def _nmea(p: Packet, s: str) -> None:
    f = s.split("*")[0].split(",")
    try:
        if f[0].endswith("RMC") and f[2] == "A":
            la, ns, lo, ew = f[3:7]
            p.speed = float(f[7] or 0) * KNOT
            p.course = round(float(f[8] or 0)) or None
        elif f[0].endswith("GGA") and f[6] != "0":
            la, ns, lo, ew = f[2:6]
            p.altitude = float(f[9]) if f[9] else None
        else:
            raise ParseError("no fix in NMEA sentence")
        lat = int(la[:2]) + float(la[2:]) / 60
        lon = int(lo[:3]) + float(lo[3:]) / 60
    except (IndexError, ValueError) as e:
        raise ParseError("bad NMEA sentence") from e
    _set_position(p, -lat if ns == "S" else lat, -lon if ew == "W" else lon)
    p.symbol = "/>" if (p.speed or 0) > 5 else "/."


# ---------------------------------------------------------------- devices

# Destination-address prefixes for common software and hardware.
_TOCALLS = {
    "APAT": "AnyTone", "APBM": "BrandMeister DMR", "APDG": "D-STAR gateway",
    "APDPRS": "D-STAR", "APDR": "APRSdroid", "APDS": "dsDIGI",
    "APDW": "Dire Wolf", "APFI": "aprs.fi app", "APJI": "jAPRSIgate",
    "APK0": "Kenwood TH-D7", "APK1": "Kenwood TM-D700",
    "APLRG": "LoRa iGate", "APLRT": "LoRa tracker", "APLG": "LoRa gateway",
    "APLT": "LoRa tracker", "APMI": "Microsat", "APN3": "Kantronics KPC-3",
    "APN9": "Kantronics KPC-9612", "APNU": "UIdigi", "APOT": "OpenTracker",
    "APRX": "aprx", "APT3": "TinyTrak3", "APT4": "TinyTrak4",
    "APU2": "UI-View32", "APWW": "APRSISCE/32", "APX": "Xastir",
    "APY": "Yaesu", "APZ": "Experimental",
}


def _device(dest: str) -> str:
    for n in range(min(6, len(dest)), 2, -1):
        if hit := _TOCALLS.get(dest[:n]):
            return hit
    return ""


# ---------------------------------------------------------------- entry point

_HEADER = re.compile(r"([^>:\s]{1,9})>([^,:\s]{1,9})((?:,[^,:\s]{1,40})*):", re.S)


def _split(line: str) -> tuple[str, str, list[str], str]:
    m = _HEADER.match(line)
    if not m:
        raise ParseError("bad header")
    return m[1], m[2], [x for x in m[3].split(",") if x], line[m.end():]


def parse(line: str) -> Packet:
    """Parse a latin-1 decoded TNC2 line. Raises ParseError if it cannot."""
    line = line.rstrip("\r\n")
    src, dest, path, info = _split(line)
    outer = path
    if info.startswith("}"):  # third-party: another packet wrapped in this one
        src, dest, path, info = _split(info[1:])
    if not info:
        raise ParseError("empty packet")

    p = Packet(src, dest, path, _text(line), name=src, device=_device(dest))
    for i, hop in enumerate(outer):
        if len(hop) == 3 and hop.startswith("qA"):
            p.igate = outer[i + 1] if i + 1 < len(outer) else ""
            p.rf = hop[2] in "RrOo" and not any(
                h.startswith("TCP") for h in path + outer)
            break

    t = info[0]
    if t in "!=":
        p.kind = "position"
        _position(p, info[1:])
    elif t in "/@":
        p.kind = "position"
        _position(p, info[8:])
    elif t in "`'\x1c\x1d":
        p.kind = "position"
        _mic_e(p, info)
    elif t == ";":
        if len(info) < 18 or info[10] not in "*_":
            raise ParseError("bad object")
        p.kind, p.name, p.alive = "object", _text(info[1:10]), info[10] == "*"
        if p.alive:
            _position(p, info[18:])
    elif t == ")":
        m = re.match(r"\)([^!_]{3,9})([!_])", info, re.S)
        if not m:
            raise ParseError("bad item")
        p.kind, p.name, p.alive = "item", _text(m[1]), m[2] == "!"
        if p.alive:
            _position(p, info[m.end():])
    elif t == "_":
        p.kind = "weather"
        _weather(p, info[9:])
    elif t == ">":
        p.kind = "status"
        p.status = _text(re.sub(r"^\d{6}z", "", info[1:]))
    elif t == ":":
        p.kind = "message"
    elif t == "$" and info[1:2] == "G":
        p.kind = "position"
        _nmea(p, info)
    elif 0 < (i := info.find("!")) < 40 and _PLAIN.match(info, i + 1):
        p.kind = "position"  # old digipeaters put text ahead of the position
        _position(p, info[i + 1:])

    if not p.name:
        raise ParseError("nameless object")
    return p
