// Santa's flight. It is worked out from the clock alone, so everyone sees him in the
// same place. He only exists in the browser: nothing here touches APRS data.
//
// He crosses the time zones from east to west, usually arriving an hour or two before midnight, at about
// the pace of NORAD's Santa. The times are our own: nothing is fetched from NORAD.

const HOUR = 3600e3;
const GIFTS = 2.4e9;
const TAKEOFF = 11; // hours after 00:00 UTC on the 24th
const HOME = 34.25;
const POLE = ['North Pole', -170, 84]; // 90 degrees is off the edge of a web map

// One time zone per line: when he gets there, in hours after 00:00 UTC on the 24th, then the
// stops, which share the time until the next line: name, longitude, latitude
const ZONES = [
  [11.3, ['Kiritimati', -157.4, 1.9]],
  [11.6, ['Nukuʻalofa', -175.2, -21.1], ['Apia', -171.8, -13.8], ['Auckland', 174.8, -36.9]],
  [12.15, ['Suva', 178.4, -18.1], ['Majuro', 171.2, 7.1]],
  [12.6, ['Nouméa', 166.4, -22.3], ['Sydney', 151.2, -33.9], ['Melbourne', 145, -37.8]],
  [13.25, ['Brisbane', 153, -27.5], ['Port Moresby', 147.2, -9.4], ['Guam', 144.8, 13.5]],
  [14.1, ['Tokyo', 139.7, 35.7], ['Seoul', 127, 37.6]],
  [14.6, ['Beijing', 116.4, 39.9], ['Hong Kong', 114.2, 22.3], ['Manila', 121, 14.6], ['Perth', 115.9, -32], ['Singapore', 103.8, 1.4]],
  [15.7, ['Jakarta', 106.8, -6.2], ['Hanoi', 105.8, 21], ['Bangkok', 100.5, 13.8]],
  [16.4, ['Dhaka', 90.4, 23.8], ['Bishkek', 74.6, 42.9]],
  [16.8, ['Delhi', 77.2, 28.6], ['Colombo', 79.9, 6.9], ['Mumbai', 72.9, 19.1]],
  [17.25, ['Karachi', 67, 24.9], ['Tashkent', 69.2, 41.3]],
  [17.75, ['Tbilisi', 44.8, 41.7], ['Dubai', 55.3, 25.2]],
  [18.5, ['Nairobi', 36.8, -1.3], ['Baghdad', 44.4, 33.3], ['Istanbul', 29, 41], ['Moscow', 37.6, 55.8]],
  [19.6, ['Helsinki', 24.9, 60.2], ['Kyiv', 30.5, 50.5], ['Athens', 23.7, 38], ['Cairo', 31.2, 30], ['Johannesburg', 28, -26.2]],
  [21.1, ['Lagos', 3.4, 6.5], ['Rome', 12.5, 41.9], ['Berlin', 13.4, 52.5], ['Stockholm', 18.1, 59.3], ['Paris', 2.4, 48.9], ['Madrid', -3.7, 40.4]],
  [23.1, ['Accra', -0.2, 5.6], ['Lisbon', -9.1, 38.7], ['London', -0.1, 51.5], ['Dublin', -6.3, 53.3], ['Reykjavík', -21.9, 64.1]],
  [24.05, ['Ponta Delgada', -25.7, 37.7], ['Praia', -23.5, 14.9]],
  [24.7, ['Nuuk', -51.7, 64.2]],
  [25.4, ['Rio de Janeiro', -43.2, -22.9], ['São Paulo', -46.6, -23.6], ['Buenos Aires', -58.4, -34.6], ['Santiago', -70.7, -33.4]],
  [26.6, ['Manaus', -60, -3.1], ['Caracas', -66.9, 10.5], ['San Juan', -66.1, 18.5], ['Halifax', -63.6, 44.6]],
  [28, ['New York', -74, 40.7], ['Toronto', -79.4, 43.7], ['Atlanta', -84.4, 33.7], ['Miami', -80.2, 25.8], ['Bogotá', -74.1, 4.7], ['Lima', -77, -12]],
  [29.4, ['Mexico City', -99.1, 19.4], ['Dallas', -96.8, 32.8], ['Chicago', -87.6, 41.9], ['Winnipeg', -97.1, 49.9]],
  [30.6, ['Calgary', -114.1, 51], ['Denver', -105, 39.7], ['Phoenix', -112.1, 33.4]],
  [31.4, ['Los Angeles', -118.2, 34.1], ['San Francisco', -122.4, 37.8], ['Seattle', -122.3, 47.6], ['Vancouver', -123.1, 49.3]],
  [32.4, ['Anchorage', -149.9, 61.2]],
  [33, ['Honolulu', -157.9, 21.3]],
  [33.5, ['Pago Pago', -170.7, -14.3]],
];

