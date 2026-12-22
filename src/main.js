// Stained glass animals: the glass of a ruined cathedral has come alive at sunset.
import * as THREE from 'three';
import { loader } from './ta-loader.js';
import { U, HALL, makeLight } from './light.js';
import { usePass, meshes } from './mats.js';
import { makeHall, RUBBLE } from './hall.js';
import { makeFlora } from './flora.js';
import { makeWater } from './water.js';
import { makeSky } from './sky.js';
import { makePost } from './post.js';
import { loadSolid } from './solid.js';
import { makeAnimals } from './animals.js';
import { makeViews } from './views.js';
import { makeGlass } from './glass.js';
import { makeSound } from './sound.js';

const Q = new URLSearchParams(location.search), canvas = document.getElementById('scene'), D = Math.PI / 180;
const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 520;
let framed = Q.has('framed'); try { framed = framed || !!window.frameElement?.classList.contains('ta-demo-frame'); } catch { /* cross-origin frame */ }
document.documentElement.classList.toggle('framed', framed);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('keep') }); renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 400);
const stage = async (p) => { loader.progress(p); await new Promise((r) => setTimeout(r, 0)); };
await stage(0.03);
const light = makeLight(renderer), sky = makeSky({ scene });
const hall = await makeHall({ scene, phone, onProgress: (p) => loader.progress(0.05 + 0.45 * p) });
await stage(0.52);
const water = makeWater({ renderer, scene, phone }), post = makePost(renderer, { phone, panes: 5 });
const solid = await loadSolid();
const flora = makeFlora({ scene, solid });
const animals = await makeAnimals({ scene, water, hall, solid, phone, onProgress: (p) => loader.progress(0.55 + 0.4 * p) });
await stage(0.96);

const still = matchMedia('(prefers-reduced-motion: reduce)').matches, $ = (id) => document.getElementById(id);
const views = makeViews({ camera, canvas, animals }), sound = makeSound(camera), glass = makeGlass({ post, canvas, bar: $('views'), hint: $('hint'), buttons: [$('mute'), $('stag')], still });

let pxH = 900, ease = 1; function resize() { const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight), pr = Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.5, Math.max(1, Math.sqrt(2.1e6 / (w * h)))) * +(Q.get('px') || 1) * ease;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false); const W = renderer.domElement.width, H = renderer.domElement.height; post.setSize(W, H); water.setSize(W, H); camera.aspect = w / h; camera.updateProjectionMatrix(); pxH = h * pr; }
new ResizeObserver(resize).observe(canvas); resize();

const timer = new THREE.Timer(); timer.connect(document); let T = 0, running = false, frozen = Q.has('freeze'), acc = 0, turn = 0;
function frame(dt) { T += dt; U.uT.value = T; animals.update(dt, camera.position); views.update(T, dt); post.last.uniforms.uVeil.value = views.veil; post.march.uniforms.uShaft.value = 0.6 * (1 + 1.1 * animals.stag.glow); for (const p of [animals.motes, animals.drops]) { p.mat.uniforms.uH.value = pxH; p.mat.uniforms.uAsp.value = camera.aspect; } scene.updateMatrixWorld();
  acc += dt; let n = 0; while (acc > 1 / 60 && n < 3) { water.waves(); acc -= 1 / 60; n++; } if (acc > 0.1) acc = 0;
  // a phone draws the light picture and the mirror on alternate frames
  turn++; if (!phone || turn % 2 === 0 || dt === 0) light.within(scene, (which) => usePass('inside', which));
  if (!phone || turn % 2 === 1 || dt === 0) { usePass('mirror'); water.aim(camera); renderer.setRenderTarget(water.mirror); renderer.render(scene, water.mcam); }
  usePass('main'); renderer.info.reset(); glass.update(dt); post.render(scene, camera); sound.update(); if (running) life(); }
// if the pictures come too slowly (under about 54 a second, the three slowest aside), draw slightly fewer pixels; never below 62%
let pace = [], skip = 40, before = 0; document.addEventListener('visibilitychange', () => { pace = []; skip = 40; });
let rest = 0, gap = 15; function hold(dt) { if (rest > 0) { rest -= dt; return; } if (skip > 0) { skip--; return; } pace.push(dt); if (pace.length < 50) return; const q = pace.sort((a, b) => a - b).slice(0, 47), m = q.reduce((n, v) => n + v, 0) / 47; pace = []; if (before && m > before * 0.95) { ease = Math.min(1, ease / 0.8); before = 0; rest = gap; gap = Math.min(gap * 2, 240); resize(); return; }          // fewer pixels did not help: give them back, and try again later, less and less often
  if (m > 0.0187 && m < 0.2 && ease > 0.65) { before = m; ease *= 0.8; skip = 20; resize(); } else before = 0; }
function tick(ts) { if (!running) return; requestAnimationFrame(tick); timer.update(ts); if (canvas.clientWidth < 2) return; const dt = timer.getDelta(); if (!frozen) hold(dt); frame(frozen ? 0 : Math.min(dt, 0.05)); }

// the two pictures of the walls. Past the rose wall, and through its open doors, the bare sun: deep gold, and less than the glass makes of it
{ const lone = (name, cam, target, clear) => { usePass(name); const k = new THREE.Color(); renderer.getClearColor(k); renderer.setClearColor(clear, 1); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); renderer.setClearColor(k, 1); };
  lone('sun', light.shellCam, light.shell, new THREE.Color(0.6, 0.38, 0.18)); lone('lan', light.lanCam, light.lan, 0x000000); }
frame(0); frame(0);

