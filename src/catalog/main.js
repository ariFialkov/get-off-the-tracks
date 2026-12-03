// Asset catalog: builds every asset with the game's own builders, measures it, renders a
// thumbnail, and provides search / filters plus an interactive detail viewer.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import '@fontsource/russo-one/latin-400.css';
import '@fontsource/chakra-petch/latin-600.css';
import '@fontsource/chakra-petch/latin-700.css';
import { setDetail, MAT } from '../kit.js';
import { buildRegistry, CATEGORIES, EVENT_NAMES, BIOMES, C } from './registry.js';

const REPO = 'https://github.com/ariFialkov/get-off-the-tracks/blob/claude/inspiring-turing-7pob2l/';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtN = (n) => n.toLocaleString('en-US');
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

setDetail(1.5);
const state = { q: '', cat: '', event: '', type: '', sort: 'cat', biome: 0 };
const ctx = () => ({ biome: BIOMES[state.biome] });
let entries = [];
const MAT_NAMES = new Map(Object.entries(MAT).map(([k, m]) => [m, 'MAT.' + k]));

// ---------- shared thumbnail renderer ----------
const TW = 560, TH = 420;
const thumbCanvas = document.createElement('canvas');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: thumbCanvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { renderer = null; }
function lightScene() {
  const s = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xe6f6ff, 0xa5c98a, 1.9), sun = new THREE.DirectionalLight(0xfff3df, 2.7);
  sun.position.set(0.6, 0.9, 0.5); s.add(hemi, sun);
  return s;
}
if (renderer) { renderer.setSize(TW, TH, false); renderer.toneMapping = THREE.NeutralToneMapping; renderer.setClearColor(0x000000, 0); }
const thumbScene = lightScene(), thumbCam = new THREE.PerspectiveCamera(30, TW / TH, 0.1, 5000);

function frame(cam, box, dir = new THREE.Vector3(0.75, 0.48, 0.9)) {
  const sph = box.getBoundingSphere(new THREE.Sphere()), r = Math.max(sph.radius, 0.3);
  const d = r / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.04;
  cam.position.copy(sph.center).addScaledVector(dir.clone().normalize(), d);
  cam.near = Math.max(0.05, d - r * 3); cam.far = d + r * 4; cam.lookAt(sph.center); cam.updateProjectionMatrix();
  return { center: sph.center.clone(), r, d };
}

// ---------- measuring ----------
function measure(obj) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
  let tris = 0, verts = 0, meshes = 0; const mats = new Set(), tally = new Map(), col = new THREE.Color();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    meshes++; const g = o.geometry, n = g.attributes.position.count; verts += n; tris += (g.index ? g.index.count : n) / 3;
    mats.add(o.material);
    const ca = g.attributes.color, mc = o.material.color;
    if (ca && o.material.vertexColors) {
      const step = Math.max(1, Math.floor(n / 4000));
      for (let i = 0; i < n; i += step) { col.setRGB(ca.getX(i), ca.getY(i), ca.getZ(i)); const h = col.getHex(), k = h & 0xf0f0f0, t = tally.get(k) || tally.set(k, { n: 0, hex: h }).get(k); t.n += step; }
    } else if (mc) { const h = mc.getHex(), k = h & 0xf0f0f0, t = tally.get(k) || tally.set(k, { n: 0, hex: h }).get(k); t.n += n; }
  });
  const colors = [...tally.values()].sort((a, b) => b.n - a.n).slice(0, 8).map((e) => e.hex);
  return { box, size, tris: Math.round(tris), verts, meshes, colors, matObjs: [...mats] };
}

function build(e) {
  if (e.noMesh) return;
  try { e.obj = e.build(ctx()); e.m = measure(e.obj); e.err = null; }
  catch (err) { console.error(e.id, err); e.err = err.message; e.obj = null; e.m = null; }
}
function thumb(e) {
  if (!e.obj || !renderer) return null;
  thumbScene.add(e.obj);
  const top = e.id === 'env/terrain' || e.id === 'set/crossing-road' || e.id === 'env/water';
  frame(thumbCam, e.m.box, top ? new THREE.Vector3(0.5, 0.75, 0.7) : undefined);
  renderer.render(thumbScene, thumbCam);
  thumbScene.remove(e.obj);
  return thumbCanvas.toDataURL('image/webp', 0.9);
}

