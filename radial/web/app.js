import { CATEGORIES, describe, drawImage, iconElement } from './symbols.js';
import { SLEIGH, santaAt } from './santa.js';
import { setSnow } from './snow.js';

const $ = (selector) => document.querySelector(selector);
const TRAIL_ZOOM = 7; // trails and labels are drawn from here in
const CLUSTER_ZOOM = 9; // and grouping stops here

// ------------------------------------------------------------------ settings

const settings = {
  theme: 'auto',
  units: /-(US|LR|MM)$/.test(navigator.language) ? 'imperial' : 'metric',
  detailed: false, cluster: true, trails: true, labels: true,
  santa: false, festive: false, snow: false,
  hours: 1, via: 'all', hidden: [], view: null,
  track: null, // the station being tracked, or W1AW-* for whichever of W1AW's moved last
};
try { Object.assign(settings, JSON.parse(localStorage.radial || '{}')); } catch { /* start fresh */ }
if (settings.lock) settings.track = /\d/.test(settings.lock) ? `${settings.lock}-*` : settings.lock; // saved before single stations could be tracked
delete settings.lock;
const save = () => { try { localStorage.radial = JSON.stringify(settings); } catch { /* private mode */ } };

const systemDark = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (settings.theme === 'auto' ? systemDark.matches : settings.theme === 'dark');
const styleUrl = () => `https://tiles.openfreemap.org/styles/${isDark() ? 'dark' : settings.detailed ? 'liberty' : 'positron'}`;
document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';

// ------------------------------------------------------------------ formatting

const imperial = () => settings.units === 'imperial';
const fmt = {
  speed: (kmh) => (imperial() ? `${Math.round(kmh / 1.609).toLocaleString()} mph` : `${Math.round(kmh).toLocaleString()} km/h`),
  height: (m) => (imperial() ? `${Math.round(m / 0.3048).toLocaleString()} ft` : `${Math.round(m).toLocaleString()} m`),
  distance: (km) => (imperial() ? `${(km / 1.609).toFixed(1)} mi` : `${km.toFixed(1)} km`),
  temp: (c) => (imperial() ? `${Math.round(c * 1.8 + 32)} °F` : `${c.toFixed(1)} °C`),
  rain: (mm) => (imperial() ? `${(mm / 25.4).toFixed(2)} in` : `${mm.toFixed(1)} mm`),
  pressure: (hpa) => (imperial() ? `${(hpa / 33.8639).toFixed(2)} inHg` : `${hpa.toFixed(1)} hPa`),
  compass: (deg) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8],
  age(t) {
    const s = Math.max(0, Date.now() / 1000 - t);
    if (s < 60) return `${Math.floor(s)} s`;
    if (s < 3600) return `${Math.floor(s / 60)} min`;
    return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
  },
};

/** el('a.name', {href}, child, ...): text is always inserted as text, never HTML. */
function el(spec, props, ...children) {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag);
  if (classes.length) node.className = classes.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c != null));
  return node;
}

let toastTimer;
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 5000);
}

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw Object.assign(new Error(url), { status: r.status });
  return r.json();
}

// ------------------------------------------------------------------ map

// With nothing saved, guess the user's part of the world from their time zone.
const firstView = settings.view || {
  center: [-new Date(new Date().getFullYear(), 0).getTimezoneOffset() / 4, 39], zoom: 4,
};
const map = new maplibregl.Map({
  container: 'map', style: styleUrl(), hash: 'map', ...firstView,
  maxPitch: 0, dragRotate: false, attributionControl: false,
});
map.touchZoomRotate.disableRotation();
const corner = innerWidth <= 640 ? 'top-left' : 'bottom-right'; // on phones the panel is at the bottom
map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'APRS data: APRS-IS' }), corner);
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.addControl(new maplibregl.GeolocateControl({ trackUserLocation: true }), 'top-right');
const scale = new maplibregl.ScaleControl({ unit: settings.units });
map.addControl(scale, corner);

map.on('styleimagemissing', ({ id }) => {
  const image = id.includes('|') && !map.hasImage(id) && drawImage(id);
  if (image) map.addImage(id, image, { pixelRatio: 2 });
});

const EMPTY = { type: 'FeatureCollection', features: [] };
const collection = (features) => ({ type: 'FeatureCollection', features });

// The stock dark basemap is nearly black; lift it so roads and coasts are readable.
const DARK_PAINT = {
  background: '#1d232b', water: '#11161c', waterway: '#11161c', landuse_residential: '#20272f',
  landcover_wood: '#1d2a2a', landuse_park: '#1f2c2b', building: '#262d36',
  highway_path: '#2b333d', highway_minor: '#303944', highway_major_casing: '#1d232b',
  highway_major_inner: '#3a4552', highway_major_subtle: '#36404c', highway_motorway_casing: '#1d232b',
  highway_motorway_inner: '#4b5968', highway_motorway_subtle: '#3a4552', 'aeroway-area': '#262d36',
  'aeroway-runway': '#3a4552', 'aeroway-runway-casing': '#262d36', 'aeroway-taxiway': '#303944',
  boundary_state: '#46525f', 'boundary_country_z0-4': '#5a6877', 'boundary_country_z5-': '#5a6877',
};
function liftDark() {
  for (const { id, type } of map.getStyle().layers) {
    if (DARK_PAINT[id]) map.setPaintProperty(id, `${type}-color`, DARK_PAINT[id]);
    if (type === 'symbol') {
      map.setPaintProperty(id, 'text-color', '#94a1af');
      map.setPaintProperty(id, 'text-halo-color', '#1d232b');
    }
  }
}

