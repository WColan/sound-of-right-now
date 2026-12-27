// Choose anywhere by tapping a map drawn from the atlas.
import { loadAtlas, raster } from './atlas.js';
import { nameOf } from './data.js';
import { remember } from './place.js';
const $ = i => document.getElementById(i), map = $('map'), W = 1440, H = 720; let land = null;
async function draw() {
  await loadAtlas(); const c = map.getContext('2d');
  if (!land) { const km = raster(2), px = c.createImageData(W, H); for (let i = 0; i < W * H; i++) { px.data[i * 4] = px.data[i * 4 + 1] = px.data[i * 4 + 2] = 255; px.data[i * 4 + 3] = km[i] >= 128 ? 92 : 14; } land = px; }
  c.putImageData(land, 0, 0); const p = window.now.place;
  if (p) { c.fillStyle = '#ffd9a0'; c.beginPath(); c.arc((p.lon + 180) * 4, (90 - p.lat) * 4, 13, 0, 7); c.fill(); }
}
map.onclick = async e => {
  const b = map.getBoundingClientRect(), lon = Math.round(((e.clientX - b.left) / b.width * 360 - 180) * 10) / 10, lat = Math.round((90 - (e.clientY - b.top) / b.height * 180) * 10) / 10;
  $('find').close();
  window.now.begin(async () => { const p = { lat, lon, name: await nameOf(lat, lon).catch(() => null), away: true }; remember(p); return p; });
};
const tidy = () => map.hidden = !!$('q').value.trim();
$('q').addEventListener('input', tidy);
$('b-find').addEventListener('click', () => { tidy(); draw().catch(() => map.hidden = true); });
$('d-find').onclick = () => $('b-find').click();
