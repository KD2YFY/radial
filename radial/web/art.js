// The picture for each APRS symbol: original drawings on a 24 x 24 grid, in the colours and
// shapes people know from the usual APRS symbol set. A picture is a list of layers:
//   'r M4 4...'     fill a path with red (see COLORS)
//   'k1.5 M4 4...'  draw its outline, 1.5 wide
//   'w@9,12,13 PD'  bold text, 9 high, centred on 12,13. The text * is the symbol's overlay character

export const COLORS = {
  k: '#1f2328', w: '#ffffff', r: '#dc2f2f', o: '#f47b20', y: '#fbc926', g: '#2b9a47', b: '#2360c5',
  c: '#6fbdf0', n: '#85552b', s: '#9aa5b3', d: '#4d5866', l: '#dbe1e8', p: '#5f3da3', m: '#d9417f', t: '#d9a066',
};

const C = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`;
const R = (x, y, w, h, r = 0) => (r
  ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`
  : `M${x} ${y}h${w}v${h}h-${w}z`);
const wheels = (...xs) => xs.flatMap((x) => [`k ${C(x, 18, 2.5)}`, `l ${C(x, 18, 1)}`]);
const tile = (color, ...layers) => [`${color} ${R(1.5, 1.5, 21, 21, 4)}`, ...layers];
const words = (color, ink, a, b) => tile(color, `${ink}@8,12,${b ? 8 : 12.5} ${a}`, ...(b ? [`${ink}@8,12,17 ${b}`] : []));
const disc = (color, ...layers) => [`${color} ${C(12, 12, 10.5)}`, ...layers];
const house = (wall, roof, ...layers) => [`${wall} M4.5 10.5h15V21h-15z`, `${roof} M12 2.5L23 12H1z`, ...layers];
const STAR = 'M12 1l3.2 5.5h6.3L18.3 12l3.2 5.5h-6.3L12 23l-3.2-5.5H2.5L5.7 12 2.5 6.5h6.3z';
const DIAMOND = 'M12 1l11 11-11 11L1 12z';
const TRIANGLE = 'M12 2l11 19.5H1z';
const CLOUD = 'M6.5 15h11a4.5 4.5 0 0 0 .6-8.95A6.5 6.5 0 0 0 5.8 7.2 4 4 0 0 0 6.5 15z';
const CLOUD_LOW = 'M6.5 19h11a4.5 4.5 0 0 0 .6-8.95A6.5 6.5 0 0 0 5.8 11.2 4 4 0 0 0 6.5 19z';
const BOLT = 'M13 9L7.5 16.5H11L9.5 23l7-8.5H13L15 9z';
const DROPS = 'M7 17l-1.5 4M12 17l-1.5 4M17 17l-1.5 4';
const flake = (x, y, r) => `M${x} ${y - r}v${2 * r}M${x - r * 0.87} ${y - r / 2}l${r * 1.74} ${r}M${x - r * 0.87} ${y + r / 2}l${r * 1.74}-${r}`;
const FUNNEL = ['s2.5 M3 4h18', 'd2.5 M5 8h14', 's2.5 M8 12h9', 'd2.5 M10 16h6', 's2.5 M11 20h3'];
const SWIRL = [`r ${C(12, 12, 4.5)}`, 'r3 M7.5 12C7.5 6 13 3 19 3.5M16.5 12c0 6-5.5 9-11.5 8.5', `w ${C(12, 12, 1.8)}`];
const mast = (color) => [`${color}1.8 M12 7L6.5 22M12 7l5.5 15M9.8 13h4.4l-6 4.5h7.6`, 'r1.8 M8.5 9a5 5 0 0 1 0-6M15.5 9a5 5 0 0 0 0-6M5.5 11a9 9 0 0 1 0-10M18.5 11a9 9 0 0 0 0-10'];
const waves = 'b M1 17c2-2 3.5-2 5.5 0 2-2 3.5-2 5.5 0 2-2 3.5-2 5.5 0 2-2 3.5-2 5.5 0v6H1z';
const screen = (color, ...layers) => [`k ${R(1.5, 3, 21, 15, 2)}`, `${color} ${R(3.3, 4.8, 17.4, 11.4)}`, 'd M9 18h6l1.5 3h-9z', ...layers];
const car = (body) => [`${body} M2 18v-5l3-1 3-5.5h7.5L19 12l3 1.5V18z`, 'c M7 12l2-4h2.7v4zM13 12V8h1.8l2.2 4z', ...wheels(7, 17)];
const van = (body, ...layers) => [`${body} M1.5 18V7a1.5 1.5 0 0 1 1.5-1.5h12.5L20 11l2.5 1.5V18z`, 'c M14 7h1.2l3 4.5H14z', ...layers, ...wheels(6.5, 17.5)];
const lorry = (load, cab) => [`${load} ${R(1, 5, 13.5, 13)}`, `${cab} M15 8.5h4l4 5V18h-8z`, 'c M16.5 10h2l2.2 3h-4.2z', ...wheels(5.5, 11, 18.5)];
const plane = (color, edge) => [`${color} M12 1c1.3 0 2 2 2 4v3.5l9 6V17l-9-2.5V19l3 2v1.5L12 21.5l-5 1V21l3-2v-4.5L1 17v-2.5l9-6V5c0-2 .7-4 2-4z`, `${edge} M11 4.5h2V6h-2z`];
const ship = (hull) => ['l M7 13V8h9l2 5z', 'c M8.5 9.5h2v2h-2zM12 9.5h2v2h-2z', `${hull} M1 13h22l-3.5 6.5H5z`, 'b1.8 M1 21.5c2-1.5 3.5-1.5 5.5 0 2-1.5 3.5-1.5 5.5 0 2-1.5 3.5-1.5 5.5 0 2-1.5 3.5-1.5 5.5 0'];
const YAGI = 'k1.3 M12 9V1.5M4 3h16M5 1v4M9.5 1v4M14.5 1v4M19 1v4';
const pennant = (y) => `r M7 ${y}l13 4-13 4z`;

