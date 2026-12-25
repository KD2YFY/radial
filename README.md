# Radial

**Real-time APRS mapping.** A fast, clean, self-hosted live map of amateur radio
[APRS](http://www.aprs.org/) stations.

[![Test and publish image](https://github.com/KD2YFY/radial/actions/workflows/build.yml/badge.svg)](https://github.com/KD2YFY/radial/actions/workflows/build.yml)

![Radial showing a station's details on a dark map](docs/screenshot.jpg)

Radial connects straight to [APRS-IS](https://www.aprs-is.net/), the public network that carries APRS
traffic, and decodes the packets itself. It does not use aprs.fi or any other site's API.

- [Features](#features)
- [Before you start](#before-you-start)
- Install with [Portainer](#portainer), [Docker Compose](#docker-compose) or [Python](#python)
- [Using the map](#using-the-map)
- [Settings](#settings)
- [Updating](#updating)
- [Troubleshooting](#troubleshooting)
- [Hosting it publicly](#hosting-it-publicly)
- [Development](#development)

## Features

- Live positions, trails, headings, objects and weather, updated every second
- Search, station details, raw packets and shareable links
- Track a station, or a person: the map follows one callsign, or whichever of someone's stations moved last
- Santa tracking, holiday lights and falling snow, all off until you want them
- A picture for each APRS symbol, overlay characters included, so stations look the way their owners set them
- Filter by station type, time heard, or only stations heard over the air (RF)
- Light and dark themes, miles or kilometres, desktop and phone layouts
- Decodes plain, compressed, Mic-E, NMEA, object, item, weather and third-party packets
- Keeps its history across restarts
- No API keys, no accounts, and nothing to install beyond Docker or Python

## Before you start

**You need an amateur radio callsign.** APRS-IS requires one to log in. Radial logs in receive-only,
without a passcode, and never sends packets. No callsign? Try the [demo](#python).

If you run other APRS software, or more than one copy of Radial, give each its own suffix, such as
`YOURCALL-5`, so the logins do not clash.

**The map starts empty.** APRS-IS has no history to download, so stations appear as they transmit, which
most do every 10 to 30 minutes. Leave Radial running and it builds up its own history.

## Install

### Portainer

1. Open **Stacks > Add stack** and name it `radial`.
2. Choose **Web editor** and paste in the contents of [`docker-compose.yml`](docker-compose.yml).
3. Under **Environment variables**, add `RADIAL_CALLSIGN` with your callsign as the value.
4. Select **Deploy the stack**.
5. Open `http://your-server-address:8073`.

If port 8073 is taken, add another variable, `WEB_PORT`, with a free port.

### Docker Compose

Download [`docker-compose.yml`](docker-compose.yml) into an empty folder. Next to it, create a file named
`.env` containing your callsign:

    RADIAL_CALLSIGN=YOURCALL

Then start it and open <http://localhost:8073>:

    docker compose up -d

The image runs on Intel/AMD and 64-bit ARM, which covers most NAS boxes, and the Raspberry Pi 3 and later
with a 64-bit system.

### Python

Radial needs Python 3.11 or newer and no other packages. Download or clone this repository, then run this
from its folder:

    python -m radial --callsign YOURCALL

Or look around with simulated stations:

    python -m radial --demo

Then open <http://localhost:8073>. On Linux and macOS the command may be `python3`.

## Using the map

| To | Do this |
| --- | --- |
| See a station's details | Select it on the map or in the list |
| Find a station | Press `/` and type part of a callsign, object name or comment |
| Track a station | Select **Track** on it, or beside it in the search results |
| Track a person | Search for their callsign without a suffix and select **Track whichever … station moved last** |
| Share what you are looking at | Copy the address bar, or **Copy link** on a station |
| Hide a type of station | Select its name, such as **Weather** |
| Hide internet-only stations | Select **RF only** |
| Look further back | Select **6 h** or **24 h** |
| Change theme, units, labels or holiday extras | Open settings at the top of the panel |
| Close a station | Press `Esc` |

Numbered circles are groups of stations. Select one to zoom in.

### Tracking

**Track** follows exactly the station you chose: tracking `W1AW-9` ignores `W1AW-10`. To follow a person instead,
search for `W1AW` and select **Track whichever W1AW station moved last**, which covers `W1AW`, `W1AW-7`, `W1AW-9`
and the rest. The map shows the icon they transmit and stays centred on them. Drag the map
to look elsewhere, and select **Follow** to return. The lock survives a reload, and you can track someone who
has not been heard yet.

APRS packets carry callsigns, not names. Searching for a name finds only people who put it in their comment.

### Santa

![Santa over New Zealand, with holiday lights and snow](docs/santa.jpg)

Switch on **Track Santa** in settings. He takes off from the North Pole at 11:00 UTC on 24 December,
usually arrives an hour or two before midnight, and is home by 10:15 UTC on the 25th. That is about the pace of
NORAD's Santa, but his route is Radial's own, so the two will not match exactly. The rest of the year there is a
countdown. His route is worked out in your browser: it is never sent to APRS-IS or mixed with real stations.

## Settings

Display settings are on the settings page in the app, and each browser keeps its own. The server settings
below are not on that page, because anyone who can open Radial could change them.

With Docker, set these as environment variables:

| Variable | Default | Meaning |
| --- | --- | --- |
| `RADIAL_CALLSIGN` | | Your callsign. Required. |
| `WEB_PORT` | `8073` | Port to open in the browser |
| `RADIAL_FILTER` | `t/poimqstunw` | Which stations to receive. The default is worldwide. |
| `RADIAL_HOURS` | `24` | How long to keep stations |
| `RADIAL_SERVER` | `rotate.aprs2.net:14580` | APRS-IS server |

With Python, use `--callsign`, `--port`, `--filter`, `--hours` and `--server`. There are two more:
`--host 0.0.0.0` lets other machines connect, and `--db` sets the history file.

### Only your region

If you do not need the whole world, a filter saves traffic for you and for the volunteers who run APRS-IS.
This one means "within 500 km of latitude 39.7, longitude -105":

    r/39.7/-105/500

See the [APRS-IS filter guide](https://www.aprs-is.net/javAPRSFilter.aspx) for more.

## Updating

- **Portainer:** open the stack's **Editor** tab, select **Update the stack**, and switch on **Re-pull image**.
- **Docker Compose:** run `docker compose pull`, then `docker compose up -d`.
- **Python:** download the new version over the old one, and restart.

History is kept in the `radial-data` volume, or in `radial.db` when run with Python.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| "Connecting to APRS-IS" does not go away | Allow outgoing connections on TCP port 14580 |
| "APRS-IS refused the login" | Check the callsign for typos |
| "Disconnected, retrying" | Your browser cannot reach Radial. Check your connection, then the container (and `radial-tunnel`, if you use it) or terminal log. |
| Connected, but no stations | Zoom out and wait a few minutes. Check any filter you set. |
| Cannot open it from another computer | With Python, add `--host 0.0.0.0` and allow it through the firewall |
| "Show my location" does nothing | Browsers only allow it over HTTPS or on localhost |

If a station looks wrong, please [open an issue](https://github.com/KD2YFY/radial/issues) with the line
from its **Raw packets**.

## Hosting it publicly

Radial has no accounts: anyone who can reach it can use it. Everything it shows is already public APRS
traffic. To put it on the internet, use a Cloudflare Tunnel, or a reverse proxy such as Caddy or nginx for HTTPS.

With a Cloudflare Tunnel you open no ports on your router. Your domain's DNS must be on Cloudflare.

1. In the Cloudflare dashboard, under **Networking > Tunnels**, create a **Cloudflared** tunnel and copy its token,
   which starts with `eyJ`.
2. Give the tunnel a public hostname, such as `radial.example.com`, with the service type **HTTP** and the URL
   `radial:8073`.
3. Replace the contents of your stack with [`docker-compose.tunnel.yml`](docker-compose.tunnel.yml), add a variable
   named `TUNNEL_TOKEN` holding the token, and redeploy. Keep the stack's name so that it keeps its history.

To admit only people you choose, add a Cloudflare Access policy for that hostname.

Visitors' browsers load the map library from jsDelivr and map tiles from OpenFreeMap.

## Development

    APRS-IS --TCP--> feed.py --> parser.py --> store.py --> server.py --HTTP + events--> web/

| File | Job |
| --- | --- |
| `radial/feed.py` | APRS-IS connection, and the demo simulator |
| `radial/parser.py` | Turns a packet into data |
| `radial/store.py` | Station state, trails and the SQLite copy |
| `radial/server.py` | Web server, JSON API and live stream |
| `radial/web/` | The interface: plain HTML, CSS and JavaScript modules, with no build step |

Run the tests:

    python -m unittest discover -s tests -t .

Build the image yourself:

    docker build -t radial .

Every push to `main` runs the tests and publishes `ghcr.io/kd2yfy/radial:latest`.

## Credits

Map drawing by [MapLibre GL JS](https://maplibre.org/). Map tiles by [OpenFreeMap](https://openfreemap.org/),
with data from [OpenStreetMap](https://www.openstreetmap.org/copyright). Thanks to the volunteers who run
APRS-IS. APRS is a registered trademark of Bob Bruninga, WB4APR (SK).

## License

[MIT](LICENSE)
