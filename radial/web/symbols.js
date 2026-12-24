// APRS symbols: what each one means, and how it is drawn.
// The pictures themselves are in art.js.

import { ART, layer } from './art.js';

export const CATEGORIES = {
  mobile: { label: 'Vehicles', color: '#2a6bd4' },
  person: { label: 'People', color: '#a8489b' },
  air: { label: 'Aircraft', color: '#7a52cc' },
  water: { label: 'Boats', color: '#0b8494' },
  wx: { label: 'Weather', color: '#b56a00' },
  net: { label: 'Digis & gateways', color: '#2f8048' },
  home: { label: 'Fixed', color: '#5b6878' },
  other: { label: 'Other', color: '#c23f4a' },
};

// code picture category meaning
const table = (text) => Object.fromEntries(text.trim().split('\n').map((line) => {
  const [, code, art, category, name] = line.trim().match(/^(\S+) (\S+) (\S+) (.+)$/);
  return [code, { art, category, name }];
}));

const PRIMARY = table(String.raw`
! sheriff other Police or sheriff
# digi net Digipeater
$ phone home Telephone
% dx net DX cluster
& gateway net HF gateway
' lightplane air Small aircraft
( satcar mobile Mobile satellite station
) wheelchair person Wheelchair
* snowmobile mobile Snowmobile
+ redcross other Red Cross
, scout person Scouts
- house home Home station
. redx other Position
/ reddot other Position
0 n0 other Numbered marker
1 n1 other Numbered marker
2 n2 other Numbered marker
3 n3 other Numbered marker
4 n4 other Numbered marker
5 n5 other Numbered marker
6 n6 other Numbered marker
7 n7 other Numbered marker
8 n8 other Numbered marker
9 n9 other Numbered marker
: fire other Fire
; campsite other Campsite
< motorcycle mobile Motorcycle
= train mobile Train
> car mobile Car
? server net File server
@ hurricane wx Hurricane
A aid other Aid station
B bbs net Bulletin board
C canoe water Canoe
E eye other Event
F tractor mobile Farm vehicle
G grid3 other Grid square
H hotel home Hotel
I tcpip net TCP/IP station
K school home School
L pc home Computer user
M apple home Mac user
N nts other Traffic net station
O balloon air Balloon
P police mobile Police car
Q epicentre other Earthquake
R rv mobile Recreational vehicle
S shuttle air Space shuttle
T sstv home SSTV station
U bus mobile Bus
V atv mobile ATV
W wxservice wx Weather service site
X helicopter air Helicopter
Y sailboat water Sailboat
Z windows home Windows user
[ walker person Person on foot
\ df other Direction finding
] post home Post office
^ airliner air Large aircraft
_ wxsite wx Weather station
${'`'} dish home Dish antenna
a ambulance mobile Ambulance
b bicycle person Bicycle
c command other Incident command
d firestation home Fire station
e horse person Horse rider
f fireengine mobile Fire engine
g glider air Glider
h hospital home Hospital
i island other Island (IOTA)
j jeep mobile Jeep
k pickup mobile Truck
l laptop home Laptop
m mice net Mic-E repeater
n node net Node
o eoc other Emergency operations centre
p dog mobile Rover
q grid2 other Grid square
r repeater net Repeater
s powerboat water Powerboat
t truckstop home Truck stop
u semi mobile Large truck
v van mobile Van
w water home Water station
x unix home Linux or Unix user
y houseyagi home House with yagi
z shelter home Shelter
`);

const ALTERNATE = table(String.raw`
! emergency other Emergency
# digistar net Digipeater
$ bank home Bank
& gate net Gateway
' crash other Incident
( cloudy wx Cloudy
) firenet other Fire detection
* snow wx Snow
+ church home Church
, trefoil person Girl Scouts
- househf home House
. question other Position
/ waypoint other Waypoint
0 circle net VoIP or network node
8 wifi net Wi-Fi network node
9 fuel home Fuel station
: hail wx Hail
; picnic home Park or picnic area
< advisory wx Weather advisory
> topcar mobile Car
? info home Information
@ hurricane wx Hurricane
A box other Marker
B blowingsnow wx Blowing snow
C coastguard water Coast Guard
D drizzle wx Drizzle
E chimney wx Smoke
F freezing wx Freezing rain
G snowshower wx Snow shower
H haze wx Haze
I rain wx Rain shower
J lightning wx Lightning
K handheld home Kenwood radio
L lighthouse water Lighthouse
N buoy water Navigation buoy
O rocket air Rocket
P parking home Parking
Q epicentre other Earthquake
R restaurant home Restaurant
S satellite air Satellite
T storm wx Thunderstorm
U sun wx Sunny
V vortac net Navigation aid
W nws wx Weather service site
X pharmacy home Pharmacy
Y handheld home Yaesu radio
[ wallcloud wx Wall cloud
^ aircraft air Aircraft
_ wxdisc wx Weather station
${'`'} rain wx Rain
a reddiamond other Emergency communications group
b dust wx Blowing dust or sand
c civil other Civil defence
d dxspot net DX spot
e sleet wx Sleet
f funnel wx Funnel cloud
g gale wx Gale warning
h store other Hamfest or store
i blackbox other Point of interest
j workzone other Work zone
k suv mobile SUV
m value other Value sign
n redtriangle other Marker
o smallcircle other Marker
p partly wx Partly cloudy
r restroom home Restrooms
s ship water Ship
t tornado wx Tornado
u truck mobile Truck
v redvan mobile Van
w flood wx Flooding
y skywarn wx Skywarn
z shelter home Shelter
{ fog wx Fog
`);

const cache = new Map();

/** Symbol pair, e.g. "/>" or "L&", to { art, category, name, overlay, badge, icon }. */
export function describe(symbol) {
  let hit = cache.get(symbol);
  if (!hit) {
    const [id, code] = symbol || '/.';
    const primary = id === '/';
    const overlay = primary || id === '\\' ? '' : id;
    const dstar = id === 'D' && code === 'a';
    const known = (primary ? PRIMARY : ALTERNATE)[code];
    hit = { ...(known || { category: 'other', name: 'Station' }), ...(dstar && { category: 'net', name: 'D-STAR node' }), overlay };
    if (code === '&' && 'LR'.includes(overlay || '-')) hit.name = overlay === 'L' ? 'LoRa iGate' : 'Receive-only iGate';
    // The overlay goes inside pictures with a place for it, and in the corner of the rest.
    const layers = ART[hit.art] || [`k@17,12,12.8 ${known ? '*' : overlay || code}`];
    hit.badge = known && !layers.some((l) => l.endsWith(' *')) ? overlay : '';
    hit.layers = layers.map(layer).map((l) => (l.text === '*' ? { ...l, text: overlay } : l)).filter((l) => l.text !== '');
    hit.icon = `icon|${symbol || '/.'}`;
    cache.set(symbol, hit);
  }
  return hit;
}

const FONT = 'system-ui, "Segoe UI", sans-serif';
const BADGE = { x: 20.5, y: 20.5, r: 5.5 }; // on the picture's 24 x 24 grid

/** Draw a map image by id: "icon|/>", or "arrow|category". */
export function drawImage(id) {
  const at = id.indexOf('|');
  const [kind, name] = [id.slice(0, at), id.slice(at + 1)];
  if (kind !== 'icon' && !(kind === 'arrow' && CATEGORIES[name])) return null;
  const size = kind === 'arrow' ? 52 : 34;
  const canvas = Object.assign(document.createElement('canvas'), { width: size * 2, height: size * 2 });
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  c.lineJoin = c.lineCap = 'round';
  if (kind === 'arrow') {
    const p = new Path2D('M26 1.5L33 12H19z');
    c.fillStyle = CATEGORIES[name].color;
    c.strokeStyle = '#fff';
    c.lineWidth = 2.5;
    c.stroke(p);
    c.fill(p);
    return c.getImageData(0, 0, size * 2, size * 2);
  }
  const d = describe(name);
  const circle = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); };
  const write = (text, x, y, px) => {
    c.font = `700 ${px}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, x, y);
  };
  c.shadowColor = 'rgba(0,0,0,.35)';
  c.shadowBlur = 3;
  c.shadowOffsetY = 1;
  c.fillStyle = '#fff';
  circle(17, 17, 14);
  c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = CATEGORIES[d.category].color;
  c.lineWidth = 2;
  c.stroke();
  c.translate(7.6, 7.6);
  c.scale(18.8 / 24, 18.8 / 24);
  for (const l of d.layers) {
    c.fillStyle = c.strokeStyle = l.color;
    if (l.text) { write(l.text, l.x, l.y, l.size); continue; }
    c.lineWidth = l.width;
    if (l.width) c.stroke(new Path2D(l.path));
    else c.fill(new Path2D(l.path));
  }
  if (d.badge) {
    c.fillStyle = '#1f2328';
    c.strokeStyle = '#fff';
    c.lineWidth = 1.5;
    circle(BADGE.x, BADGE.y, BADGE.r);
    c.fill();
    c.stroke();
    c.fillStyle = '#fff';
    write(d.badge, BADGE.x, BADGE.y + 0.5, 9);
  }
  return c.getImageData(0, 0, size * 2, size * 2);
}