export const ART = {
  // computers
  windows: ['r M3 6.5c3-1.8 5.5-1.8 8.3-.3v5.6C8.5 10.3 6 10.3 3 12.1z', 'g M12.7 6.9c3 1.5 5.5 1.5 8.3-.3v5.6c-2.8 1.8-5.3 1.8-8.3.3z',
    'b M3 13.6c3-1.8 5.5-1.8 8.3-.3v5.6c-2.8-1.5-5.3-1.5-8.3.3z', 'y M12.7 14c3 1.5 5.5 1.5 8.3-.3v5.6c-2.8 1.8-5.3 1.8-8.3.3z'],
  apple: ['g M12.3 6c0-3 1.7-4.7 4.5-5 .2 3-1.5 5-4.5 5z', 'r M12 7.5c2-1.3 6-1.5 8 1.2 2.5 4-.5 13.8-4.5 13.8-1.5 0-2-.7-3.5-.7s-2 .7-3.5.7C4.5 22.5 1.5 12.7 4 8.7c2-2.7 6-2.5 8-1.2z', 'o M3.1 13h17.8c0 1.4-.3 2.8-.8 4.2H3.9a14 14 0 0 1-.8-4.2z', 'y M4 8.7h16a7 7 0 0 1 .9 4.3H3.1A7 7 0 0 1 4 8.7z'],
  unix: ['k M2 2h6l14 20h-6z', 'k2 M21 2L3 22'],
  pc: [...screen('c'), `l ${R(3, 20.5, 18, 2.5, 1)}`],
  laptop: [`k ${R(4, 4, 16, 12, 1.5)}`, `c ${R(5.5, 5.5, 13, 9)}`, 's M3.5 16.5h17l3 4H.5z'],
  server: [`d ${R(3, 1.5, 11, 21, 1.5)}`, `l ${R(5, 4, 7, 2)}`, `l ${R(5, 7.5, 7, 2)}`, `g ${C(8.5, 18, 1.4)}`, 'y M11 11h4l1.5 1.5H23V21H11z'],
  // people
  walker: [`r ${C(14, 3.7, 2.5)}`, 'r3 M12.5 8.5L11 14l4 3v5M11 14l-2.5 4L4 20M12.5 8.5L8 9l-2 3.5M12.5 8.5l3 3H19'],
  wheelchair: tile('b', `w ${C(10, 5, 1.8)}`, 'w2 M10 8v5.5h5l2.5 5M10 10.5h4.5M8 11a4.7 4.7 0 1 0 6 6.5'),
  scout: ['r M12 1c3 3 3.5 6 1.5 10.5 1.5-3.5 4-5 6-4.5 3 1 3 5.5-.5 6.5 0-1.5-1-2-2-1.5-1 .7-1.3 1.5-1.5 3h2v2h-3.2c.5 2 1 3-2.3 6-3.3-3-2.8-4-2.3-6H6.5v-2h2c-.2-1.5-.5-2.3-1.5-3-1-.5-2 0-2 1.5-3.5-1-3.5-5.5-.5-6.5 2-.5 4.5 1 6 4.5C8.5 7 9 4 12 1z'],
  trefoil: [`g ${C(12, 6.5, 5.2)}`, `g ${C(6.7, 13.5, 5.2)}`, `g ${C(17.3, 13.5, 5.2)}`, 'g M10.5 14h3l1.5 9H9z'],
  bicycle: [`k1.8 ${C(5.5, 16, 4)}`, `k1.8 ${C(18.5, 16, 4)}`, 'r1.9 M5.5 16L9 8.5h7L18.5 16M9 8.5l3 7.5 4-7.5M12 16H5.5M15 5.5l1 3', 'k2 M7 6.5h4M14 5.5h4'],
  horse: ['n M5 22v-8c-1 0-2 1-2.5 3-.8-3 .5-6 4-6h6l4-6.5V2l2 2 4 4-1.5 2-3-1-1.5 4.5V22h-2.5v-6h-6v6z', `k ${C(18.7, 6, 0.7)}`],
  // on the road
  car: car('r'),
  police: van('b', 'w M1.5 11.5h12v2.5h-12z', 'c M4 7.5h3.5v3H4zM9 7.5h3.5v3H9z', 'r M8 3h4v2.5H8z'),
  suv: [`d M1.5 18V12l2.5-1 2-5h10l3.5 5 3 1.5V18z`, 'c M6.5 11l1.2-3.5h3.3V11zM12.5 11V7.5h2.7l2.3 3.5z', ...wheels(6.5, 17.5)],
  jeep: ['g M1.5 18v-7H12l1.5-4 1.5.5-1 3.5h7L22.5 13v5z', 'k1.5 M3 11V5.5h9', ...wheels(6.5, 17.5)],
  atv: ['r M3 13l3-3h5l2 2h4l1.5-4 4 5.5-3 1.5H6z', 'k1.8 M18 8.5l-2.5-3H13', ...[6, 18].flatMap((x) => [`k ${C(x, 17, 4)}`, `s ${C(x, 17, 1.5)}`])],
  motorcycle: ['b M5 13l5-1.5 3-3h4l1.5 4L14 16.5H9z', 'k1.9 M18.5 17L15 6h-3M3.5 11.5H9', `k2 ${C(5.5, 17, 3.6)}`, `k2 ${C(18.5, 17, 3.6)}`],
  snowmobile: ['b M3 15l2-5h6l4-3 7 6-2 2.5z', 'k1.8 M15 7l-2-3', `k ${R(2, 16, 12, 3.5, 1.7)}`, 'k1.8 M13 20.5h8.5l1.5-2M18 15.5v5'],
  pickup: ['r M1 18v-6.5h9.5V6.5H16l3 5 4 1.5v5z', 'c M12 8h3.2l2 3.5H12z', ...wheels(6, 18)],
  truck: lorry('l', 'b'),
  semi: lorry('b', 'r'),
  van: van('b', 'c M3.5 7.5h4v3.5h-4zM9 7.5h4v3.5H9z'),
  redvan: van('r'),
  rv: van('l', 'r M1.5 13.5h21v2h-21z', 'c M4 8h4v3H4z', `r ${R(1.5, 3.5, 12, 2)}`),
  ambulance: van('y', 'r M6.5 7h2.5v2.5h2.5V12H9v2.5H6.5V12H4V9.5h2.5z'),
  bus: [`y ${R(1, 5, 22, 13, 2)}`, 'c M3 7h4v4H3zM8.3 7h4v4h-4zM13.6 7h4v4h-4zM19 7h4v4h-4z', 'k1.2 M1 13.5h22', ...wheels(6, 18)],
  tractor: ['g M4 11h5V4.5h7.5V11H22v6H4z', 'c M10.5 6H15v5h-4.5z', 'k1.5 M20 11V6', `k ${C(7.5, 16.5, 5)}`, `y ${C(7.5, 16.5, 2.5)}`, `k ${C(19.5, 18.5, 3)}`, `y ${C(19.5, 18.5, 1.3)}`],
  fireengine: [`r M1 18V8h13V6h5.5l3.5 6v6z`, 'c M15.5 7.5h3.2l2.3 4h-5.5z', 'l1.3 M1 4.5h13M1 7h13M4 4.5V7M7 4.5V7M10 4.5V7', 'y M1 13h22v1.5H1z', ...wheels(6, 18)],
  train: [`r ${R(5, 1.5, 14, 17, 3.5)}`, `c ${R(7, 4.5, 10, 5.5, 1)}`, `y ${C(8.5, 14.5, 1.5)}`, `y ${C(15.5, 14.5, 1.5)}`, 'k1.8 M8 18.5L5 23M16 18.5l3 4.5M6.5 21h11'],
  topcar: [`k ${R(4, 4, 3, 5, 1)}`, `k ${R(17, 4, 3, 5, 1)}`, `k ${R(4, 15, 3, 5, 1)}`, `k ${R(17, 15, 3, 5, 1)}`, `r ${R(5.5, 1, 13, 22, 4.5)}`, 'c M7.5 8.5l1-2.5h7l1 2.5zM7.5 17l1 2h7l1-2z', 'w@7,12,12.8 *'],
  satcar: [...car('m'), 'k1.2 M10 6.5V2.5', `s ${R(15, 1, 3.5, 3.5)}`, 'b M11.5 1.5h3v2.5h-3zM19 1.5h3v2.5h-3z'],
  // in the air
  lightplane: ['c M10.5 3h3v18h-3z', 'c M1 7.5h22v4H1z', 'c M7 18h10v3H7z', 'b1.2 M1 9.5h22M12 5v16', 'k1.7 M8.5 2.5h7'],
  airliner: plane('r', 'w'),
  aircraft: [...plane('b', 'w'), 'w@7,12,11.5 *'],
  helicopter: ['k1.9 M4 4h16M12 4v3', 'o M5 13a7 6 0 0 1 12-3l6-1.5v3L17 14c-1 3-3 4-5 4-4 0-7-2-7-5z', 'c M6.5 12.5a5 4.5 0 0 1 5-3.5v3.5z', 'k1.7 M5 21h13M9 18v3M14 18v3', 'k1.5 M22 6v6'],
  glider: ['r M12 3l11 13-11-4.5L1 16z', 'w M12 6l5 6-5-2-5 2z', 'k1.5 M12 11.5L8 20h8zM12 11.5V20'],
  balloon: ['r M12 1a8 8 0 0 1 8 8c0 4-4 7-5 9H9c-1-2-5-5-5-9a8 8 0 0 1 8-8z', 'y M12 1c2.5 1 4 4 4 8s-1.5 7-2 9h-4c-.5-2-2-5-2-9s1.5-7 4-8z', 'b M4 7.5h16v3H4z', `n ${R(9, 19.5, 6, 3.5, 0.8)}`],
  shuttle: ['l M12 1c2 1.5 3 4 3 7v4l6 7v2h-6l-1 2h-4l-1-2H3v-2l6-7V8c0-3 1-5.5 3-7z', 'k1.2 M12 1c2 1.5 3 4 3 7v4l6 7v2h-6l-1 2h-4l-1-2H3v-2l6-7V8c0-3 1-5.5 3-7z', 'k M10.5 5h3l.5 2h-4z', 'd M11 13h2v8h-2z'],
  rocket: ['r M8 11l-5 5v4l5-2zM16 11l5 5v4l-5-2z', 's M12 1c3 3 4.5 7 4.5 11 0 2-.5 4-1 6h-7c-.5-2-1-4-1-6C7.5 8 9 4 12 1z', `b ${C(12, 9, 2.2)}`, 'o M9 18.5h6L12 23.5z'],
  satellite: ['s M9 8h6v8H9z', `b ${R(1, 9, 7, 6)}`, `b ${R(16, 9, 7, 6)}`, 'c1 M4.5 9v6M19.5 9v6M1 12h7M16 12h7', 'y M9.5 5h5L12 8z', 'k1.5 M12 16v4M9 21a3.5 3.5 0 0 1 6 0'],
  // on the water
  canoe: ['r M1 11c3 2 7 2.5 11 2.5S20 13 23 11c-.5 5-4 7.5-11 7.5S1.5 16 1 11z', 'n1.8 M19 4L6 20.5', 'g M20 1l2.5 2-3.5 4.5-2.5-2zM5.5 18l2.5 2-3 3.5-2.5-2z'],
  sailboat: ['g M11 1v15H2.5z', 'c M13 4.5l8 11.5h-8z', 'n1.5 M12 1v17', 'n M1.5 17.5h21L19 22.5H5z'],
  powerboat: ['c M8 11l2.5-4H15l1.5 4z', 'l M1 11h22c-1 4-3 7-6 7H4z', 'r M1.8 13.5h20.5l-1 2H2.6z', 'b1.8 M1 21c2-1.5 3.5-1.5 5.5 0 2-1.5 3.5-1.5 5.5 0 2-1.5 3.5-1.5 5.5 0 2-1.5 3.5-1.5 5.5 0'],
  ship: [...ship('d'), 'r M9 3h3.5v5H9z', 'w@6,12,16.2 *'],
  island: [waves, 'y M4 19c2-4 14-4 16 0z', 'n2 M12 17c-1-4-1-7 1-10', 'g M13 7c-3-4-7-3-9 1 3-1.5 6-1.5 9-1zM13 7c2-4 6-4 9 0-3-1-6-1-9 0zM13 7c-3 0-5 3-5 7 2-3 3-5 5-7zM13 7c3 0 5 3 5 6-2-2-3-4-5-6z'],
  buoy: [waves, 'r M9 15L10.5 6h3L15 15l3 3H6z', 'w M9.6 11.5h4.8l.4 2H9.2z', `y ${C(12, 4, 2)}`],
  lighthouse: ['y M9 3L1 1v7l8-2.5zM15 3l8-2v7l-8-2.5z', 'w M9 8h6l2 15H7z', 'r M8.7 11h6.6l.5 4H8.2zM7.7 19h8.6l.5 4H7.2z', 'k1 M9 8h6l2 15H7z', `k ${R(8.5, 1.5, 7, 6, 1)}`, `y ${R(10, 3, 4, 3)}`],
  coastguard: ['w M12 1l10 3v8c0 6-4 9-10 11.5C6 21 2 18 2 12V4z', 'r M12 1l10 3v5L2 17a9 9 0 0 1 0-5V4z', 'k1.2 M12 1l10 3v8c0 6-4 9-10 11.5C6 21 2 18 2 12V4z', 'b1.9 M12 7v11M8 9.5h8M7 14c0 3 2.5 4 5 4s5-1 5-4'],
  // weather
  wxsite: disc('b', 'w@10,12,12.5 WX'),
  wxservice: disc('d', 'w@10,12,12.5 Wx'),
  wxdisc: disc('b', 'w@13,12,12.5 *'),
  nws: disc('p', 'w@8,12,12.5 NWS'),
  cloudy: [`s ${CLOUD_LOW}`, 'l M8 17h9a2.5 2.5 0 0 0 0-5 4.5 4.5 0 0 0-8.5.5A2.3 2.3 0 0 0 8 17z'],
  partly: [`y ${C(15.5, 7.5, 4.5)}`, 'y1.7 M15.5 .5v1M22.5 7.5h1M20.5 2.5l.7-.7M10.5 2.5l-.7-.7', `s ${CLOUD_LOW}`],
  sun: [`y ${C(12, 12, 5.5)}`, 'o2 M12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1'],
  rain: [`s ${CLOUD}`, `b2.2 ${DROPS}`],
  drizzle: [`s ${CLOUD}`, 'c2.2 M7 17.5v1M12 17.5v1M17 17.5v1M9.5 21v1M14.5 21v1'],
  freezing: [`s ${CLOUD}`, 'b2.2 M7 17l-1.5 4', `c1.5 ${flake(15.5, 19, 3.3)}`],
  sleet: [`d ${CLOUD}`, 'b2.2 M7 17l-1.5 4M18 17l-1.5 4', `c1.3 ${flake(12, 19, 2.8)}`],
  hail: [`d ${CLOUD}`, `c ${C(7, 18.5, 1.8)}`, `c ${C(12, 20.5, 1.8)}`, `c ${C(17, 18.5, 1.8)}`],
  snow: [`c2 ${flake(12, 12, 10.5)}`, 'c1.8 M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5'],
  snowshower: [`s ${CLOUD}`, `c1.4 ${flake(7.5, 19.5, 3)}`, `c1.4 ${flake(16.5, 19.5, 3)}`],
  blowingsnow: ['s2 M1 7h13a3 3 0 1 0-3-3M1 12h19M1 17h12a3 3 0 1 1-3 3', `c1.4 ${flake(19, 6, 3)}`, `c1.4 ${flake(18.5, 18, 3)}`],
  dust: ['t2.5 M1 7h13a3 3 0 1 0-3-3M1 12h18a3 3 0 1 1-3 4M1 17h9a2.5 2.5 0 1 1-2 4', `n ${C(20, 6, 1.2)}`, `n ${C(20, 20.5, 1.2)}`],
  haze: ['y ' + C(12, 9, 5), 's2.2 M2 12.5h20M4 16.5h16M7 20.5h10'],
  fog: [`l ${CLOUD}`, 's1 ' + CLOUD, 's2.2 M3 18h18M6 21.5h12'],
  storm: [`d ${CLOUD}`, `y ${BOLT}`],
  lightning: ['y M14.5 1L4 13.5h6L7.5 23 20 9.5h-7L18 1z', 'o1 M14.5 1L4 13.5h6L7.5 23 20 9.5h-7L18 1z'],
  hurricane: SWIRL,
  tornado: FUNNEL,
  funnel: [`d ${CLOUD}`, 's2.2 M8 16.5h8M10 19.5h5M12 22.5h2'],
  wallcloud: [`d ${CLOUD}`, 'd M8 14h8l-1.5 5h-5z', 'w@6,12,11 WC'],
  skywarn: tile('o', 'w2 M5 6h14M7 9.5h11M9 13h7M11 16.5h4M12 20h1'),
  flood: [...house('l', 'r'), waves],
  advisory: ['k2 M6 1v22', pennant(2)],
  gale: ['k2 M6 1v22', pennant(1), pennant(10)],
  // signs and buildings
  house: house('y', 'g', 'n M10 14h4v7h-4z'),
  househf: ['k1.3 M3 2l18 4M12 4v7', ...house('c', 'b', 'w M10 14h4v7h-4z')],
  houseyagi: [...house('y', 'g', 'n M10 14h4v7h-4z'), YAGI],
  firestation: house('r', 'r', 'k M7.5 13h9v8h-9z', 'l1 M7.5 15.5h9M7.5 18h9'),
  eoc: house('r', 'r', 'w@6.5,12,14.5 EOC'),
  school: house('c', 'b', 'w M10 15h4v6h-4z', `y ${C(12, 9, 2.7)}`),
  shelter: ['r M12 2L23 12h-4.5v10h-13V12H1z', 'w@9,12,14.5 *'],
  store: ['n M3 10h18v12H3z', 'r M2 3h20l1 7H1z', 'w M6 3h4l-.5 7H5zM14 3h4l1 7h-4.5z', 'c M5 13h6v5H5z', 'y M14 13h4.5v9H14z'],
  post: [`y ${R(1, 4.5, 22, 15, 1.5)}`, 'n1.5 M1.5 6L12 14 22.5 6M1.5 19l7.5-7M22.5 19L15 12'],
  phone: tile('b', 'w M7 4l3 .5 1 4.5-2 1.5c1 2.5 2 3.5 4.5 4.5l1.5-2 4.5 1 .5 3c0 2-1.5 2.5-3 2.5C10 19.5 4.5 14 4.5 7 4.5 5.5 5 4 7 4z'),
  bank: tile('g', 'w@16,12,12.5 $'),
  hotel: tile('c', 'w2.2 M4 6v12M4 15h16M20 18v-5.5', 'w M9.5 9H17a3 3 0 0 1 3 3v1H9.5z', `w ${C(6.9, 10.8, 1.7)}`),
  hospital: tile('b', 'w@17,12,12.8 H'),
  aid: tile('c', 'w M9.5 5h5v4.5H19v5h-4.5V19h-5v-4.5H5v-5h4.5z'),
  redcross: ['r M8.5 1.5h7v7h7v7h-7v7h-7v-7h-7v-7h7z'],
  church: ['k M9.5 1h5v5h5v5h-5v12h-5V11h-5V6h5z'],
  pharmacy: tile('g', 'w@13,12,12.5 Rx'),
  fuel: [`b ${R(3, 1.5, 12, 21, 2)}`, `w ${R(5, 4, 8, 5.5)}`, 'k1.9 M15 12h2.5v6a2 2 0 0 0 4 0V8L18 4.5', 'w@4.8,9,15 GAS'],
  parking: tile('b', 'w@17,12,12.8 P'),
  restaurant: tile('b', 'w1.6 M6 4v5a2.5 2.5 0 0 0 5 0V4M8.5 4v16', 'w M14.5 4c3 1 4 5 3.5 9h-1.5v7h-2z'),
  restroom: tile('b', `w ${C(7.5, 5.5, 1.8)}`, `w ${C(16.5, 5.5, 1.8)}`, 'w M5 8.5h5v6H9V20H6v-5.5H5zM15 8.5h3l2 7h-1.8V20h-3.4v-4.5H13z'),
  picnic: tile('g', 'w2 M6 7h12M3.5 12h17M9 7L5.5 18.5M15 7l3.5 11.5'),
  info: tile('c', 'w@17,12,12.8 ?'),
  truckstop: words('b', 'w', 'TRK', 'STOP'),
  water: tile('b', 'w M12 3c4 5 5.5 7 5.5 10.5a5.5 5.5 0 0 1-11 0C6.5 10 8 8 12 3z'),
  workzone: ['o M12 1l11 11-11 11L1 12z', `k ${C(13, 6.8, 1.6)}`, 'k2 M12 9.5l-2 4 3 2v4M10 13.5L7 18M12 9.5l4 3'],
  campsite: ['g M12 4L23 21H1z', 'k M12 11l5 10H7z', 'n1.5 M12 4l-1.5-2.5M12 4l1.5-2.5'],
  fire: ['r M13 1c1 5 7 7 7 13.5a8 8 0 0 1-16 0c0-3 1.5-5 3-6.5.5 2 1.3 3 2.5 3C10.5 8 10 4 13 1z', 'y M12.5 11c.5 2.5 3.5 3.5 3.5 7a4 4 0 0 1-8 0c0-2 1-3 2-4 .3 1 .8 1.5 1.3 1.5.4-1.5.2-3 1.2-4.5z'],
  chimney: ['n M8 9h8v14H8z', 'd M7 7h10v3H7z', 's2.5 M11 5c0-3 3-1 4-3s3-1.5 5-1'],
  // radio
  sheriff: [`b ${STAR}`, 'y@8.5,12,12.5 PD'],
  digi: [`g ${STAR}`, 'w@11,12,12.5 D'],
  digistar: [`g ${STAR}`, 'w@11,12,12.5 *'],
  gateway: [`k ${DIAMOND}`, 'y@13,12,12.5 G'],
  gate: [`k ${DIAMOND}`, 'w@13,12,12.5 *'],
  dx: ['b ' + R(1, 5, 22, 14, 3), 'w ' + R(2.7, 6.7, 18.6, 10.6, 1.5), 'b@11,12,12.5 DX'],
  bbs: ['c ' + R(1, 5, 22, 14, 4), 'k@9,12,12.5 BBS'],
  tcpip: ['y M1.5 2h21L18 22H6z', 'b@7.5,12,8 TCP', 'b@7.5,12,15.5 IP'],
  nts: ['p M7 1.5h10L23 12l-6 10.5H7L1 12z', 'w@8.5,12,12.5 NTS'],
  mice: ['l ' + R(1.5, 1.5, 21, 21, 4), 'k@7.5,12,7 MIC', 'k@10,12,16.5 E'],
  sstv: [...screen('b', 'w@7,12,11 SSTV')],
  repeater: mast('b'),
  dish: ['b M3 3c-2 8 5 17 17 16z', 'c1.5 M3 3c4 4 12 12 17 16', 'k1.7 M11.5 11l6.5-6', `r ${C(18.5, 4.5, 1.8)}`, 's M9 17l5 1.5 2 4.5H6z'],
  handheld: ['k2 M8 8V1', `k ${R(6, 7, 12, 16, 2)}`, `g ${R(8, 9, 8, 4)}`, 'l M8 15h2v2H8zM11 15h2v2h-2zM14 15h2v2h-2zM8 18.5h2v2H8zM11 18.5h2v2h-2zM14 18.5h2v2h-2z'],
  wifi: disc('b', 'w2 M5 10.5a10 10 0 0 1 14 0M8 14a6 6 0 0 1 8 0', `w ${C(12, 17.5, 1.6)}`),
  vortac: ['k M8 2h8l1 5 5-1.5L24 12l-5 3-2.5-1-3 4V23h-4v-5l-3-4L4 15l-4-3 2-6.5L7 7z', `w ${C(12, 11, 2.7)}`],
  // marks
  node: [`k2 ${C(12, 12, 10)}`, `s ${C(12, 12, 7)}`, `b ${C(12, 12, 3.2)}`],
  epicentre: [`r2.5 ${C(12, 12, 9.5)}`, `o2 ${C(12, 12, 5.3)}`, `r ${C(12, 12, 2.2)}`],
  redx: ['r4 M4 4l16 16M20 4L4 20'],
  reddot: [`r ${C(12, 12, 6)}`],
  eye: ['l M1 12c5-9 17-9 22 0-5 9-17 9-22 0z', 'k1.4 M1 12c5-9 17-9 22 0-5 9-17 9-22 0z', `b ${C(12, 12, 5)}`, `k ${C(12, 12, 2.3)}`, `w ${C(13.7, 10.3, 1.1)}`],
  grid3: ['l ' + R(2, 2, 20, 20), 'b2 M2 2h20v20H2zM8.7 2v20M15.3 2v20M2 8.7h20M2 15.3h20'],
  grid2: ['l ' + R(2, 2, 20, 20), 'd2 M2 2h20v20H2zM12 2v20M2 12h20'],
  df: [`y ${TRIANGLE}`, `k1.7 ${TRIANGLE}`, 'k@8.5,12,16.3 DF'],
  command: ['w ' + R(2, 2, 20, 20), 'g M22 2v20H2z', 'k1.5 ' + R(2, 2, 20, 20)],
  dog: ['t M3 3l3 2h4l1 3.5 1.5 2.5H18c1 0 2-1 2-3.5 2 .5 2.5 3 1.5 5.5l-1 2V22H18v-6h-6.5v6H9v-9L6.5 11H3.5L2 9l2-2z', `k ${C(6.5, 7.2, 0.8)}`, `k ${C(2.5, 8.7, 0.9)}`],
  emergency: [`y ${TRIANGLE}`, `k1.7 ${TRIANGLE}`, 'k M10.8 8h2.4l-.5 7h-1.4z', `k ${C(12, 17.7, 1.3)}`],
  crash: ['o M12 0l2.5 6L20 3l-1.5 6L24 11l-5 3 3 6-6-1.5L13 24l-2.5-5.5L4 21l1.5-6L0 12l5.5-2.5L3.5 3 9 6z', 'k@14,12,12.8 !'],
  firenet: tile('r', `y ${C(12, 12, 4)}`, 'y2 M12 4v3M12 17v3M4 12h3M17 12h3M6.5 6.5l2 2M15.5 15.5l2 2M6.5 17.5l2-2M15.5 8.5l2-2'),
  question: disc('s', 'r@16,12,12.8 ?'),
  waypoint: [`o ${C(12, 12, 6)}`, `k ${C(12, 12, 2.6)}`],
  circle: [`d ${C(12, 12, 10.5)}`, 'w@14,12,12.8 *'],
  box: ['w ' + R(2, 2, 20, 20), 'k2.5 ' + R(2.5, 2.5, 19, 19), 'k@13,12,12.8 *'],
  blackbox: ['k ' + R(3, 3, 18, 18), 'w@13,12,12.8 *'],
  reddiamond: [`r ${DIAMOND}`, 'w@13,12,12.8 *'],
  redtriangle: [`r ${TRIANGLE}`, 'w@10,12,15.8 *'],
  civil: disc('k', 'y M12 4l7.5 13h-15z', 'k@8,12,13.5 *'),
  dxspot: ['k@11,12,5.5 DX', 'k2.5 M12 11v11M6.5 16.5h11', `r ${C(12, 16.5, 2.6)}`],
  value: [`w ${R(1.5, 3, 21, 10, 1)}`, `b2 ${R(1.5, 3, 21, 10, 1)}`, 'k@8,12,8.5 888', 'b2.5 M12 14v9'],
  smallcircle: [`g ${C(12, 12, 7)}`, `b2 ${C(12, 12, 7.5)}`, 'w@9,12,12.5 *'],
};
['k', 'n', 'r', 'o', 'y', 'g', 'b', 'm', 'p', 'd'].forEach((color, n) => {
  ART[`n${n}`] = tile(color, `${color === 'y' ? 'k' : 'w'}@17,12,12.8 ${n}`);
});

/** Split a layer into { color, width, path } or { color, size, x, y, text }. */
export function layer(spec) {
  const at = spec.indexOf(' ');
  const [head, rest] = [spec.slice(1, at), spec.slice(at + 1)];
  const color = COLORS[spec[0]];
  if (!head.startsWith('@')) return { color, width: Number(head), path: rest };
  const [size, x, y] = head.slice(1).split(',').map(Number);
  return { color, size, x, y, text: rest };
}