function addLayers() {
  const dark = isDark();
  if (dark) liftDark();
  const ink = dark ? '#e8ecf0' : '#17202b';
  const halo = dark ? '#171b21' : '#fff';
  const single = ['!', ['has', 'point_count']];
  const grouped = ['has', 'point_count'];
  const line = { 'line-cap': 'round', 'line-join': 'round' };

  map.addSource('santa', { type: 'geojson', data: EMPTY });
  map.addLayer({ id: 'santa', type: 'line', source: 'santa', layout: line,
    paint: { 'line-color': dark ? '#ff7b82' : '#c8202c', 'line-width': 2.5, 'line-dasharray': [1, 2.2] } });
  map.addSource('trails', { type: 'geojson', data: EMPTY });
  map.addSource('selected', { type: 'geojson', data: EMPTY });
  map.addSource('stations', {
    type: 'geojson', data: EMPTY, cluster: settings.cluster,
    clusterMaxZoom: CLUSTER_ZOOM - 1, clusterRadius: 44, clusterMinPoints: 3,
  });
  map.addLayer({ id: 'trails', type: 'line', source: 'trails', layout: line,
    paint: { 'line-color': ['get', 'color'], 'line-width': 2.5, 'line-opacity': 0.6 } });
  map.addLayer({ id: 'selected-line', type: 'line', source: 'selected', layout: line,
    paint: { 'line-color': ['get', 'color'], 'line-width': 4.5 } });
  map.addLayer({ id: 'selected-dots', type: 'circle', source: 'selected', filter: ['==', '$type', 'Point'],
    paint: { 'circle-radius': 3.5, 'circle-color': halo, 'circle-stroke-width': 2, 'circle-stroke-color': ['get', 'color'] } });
  map.addLayer({ id: 'clusters', type: 'circle', source: 'stations', filter: grouped,
    paint: { 'circle-color': dark ? '#3a4552' : '#33415a', 'circle-opacity': 0.92, 'circle-stroke-color': '#fff',
      'circle-stroke-width': 1.5, 'circle-radius': ['step', ['get', 'point_count'], 14, 25, 17, 100, 21, 1000, 27] } });
  map.addLayer({ id: 'cluster-counts', type: 'symbol', source: 'stations', filter: grouped,
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Regular'], 'text-size': 12.5, 'text-allow-overlap': true },
    paint: { 'text-color': '#fff' } });
  map.addLayer({ id: 'ring', type: 'circle', source: 'stations', filter: ['==', ['get', 'name'], selected || ''],
    paint: { 'circle-radius': 20, 'circle-color': 'transparent', 'circle-stroke-width': 3, 'circle-stroke-color': dark ? '#7fb0ff' : '#1f5fc4' } });
  map.addLayer({ id: 'headings', type: 'symbol', source: 'stations', filter: ['all', single, ['has', 'course']],
    layout: { 'icon-image': ['get', 'arrow'], 'icon-rotate': ['get', 'course'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true } });
  map.addLayer({ id: 'stations', type: 'symbol', source: 'stations', filter: single,
    layout: { 'icon-image': ['get', 'icon'], 'icon-allow-overlap': true,
      'text-field': settings.labels ? ['step', ['zoom'], '', TRAIL_ZOOM, ['get', 'label']] : '',
      'text-font': ['Noto Sans Regular'], 'text-size': 11.5, 'text-offset': [0, 1.55], 'text-anchor': 'top', 'text-optional': true },
    paint: { 'text-color': ink, 'text-halo-color': halo, 'text-halo-width': 1.5 } });
  draw();
  drawSelected();
  drawSanta();
}
map.on('style.load', addLayers);

let paintedStyle = styleUrl();
function applyTheme() {
  document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';
  if (paintedStyle !== styleUrl()) {
    paintedStyle = styleUrl();
    map.setStyle(paintedStyle, { diff: false });
  }
}
systemDark.addEventListener('change', applyTheme);

// ------------------------------------------------------------------ data

let stations = new Map(); // name -> summary row from the server
let total = 0;
let loaded = null; // what the current data covers: { box, trails }
let stream = null;
let loadId = 0;
let early = null; // events that arrive while a snapshot is still loading

function viewBox(pad) {
  const b = map.getBounds();
  const [w, s, e, n] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
  const dx = (e - w) * pad;
  const dy = (n - s) * pad;
  return [w - dx, Math.max(-90, s - dy), e + dx, Math.min(90, n + dy)];
}

const covers = (outer, inner) => outer[0] <= inner[0] && outer[1] <= inner[1] && outer[2] >= inner[2] && outer[3] >= inner[3];
const isolates = (outer, inner) => (outer[2] - outer[0]) > 6 * (inner[2] - inner[0]); // zoomed far in: shed the excess

function refresh(force) {
  const trails = map.getZoom() >= TRAIL_ZOOM;
  const view = viewBox(0);
  if (!force && loaded && loaded.trails === trails && covers(loaded.box, view) && !isolates(loaded.box, view)) return;
  load(viewBox(0.3), trails);
}

async function load(box, trails) {
  const id = ++loadId;
  loaded = { box, trails };
  heard = Date.now();
  const bbox = box.map((x) => x.toFixed(4)).join(',');
  // Listen first, then fetch, so nothing falls between the two.
  early = [];
  stream?.close();
  stream = new EventSource(`api/stream?bbox=${bbox}${settings.track ? `&track=${encodeURIComponent(settings.track)}` : ''}`);
  loadPerson();
  stream.onmessage = (e) => {
    heard = Date.now();
    const event = JSON.parse(e.data);
    if (early) early.push(event);
    else receive(event);
  };
  stream.onerror = () => showStatus({ feed: 'offline' });
  stream.onopen = () => {
    if (id === loadId && lost) { lost = false; refresh(true); } // catch up on what was missed
  };
  try {
    const data = await getJson(`api/stations?bbox=${bbox}&hours=${settings.hours}&trails=${+trails}`);
    if (id !== loadId) return;
    stations = new Map(data.stations.map((s) => [s.n, s]));
    total = data.total;
    showStatus(data.status);
    const waiting = early;
    early = null;
    waiting.forEach((event) => receive(event));
    changed();
    if (openWhenLoaded) { select(openWhenLoaded, !location.hash.includes('map=')); openWhenLoaded = null; }
  } catch {
    if (id !== loadId) return;
    showStatus({ feed: 'offline' });
    loaded = null;
    setTimeout(() => { if (id === loadId) refresh(); }, 4000);
  }
}

function receive({ status, stations: rows, removed, person: update }) {
  showStatus(status);
  if (update) setPerson(update);
  for (const name of removed) stations.delete(name);
  for (const row of rows) {
    const old = stations.get(row.n);
    if (old?.tr || (old && loaded.trails)) {
      const tr = old.tr || [[...old.p, old.t]];
      const last = tr[tr.length - 1];
      if (metres(last, row.p) >= 50) tr.push([...row.p, row.t]);
      if (tr.length > 1) row.tr = tr;
    }
    stations.set(row.n, row);
    if (!old) total++;
    pulse(row);
    if (row.n === selected) refreshDetail();
  }
  if (rows.length || removed.length) changed();
}

function metres([lon1, lat1], [lon2, lat2]) {
  const k = Math.PI / 180;
  return 6371000 * Math.hypot((lon2 - lon1) * k * Math.cos((lat1 + lat2) / 2 * k), (lat2 - lat1) * k);
}

// The server sends something every second, so silence means the connection is dead, even if the
// browser has not noticed (a phone back from sleep) or has given up (a proxy or tunnel sent an error).
let heard = Date.now();
function checkConnection() {
  if (document.hidden || !stream || Date.now() - heard < 15000) return;
  showStatus({ feed: 'offline' });
  lost = false; // this reload catches up
  refresh(true);
}
setInterval(checkConnection, 3000);
document.addEventListener('visibilitychange', checkConnection);

let lost = false;
function showStatus(s) {
  if (s.feed === 'offline') lost = true;
  const node = $('#status');
  node.dataset.state = s.feed;
  node.title = s.server || '';
  node.lastElementChild.textContent = {
    live: `Connected, ${Math.round(s.rate)} packets/s`,
    demo: 'Demo, simulated stations',
    connecting: 'Connecting to APRS-IS',
    refused: 'APRS-IS refused the login',
    offline: 'Disconnected, retrying',
  }[s.feed];
}

// ------------------------------------------------------------------ drawing

function visible(s) {
  return s.t >= Date.now() / 1000 - settings.hours * 3600
    && (settings.via === 'all' || s.r)
    && !settings.hidden.includes(describe(s.s).category);
}

/** Split where the station went quiet or the jump is not believable. */
function segments(points) {
  const out = [];
  let run = [];
  points.forEach((p, i) => {
    const prev = points[i - 1];
    if (prev) {
      const seconds = Math.max(1, p[2] - prev[2]);
      const m = metres(prev, p);
      if (seconds > 5400 || (m > 2000 && m / seconds > 350)) {
        if (run.length > 1) out.push(run);
        run = [];
      }
    }
    run.push([p[0], p[1]]);
  });
  if (run.length > 1) out.push(run);
  return out;
}

const TRAIL_COLORS = ['#2a6bd4', '#c2571a', '#2f8a55', '#a8489b', '#0b8494', '#a07800', '#c23f4a', '#7a52cc'];
function trailColor(name) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TRAIL_COLORS[h % TRAIL_COLORS.length];
}

