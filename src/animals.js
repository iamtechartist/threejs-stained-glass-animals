// The glass animals. Bodies are the sculpted Tripo pieces, skinned to skeletons built in Blender with the joints where the
// real animal has them; the gaits were made there from planted footfalls, so here each animal only has to travel exactly
// one stride per turn of its clip, and tell the water where its feet come down.
// Everyone keeps to ground of its own, so no two can ever meet (you first stand at x 3, z -2, looking into the far left corner):
// The first view: heron on the left, fox in the near middle, hare on the right, the stag
// huge in the air before the rose, the swallows high on the left.
//   heron     a small round near on the left (x -2.55..-1.65, z -4.4..-3.5)
//   fox       a loop in the near middle (x -2.9..0.4, z -11.6..-5.7)
//   hare      a loop to the right of it (x 1.2..3.4, z -12.2..-6.4)
//   stag      off the rim of the rose, on one arc under the far arch and over the fox's ground to the foot of the left wall, along it,
//             and into the middle window of the near wall (stag.js)
//   swallows  a loop high on the left, between the two arches, over the stag's head
// Every one of these, and the cameras, has been measured against the stone itself, and against each other.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { HALL } from './light.js';
import { reg, glassBody, glassBird, shardGlass } from './mats.js';
import { U } from './light.js';
import { makeDrops, makePrints } from './fx.js';
import { halve } from './util.js';
import { first, flat } from './hall.js';
import { makeStag, cutPanes } from './stag.js';

const v = new THREE.Vector3(), v2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const sat = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// a path on the floor through points (x, z): where you are and which way you face, s metres along it
function track(pts, closed = true) { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal'); c.arcLengthDivisions = 800; c.updateArcLengths(); const len = c.getLength();
  const u = (s) => closed ? ((s % len) + len) % len / len : sat(s / len); return { len, at(s, p) { return c.getPointAt(u(s), p); }, dir(s, t) { return c.getTangentAt(u(s), t); } }; }
const heading = (t) => Math.atan2(t.x, t.z) - Math.PI / 2;      // the models face +x