// ---------- grid ----------
const grid = $('grid');
function card(e) {
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'card'; el.dataset.id = e.id;
  const m = e.m;
  el.innerHTML = `
    <span class="thumb${e.noMesh ? ' nomesh' : ''}">${e.noMesh ? '<i>No mesh<br>procedural</i>' : e.err ? '<i>Preview failed</i>' : '<img alt="" loading="lazy" />'}</span>
    <span class="meta"><span class="tag">${esc(e.cat)}</span><span class="type">${esc(e.type)}</span></span>
    <strong>${esc(e.name)}</strong>
    <code>${esc(e.id)}</code>
    <span class="stats">${m ? `<span><b>${fmtN(m.tris)}</b> tris</span><span><b>${m.size.x.toFixed(1)} × ${m.size.y.toFixed(1)} × ${m.size.z.toFixed(1)}</b> m</span>${e.type === 'Breakable' ? `<span><b>${m.meshes}</b> pieces</span>` : ''}` : '<span>shader / code only</span>'}</span>
    <span class="src">${esc(e.file)}</span>`;
  el.addEventListener('click', () => open(e.id));
  e.el = el; e.img = el.querySelector('img');
  return el;
}
function match(e, anyCat = false) {
  if (!anyCat && state.cat && e.cat !== state.cat) return false;
  if (state.event && !e.used.includes(state.event)) return false;
  if (state.type && e.type !== state.type) return false;
  if (state.q) {
    const hay = (e.name + ' ' + e.id + ' ' + e.file + ' ' + e.builder + ' ' + e.cat + ' ' + e.type + ' ' + e.notes + ' ' + e.used.map((u) => EVENT_NAMES[u]).join(' ') + ' ' + e.materials.join(' ')).toLowerCase();
    return state.q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
  }
  return true;
}
function apply() {
  const vol = (e) => (e.m ? e.m.size.x * e.m.size.y * e.m.size.z : -1);
  const list = entries.filter(match);
  const cmp = { cat: (a, b) => CATEGORIES.indexOf(a.cat) - CATEGORIES.indexOf(b.cat) || a.order - b.order, name: (a, b) => a.name.localeCompare(b.name), tris: (a, b) => (b.m ? b.m.tris : -1) - (a.m ? a.m.tris : -1), size: (a, b) => vol(b) - vol(a) }[state.sort];
  list.sort(cmp);
  grid.replaceChildren(...list.map((e) => e.el));
  $('count').textContent = `${list.length} of ${entries.length} assets`;
  $('empty').hidden = list.length > 0;
  for (const b of $('cats').children) { const c = b.dataset.cat; b.setAttribute('aria-pressed', String(c === state.cat)); const n = entries.filter((e) => (!c || e.cat === c) && match(e, true)).length; b.querySelector('i').textContent = n; }
}
// thumbnails are rendered a few per frame so the page stays responsive
let queue = [];
function pump() {
  for (let i = 0; i < 3 && queue.length; i++) { const e = queue.shift(); const url = thumb(e); if (url && e.img) e.img.src = url; e.thumbUrl = url; }
  if (queue.length) requestAnimationFrame(pump);
}
function rebuild(only) {
  for (const e of entries) {
    if (only && !only(e)) continue;
    if (e.obj) e.obj.traverse((o) => { if (o.isMesh && o.geometry && e.id === 'env/terrain') o.geometry.dispose(); });
    build(e);
    const old = e.el; card(e); if (old && old.parentNode) old.replaceWith(e.el);
    if (e.obj) queue.push(e);
  }
  requestAnimationFrame(pump);
}