const trailFeature = (points, name) => ({
  type: 'Feature', properties: { color: trailColor(name) },
  geometry: { type: 'MultiLineString', coordinates: segments(points) },
});

function draw() {
  if (!map.getSource('stations')) return;
  const features = [];
  const trails = [];
  for (const s of stations.values()) {
    if ((!visible(s) && s.n !== selected) || (settings.track && s.n === person[0]?.n)) continue; // that one has its own marker
    const d = describe(s.s);
    const properties = { name: s.n, icon: d.icon, label: d.category === 'wx' && s.w != null ? `${s.n}\n${fmt.temp(s.w)}` : s.n };
    if (s.c && s.v > 1) Object.assign(properties, { course: s.c, arrow: `arrow|${d.category}` });
    features.push({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: s.p } });
    if (settings.trails && s.tr && s.n !== selected) trails.push(trailFeature(s.tr, s.n));
  }
  map.getSource('stations').setData(collection(features));
  map.getSource('trails').setData(collection(trails));
}

// Redraw at once when idle, but less often the more there is on the map.
let drawTimer = null;
let lastDraw = 0;
function changed() {
  if (drawTimer) return;
  const gap = Math.min(5000, 300 + stations.size / 4);
  drawTimer = setTimeout(() => {
    drawTimer = null;
    lastDraw = Date.now();
    draw();
    drawList();
  }, Math.max(0, lastDraw + gap - Date.now()));
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let pulses = 0;
function pulse(s) {
  if (calm.matches || document.hidden || pulses > 25 || map.getZoom() < TRAIL_ZOOM || !visible(s) || !map.getBounds().contains(s.p)) return;
  const node = el('div.pulse');
  node.style.setProperty('--c', CATEGORIES[describe(s.s).category].color);
  const marker = new maplibregl.Marker({ element: node }).setLngLat(s.p).addTo(map);
  pulses++;
  setTimeout(() => { marker.remove(); pulses--; }, 1150);
}

// ------------------------------------------------------------------ list

function stationRow(s, onclick, comment) {
  const d = describe(s.s);
  const note = comment || [d.name, s.v > 1 && fmt.speed(s.v), s.w != null && fmt.temp(s.w)].filter(Boolean).join(', ');
  return el('li', null, el('button.station', { type: 'button', onclick },
    iconElement(s.s), el('span', null, el('b', null, s.n), el('small', null, note)), el('time', null, fmt.age(s.t))));
}

function drawList() {
  const list = $('#list');
  if ($('#browse').hidden || list.matches(':hover')) return; // do not move rows under the pointer
  const bounds = map.getBounds();
  const world = bounds.getEast() - bounds.getWest() >= 360;
  const inView = [...stations.values()].filter((s) => {
    if (!visible(s) || s.p[1] < bounds.getSouth() || s.p[1] > bounds.getNorth()) return false;
    const lon = bounds.getWest() + ((s.p[0] - bounds.getWest()) % 360 + 360) % 360;
    return world || lon <= bounds.getEast();
  }).sort((a, b) => b.t - a.t);
  const count = $('#count');
  if (inView.length) {
    const capped = total > stations.size ? `, newest ${stations.size.toLocaleString()} loaded: zoom in for all` : '';
    count.textContent = `${inView.length.toLocaleString()} station${inView.length === 1 ? '' : 's'} in view${capped}`;
  } else {
    count.textContent = stations.size
      ? 'Nothing matches here. Try a longer time or more station types.'
      : 'Nothing heard here yet. Stations appear as they transmit, usually every 10 to 30 minutes.';
  }
  list.replaceChildren(...inView.slice(0, 80).map((s) => stationRow(s, () => select(s.n))));
}
$('#list').addEventListener('mouseleave', drawList);

function drawCategories() {
  $('#categories').replaceChildren(...Object.entries(CATEGORIES).map(([key, c]) => el('button', {
    type: 'button', style: `--c:${c.color}`, 'aria-pressed': !settings.hidden.includes(key),
    onclick(e) {
      const off = settings.hidden.includes(key);
      settings.hidden = off ? settings.hidden.filter((k) => k !== key) : [...settings.hidden, key];
      e.currentTarget.setAttribute('aria-pressed', off);
      save();
      draw();
      drawList();
    },
  }, c.label)));
}

// ------------------------------------------------------------------ one station

let selected = null;
let detail = null;
let openWhenLoaded = null;

function setHash() {
  const parts = location.hash.slice(1).split('&').filter((p) => p && !p.startsWith('station='));
  if (selected) parts.push(`station=${encodeURIComponent(selected)}`);
  history.replaceState(history.state, '', `#${parts.join('&')}`);
}

async function select(name, go) {
  selected = name;
  if (!settings.track || !isTracking(settings.track, name)) setCamera(null); // looking at something else
  detail = null;
  $('#panel').classList.remove('collapsed');
  setHash();
  if (map.getLayer('ring')) map.setFilter('ring', ['==', ['get', 'name'], name]);
  await refreshDetail();
  if (selected !== name || !detail) return;
  $('#detail').scrollTop = 0;
  draw();
  const here = [detail.lon, detail.lat];
  if (go) centre(here, Math.max(map.getZoom(), 11));
  else if (map.getZoom() < CLUSTER_ZOOM && settings.cluster) centre(here, CLUSTER_ZOOM + 1);
}

/** Centre in the part of the map that the panel does not cover. */
const clearOfPanel = () => (innerWidth <= 640 ? [0, -innerHeight * 0.25] : [180, 0]);
function centre(point, zoom) {
  map.easeTo({ center: point, zoom: zoom ?? map.getZoom(), duration: calm.matches ? 0 : 700,
    offset: clearOfPanel() });
}

function deselect() {
  selected = detail = null;
  setHash();
  $('#detail').hidden = true;
  $('#browse').hidden = false;
  if (map.getLayer('ring')) map.setFilter('ring', ['==', ['get', 'name'], '']);
  drawSelected();
  draw();
  drawList();
}

async function refreshDetail() {
  const name = selected;
  try {
    const d = await getJson(`api/station?name=${encodeURIComponent(name)}`);
    if (selected !== name) return;
    detail = d;
    drawDetail();
    drawSelected();
  } catch (e) {
    if (selected !== name) return;
    toast(e.status === 404 ? `${name} has not been heard recently.` : 'Could not load that station.');
    if (!detail) deselect();
  }
}

function drawSelected() {
  const source = map.getSource('selected');
  if (!source) return;
  if (!detail || detail.trail.length < 2) { source.setData(EMPTY); return; }
  const properties = { color: trailColor(detail.name) };
  source.setData(collection([trailFeature(detail.trail, detail.name),
    ...detail.trail.slice(0, -1).map((p) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [p[0], p[1]] } }))]));
}