const STAG = 3.3, FOX_START = 1.2, HARE_START = 0.3;
// the flock's round: in from the left edge, across the upper left, then up and back over out of sight
const FLOCK = [[-4.6, 5.3, -4.4], [-4.7, 5.3, -6.8], [-3.5, 5.7, -8.9], [-1.6, 6.4, -9.2], [-1.2, 7.9, -6.6], [-2.6, 8.0, -3.6], [-4.3, 6.6, -2.8]];
export async function makeAnimals({ scene, water, hall, solid, phone = false, onProgress = () => {} }) {
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), group = new THREE.Group(); scene.add(group); const list = [], tan = new THREE.Vector3(); let nd = 0; const FILES = 5, on = {}, on_ = on;      // on: what the sound wants to hear of (step, shatter, plink, strike)
  const drops = makeDrops(water, phone ? 300 : 520); reg(drops.mesh, { main: drops.mat }); group.add(drops.mesh);
  const prints = makePrints(); reg(prints.mesh, { main: prints.mat, mirror: null }); group.add(prints.mesh);
  const tl = new THREE.TextureLoader(), panesOf = async (name) => { const t = await tl.loadAsync(`tex/panes-${name}.webp`); t.flipY = false; t.anisotropy = 4; return t; };
  const skin = (m) => { if (phone) for (const t of [m.map, m.normalMap]) if (t) halve(t); return m; };
  async function body(file, scale, glow, made = false, more = {}) { const name = file.match(/(\w+)\.glb/)[1], [g, panes] = await Promise.all([gl.loadAsync(file), panesOf(name)]), root = g.scene; let mesh = null; root.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); for (const t of [mesh.material.map, mesh.material.normalMap]) if (t) t.anisotropy = 4;
    if (made) mesh.geometry = cutPanes(mesh.geometry, panes.image); if (phone) halve(panes); reg(mesh, glassBody(skin(mesh.material), panes, { glow, made, ...more })); mesh.userData.moves = true; mesh.frustumCulled = false; root.scale.setScalar(scale); root.rotation.order = 'YXZ'; group.add(root); const mixer = new THREE.AnimationMixer(root), acts = {};
    for (const a of g.animations) acts[a.name] = mixer.clipAction(a); const bone = (n) => root.getObjectByName(n) || root.getObjectByName(n.replace('.', '')); onProgress(++nd / FILES); return { root, mesh, mixer, acts, bone, scale }; }
  // footfalls: when the clip passes a foot's moment, a pulse in the water under that foot
  const wet = { fox: 8, hare: 9, heron: 4, stag: 30 };
  const steps = (b, feet, k = 0.016, r = 0.11, who = '') => { const bones = feet.map(([n]) => b.bone(n)); return (was, ph, fwd) => feet.forEach(([, at], i) => { const hit = was <= ph ? (was < at && ph >= at) : (was < at || ph >= at);
    if (hit && bones[i]) { bones[i].getWorldPosition(v); if (v.y < 0.5 * b.scale) { if (who === 'stag') prints.put(v.x + fwd.x * 0.1 * b.scale, v.z + fwd.z * 0.1 * b.scale, fwd.x, fwd.z); water.drop(v.x + fwd.x * 0.1 * b.scale, v.z + fwd.z * 0.1 * b.scale, r * b.scale, k); drops.splash(v.x, v.z, wet[who] || 6, who === 'stag' ? 2.4 : who === 'heron' ? 0.9 : 1.35, who === 'stag' ? 1.2 : 0.6, fwd.x * (who === 'heron' ? 0.2 : 0.7), fwd.z * (who === 'heron' ? 0.2 : 0.7)); } on.step?.(who, i, v.x, v.z); } }); };

  // what a clip cannot know: a body bends along the turn it is running (chest and head ahead of it, tail behind), leans into it, and its
  // head goes to what matters. Turns about the upright only, laid over the clip each frame and taken off again before the next
  const Yq = new THREE.Quaternion(), Pq = new THREE.Quaternion(), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  function bender(b, parts) { const P = [...new Set(parts.map((p) => p[0]))].map((n) => { const w = { front: 0, back: 0, look: 0 }; for (const [m, k, kind = 'front'] of parts) if (m === n) w[kind] += k; return { o: b.bone(n), w, q: new THREE.Quaternion() }; }).filter((x) => x.o); let held = false;
    return { off() { if (held) for (const p of P) p.o.quaternion.copy(p.q); held = false; }, on(front, back, look) { b.root.updateWorldMatrix(true, true); for (const p of P) p.q.copy(p.o.quaternion); const turns = P.map((p) => { p.o.parent.getWorldQuaternion(Pq); return Pq.clone(); });
        P.forEach((p, i) => { const a = p.w.front * front + p.w.back * back + p.w.look * look; Yq.setFromAxisAngle(UP, a); p.o.quaternion.premultiply(Yq.premultiply(Pq.copy(turns[i]).invert()).multiply(turns[i])); }); held = true; } }; }
  // where an animal's head goes: small looks about, and round to the stag while it is in the hall
  function eyes(seed, wide, far) { let now = 0, aim = 0, next = 0, t = seed; return (b, face, dt) => { t += dt; if (t > next) { next = t + 0.9 + 2.4 * Math.random(); aim = (Math.random() - 0.5) * 2 * wide; }
      let to = aim; if (stag && stag.lit > 0.4) { const p = stag.root.position, q = b.root.position, a = wrap(Math.atan2(-(p.z - q.z), p.x - q.x) - face); if (Math.abs(a) < 2.3) to = Math.max(-far, Math.min(far, a)); } now += (to - now) * (1 - Math.exp(-5.5 * dt)); return now; }; }
  let stag = null;

  // ---- fox (trot) and hare (bound): round and round their own loops
  async function looper(file, { who, scale, path, stride, pace = 1, clip, bend, half, look, feet, start = 0, glow, k, tones, calm }) { const b = await body(file, scale, glow, false, { lean: tones, calm }), act = b.acts[clip]; act.play(); const T = act.getClip().duration, fall = steps(b, feet, k, 0.11, who), curve = bender(b, bend), see = eyes(start, 0.35, look), ahead = new THREE.Vector3(); let s = start, ph = 0, lean = 0, tt = start * 3;
    const a = { ...b, path, update(dt) { tt += dt; const d = dt * pace * (1 + 0.09 * Math.sin(tt * 0.7) + 0.05 * Math.sin(tt * 1.9 + 1)); curve.off(); b.mixer.update(d); const was = ph; ph = (ph + d / T) % 1; s += stride * scale * d / T; path.at(s, b.root.position); path.dir(s, tan); const face = heading(tan); b.root.rotation.y = face; if (dt > 0) fall(was, ph, tan);
        const front = wrap(heading(path.dir(s + half, ahead)) - face), back = wrap(heading(path.dir(s - half * 1.6, ahead)) - face), v0 = stride * scale / T * pace, tilt = Math.max(-0.2, Math.min(0.2, Math.atan(v0 * v0 * front / half / 9.8) * 0.9)); lean += (tilt - lean) * (1 - Math.exp(-6 * dt)); b.root.rotation.x = -lean; curve.on(front, back, see(b, face + front * 0.9, dt)); } }; list.push(a); return a; }
  const fox = await looper('models/fox.glb', { who: 'fox', calm: 0.45, tones: [[0.27, 1.45, 0.72, 0.07], [0.48, 1.45, 0.36, 0.03], [0.56, 1.3, 0.95, 0.42], [0.61, 0.05, 0.72, 0.82], [0.84, 0.85, 0.05, 0.03], [1.01, 1.3, 0.20, 0.03]], scale: 2.3, stride: 0.62, pace: 0.86, clip: 'trot', half: 0.62, look: 0.95, bend: [['spine', 0.25], ['chest', 0.35], ['neck1', 0.25], ['neck2', 0.15], ['neck1', 0.25, 'look'], ['neck2', 0.35, 'look'], ['head', 0.4, 'look'], ['tail1', 0.3, 'back'], ['tail2', 0.25, 'back'], ['tail3', 0.2, 'back'], ['tail4', 0.15, 'back'], ['tail5', 0.1, 'back']], start: FOX_START, path: track([[-2.7, -7.3], [-1.8, -5.8], [-0.4, -5.7], [0.25, -7.0], [0.1, -9.6], [-0.8, -11.6], [-2.2, -11.2], [-2.9, -9.3]]),
    feet: [['forepaw.L', 0.0], ['hindpaw.R', 0.97], ['forepaw.R', 0.5], ['hindpaw.L', 0.47]] });
  const hare = await looper('models/hare.glb', { who: 'hare', calm: 0.9, tones: [[0.30, 1.2, 0.72, 0.22], [0.48, 1.15, 0.92, 0.55], [0.58, 1.3, 0.36, 0.36], [0.66, 0.30, 0.66, 1.2], [0.73, 0.70, 0.42, 1.2], [0.92, 1.35, 0.52, 0.09]], glow: 0.22, scale: 1.18, stride: 1.62, pace: 0.82, clip: 'gallop', half: 0.34, look: 0.6, bend: [['spine', 0.3], ['chest', 0.35], ['neck1', 0.35], ['neck2', 0.3, 'look'], ['head', 0.7, 'look']], start: HARE_START, k: 0.022, path: track([[1.7, -6.4], [2.9, -7.0], [3.4, -9.4], [2.9, -11.8], [1.8, -12.2], [1.5, -9.8], [1.5, -7.4]]),
    feet: [['hindpaw.L', 0.0], ['hindpaw.R', 0.03], ['forepaw.L', 0.5], ['forepaw.R', 0.59]] });

  // ---- heron: stands and watches, strikes at the water, wades a few steps round its corner, stands again
  { const b = await body('models/heron.glb', 1.4, 0.4), A = b.acts, R = 0.45, C = [-2.1, -3.95], fall = steps(b, [['hindpaw.L', 0.0], ['hindpaw.R', 0.5]], 0.012, 0.1, 'heron'), Tw = A.wade.getClip().duration, bill = b.bone('head');
    for (const k of ['idle', 'strike', 'wade']) { A[k].play(); A[k].setEffectiveWeight(k === 'idle' ? 1 : 0); }
    const plan = [['idle', 5.5], ['strike', 2.5], ['idle', 4.0], ['wade', 2 * Tw], ['idle', 3.5], ['strike', 2.5], ['idle', 2.5], ['wade', 3 * Tw]], total = plan.reduce((n, p) => n + p[1], 0); let t = 0, ang = 0.93, hit = false, ph = 0;
    const w = { idle: 1, strike: 0, wade: 0 }, curve = bender(b, [['neck3', 0.12, 'look'], ['neck4', 0.2, 'look'], ['neck5', 0.28, 'look'], ['head', 0.4, 'look']]), see = eyes(5, 0, 1.25);
    const a = { ...b, cue() { t = 4.2; }, update(dt) { t = (t + dt) % total; let u = t, cur = plan[0];   /* cue: the tour asks for a strike while it is looking */ for (const p of plan) { if (u < p[1]) { cur = p; break; } u -= p[1]; }
        for (const k in w) { w[k] += ((k === cur[0] ? 1 : 0) - w[k]) * Math.min(1, dt * 5); A[k].setEffectiveWeight(w[k]); }
        if (cur[0] === 'strike') { A.strike.time = Math.min(u, 2.49); if (u > 1.15 && !hit) { hit = true; bill.getWorldPosition(v); const sx = v.x + Math.cos(b.root.rotation.y) * 0.11, sz = v.z - Math.sin(b.root.rotation.y) * 0.11;     /* where the tip of the bill goes through the surface */ water.drop(sx, sz, 0.2, 0.05); drops.splash(sx, sz, 34, 2.1, 0.7); on.strike?.(v.x, v.z); } } else { hit = false; if (w.strike < 0.02) A.strike.time = 0; }
        if (cur[0] === 'wade') { if (u < dt * 1.5) { A.wade.time = 0; ph = 0; } const was = ph; ph = (A.wade.time / Tw) % 1; ang -= 0.36 * b.scale * dt / Tw / R; tan.set(Math.sin(ang), 0, -Math.cos(ang)).negate(); tan.set(-Math.cos(ang - Math.PI / 2), 0, -Math.sin(ang - Math.PI / 2)); if (dt > 0) fall(was, ph, tan); }
        A.wade.paused = cur[0] !== 'wade'; A.strike.paused = true; curve.off(); b.mixer.update(dt);
        // on its round: centre C, radius R, walking clockwise seen from above
        b.root.position.set(C[0] + R * Math.cos(ang), 0, C[1] + R * Math.sin(ang)); tan.set(Math.sin(ang), 0, -Math.cos(ang)); b.root.rotation.y = heading(tan); curve.on(0, 0, see(b, b.root.rotation.y, dt) * (1 - w.strike)); } }; list.push(a); var heron = a; }

  // ---- shards of glass
  const NS = 200, shards = (() => { const g = new THREE.BufferGeometry(), t = 0.02, P = [[0.06, 0.52], [-0.4, 0.1], [-0.2, -0.46], [0.42, -0.2]], pos = [], uv = [];
    // an uneven four-sided pane: two faces fanned from the middle (so the rim can be told from the middle), and the thin edge all round
    for (const z of [t, -t]) for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; if (z > 0) { pos.push(0, 0, z, a[0], a[1], z, b[0], b[1], z); } else { pos.push(0, 0, z, b[0], b[1], z, a[0], a[1], z); } uv.push(1, 0, 0, 0, 0, 0); }
    for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; pos.push(a[0], a[1], t, a[0], a[1], -t, b[0], b[1], -t, a[0], a[1], t, b[0], b[1], -t, b[0], b[1], t); for (let k = 0; k < 6; k++) uv.push(0, 0); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const mats = shardGlass(), m = new THREE.InstancedMesh(g, mats.main, NS); reg(m, mats); m.userData.moves = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m);
    const S = Array.from({ length: NS }, () => ({ p: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion(), ax: new THREE.Vector3(), w: 0, sz: 0, life: 0, rest: 0 })), np = new THREE.Vector3(), nr = new THREE.Vector3(), ZP = new THREE.Vector3(0, 0, 1), M = new THREE.Matrix4(), dq = new THREE.Quaternion(), sc = new THREE.Vector3(), col = new THREE.Color(), A0 = new THREE.Vector3(), D0 = new THREE.Vector3(); let next = 0;
    const PAL = [0xff3b1f, 0xff8a1c, 0xffc634, 0xe9265f, 0xc02bd6, 0x3d6bff, 0x26c6d8, 0x4bd16a, 0xfff0c2];
    for (let i = 0; i < NS; i++) { m.setColorAt(i, col.set(PAL[i % PAL.length])); M.makeScale(0, 0, 0); m.setMatrixAt(i, M); }
    return { mesh: m, S, burst(at, dir, n, speed, spread, rnd, wide = 2.2) { A0.copy(at); D0.copy(dir);      // the callers hand in the shared scratch vectors: keep our own copies
        for (let i = 0; i < n; i++) { const s = S[next]; next = (next + 1) % NS; s.p.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(wide).add(A0); s.vel.set(rnd() - 0.5, rnd() - 0.2, rnd() - 0.5).multiplyScalar(spread).addScaledVector(D0, speed * (0.35 + 0.9 * rnd()));
          s.ax.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); s.w = 3 + 9 * rnd(); s.q.setFromAxisAngle(s.ax, rnd() * 6.28); s.sz = 0.12 + 0.3 * rnd() * rnd(); s.sx = 0.45 + 0.9 * rnd(); s.life = 1; s.g = 1; s.rest = 0; } },
      // a pane comes loose from the face of the rose and hangs in the light in front of it
      lift(c, R, z, rnd) { const s = S[next], a = rnd() * 6.283, r = R * (0.12 + 0.8 * Math.sqrt(rnd())); next = (next + 1) % NS; s.p.set(c.x + r * Math.cos(a), c.y + r * Math.sin(a), z); s.vel.set(Math.cos(a) * 0.25, 0.25 + 0.5 * rnd(), 0.5 + 0.9 * rnd());
        s.ax.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); s.w = 0.8 + 1.6 * rnd(); s.q.setFromAxisAngle(s.ax, rnd() * 6.28); s.sz = 0.2 + 0.26 * rnd(); s.sx = 0.5 + 0.8 * rnd(); s.life = 1; s.g = 0.06; s.rest = 0; },
      // the hanging panes are thrown clear, away from c
      blow(c, k) { for (const s of S) if (s.life > 0 && s.g < 1) { s.g = 1; v.subVectors(s.p, c); v.z = Math.abs(v.z) + 1.2; s.vel.addScaledVector(v.normalize(), k * (0.6 + 0.8 * Math.random())); s.w = 3 + 7 * Math.random(); } },
      // They fall, and they meet things: stone and glass (the solid map) turn them, and a slow one that lands on a ledge or a fallen
      // block lies there a few seconds and is gone; the animals (balls: [centre, radius]) knock them aside; the water takes the rest.
      update(dt, balls = []) { for (let i = 0; i < NS; i++) { const s = S[i]; if (s.life <= 0) continue;
          if (s.rest > 0) { s.rest -= dt; const k = Math.min(1, s.rest / 0.8); if (s.rest <= 0) { s.life = 0; M.makeScale(0, 0, 0); } else M.compose(s.p, s.q, sc.set(s.sz * s.sx * k, s.sz * k, s.sz * k)); m.setMatrixAt(i, M); continue; }
          s.vel.y -= 4.6 * s.g * dt; s.vel.multiplyScalar(1 - 0.7 * dt); np.copy(s.p).addScaledVector(s.vel, dt); s.q.premultiply(dq.setFromAxisAngle(s.ax, s.w * dt));
          if (solid.at(np.x, np.y, np.z) && !solid.at(s.p.x, s.p.y, s.p.z)) { const sp = s.vel.length();
            if (solid.normal(np.x, np.y, np.z, nr)) { const vn = s.vel.dot(nr); if (vn < 0) s.vel.addScaledVector(nr, -1.3 * vn); s.vel.multiplyScalar(0.62); s.w *= 0.6; s.ax.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
              if (nr.y > 0.6 && s.vel.length() < 1.1 && s.g >= 1) { s.rest = 3 + 3 * Math.random(); s.q.setFromUnitVectors(ZP, nr); } } else s.vel.multiplyScalar(-0.3);
            if (sp > 1.6 && i % 3 === 0 && dt > 0) on.chink?.(s.p.x, s.p.y, s.p.z); } else s.p.copy(np);
          for (const [c, r] of balls) { const d2 = s.p.distanceToSquared(c); if (d2 < r * r && d2 > 1e-6) { nr.subVectors(s.p, c).multiplyScalar(1 / Math.sqrt(d2)); s.p.copy(c).addScaledVector(nr, r); const vn = s.vel.dot(nr); if (vn < 0) s.vel.addScaledVector(nr, -1.4 * vn); s.w = 4 + 6 * Math.random(); } }
          if (s.p.y < 0.03) { water.drop(s.p.x, s.p.z, 0.1, 0.012); if (i % 5 === 0) on.plink?.(s.p.x, s.p.z); if (i % 2 === 0) drops.splash(s.p.x, s.p.z, 3, 1.1, 0.4); s.life = 0; M.makeScale(0, 0, 0); } else M.compose(s.p, s.q, sc.set(s.sz * s.sx, s.sz, s.sz)); m.setMatrixAt(i, M); } m.instanceMatrix.needsUpdate = true; } }; })();
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // ---- motes: glints of glass dust, each drawn as a small streak along the way it is going. A few always hang in the light of
  // the hall. Before the stag comes, the ones near the rose and many more are drawn across the face of the end wall in a whirl that
  // tightens and quickens into the middle of the rose; then they pour out with the stag and hang along its leap like the tail of a comet.
  const motes = (() => { const N = 1600, AMB = 300, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), seed = new Float32Array(N * 2), show = new Float32Array(N), life = new Float32Array(N), dur = new Float32Array(N), age = new Float32Array(N), mode = new Uint8Array(N), alive = new Uint8Array(N);
    const g = new THREE.InstancedBufferGeometry(), FACE = HALL.ZE, BAY = -17.4, stat = { stone: 0, drawn: 0 }; let next = 0, acc = 0, accA = 0;
    for (let i = 0; i < N; i++) { seed[i * 2] = Math.random(); seed[i * 2 + 1] = Math.random(); pos[i * 3 + 1] = -50; }
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
    const dyn = (arr, n) => new THREE.InstancedBufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPos', dyn(pos, 3)); g.setAttribute('aVel', dyn(vel, 3)); g.setAttribute('aLife', dyn(show, 1)); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 2));
    const mat = new THREE.ShaderMaterial({ uniforms: { uH: { value: 900 }, uAsp: { value: 1.6 }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 aPos, aVel; attribute vec2 aSeed; attribute float aLife; uniform float uH, uAsp, uT; varying vec3 vC; varying vec2 vQ; varying float vA, vL;
        void main() { mat4 pv = projectionMatrix * modelViewMatrix; vec4 a = pv * vec4(aPos, 1.0), b = pv * vec4(aPos - aVel * 0.06, 1.0); if (b.w < 0.05) b = a;
          if (a.w < 0.05 || aLife <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float tw = 0.6 + 0.4 * sin(uT * (5.0 + 9.0 * aSeed.x) + aSeed.y * 40.0), big = 0.8 + 0.3 * min(aLife, 1.6);
          float r = clamp((0.04 + 0.07 * aSeed.y) * big * abs(projectionMatrix[1][1]) / a.w, 2.6 / uH, 0.03);                                     // half its width, as a part of half the picture's height
          vec2 d = (b.xy / b.w - a.xy / a.w) * vec2(uAsp, 1.0); float L = length(d); vec2 dir = L > 1e-5 ? d / L : vec2(1.0, 0.0), nr = vec2(-dir.y, dir.x); L = min(L, r * 11.0);
          vec2 q = vec2(mix(-r, L + r, position.x), position.y * r); vQ = q / r; vL = L / r; vA = aLife * tw;
          vC = mix(vec3(1.0, 0.72, 0.34), mix(vec3(1.0, 0.42, 0.62), vec3(0.55, 0.8, 1.0), step(0.82, aSeed.x)), step(0.6, aSeed.x)) * 5.5;
          gl_Position = vec4((a.xy / a.w + (dir * q.x + nr * q.y) / vec2(uAsp, 1.0)) * a.w, a.z, a.w); }`,
      fragmentShader: `varying vec3 vC; varying vec2 vQ; varying float vA, vL; void main() { float dx = max(max(-vQ.x, vQ.x - vL), 0.0), d = length(vec2(dx, vQ.y)), a = smoothstep(1.0, 0.0, d); a = a * a * a * mix(1.0, 0.1, clamp(vQ.x / max(vL, 1e-3), 0.0, 1.0));
          a += 0.5 * exp(-60.0 * min(abs(vQ.x), abs(vQ.y))) * smoothstep(1.0, 0.2, length(vQ)); gl_FragColor = vec4(vC * a * vA, 1.0); }` });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; reg(m, { main: mat }); group.add(m);
    const put = (x, y, z, vx, vy, vz, d, md) => { const i = next, j = i * 3; next = (next + 1) % N; pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz; dur[i] = d; age[i] = 0; life[i] = 0; show[i] = 0; mode[i] = md; alive[i] = 1; return i; };
    const hang = (old) => { for (let k = 0; k < 4; k++) { const x = -5.6 + 10.4 * Math.random(), y = 0.4 + 9 * Math.random(), z = -21.6 + 19 * Math.random(); if (solid.at(x, y, z)) continue; const i = put(x, y, z, (Math.random() - 0.5) * 0.2, (Math.random() - 0.4) * 0.1, (Math.random() - 0.5) * 0.2, 7 + 9 * Math.random(), 2); if (old) age[i] = 3; return; } };
    for (let i = 0; i < AMB; i++) hang(true);
    return { mat, put, N, stat,
      // c: the middle of the rose, where the gathering ones are drawn to; rem: seconds until the stag comes through it (below 0: no gathering now)
      update(dt, c, rem = -1) { mat.uniforms.uT.value += dt; const gathering = rem > 0; let amb = 0;
        if (gathering && dt > 0) { acc += dt * 340 * Math.min(1, rem / 0.5); while (acc >= 1) { acc--; for (let k = 0; k < 6; k++) { const an = Math.random() * 6.283, rm = 2.4 + 4.4 * Math.min(1, rem / 1.6), r = 1.8 + (rm - 1.8) * Math.sqrt(Math.random()), x = c.x + Math.cos(an) * r, y = c.y + Math.sin(an) * r, z = FACE + 0.3 + 3.4 * Math.random() * Math.random();
              if (x < -6.6 || x > 5.2 || y < 0.3 || solid.at(x, y, z)) continue; put(x, y, z, 0, 0, 0, 9, 0); break; } } }
        for (let i = 0; i < N; i++) { if (!alive[i]) continue; const j = i * 3, x = pos[j], y = pos[j + 1], z = pos[j + 2]; let nx = x, ny = y, nz = z, dead = false; age[i] += dt;
          if (mode[i] === 2 && gathering && z < BAY) mode[i] = 0;                                                      // the dust already hanging before the rose goes in with the rest
          if (mode[i] === 0 && !gathering) { mode[i] = 1; dur[i] = 0.7; }
          if (mode[i] === 0) { const ox = x - c.x, oy = y - c.y, rho = Math.hypot(ox, oy), k = rem > dt ? Math.pow((rem - dt) / rem, 0.62) : 0, w = (2.8 / (1 + rho * rho / 2.2) + 0.1) * dt, ca = Math.cos(w), sa = Math.sin(w), r1 = rho * k;
            nx = c.x + (ox * ca - oy * sa) * k; ny = c.y + (ox * sa + oy * ca) * k; nz = z + (c.z + 0.35 + 1.25 * ss(1.4, 3.2, r1) - 0.3 * (1 - ss(0.3, 0.7, r1)) - z) * Math.min(1, dt * (3 + 4 / (rem + 0.2)));       // round and in across the face of the wall, then down the funnel into the glass
            life[i] = Math.min(1.3, life[i] + dt * 3); show[i] = life[i] * (0.22 + 0.78 * Math.min(1, r1 / 2.4)) * Math.min(1, r1 / 0.5); if (r1 < 0.3) { dead = true; stat.drawn++; } else if (r1 > 1 && solid.at(nx, ny, nz) && !solid.at(x, y, z)) { dead = true; stat.stone++; } }
          else if (mode[i] === 1) { dur[i] -= dt; vel[j + 1] -= 0.22 * dt; const dr = 1 - 1.3 * dt; vel[j] *= dr; vel[j + 1] *= dr; vel[j + 2] *= dr; nx += vel[j] * dt; ny += vel[j + 1] * dt; nz += vel[j + 2] * dt;
            life[i] = Math.min(1, life[i] + dt * 6); show[i] = Math.max(life[i], Math.min(show[i], 1.6)) * Math.min(1, dur[i] / 0.7); dead = dur[i] <= 0 || ny < 0.02 || (solid.at(nx, ny, nz) && !solid.at(x, y, z)); }
          else { amb++; dur[i] -= dt; nx += vel[j] * dt; ny += (vel[j + 1] + 0.03 * Math.sin(age[i] * 0.9 + seed[i * 2] * 30)) * dt; nz += vel[j + 2] * dt; show[i] = 0.34 * Math.min(1, age[i] / 2, dur[i] / 2); dead = dur[i] <= 0 || (solid.at(nx, ny, nz) && !solid.at(x, y, z)); }
          if (dead) { alive[i] = 0; show[i] = 0; ny = -50; } else if (mode[i] === 0 && dt > 0) { vel[j] = (nx - x) / dt; vel[j + 1] = (ny - y) / dt; vel[j + 2] = (nz - z) / dt; }
          pos[j] = nx; pos[j + 1] = ny; pos[j + 2] = nz; }
        if (amb < AMB && dt > 0) { accA += dt * 45; while (accA >= 1) { accA--; hang(false); } }
        for (const n of ['aPos', 'aVel', 'aLife']) g.attributes[n].needsUpdate = true; } }; })();

  // ---- stag (stag.js)
  const [stagBody, leapFile] = await Promise.all([body('models/stag.glb', STAG, 0.5, true), gl.loadAsync('models/stag-leap.glb')]); stag = makeStag({ b: stagBody, leapClip: leapFile.animations[0], hall, water, shards, motes, drops, on_, rnd, track, heading, steps, STAG }); list.push(stag);

  // ---- swallows: a flock strung out along one long loop high in the nave
  { const [g, panes] = await Promise.all([gl.loadAsync('models/swallow.glb'), panesOf('swallow')]), src = first(g), mats = glassBird(skin(src.material), phone ? halve(panes) : panes, { glow: 0.62 }), N = 7, geo = flat(src); geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2));
    const m = new THREE.InstancedMesh(geo, mats.main, N); reg(m, mats); m.userData.moves = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); onProgress(++nd / FILES);
    const c = new THREE.CatmullRomCurve3(FLOCK.map((p) => new THREE.Vector3(...p)), true, 'centripetal'); c.arcLengthDivisions = 1200; c.updateArcLengths();
    const len = c.getLength(), V = 3.5, SIZE = 1.3, off = [0, 1.1, 2.1, 3.2, 4.2, 5.4, 6.7], side = [0, 0.4, -0.35, 0.2, -0.45, 0.45, -0.15], lift = [0, 0.3, -0.25, 0.45, 0.1, -0.3, 0.3];
    const beat = Array.from({ length: N }, (_, i) => ({ ph: i * 2.4, e: i % 2, on: i % 2, left: 0.3 + 0.23 * i, rise: 0 })); geo.attributes.aPh.setUsage(THREE.DynamicDrawUsage);     // each bird beats in bursts and glides between them; harder when it climbs
    const F = new THREE.Vector3(), F2 = new THREE.Vector3(), U0 = new THREE.Vector3(), S0 = new THREE.Vector3(), Uw = new THREE.Vector3(), Rr = new THREE.Vector3(), P = new THREE.Vector3(), M = new THREE.Matrix4(); let tt = 1.45; const away = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3() })), HIT = new THREE.Vector3(), TO = new THREE.Vector3();
    const a = { mesh: m, curve: c, N, at(i, p) { m.getMatrixAt(i, M); return p.setFromMatrixPosition(M); }, update(dt) { tt += dt; for (let i = 0; i < N; i++) { const s = (((tt * V - off[i]) % len) + len) % len, u = s / len; c.getPointAt(u, P); c.getTangentAt(u, F); c.getTangentAt((u + 1.2 / len) % 1, F2);
          U0.copy(UP).addScaledVector(F, -F.y).normalize(); S0.crossVectors(F, U0); const kl = F2.sub(F).dot(S0) / 1.2, bank = Math.max(-0.9, Math.min(0.9, Math.atan(V * V * kl / 9.8) * 1.1)); Uw.copy(U0).multiplyScalar(Math.cos(bank)).addScaledVector(S0, Math.sin(bank));
          P.addScaledVector(S0, side[i] + 0.16 * Math.sin(tt * 0.53 + i * 1.7)).addScaledVector(U0, lift[i] + 0.12 * Math.sin(tt * 1.3 + i * 2) + 0.14 * Math.sin(tt * 0.61 + i * 2.9));
          { const A = away[i]; TO.set(0, 0, 0); if (stag.t < stag.TL + 0.9) { stag.arc(Math.min(stag.t + 0.8, stag.TL), HIT); HIT.y += 2.3; let d = P.distanceTo(HIT); const at = stag.root.position, d2 = Math.hypot(P.x - at.x, P.y - at.y - 2.3, P.z - at.z); d = Math.min(d, d2); const f = 1 - ss(3.4, 7.5, d); TO.set(0.55 * f * (i % 2 ? 1 : 0.4), (4.6 + 0.35 * (i % 3)) * f, 0); }     // the stag is coming through: up out of its way, then back to the round
            const k = TO.y > A.p.y ? 46 : 4, c = 2 * Math.sqrt(k); A.v.addScaledVector(v.subVectors(TO, A.p), k * dt).multiplyScalar(1 / (1 + c * dt)); A.p.addScaledVector(A.v, dt); P.add(A.p); F.addScaledVector(A.v, 0.5 / V).normalize(); Rr.crossVectors(Uw, F).normalize(); Uw.crossVectors(F, Rr).normalize(); } Rr.crossVectors(Uw, F); P.addScaledVector(F, -0.33 * SIZE);
          { const B = beat[i], climb = away[i].v.y > 0.6 || F.y > 0.16, dive = F.y < -0.2 && !climb; B.left -= dt; if (B.left < 0) { B.on = B.on ? 0 : 1; B.left = B.on ? 0.55 + 0.6 * Math.random() : 0.45 + 0.95 * Math.random(); } const want = climb ? 1 : dive ? 0 : B.on;
            B.e += (want - B.e) * (1 - Math.exp(-(want ? 11 : 6) * dt)); B.ph += dt * (15 + 8 * B.e + (climb ? 5 : 0) + (i * 37 % 4) * 0.6); B.rise += ((want ? 0.10 : -0.07) - B.rise) * (1 - Math.exp(-2.6 * dt)); P.y += B.rise - 0.035 * B.e * Math.sin(B.ph); geo.attributes.aPh.setXY(i, B.ph % 6.2831853, B.e); }
          M.makeBasis(Rr.multiplyScalar(SIZE), v.copy(F).multiplyScalar(SIZE), v2.copy(Uw).multiplyScalar(-SIZE)).setPosition(P); m.setMatrixAt(i, M); } m.instanceMatrix.needsUpdate = geo.attributes.aPh.needsUpdate = true; } }; list.push(a); var birds = a; }

  // what a falling splinter is knocked aside by: the chest, hips and head of each animal on the floor
  const BALLS = [[fox, 0.34], [hare, 0.22], [heron, 0.3]].map(([b, r]) => [[['chest', 1], ['hips', 1], ['head', 0.6]].map(([n, k]) => [b.bone(n), k]).filter((x) => x[0]), r]), balls = BALLS.flatMap(([b]) => b.map(() => [new THREE.Vector3(), 0]));
  // the first thing you see is the stag already in the air, so the glass it broke out of is already flying
  for (let i = 0; i < Math.round((stag.PRE + 2.15) * 60); i++) { stag.update(1 / 60); birds.update(1 / 60); shards.update(1 / 60); motes.update(1 / 60, stag.C, stag.rem); }
  // each animal lights what is round it (see animalLight in light.js)
  const lamp = (i, at, y, reach, r, g, bl, k) => { U.uAni.value[i].set(at.x, at.y + y, at.z, reach); U.uAniC.value[i].setRGB(r * k, g * k, bl * k); };
  const bird = new THREE.Vector3();
  // the light sits in the chest, so the patches it throws bob with the gait; turn = the way the body faces, slide = whose colours
  const mid = new THREE.Vector3(), chest = (b) => (b.bone('chest') || b.root).getWorldPosition(mid), slide = (i, turn, n, k) => U.uAniP.value[i].set(Math.cos(turn), Math.sin(turn), n, k);
  function lamps() { lamp(0, chest(fox), 0.05, 4.2, 1.0, 0.30, 0.05, 1.5); lamp(1, chest(hare), 0.05, 3.2, 1.0, 0.68, 0.24, 1.2); lamp(2, chest(heron), 0, 3.4, 0.10, 0.40, 1.0, 1.7);
    slide(0, fox.root.rotation.y, 0, 0.9); slide(1, hare.root.rotation.y, 1, 0.9); slide(2, heron.root.rotation.y, 2, 0.9); slide(3, stag.root.rotation.y, 3, 0.85); slide(4, stag.t * 0.25, 3, 0.55); slide(5, birds.at(3, bird).x * 0.4, 4, 0.7);
    lamp(3, stag.root.position, 2.0, 8.5, 1.0, 0.40, 0.10, stag.lit * (2.0 + 2.6 * stag.glow)); lamp(4, stag.C, 0, 10, 1.0, 0.62, 0.26, 2.4 * stag.glow * (1 - stag.lit)); lamp(5, birds.at(3, bird), 0, 3.2, 0.45, 0.6, 1.0, 0.7); }
  return { group, list, on, fox, hare, heron, stag, birds, shards, motes, drops, prints, update(dt, eye) { for (const a of list) a.update(dt, eye); lamps(); drops.update(dt); prints.update(dt); let n = 0; for (const [b, r] of BALLS) for (const [o, k] of b) { o.getWorldPosition(balls[n][0]); balls[n++][1] = r * k; } shards.update(dt, balls); motes.update(dt, stag.C, stag.rem); } };
}