// Each stop as { name, at: hours after 00:00 UTC on the 24th, p: [lon, lat] }.
// Longitudes run on past 180 rather than jumping, so the route is one clean line.
const STOPS = [];
function stop([name, lon, lat], at) {
  const before = STOPS.length ? STOPS[STOPS.length - 1].p[0] : 190;
  STOPS.push({ name, at, p: [lon + 360 * Math.round((before - lon) / 360), lat] });
}
stop(POLE, TAKEOFF);
ZONES.forEach(([at, ...places], i) => {
  const hours = (ZONES[i + 1]?.[0] ?? HOME) - at;
  places.forEach((place, j) => stop(place, at + (hours * j) / places.length));
});
stop(POLE, HOME);

const LAST = STOPS.length - 1;

function km([lon1, lat1], [lon2, lat2]) {
  const r = Math.PI / 180;
  const h = Math.sin((lat2 - lat1) * r / 2) ** 2
    + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lon2 - lon1) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

/** Where Santa is at a moment (milliseconds since 1970). */
export function santaAt(now) {
  let start = Date.UTC(new Date(now).getUTCFullYear(), 11, 24);
  if (now >= start + STOPS[LAST].at * HOUR) {
    // Home again. Keep saying so until the new year, then count down to the next flight.
    return { state: 'home', p: STOPS[LAST].p, route: [] };
  }
  if (now < start + STOPS[0].at * HOUR) {
    return { state: 'waiting', p: STOPS[0].p, route: [], takeoff: start + STOPS[0].at * HOUR };
  }
  const hour = (now - start) / HOUR;
  const i = STOPS.findLastIndex((s) => s.at <= hour);
  const [from, to] = [STOPS[i], STOPS[i + 1]];
  const pause = i ? (to.at - from.at) * 0.2 : 0; // time on the rooftops
  const flight = to.at - from.at - pause;
  const f = Math.max(0, (hour - from.at - pause) / flight);
  const p = [0, 1].map((k) => from.p[k] + (to.p[k] - from.p[k]) * f);
  return {
    state: f ? 'flying' : 'delivering', p, from: from.name, to: to.name,
    eta: start + to.at * HOUR, speed: f ? km(from.p, to.p) / flight : 0,
    gifts: Math.round(GIFTS * Math.min(1, (hour - STOPS[1].at) / (STOPS[LAST - 1].at - STOPS[1].at)) ) * (i > 0),
    route: [...STOPS.slice(0, i + 1).map((s) => s.p), p],
  };
}

/** Sleigh and reindeer, heading west as he does. */
export const SLEIGH = `<svg viewBox="0 0 72 40" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
  <path d="M20 19Q30 24 42 22" stroke="#7a4a1e" stroke-width="1.500" fill="none"/>
  <g stroke="#8a5a2b" stroke-width="2.200" fill="none"><path d="M12 23l-4 6M15 24l-1 7M24 23l3 7M22 24l0 6"/></g>
  <path d="M8 12q3-1 5 3l10 1q4 2 2 7-6 3-13 1-4-3-4-7l-3 0q-3-2-1-4z" fill="#a8703a" stroke="none"/>
  <path d="M9 11Q7 7 9 3M8 7L5 5M10 11Q12 7 14 4M11.500 8L15 8" stroke="#6b4420" stroke-width="1.500" fill="none"/>
  <circle cx="4.500" cy="14.500" r="2" fill="#e5242f" stroke="none"/><circle cx="8.500" cy="13.500" r=".9" fill="#222" stroke="none"/>
  <path d="M55 21q-2-12 6-13 8 1 6 14z" fill="#8c5a2c" stroke="none"/>
  <path d="M46 22q-1-9 5-9t6 9z" fill="#d1232e" stroke="none"/>
  <circle cx="50" cy="11" r="3.600" fill="#f6cfae" stroke="none"/><path d="M46.500 12q0 6 4.500 5.500 3-1 2.500-5.500z" fill="#fff" stroke="none"/>
  <path d="M46.500 9q2-6 6-5 4 1 5 5l-3-1.500-1 1.500z" fill="#d1232e" stroke="none"/><path d="M46.500 9h7" stroke="#fff" stroke-width="2.200"/><circle cx="58" cy="9.500" r="1.500" fill="#fff" stroke="none"/>
  <path d="M41 17q1 4 5 4h18q4 0 4-5 3 0 2 5-1 9-9 9H49q-8 0-9-9-.500-3 1-4z" fill="#b3161f" stroke="#e9b949" stroke-width="1.200"/>
  <path d="M50 30v4M62 30v4M38 30q0 4 5 4h26" stroke="#e9b949" stroke-width="2" fill="none"/>
</svg>`;