const pairs = (spec, rows, wrap) => el(spec, null, ...rows.filter((r) => r[1]).flatMap(([k, v]) => {
  const both = [el('dt', null, k), el('dd', null, v)];
  return wrap ? [el('div', null, ...both)] : both;
}));

function drawDetail() {
  const d = detail;
  const kind = describe(d.symbol);
  const w = d.weather;
  const has = (k) => w[k] != null;
  const call = d.src.split('-')[0];
  const rawOpen = $('#detail details')?.open;

  const weather = pairs('dl.weather', [
    ['Temperature', has('temp') && fmt.temp(w.temp)],
    ['Humidity', has('humidity') && `${w.humidity}%`],
    ['Pressure', has('pressure') && fmt.pressure(w.pressure)],
    ['Wind', has('wind') && `${fmt.speed(w.wind)}${has('wind_dir') && w.wind >= 1 ? ` ${fmt.compass(w.wind_dir)}` : ''}`],
    ['Gusts', has('gust') && fmt.speed(w.gust)],
    ['Rain, 1 h', has('rain_1h') && fmt.rain(w.rain_1h)],
    ['Rain, 24 h', has('rain_24h') && fmt.rain(w.rain_24h)],
    ['Rain today', has('rain_day') && fmt.rain(w.rain_day)],
    ['Sunlight', has('solar') && `${w.solar} W/m²`],
  ], true);

  const facts = pairs('dl.facts', [
    ['Last heard', el('time', { 'data-t': d.last }, `${fmt.age(d.last)} ago`)],
    ['Moving', d.speed > 1 && `${fmt.speed(d.speed)}${d.course ? `, ${fmt.compass(d.course)} (${d.course}°)` : ''}`],
    ['Altitude', d.altitude != null && fmt.height(d.altitude)],
    ['Position', `${d.lat.toFixed(4)}, ${d.lon.toFixed(4)}${d.ambiguity ? ' (approximate)' : ''}`],
    ['Heard by', `${d.igate || 'unknown'}, ${d.rf ? 'over the air' : 'via the internet'}`],
    ['Path', d.path.join(' › ')],
    ['Sent by', d.src !== d.name && d.src],
    ['Status', d.status],
    ['Activity', d.mice],
    ['Equipment', d.device],
    ['Antenna', d.phg && `${d.phg.watts} W, ${d.phg.gain} dB, ${fmt.height(d.phg.height)} up, ${d.phg.dir}`],
    ['Range', d.range_km && fmt.distance(d.range_km)],
    ['Packets', d.count.toLocaleString()],
  ]);

  const who = d.name.toUpperCase();
  const locked = settings.track === who;
  const track = el('button.wide', { type: 'button', 'aria-pressed': locked,
    onclick: () => (locked ? unlock() : lockOn(who)) }, locked ? `Stop tracking ${who}` : `Track ${who}`);

  $('#detail').replaceChildren(...[
    el('div.top', null, iconElement(d.symbol),
      el('div', null, el('h2', null, d.name), el('small', null, kind.name)),
      el('button.icon', { type: 'button', 'aria-label': 'Close', title: 'Close (Esc)', onclick: deselect }, closeIcon())),
    el('div.actions', null, track,
      el('button', { type: 'button', onclick: () => centre([detail.lon, detail.lat], Math.max(map.getZoom(), 14)) }, 'Zoom to'),
      el('button', { type: 'button', async onclick() {
        try { await navigator.clipboard.writeText(location.href); toast('Link copied.'); } catch { toast('Copy the link from the address bar.'); }
      } }, 'Copy link'),
      /^[A-Z0-9]*\d[A-Z0-9]*$/.test(call) ? el('a', { href: `https://www.qrz.com/db/${call}`, target: '_blank', rel: 'noopener noreferrer' }, 'QRZ') : null),
    d.mice === 'Emergency' ? el('p.alert', null, 'This station is reporting an emergency.') : null,
    d.comment ? el('p.comment', null, d.comment) : null,
    weather.childElementCount ? weather : null,
    facts,
    el('details', rawOpen ? { open: '' } : null, el('summary', null, 'Raw packets'),
      el('ul', null, ...d.raw.toReversed().map(([t, line]) => el('li', null, el('time', null, new Date(t * 1000).toLocaleTimeString()), line)))),
  ].filter(Boolean));
  $('#detail').hidden = false;
  $('#browse').hidden = true;
}

