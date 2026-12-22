// The stag. It is made of the window: its panes are the rose's panes. They wake and lift off the face of the rose; the stag, still
// unmade, gathers itself behind the glass and drives off the rim; its panes fly after it and lock into place from the nose back,
// each seam of lead molten for a moment as it sets. Then it falls on one true arc, takes the landing in its legs, gallops down the
// hall and leaps at the end window, where the panes run ahead of it, nose first, and become that window's glass.
// The movement was made in Blender; PUSH, FLY, END, SPEED and STRIDE here are the numbers it was made with.
import * as THREE from 'three';
import { HALL } from './light.js';

const v = new THREE.Vector3(), v2 = new THREE.Vector3(), sat = (x) => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// The body cut along its lead: every triangle goes to the pane its middle lies on (the pane pictures hold one pair of chances per
// pane), points on a seam are doubled, and each point is told its pane's middle, which way the pane faces, and its chances
export function cutPanes(geo, image) {
  const c = document.createElement('canvas'), N = c.width = c.height = image.width, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(image, 0, 0); const px = x.getImageData(0, 0, N, N).data;
  const P = geo.attributes.position, UV = geo.attributes.uv, NR = geo.attributes.normal, I = geo.index.array, T = I.length / 3, out = new Uint32Array(I.length), from = [], seen = new Map(), up = []; const root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  for (let t = 0; t < T; t++) { const a = I[t * 3], b = I[t * 3 + 1], d = I[t * 3 + 2], u = (UV.getX(a) + UV.getX(b) + UV.getX(d)) / 3, w = (UV.getY(a) + UV.getY(b) + UV.getY(d)) / 3, q = (Math.min(N - 1, Math.max(0, Math.floor(w * N))) * N + Math.min(N - 1, Math.max(0, Math.floor(u * N)))) * 4, id = px[q] * 256 + px[q + 1];
    for (let k = 0; k < 3; k++) { const o = I[t * 3 + k], key = o * 65536 + id; let n = seen.get(key); if (n === undefined) { n = from.length; from.push(o); up.push(n); seen.set(key, n); } out[t * 3 + k] = n; }
    const r = root(out[t * 3]); up[root(out[t * 3 + 1])] = r; up[root(out[t * 3 + 2])] = r; }
  const n = from.length, sum = new Map(); let lo = 1e9, hi = -1e9;
  for (let i = 0; i < n; i++) { const r = root(i); let s = sum.get(r); if (!s) sum.set(r, s = [0, 0, 0, 0, 0, 0, 0, sum.size]); const o = from[i]; s[0] += P.getX(o); s[1] += P.getY(o); s[2] += P.getZ(o); s[3] += NR.getX(o); s[4] += NR.getY(o); s[5] += NR.getZ(o); s[6]++; lo = Math.min(lo, P.getX(o)); hi = Math.max(hi, P.getX(o)); }
  const aC = new Float32Array(n * 3), aN = new Float32Array(n * 3), aR = new Float32Array(n * 4), ch = (k, s) => { const w = Math.sin(k * 127.1 + s * 311.7) * 43758.5453; return w - Math.floor(w); };
  for (let i = 0; i < n; i++) { const s = sum.get(root(i)), l = Math.hypot(s[3], s[4], s[5]) || 1; for (let k = 0; k < 3; k++) { aC[i * 3 + k] = s[k] / s[6]; aN[i * 3 + k] = s[3 + k] / l; aR[i * 4 + k] = ch(s[7] + 1, k + 1); } aR[i * 4 + 3] = (hi - s[0] / s[6]) / (hi - lo); }
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) { const a = geo.attributes[k], S = a.itemSize, A = new a.array.constructor(n * S), get = a.isInterleavedBufferAttribute ? (o, j) => a.data.array[o * a.data.stride + a.offset + j] : (o, j) => a.array[o * S + j]; for (let i = 0; i < n; i++) for (let j = 0; j < S; j++) A[i * S + j] = get(from[i], j); g.setAttribute(k, new THREE.BufferAttribute(A, S, a.normalized)); }
  g.setAttribute('aC', new THREE.BufferAttribute(aC, 3)); g.setAttribute('aN', new THREE.BufferAttribute(aN, 3)); g.setAttribute('aR', new THREE.BufferAttribute(aR, 4)); g.setIndex(new THREE.BufferAttribute(out, 1)); g.userData.panes = sum.size; return g; }

