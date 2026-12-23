// APRS symbols: what each one means, and how it is drawn.
// The icons are original line drawings on a 24 x 24 grid.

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

const wheels = (a, b, y = 17, r = 1.8) => [a, b]
  .map((x) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0`).join('');

const GLYPHS = {
  car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2M17 16v2',
  truck: `M5 17H2V6h12v11H9M14 10h4l4 4v3h-2M14 17h2${wheels(7, 18)}`,
  van: `M5 17H3V7h12l6 5v5h-2M9 17h6M14 7v5h7${wheels(7, 17)}`,
  bus: `M5 17H3V5h18v12h-2M9 17h6M3 11h18M12 5v6${wheels(7, 17)}`,
  bike: `M6 15.500l4-7h5l3 7M10 8.500l4 7H6${wheels(6, 18, 15.5, 3.2)}`,
  moto: `M6 16l4-5h5l3 5M13 7h3l-1 4${wheels(6, 18, 16, 2.8)}`,
  train: 'M6 4h12v12H6zM6 10h12M8 20l2-4M16 20l-2-4',
  person: 'M10 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 9v6M8 11h8M12 15l-3 5M12 15l3 5',
  house: 'M4 11l8-7 8 7M6 10v9h12v-9',
  building: 'M6 20V4h12v16zM10 8h.01M14 8h.01M10 12h.01M14 12h.01M12 20v-4',
  cloud: 'M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 11a3.500 3.500 0 0 0 1 7z',
  bolt: 'M13 3L6 13h5l-1 8 7-10h-5z',
  drop: 'M12 3c4 5 6 7 6 11a6 6 0 0 1-12 0c0-4 2-6 6-11z',
  swirl: 'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 5a7 7 0 0 1 7 7M12 19a7 7 0 0 1-7-7',
  tower: 'M12 10v10M8.500 13.500a5 5 0 0 1 0-7M15.500 6.500a5 5 0 0 1 0 7M5.500 16.500a9 9 0 0 1 0-13M18.500 3.500a9 9 0 0 1 0 13',
  gateway: 'M12 3l9 9-9 9-9-9zM8.500 12h7M13 9.500l2.500 2.500-2.500 2.500',
  antenna: 'M12 4v16M8 20h8M12 9L6 4M12 9l6-5',
  wifi: 'M4 10a11 11 0 0 1 16 0M7 13.500a7 7 0 0 1 10 0M10 17a3 3 0 0 1 4 0',
  dish: 'M5 6a9.500 9.500 0 0 0 13 13zM11.500 12.500l5-5M9 18l-2 3h6',
  satellite: 'M9 12l3-3 3 3-3 3zM10 7L6 3 3 6l4 4M14 17l4 4 3-3-4-4',
  balloon: 'M12 3a6 6 0 0 1 3 11H9a6 6 0 0 1 3-11zM10 14l.5 4h3l.5-4',
  rocket: 'M12 3c3 3 4 6 4 10H8c0-4 1-7 4-10zM8 11l-3 5h3M16 11l3 5h-3M12 16v4',
  plane: 'M12 3v18M3 14l9-5 9 5M8.500 21l3.500-2.500 3.500 2.500',
  heli: 'M4 5h16M12 5v4M6 14a6 5 0 0 1 12 0v2H9zM18 13h4M7 20h10',
  sail: 'M12 3v12M12 4l6 10h-6M9.500 8L5 14h4.500M4 17h16l-3 4H7z',
  ship: 'M4 14h16l-3 6H7zM8 14V9h8v5M12 9V5',
  cross: 'M12 5v14M5 12h14',
  flame: 'M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 1 1 1.500 2 2 2 1-3 0-6 1-9z',
  shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
  phone: 'M8 3h8v18H8zM11 18h2',
  laptop: 'M6 6h12v9H6zM3 18h18',
  tent: 'M12 5L3 19h18zM12 11l-4 8M12 11l4 8',
  warning: 'M12 4L3 19h18zM12 10v4M12 16.500v.01',
  flag: 'M6 21V4h12l-3 4 3 4H6',
  dot: 'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
};

// code glyph category meaning
const table = (text) => Object.fromEntries(text.trim().split('\n').map((line) => {
  const [, code, glyph, category, name] = line.trim().match(/^(\S+) (\S+) (\S+) (.+)$/);
  return [code, { glyph, category, name }];
}));

const PRIMARY = table(String.raw`
! shield other Police or sheriff
# tower net Digipeater
$ phone home Telephone
% gateway net DX cluster
& gateway net Gateway
' plane air Small aircraft
( satellite mobile Mobile satellite station
) person person Wheelchair
* moto mobile Snowmobile
+ cross other Red Cross
, tent person Scouts
- house home Home station
. dot other Position
/ dot other Position
: flame other Fire
; tent other Campsite
< moto mobile Motorcycle
= train mobile Train
> car mobile Car
? laptop net File server
@ swirl wx Hurricane
A cross other Aid station
B laptop net Bulletin board
C sail water Canoe
E dot other Event
F truck mobile Farm vehicle
G dot other Grid square
H building home Hotel
I gateway net TCP/IP station
K building home School
L laptop home Computer user
M laptop home Mac user
N flag other Traffic net station
O balloon air Balloon
P shield mobile Police
R van mobile Recreational vehicle
S rocket air Space shuttle
T antenna home SSTV station
U bus mobile Bus
V car mobile ATV
W cloud wx Weather service site
X heli air Helicopter
Y sail water Sailboat
Z laptop home Windows user
[ person person Person on foot
\ warning other Direction finding
] building home Post office
^ plane air Large aircraft
_ cloud wx Weather station
${'`'} dish home Dish antenna
a cross mobile Ambulance
b bike person Bicycle
c flag other Incident command
d flame home Fire station
e person person Horse rider
f flame mobile Fire engine
g plane air Glider
h cross home Hospital
i sail other Island (IOTA)
j car mobile Jeep
k truck mobile Truck
l laptop home Laptop
m tower net Mic-E repeater
n antenna net Node
o flag other Emergency operations centre
p dot mobile Rover
q dot other Grid square
r antenna net Repeater
s ship water Powerboat
t building home Truck stop
u truck mobile Large truck
v van mobile Van
w drop home Water station
x laptop home Linux user
y house home House with yagi
z tent home Shelter
`);

const ALTERNATE = table(String.raw`
! warning other Emergency
# tower net Digipeater
$ building home Bank
& gateway net Gateway
' warning other Incident
( cloud wx Cloudy
* cloud wx Snow
- house home House
. dot other Position
/ dot other Waypoint
0 antenna net VoIP or network node
8 wifi net Wi-Fi network node
9 building home Fuel station
; tent home Park or picnic area
< warning wx Weather advisory
> car mobile Car
@ swirl wx Hurricane
A dot other Marker
E cloud wx Smoke
G drop wx Rain
H cloud wx Haze
I drop wx Rain shower
K antenna home Kenwood radio
L tower water Lighthouse
N dot water Navigation buoy
O rocket air Rocket
P building home Parking
Q warning other Earthquake
R building home Restaurant
S satellite air Satellite
T bolt wx Thunderstorm
U dot wx Sunny
V antenna net Navigation aid
W cloud wx Weather service site
Y antenna home Yaesu radio
[ person person Person on foot
^ plane air Aircraft
_ cloud wx Weather station
a cross other Emergency communications group
c shield other Civil defence
h building other Hamfest or store
j warning other Work zone
k truck mobile SUV
n warning other Marker
s ship water Ship
t swirl wx Tornado
u truck mobile Truck
v van mobile Van
w drop wx Flooding
y flag wx Skywarn
{ cloud wx Fog
`);

const cache = new Map();

/** Symbol pair, e.g. "/>" or "L&", to { glyph, category, name, overlay }. */
export function describe(symbol) {
  let hit = cache.get(symbol);
  if (!hit) {
    const [id, code] = symbol || '/.';
    const primary = id === '/';
    const overlay = primary || id === '\\' ? '' : id;
    const known = id === 'D' && code === 'a'
      ? { glyph: 'antenna', category: 'net', name: 'D-STAR node' }
      : (primary ? PRIMARY : ALTERNATE)[code];
    hit = { ...(known || { glyph: '', category: 'other', name: 'Station' }), overlay };
    if (!known) hit.text = overlay || code;
    if (code === '&' && 'LR'.includes(overlay || '-')) hit.name = overlay === 'L' ? 'LoRa iGate' : 'Receive-only iGate';
    if (primary && code >= '0' && code <= '9') hit.name = 'Numbered marker';
    hit.icon = `${hit.category}|${hit.glyph}|${hit.text || ''}`;
    cache.set(symbol, hit);
  }
  return hit;
}

/** Draw a map image by id: "category|glyph|text", or "arrow|category". */
export function drawImage(id) {
  const [a, b, text] = id.split('|');
  const arrow = a === 'arrow';
  const category = CATEGORIES[arrow ? b : a];
  if (!category) return null;
  const size = arrow ? 46 : 30;
  const canvas = Object.assign(document.createElement('canvas'), { width: size * 2, height: size * 2 });
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  c.lineJoin = c.lineCap = 'round';
  c.fillStyle = category.color;
  c.strokeStyle = '#fff';
  if (arrow) {
    const p = new Path2D('M23 1.500L30 12H16z');
    c.lineWidth = 2.5;
    c.stroke(p);
    c.fill(p);
  } else {
    c.shadowColor = 'rgba(0,0,0,.35)';
    c.shadowBlur = 3;
    c.shadowOffsetY = 1;
    c.beginPath();
    c.arc(15, 15, 12, 0, 7);
    c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = 1.5;
    c.stroke();
    if (b) {
      c.translate(7.2, 7.2);
      c.scale(0.65, 0.65);
      c.lineWidth = 2.3;
      c.stroke(new Path2D(GLYPHS[b]));
    } else {
      c.fillStyle = '#fff';
      c.font = '600 13px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, 15, 15.500);
    }
  }
  return c.getImageData(0, 0, size * 2, size * 2);
}

/** The same icon as a DOM element, for lists. */
export function iconElement(symbol) {
  const d = describe(symbol);
  const el = document.createElement('span');
  el.className = 'symbol';
  el.style.background = CATEGORIES[d.category].color;
  if (d.glyph) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', GLYPHS[d.glyph]);
    svg.append(path);
    el.append(svg);
  } else {
    el.textContent = d.text;
  }
  return el;
}