const svgElement = (tag, attributes, text) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v);
  if (text) node.textContent = text;
  return node;
};
const svgText = (text, x, y, size, fill) => svgElement('text', {
  x, y, fill, stroke: 'none', 'font-size': size, 'font-weight': 700, 'font-family': FONT, 'text-anchor': 'middle', 'dominant-baseline': 'central',
}, text);

/** The same icon as a DOM element, for lists. */
export function iconElement(symbol) {
  const d = describe(symbol);
  const el = document.createElement('span');
  el.className = 'symbol';
  el.style.setProperty('--c', CATEGORIES[d.category].color);
  const svg = svgElement('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  svg.append(...d.layers.map((l) => {
    if (l.text) return svgText(l.text, l.x, l.y, l.size, l.color);
    return svgElement('path', l.width ? { d: l.path, stroke: l.color, 'stroke-width': l.width } : { d: l.path, fill: l.color, stroke: 'none' });
  }));
  if (d.badge) {
    svg.append(svgElement('circle', { cx: BADGE.x, cy: BADGE.y, r: BADGE.r, fill: '#1f2328', stroke: '#fff', 'stroke-width': 1.5 }),
      svgText(d.badge, BADGE.x, BADGE.y, 9, '#fff'));
  }
  el.append(svg);
  return el;
}