const B0 = 0.10, B1 = -1.345, BL = 8, sink = (k) => (B0 + B1 * k) * Math.exp(-BL * k);   // the last of the fall, taken up by the legs
const PUSH = 0.65, FLY = 2.05, END = 0.46, SPEED = 2.485, CYCLE = 0.8, G = 5, TOUCH = PUSH + FLY;
export function makeStag({ b, leapClip, hall, water, shards, motes, drops, on_, rnd, track, heading, steps, STAG }) {
  const act = b.acts.gallop; act.play(); const T = act.getClip().duration, speed = SPEED * STAG, fall = steps(b, [['hindpaw.L', 0.0], ['hindpaw.R', 0.08], ['forepaw.L', 0.46], ['forepaw.R', 0.55]], 0.016, 0.13, 'stag');
  const leap = b.mixer.clipAction(leapClip); leap.play(); leap.paused = true; leap.setEffectiveWeight(0); const LEAP = TOUCH + CYCLE, LAST = leap.getClip().duration - 1e-3;
  const pose = (at, w, ph) => { leap.time = Math.min(at, LAST); leap.setEffectiveWeight(w); act.time = ph * T; act.paused = true; act.setEffectiveWeight(1 - w); b.mixer.update(0); };
  const M = b.mesh.userData.mats.main.uniforms, make = M.uMake.value, home = M.uHome.value, CLIP = hall.wall.position.z + 0.005 * HALL.ROSE + 0.35, C = new THREE.Vector3(HALL.ROSE_X, HALL.ROSE_Y - 0.35, CLIP + 0.1), PRE = 2.4;
  // off the lower rim of the rose, and down to the foot of the left wall: straight over the ground, level speed all the way
  const P0 = new THREE.Vector3(HALL.ROSE_X, HALL.ROSE_Y - HALL.ROSE_R + 0.05, CLIP + 1.9), P1 = new THREE.Vector3(-4.1, 0, 0); P1.z = P0.z + Math.sqrt((speed * FLY) ** 2 - (P1.x - P0.x) ** 2);
  const V0 = new THREE.Vector3((P1.x - P0.x) / FLY, G * FLY / 2 - (P0.y - B0 * STAG) / FLY, (P1.z - P0.z) / FLY);
  const arc = (t, p) => t < PUSH ? p.copy(P0).addScaledVector(V0, t * t / (2 * PUSH) - PUSH / 2) : (p.copy(P0).addScaledVector(V0, t - PUSH), p.y -= G * (t - PUSH) ** 2 / 2, p);
  // the run, and the leap at the end window: it leaves the ground as its hind feet finish their drive (phase 0.28 of the stride)
  const run = track([[P1.x, P1.z], [P1.x + V0.x * 0.17, P1.z + V0.z * 0.17], [-4.36, -1.5], [-4.0, 0.5], [-3.35, 3.2], [-2.6, 5.6], [-1.6, 8.0]], false), RUN = speed * CYCLE * (1.28 - END + 1), TR = RUN / speed, Q0 = run.at(RUN, new THREE.Vector3()), OUT = HALL.Z0 + 0.12, Q1 = new THREE.Vector3(HALL.ROSE_X, 2.35, OUT), TX = 1.7, W0 = Q0.distanceTo(v.copy(Q1).setY(0)) / speed, VY = Q1.y / W0 + G * W0 / 2;
  const PERIOD = 21, TL = TOUCH, tan = new THREE.Vector3(), vel = new THREE.Vector3(), prev = new THREE.Vector3(), disc = hall.disc.userData.mats.main.uniforms, g0 = disc.uGain.value, h0 = disc.uHot.value;
  let t = PERIOD - PRE, last = t, ph = END, acc = [0, 0, 0, 0], glow = 0, heard = false, rem = -1, lit = 0, yaw = 0, skew = 0;
  const a = { ...b, P0, P1, Q1, C, run, PRE, TA: PUSH, TL, TR, TX, PERIOD, arc, get t() { return t; }, set t(x) { t = x; }, get on() { return b.mesh.userData.on !== false; }, get glow() { return glow; }, get rem() { return rem; }, get lit() { return lit; }, get busy() { return t < TL + TR + TX || t > PERIOD - PRE - 0.3; },
    // call it out of the rose: the gathering starts in `wait` seconds. Only while it is away, unless forced (the tour does, in the dark between two shots)
    call(wait = 0, force = false) { if (!force && a.busy) return false; t = PERIOD - PRE - Math.max(wait, 1e-3); last = t; heard = false; b.mesh.userData.on = false; return true; },
    update(dt) { t = (t + dt) % PERIOD; const R = b.root; let on = true; prev.copy(R.position); rem = -1; const face = (d) => { const to = heading(d), was = yaw; yaw = to; R.rotation.y = to; return Math.atan2(Math.sin(to - was), Math.cos(to - was)); };
      if (t >= PERIOD - PRE) {                                                        // the rose gathers: its panes wake and lift off its face
        const pre = (t - (PERIOD - PRE)) / PRE; glow = pre * pre; lit = 0; disc.uGain.value = g0 * (1 + 1.3 * glow); disc.uHot.value = h0; if (!heard && dt > 0) { heard = true; on_.gather?.(C.x, C.y, C.z, PRE * (1 - pre)); }
        rem = PRE * (1 - pre) + 0.3; arc(0, R.position); face(V0); R.rotation.x = 0; pose(0, 1, END); make.set(t - PERIOD, 1, CLIP, ss(0.1, 1, pre)); home.set(C.x, HALL.ROSE_Y, HALL.ROSE_R * 0.86, HALL.ROSE_R * 0.86); M.uClip.value.set(CLIP, 1, 0);
        acc[1] += dt * 9 * pre; while (acc[1] >= 1) { acc[1]--; shards.lift(C, HALL.ROSE_R * 0.86, CLIP - 0.2, rnd); }
      } else if (t < TOUCH) {                                                         // off the rim, and down
        if (last > t) { shards.blow(C, 3.4); on_.shatter?.(C.x, C.y, C.z, true); acc[2] = acc[3] = 0; }
        if (t < 0.3) rem = 0.3 - t; arc(t, R.position); face(V0); R.rotation.x = 0; pose(t, 1, END); make.set(t, 1, CLIP, 1); M.uClip.value.set(t < 1.7 ? CLIP : -1e4, 1, 0); lit = ss(0.1, 1.0, t); glow = Math.exp(-1.5 * t) + 0.3 * Math.exp(-7 * t);
        // the window gives its light to the stag: a flare, then it stands dim behind it, so its shape reads
        const spent = ss(0.1, 0.5, t) * (1 - ss(1.6, 3.0, t)); disc.uGain.value = g0 * (1 + 1.3 * Math.exp(-3.2 * t) + 0.5 * Math.exp(-7 * t)) * (1 - 0.68 * spent); disc.uHot.value = h0 * (1 - 0.92 * spent);
        // splinters come away with the panes, and dust pours after them along its way
        if (t < 1.3) { acc[2] += dt * 46 * (1 - t / 1.3); while (acc[2] >= 1) { acc[2]--; const an = rnd() * 6.283, r = 0.6 + 2.2 * rnd(); shards.burst(v.set(C.x + Math.cos(an) * r, C.y + Math.sin(an) * r, CLIP + 0.35), v2.set(0, 0.1, 1), 1, 5.0, 1.6, rnd, 0.3); } }
        if (dt > 0 && t > 0.2) { vel.subVectors(R.position, prev).divideScalar(dt); tan.copy(V0).setY(0).normalize(); acc[0] += dt * 210 * Math.pow(1 - t / TOUCH, 0.8); while (acc[0] >= 1) { acc[0]--; const back = 1.0 + rnd() * 1.8;
            motes.put(R.position.x - tan.x * back + (rnd() - 0.5) * 0.9, R.position.y + 0.6 + rnd() * 1.6, Math.max(CLIP + 0.3, R.position.z - tan.z * back + (rnd() - 0.5) * 0.9), vel.x * 0.3 + (rnd() - 0.5) * 0.7, vel.y * 0.3 + (rnd() - 0.3) * 0.7, vel.z * 0.3 + (rnd() - 0.5) * 0.7, 1.0 + 1.7 * rnd(), 1); } }
      } else if (t < TOUCH + TR) {                                                    // the landing, taken in the legs through one whole stride, and the gallop
        const u = t - TOUCH; heard = false; lit = 1; glow = 0; run.at(u * speed, R.position); R.position.y = STAG * sink(u); run.dir(u * speed, tan); if (last < TOUCH) skew = Math.atan2(Math.sin(yaw - heading(tan)), Math.cos(yaw - heading(tan))); const turn = face(tan); R.rotation.y = yaw + skew * (1 - ss(0, 0.45, u));
        if (last < TOUCH) { const x = P1.x + tan.x * 0.33 * STAG, z = P1.z + tan.z * 0.33 * STAG; drops.splash(x, z, 150, 3.6, 2.2, tan.x * 1.6, tan.z * 1.6); water.drop(x, z, 0.65, 0.028); for (let i = 0; i < 46; i++) motes.put(x + (rnd() - 0.5) * 1.6, 0.1 + rnd() * 0.5, z + (rnd() - 0.5) * 1.6, (rnd() - 0.5) * 2.4, 0.8 + 2.0 * rnd(), (rnd() - 0.5) * 2.4 + 1, 1 + 1.4 * rnd(), 1); }
        if (dt > 0) R.rotation.x += (-Math.max(-0.22, Math.min(0.22, Math.atan(speed * turn / dt / 9.8) * 0.55)) - R.rotation.x) * (1 - Math.exp(-7 * dt));   // it leans into the turn
        const was = last < TOUCH ? END - 1e-3 : ph; ph = (END + u / CYCLE) % 1; if (t < LEAP) pose(t, 1, ph); else pose(0, 0, ph); if (dt > 0) fall(was, ph, tan); disc.uGain.value = g0; disc.uHot.value = h0 * ss(2.0, 3.6, t); make.set(t, 1, CLIP, t < 4.4 ? 1 : 0); M.uClip.value.set(-1e4, 1, 0);
      } else if (t < TOUCH + TR + TX) {                                               // at the end window
        const u = t - TOUCH - TR, k = u / W0, w = Math.min(u, W0 + 0.25); R.position.set(Q0.x + (Q1.x - Q0.x) * w / W0, Math.max(0, VY * w - G * w * w / 2), Q0.z + (Q1.z - Q0.z) * w / W0); tan.subVectors(Q1, Q0).setY(0).normalize(); if (last < TOUCH + TR) acc[3] = Math.atan2(Math.sin(heading(tan) - yaw), Math.cos(heading(tan) - yaw)); yaw = heading(tan) - acc[3] * (1 - ss(0, 0.6, k)); R.rotation.y = yaw; R.rotation.x *= Math.exp(-6 * dt);
        pose(PUSH - 0.03 + u, ss(0, 0.14, u), (0.28 + u / CYCLE) % 1); lit = 1 - ss(0.35, 1.0, u); make.set(u, -1, OUT, 1 - 0.999 * ss(0.85, 1.5, u)); home.set(Q1.x, 4.1, 0.92, 2.2); M.uClip.value.set(OUT, -1, 0);
        if (u > 0.4 && !heard) { heard = true; on_.shatter?.(Q1.x, 4.2, OUT, false); }
        if (u > 0.3 && u < 1.0) { acc[2] += dt * 26; while (acc[2] >= 1) { acc[2]--; const an = rnd() * 6.283; shards.burst(v.set(Q1.x + Math.cos(an) * 0.9, 4.0 + Math.sin(an) * 1.6, OUT - 0.4), v2.set(0, 0.2, -0.8), 1, 2.6, 1.4, rnd, 0.3); }
          acc[0] += dt * 150; while (acc[0] >= 1) { acc[0]--; motes.put(Q1.x + (rnd() - 0.5) * 2, 2.4 + rnd() * 3.6, OUT - 0.3 - rnd() * 0.5, (rnd() - 0.5) * 1.6, (rnd() - 0.3) * 1.4, -0.6 - 1.6 * rnd(), 0.9 + 1.3 * rnd(), 1); } }
      } else { on = false; heard = false; lit = 0; make.set(0, 1, CLIP, 0); M.uClip.value.set(-1e4, 1, 0); }
      b.mesh.userData.on = on; last = t; } }; return a; }