function closeIcon() {
  const t = document.createElement('template');
  t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  return t.content;
}

// ------------------------------------------------------------------ tracking a person

// Tracking follows one station, exactly as named, unless the name ends in -*:
// KD2YFY-* is a person, covering KD2YFY, KD2YFY-7, KD2YFY-9 and so on.
const isTracking = (call, name) => (call.endsWith('-*') ? personOf(name) === call.slice(0, -2) : name.toUpperCase() === call);
const trackLabel = (call) => call.replace(/-\*$/, ' (any station)');

/** A callsign without its suffix. Objects and other names are taken whole. */
function personOf(name) {
  const base = name.toUpperCase().replace(/-[A-Z0-9]{1,2}$/, '');
  return isCallsign(base) ? base : name.toUpperCase();
}
const isCallsign = (text) => /^(?=.*\d)(?=.*[A-Z])[A-Z0-9]{3,7}$/.test(text);

let person = []; // the tracked stations, the one that moved last first
let camera = null; // what the map keeps centred: 'person', 'santa' or null
let arrived = false; // false until the map has reached the person
let personMarker = null;

function setCamera(target) {
  camera = target;
  arrived = false;
  drawCards();
}

function lockOn(call) {
  settings.track = call;
  save();
  person = [];
  personMarker?.remove();
  personMarker = null;
  setCamera('person');
  refresh(true); // the live stream needs to know who to report on
  if (detail) drawDetail();
}