// ---------- detail viewer ----------
const dlg = $('detail');
let view = null, cur = null;
function initView() {
  const canvas = $('d-canvas');
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  r.toneMapping = THREE.NeutralToneMapping; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = lightScene(); scene.background = new THREE.Color(0xdff1ff);
  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 5000), ctl = new OrbitControls(cam, canvas);
  ctl.enableDamping = true; ctl.autoRotate = true; ctl.autoRotateSpeed = 1.6;
  const holder = new THREE.Group(); scene.add(holder);
  view = { r, scene, cam, ctl, holder, grid: null, wire: false, showGrid: true };
  const loop = () => { if (dlg.open) { const w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * r.getPixelRatio()) || canvas.height !== Math.round(h * r.getPixelRatio())) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } ctl.update(); r.render(scene, cam); } requestAnimationFrame(loop); };
  loop();
}
function resetView() {
  const f = frame(view.cam, cur.m.box); view.ctl.target.copy(f.center); view.ctl.minDistance = f.r * 0.15; view.ctl.maxDistance = f.d * 4; view.ctl.update();
}
function setWire(on) { view.wire = on; view.holder.traverse((o) => { if (o.isMesh && o.userData.wireClone) o.visible = on; }); $('t-wire').setAttribute('aria-pressed', String(on)); }
function open(id) {
  const e = entries.find((x) => x.id === id); if (!e) return;
  cur = e;
  $('d-cat').textContent = e.cat; $('d-name').textContent = e.name; $('d-id').textContent = e.id; $('d-notes').textContent = e.notes; $('d-msg').textContent = '';
  const m = e.m, rows = [
    ['Type', e.type], ['Source file', e.file], ['Builder', e.builder],
    ...(m ? [['Size (W × H × D)', `${m.size.x.toFixed(2)} × ${m.size.y.toFixed(2)} × ${m.size.z.toFixed(2)} m`], ['Bounds min → max', `(${m.box.min.toArray().map((v) => v.toFixed(1)).join(', ')}) → (${m.box.max.toArray().map((v) => v.toFixed(1)).join(', ')})`],
      ['Triangles', fmtN(m.tris) + ' (catalog renders at desktop detail; phones use fewer)'], ['Vertices', fmtN(m.verts)], [e.type === 'Breakable' ? 'Pieces (separate meshes)' : 'Meshes', String(m.meshes)]] : []),
    ['Materials', e.materials.join('; ')], ['Pivot & facing', e.cat === 'Scenery' ? 'Base at y = 0, centred. Fronts face local −X.' : e.cat === 'Train' ? 'Car centre on the rail top; nose toward +Z.' : 'Origin on the track centre line at ground / rail-base height; +Z is the direction of travel, +X is the right-hand side.'],
    ['Biome-dependent', e.biome ? 'Yes — colours change with the biome selector' : 'No'],
  ];
  $('d-specs').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${k === 'Source file' || k === 'Builder' ? `<code>${esc(v)}</code>` : esc(v)}</dd>`).join('');
  $('d-colors').innerHTML = m && m.colors.length ? m.colors.map((c) => { const n = nearest(c); return `<span class="sw" title="${hex(c)}"><i style="background:${hex(c)}"></i>${n ? `<b>${n}</b>` : ''}${hex(c)}</span>`; }).join('') : '<span class="muted">Set in shader code — see notes.</span>';
  $('d-used').innerHTML = e.used.map((u) => `<button type="button" data-ev="${u}">${esc(EVENT_NAMES[u])}</button>`).join('');
  $('d-src').href = REPO + e.file;
  $('d-glb').hidden = !e.obj || !!e.noExport; $('d-png').hidden = !e.obj;
  if (!dlg.open) dlg.showModal();
  dlg.classList.toggle('nomesh', !e.obj);
  if (e.obj) {
    if (!view) initView();
    view.holder.clear();
    const o = e.obj.clone(true);
    o.traverse((c) => { if (c.isMesh && !c.userData.wireClone) { const w = new THREE.Mesh(c.geometry, new THREE.MeshBasicMaterial({ color: 0x16233a, wireframe: true, transparent: true, opacity: 0.35 })); w.userData.wireClone = true; w.visible = false; c.add(w); } });
    view.holder.add(o);
    if (view.grid) { view.scene.remove(view.grid); view.grid.geometry.dispose(); }
    const span = Math.max(10, Math.ceil(Math.max(m.size.x, m.size.z) * 1.4 / 10) * 10);
    view.grid = new THREE.GridHelper(span, Math.min(span, 200), 0x5d6f8a, 0xb4c6dc); view.grid.position.set((m.box.min.x + m.box.max.x) / 2, m.box.min.y - 0.01, (m.box.min.z + m.box.max.z) / 2);
    view.grid.material.transparent = true; view.grid.material.opacity = 0.6; view.grid.visible = view.showGrid; view.scene.add(view.grid);
    setWire(view.wire); resetView();
  }
  if (location.hash.slice(1) !== encodeURIComponent(id)) history.replaceState(null, '', '#' + encodeURIComponent(id));
}
function close() { if (dlg.open) dlg.close(); history.replaceState(null, '', location.pathname + location.search); }
function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

// name of the palette swatch a colour came from, if it is (nearly) an exact match
function nearest(c) {
  let best = null, bd = 14 * 14 * 3;
  const names = [...Object.entries(C), ...BIOMES.flatMap((b) => Object.entries(b).filter(([, v]) => typeof v === 'number').map(([k, v]) => [b.name + '.' + k, v]))];
  for (const [k, v] of names) { const d = ((c >> 16) - (v >> 16)) ** 2 + (((c >> 8) & 255) - ((v >> 8) & 255)) ** 2 + ((c & 255) - (v & 255)) ** 2; if (d < bd) { bd = d; best = k; } }
  return best;
}

// ---------- boot ----------
function palette() {
  const sw = (name, n) => `<span class="sw" title="${name} ${hex(n)}"><i style="background:${hex(n)}"></i><b>${name}</b>${hex(n)}</span>`;
  $('palette').innerHTML = `<h3>Base swatches — <code>C</code> in src/kit.js</h3><div class="swatches">${Object.entries(C).map(([k, v]) => sw(k, v)).join('')}</div>` +
    BIOMES.map((b) => `<h3>Biome: ${b.name} — <code>BIOMES</code> in src/props.js</h3><div class="swatches">${Object.entries(b).filter(([, v]) => typeof v === 'number').map(([k, v]) => sw(k, v)).join('')}${b.fields.map((v, i) => sw('fields[' + i + ']', v)).join('')}</div>`).join('');
}
function boot() {
  entries = buildRegistry().map((e, i) => ({ ...e, order: i }));
  for (const e of entries) { build(e); card(e); if (e.obj) queue.push(e); }
  const types = [...new Set(entries.map((e) => e.type))].sort();
  $('f-type').insertAdjacentHTML('beforeend', types.map((t) => `<option>${esc(t)}</option>`).join(''));
  $('f-event').insertAdjacentHTML('beforeend', Object.entries(EVENT_NAMES).filter(([k]) => entries.some((e) => e.used.includes(k))).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join(''));
  $('f-biome').innerHTML = BIOMES.map((b, i) => `<option value="${i}">${b.name[0].toUpperCase() + b.name.slice(1)}</option>`).join('');
  $('cats').innerHTML = ['', ...CATEGORIES].map((c) => `<button type="button" data-cat="${esc(c)}" aria-pressed="${c === ''}">${esc(c || 'All')} <i></i></button>`).join('');
  const tris = entries.reduce((s, e) => s + (e.m && e.id !== 'env/terrain' ? e.m.tris : 0), 0);
  $('summary').textContent = `${entries.length} assets across ${CATEGORIES.length} categories · ${fmtN(tris)} triangles in total (excluding terrain) · all procedural, no model files`;
  palette(); apply(); requestAnimationFrame(pump);
  if (!renderer) $('summary').textContent += ' · WebGL is unavailable, so previews are off.';

  $('q').addEventListener('input', (e) => { state.q = e.target.value.trim(); apply(); });
  $('f-event').addEventListener('change', (e) => { state.event = e.target.value; apply(); });
  $('f-type').addEventListener('change', (e) => { state.type = e.target.value; apply(); });
  $('f-sort').addEventListener('change', (e) => { state.sort = e.target.value; apply(); });
  $('f-biome').addEventListener('change', (e) => { state.biome = Number(e.target.value); rebuild((x) => x.biome); apply(); });
  $('cats').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; state.cat = b.dataset.cat; apply(); });
  $('reset').addEventListener('click', () => { Object.assign(state, { q: '', cat: '', event: '', type: '' }); $('q').value = ''; $('f-event').value = ''; $('f-type').value = ''; apply(); });
  $('d-close').addEventListener('click', close);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener('close', () => history.replaceState(null, '', location.pathname + location.search));
  $('t-spin').addEventListener('click', (e) => { view.ctl.autoRotate = !view.ctl.autoRotate; e.target.setAttribute('aria-pressed', String(view.ctl.autoRotate)); });
  $('t-wire').addEventListener('click', () => setWire(!view.wire));
  $('t-grid').addEventListener('click', (e) => { view.showGrid = !view.showGrid; view.grid.visible = view.showGrid; e.target.setAttribute('aria-pressed', String(view.showGrid)); });
  $('t-reset').addEventListener('click', resetView);
  $('d-used').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; state.event = b.dataset.ev; $('f-event').value = state.event; close(); apply(); scrollTo({ top: 0, behavior: 'smooth' }); });
  $('d-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(location.href); $('d-msg').textContent = 'Link copied.'; } catch { $('d-msg').textContent = location.href; } });
  $('d-png').addEventListener('click', () => { view.r.render(view.scene, view.cam); $('d-canvas').toBlob((b) => save(b, cur.id.replace('/', '-') + '.png')); });
  $('d-glb').addEventListener('click', () => {
    $('d-msg').textContent = 'Exporting…';
    const src = cur.obj.clone(true);
    // glTF has no notion of our unlit/phong setups: export plain vertex-coloured standard materials
    src.traverse((o) => { if (o.isMesh) { const m = o.material; o.material = new THREE.MeshStandardMaterial({ vertexColors: !!m.vertexColors, color: m.vertexColors ? 0xffffff : m.color ? m.color.getHex() : 0xffffff, roughness: 0.8, name: MAT_NAMES.get(m) || 'custom' }); } });
    new GLTFExporter().parse(src, (buf) => { save(new Blob([buf], { type: 'model/gltf-binary' }), cur.id.replace('/', '-') + '.glb'); $('d-msg').textContent = 'Downloaded. Vertex colours are in COLOR_0 (linear); units are metres.'; }, (err) => { $('d-msg').textContent = 'Export failed: ' + err.message; }, { binary: true });
  });
  addEventListener('hashchange', () => { const id = decodeURIComponent(location.hash.slice(1)); if (id) open(id); });
  const id = decodeURIComponent(location.hash.slice(1)); if (id) open(id);
}
boot();
window.__catalog = { entries: () => entries, state };