// the buttons
const vb = [...document.querySelectorAll('#views button')], mute = $('mute'), stagB = $('stag'), hint = $('hint'), done = new Set();
const setView = (name) => { views.go(name); vb.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === name))); if (name === 'tour') done.add('tour'); };
vb.forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
const setSound = (on) => { sound.setOn(on); mute.setAttribute('aria-pressed', String(!sound.on)); mute.setAttribute('aria-label', sound.on ? 'Sound on' : 'Sound off'); };
mute.addEventListener('click', () => setSound(!sound.on));
const callStag = () => { const ok = animals.stag.call(0); if (ok) { glass.pulse(stagB); done.add('stag'); } return ok; };
stagB.addEventListener('click', callStag);
addEventListener('keydown', (ev) => { if (ev.repeat || ev.metaKey || ev.ctrlKey || ev.altKey) return; const k = ev.key.toLowerCase(); if (k === 'm') setSound(!sound.on); else if (k === 's') callStag(); const i = '12345'.indexOf(ev.key); if (i >= 0 && vb[i]) setView(vb[i].dataset.view); });
// a touch on the water: where the line of sight meets it, a ring runs out. A mouse moving over it leaves a faint wake.
const ray = new THREE.Vector3(), hit = new THREE.Vector3(); let wake = null;
function onWater(sx, sy) { const b = canvas.getBoundingClientRect(); ray.set((sx - b.left) / b.width * 2 - 1, 1 - (sy - b.top) / b.height * 2, 0.5).unproject(camera).sub(camera.position).normalize(); if (ray.y > -0.02) return null; const t = -camera.position.y / ray.y; if (t > 45) return null;
  hit.copy(camera.position).addScaledVector(ray, t); return hit.x > -HALL.XW + 0.3 && hit.x < HALL.XR + 2 && hit.z > HALL.ZE + 0.4 && hit.z < HALL.Z0 - 0.3 ? hit : null; }
views.onTap = (x, y) => { const h = onWater(x, y); if (!h) return; water.drop(h.x, h.z, 0.3, 0.075); sound.drip(h.x, h.z); done.add('ripple'); };
views.onDrag = () => done.add('look');
canvas.addEventListener('pointermove', (ev) => { if (ev.pointerType !== 'mouse' || ev.buttons || !running) return; const h = onWater(ev.clientX, ev.clientY); if (!h) { wake = null; return; } if (wake && Math.hypot(h.x - wake[0], h.z - wake[1]) < 0.22) return; if (wake) water.drop(h.x, h.z, 0.14, 0.012); wake = [h.x, h.z]; });
canvas.addEventListener('pointerleave', () => { wake = null; });
// what the hall sounds like
animals.on.step = (who, i, x, z) => sound.step(who, i, x, z); animals.on.shatter = (x, y, z, big) => sound.shatter(x, y, z, big); animals.on.gather = (x, y, z, len) => sound.gather(x, y, z, len); animals.on.chink = (x, y, z) => sound.chink(x, y, z); animals.on.plink = (x, z) => sound.plink(x, z); animals.on.strike = (x, z) => sound.drip(x, z, 0.8);
// a line of help at a time, each until it has been tried or has had its time
const HELP = phone ? [['ripple', 'Tap the water to send ripples'], ['stag', 'Call the stag out of the rose'], ['look', 'Drag to look around'], ['tour', 'Tour goes round the hall for you']] : [['ripple', 'Click the water to send ripples'], ['stag', 'Call the stag out of the rose'], ['look', 'Drag to look around'], ['tour', 'Tour goes round the hall for you']];
let began = 0, help = -1, helpEnd = 0, pause = 0, shown = '';
function life() { const now = performance.now() / 1000; if (!began) { began = now; pause = now + 2.5; }
  if (help < HELP.length) { const cur = HELP[help]; if (cur && (now > helpEnd || done.has(cur[0])) && !hint.classList.contains('gone')) { hint.classList.add('gone'); pause = now + 1.0; }
    if (hint.classList.contains('gone') && now > pause) { do help++; while (help < HELP.length && (done.has(HELP[help][0]) || (HELP[help][0] === 'stag' && animals.stag.busy))); if (help < HELP.length) { hint.textContent = HELP[help][1]; hint.classList.remove('gone'); helpEnd = now + 9; } } }
  const out = animals.stag.busy, st = String(out); if (st !== shown) { shown = st; stagB.classList.toggle('busy', out); stagB.setAttribute('aria-disabled', st); } }

await stage(1);
loader.ready((withSound) => { running = true; requestAnimationFrame(tick); setSound(withSound); if (!Q.has('skip')) animals.stag.call(0.5, true); /* the rose breaks once the loader has cleared, so the whole leap is seen */ const vw = Q.get('view'); if (vw && views.V[vw]) { views.go(vw, true); vb.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === vw))); } if (Q.has('shot')) { views.toShot(+Q.get('shot')); vb.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === 'tour'))); } glass.settle(); });

// for checks: step the world by hand, read where things are
window.__sg = { flora, solid, RUBBLE, THREE, scene, camera, renderer, light, hall, water, post, animals, views, sound, glass, U, HALL, meshes, usePass, setView, onWater, step(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) frame(dt); return T; }, get t() { return T; }, freeze(v = true) { frozen = v; }, get ease() { return ease; }, get help() { return [help, hint.textContent]; },
  look(x, y, z, yw, pt, fv) { const v = views.V.hall; v.pos.set(x, y, z); v.yaw = yw * D; v.pitch = pt * D; if (fv) v.fov = fv; v.tallYaw = 0; views.go('hall', true); } };