function unlock() {
  settings.track = null;
  save();
  person = [];
  personMarker?.remove();
  personMarker = null;
  setCamera(camera === 'person' ? null : camera);
  refresh(true);
  if (detail) drawDetail();
}

async function loadPerson() {
  const call = settings.track;
  if (!call) return;
  try {
    const rows = await getJson(`api/person?call=${encodeURIComponent(call)}`);
    if (call === settings.track) setPerson(rows);
  } catch { /* load() reports a lost server and tries again */ }
}

/** Keep the person centred. Runs every second too, in case a zoom or resize cut a move short. */
function hold() {
  if (camera !== 'person' || !person[0] || map.isMoving()) return;
  const [lon, lat] = person[0].p;
  const here = map.project([lon + 360 * Math.round((map.getCenter().lng - lon) / 360), lat]);
  const [dx, dy] = clearOfPanel();
  const { clientWidth: w, clientHeight: h } = map.getContainer();
  if (Math.hypot(here.x - w / 2 - dx, here.y - h / 2 - dy) < 4) arrived = true;
  else centre([lon, lat], arrived ? map.getZoom() : Math.max(map.getZoom(), 12));
}

function setPerson(rows) {
  if (!settings.track || (rows[0] && !isTracking(settings.track, rows[0].n))) return; // from before a change
  person = rows;
  const [s] = rows;
  if (s) {
    if (!personMarker) {
      const node = el('div.locked', { onclick(e) { e.stopPropagation(); select(person[0].n); } });
      personMarker = new maplibregl.Marker({ element: node }).setLngLat(s.p).addTo(map);
    }
    const node = personMarker.setLngLat(s.p).getElement();
    if (node.dataset.symbol !== s.s) {
      node.dataset.symbol = s.s;
      node.replaceChildren(iconElement(s.s), el('b'));
    }
    node.lastElementChild.textContent = s.n;
    hold();
  } else {
    personMarker?.remove();
    personMarker = null;
  }
  drawCards();
}

// ------------------------------------------------------------------ Santa

let santaMarker = null;

function drawSanta() {
  if (!settings.santa) {
    santaMarker?.remove();
    santaMarker = null;
    map.getSource('santa')?.setData(EMPTY);
    return;
  }
  const { p, route } = santaAt(Date.now());
  if (!santaMarker) {
    const node = el('div.sleigh', { title: 'Santa', onclick(e) { e.stopPropagation(); followSanta(); } });
    node.innerHTML = SLEIGH;
    santaMarker = new maplibregl.Marker({ element: node }).setLngLat(p).addTo(map);
  }
  santaMarker.setLngLat(p);
  map.getSource('santa')?.setData(route.length < 2 ? EMPTY
    : { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route } });
  if (camera === 'santa' && !map.isMoving()) centre(p);
}

function followSanta() {
  setCamera('santa');
  centre(santaAt(Date.now()).p, Math.min(map.getZoom(), 4));
}

function santaNews() {
  const s = santaAt(Date.now());
  if (s.state === 'home') return 'Back at the North Pole with his feet up';
  if (s.state === 'waiting') {
    const minutes = Math.ceil((s.takeoff - Date.now()) / 60000);
    const [d, h, m] = [Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60];
    return `Loading the sleigh. Takes off in ${d ? `${d} day${d === 1 ? '' : 's'}` : h ? `${h} h ${m} min` : `${m} min`}`;
  }
  const time = new Date(s.eta).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const where = s.state === 'delivering' && s.from !== 'North Pole' ? `Delivering in ${s.from}` : `Flying at ${fmt.speed(s.speed)}`;
  return `${where}. Next: ${s.to}, ${time}. ${(s.gifts / 1e6).toLocaleString([], { maximumFractionDigits: 0 })} million gifts delivered`;
}

// ------------------------------------------------------------------ cards

/** The people (well, person and Santa) the map can stay locked on to. */
function drawCards() {
  const cards = [];
  const centreButton = (target, onclick) => el('button.track', {
    type: 'button', 'data-key': target, 'aria-pressed': camera === target,
    title: camera === target ? 'The map is following' : 'Follow on the map', onclick,
  }, camera === target ? 'Following' : 'Follow');
  if (settings.track) {
    const [s] = person;
    const note = s ? [s.n.toUpperCase() !== settings.track && s.n, describe(s.s).name, s.v > 1 && fmt.speed(s.v), `heard ${fmt.age(s.t)} ago`].filter(Boolean).join(', ')
      : 'Not heard yet. The map will go there when they transmit.';
    cards.push(el('div.card', null, s ? iconElement(s.s) : null,
      el('button.text', { type: 'button', 'data-key': 'person-text', onclick: () => { if (person[0]) select(person[0].n); } },
        el('b', null, trackLabel(settings.track)), el('small', null, note)),
      s ? centreButton('person', () => {
        if (camera === 'person') { setCamera(null); return; }
        setCamera('person');
        setPerson(person);
      }) : null,
      el('button.icon', { type: 'button', 'data-key': 'unlock', 'aria-label': `Stop tracking ${trackLabel(settings.track)}`, title: 'Stop tracking', onclick: unlock }, closeIcon())));
  }
  if (settings.santa) {
    const icon = document.createElement('template');
    icon.innerHTML = SLEIGH;
    cards.push(el('div.card.santa', null, icon.content,
      el('div.text', null, el('b', null, 'Santa'), el('small', null, santaNews())),
      centreButton('santa', () => (camera === 'santa' ? setCamera(null) : followSanta()))));
  }
  const focused = $('#cards').contains(document.activeElement) && document.activeElement.dataset.key;
  $('#cards').replaceChildren(...cards);
  if (focused) $(`#cards [data-key=${focused}]`)?.focus(); // redrawn under the keyboard
}

// ------------------------------------------------------------------ search

const search = $('#search input');
let searchTimer;
search.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    const q = search.value.trim();
    if (!q) { $('#results').hidden = true; return; }
    try {
      const hits = await getJson(`api/search?q=${encodeURIComponent(q)}`);
      if (q !== search.value.trim()) return;
      const track = (call, text) => el('button.track', { type: 'button', title: `Lock the map on to ${trackLabel(call)}`, onclick() { closeSearch(); lockOn(call); } }, text);
      const who = personOf(q);
      $('#results').replaceChildren(...(hits.length ? hits.map((s) => {
        // Found by its comment, such as a person's name: show the comment.
        const row = stationRow(s, () => open(s.n), !s.n.toUpperCase().includes(q.toUpperCase()) && s.k);
        row.append(track(s.n.toUpperCase(), 'Track'));
        return row;
      }) : [el('p', null, `No station matching “${q}” has been heard.`,
        isCallsign(who) ? track(who === q.toUpperCase() ? `${who}-*` : q.toUpperCase(), `Track ${q.toUpperCase()} once heard`) : null)]));
      if (isCallsign(q.toUpperCase()) && hits.some((s) => personOf(s.n) === who)) {
        $('#results').append(el('p', null, track(`${who}-*`, `Track whichever ${who} station moved last`)));
      }
      $('#results').hidden = false;
    } catch { toast('Search is unavailable while the server is unreachable.'); }
  }, 150);
});
function closeSearch() {
  search.value = '';
  $('#results').hidden = true;
}
function open(name) {
  closeSearch();
  select(name, true);
}
$('#search').addEventListener('keydown', (e) => {
  const buttons = [...document.querySelectorAll('#results button')];
  const at = buttons.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    (buttons[at + (e.key === 'ArrowDown' ? 1 : -1)] || search).focus();
  } else if (e.key === 'Enter' && e.target === search) {
    $('#results .station')?.click();
  }
});
document.addEventListener('click', (e) => { if (!e.target.closest('#search')) $('#results').hidden = true; });
document.addEventListener('keydown', (e) => {
  if ($('#settings').open) return;
  if (e.key === '/' && !e.target.closest('input, select')) { e.preventDefault(); search.focus(); }
  if (e.key === 'Escape') {
    if (!$('#results').hidden || search.value) { closeSearch(); } else if (selected) deselect();
  }
});

// ------------------------------------------------------------------ controls

$('#collapse').addEventListener('click', (e) => {
  const shut = $('#panel').classList.toggle('collapsed');
  e.currentTarget.setAttribute('aria-expanded', !shut);
});
const dialog = $('#settings');
$('#settings-button').addEventListener('click', async () => {
  dialog.showModal();
  try {
    const s = await getJson('api/status');
    $('#server').replaceWith(Object.assign(pairs('dl.facts', [
      ['Feed', $('#status').textContent],
      ['Connected to', s.server],
      ['Stations', s.stations.toLocaleString()],
      ['Packets', `${s.received.toLocaleString()} since it started`],
      ['Keeps', `Stations heard in the last ${s.hours} h`],
      ['Version', `Radial ${s.version}`],
    ]), { id: 'server' }));
  } catch { $('#server').textContent = 'The server is unreachable.'; }
});
$('#settings-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // the backdrop
$('#settings-reset').addEventListener('click', () => {
  if (!confirm('Reset every setting, and stop tracking anyone?')) return;
  try { localStorage.removeItem('radial'); } catch { /* private mode */ }
  location.assign(location.pathname);
});

function applyHoliday() {
  document.documentElement.toggleAttribute('data-festive', settings.festive);
  setSnow(settings.snow);
  if (!settings.santa && camera === 'santa') setCamera(null);
  drawSanta();
  drawCards();
}

for (const input of dialog.querySelector('form').elements) {
  if (!input.name) continue; // fieldsets
  if (input.type === 'checkbox') input.checked = settings[input.name];
  else input.value = settings[input.name];
  input.addEventListener('change', () => {
    settings[input.name] = input.type === 'checkbox' ? input.checked : input.value;
    save();
    if (input.name === 'theme' || input.name === 'detailed') applyTheme();
    else if (input.name === 'cluster' || input.name === 'labels') map.setStyle(styleUrl(), { diff: false });
    else if (['santa', 'festive', 'snow'].includes(input.name)) {
      applyHoliday();
      if (input.name === 'santa' && settings.santa) followSanta();
    } else { scale.setUnit(settings.units); draw(); drawList(); drawCards(); if (detail) drawDetail(); }
  });
}
for (const name of ['hours', 'via']) {
  for (const input of document.querySelectorAll(`input[name=${name}]`)) {
    input.checked = input.value === String(settings[name]);
    input.addEventListener('change', () => {
      settings[name] = name === 'hours' ? Number(input.value) : input.value;
      save();
      if (name === 'hours') refresh(true);
      else { draw(); drawList(); }
    });
  }
}
drawCategories();
if (innerWidth <= 640) $('#collapse').click();

map.on('click', async (e) => {
  const layers = ['clusters', 'stations'].filter((l) => map.getLayer(l));
  const [hit] = map.queryRenderedFeatures(e.point, { layers });
  if (!hit) return;
  if (hit.properties.cluster_id != null) {
    const zoom = await map.getSource('stations').getClusterExpansionZoom(hit.properties.cluster_id);
    map.easeTo({ center: hit.geometry.coordinates, zoom: zoom + 0.5 });
  } else {
    select(hit.properties.name);
  }
});
for (const layer of ['clusters', 'stations']) {
  map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; });
}
map.on('dragstart', () => { if (camera) setCamera(null); }); // still tracked, just not centred

let moveTimer;
map.on('moveend', () => {
  settings.view = { center: map.getCenter().toArray(), zoom: map.getZoom() };
  save();
  clearTimeout(moveTimer);
  moveTimer = setTimeout(() => { refresh(); drawList(); }, 200);
});

const linked = location.hash.match(/(?:^#|&)station=([^&]+)/);
if (linked) { try { openWhenLoaded = decodeURIComponent(linked[1]); } catch { /* bad link */ } }
// Carry on tracking after a reload, unless the link is to somebody else.
if (settings.track && (!openWhenLoaded || isTracking(settings.track, openWhenLoaded))) camera = 'person';
applyHoliday();
refresh();

setInterval(() => {
  if (document.hidden) return;
  if (settings.santa) drawSanta();
  hold();
}, 1000);

// Keep ages ticking and let old stations drop off when nothing arrives.
setInterval(() => {
  if (document.hidden) return;
  drawList();
  drawCards();
  for (const t of document.querySelectorAll('[data-t]')) t.textContent = `${fmt.age(t.dataset.t)} ago`;
}, 5000);
setInterval(() => { if (!document.hidden) draw(); }, 60000);
