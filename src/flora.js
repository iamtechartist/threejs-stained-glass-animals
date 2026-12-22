// What has grown back over the ruin: flowers, ferns, grass on low mossy stones at the water's edge, and ivy down the piers.
// All real shapes (no cards), a few built once and repeated, stirring in a light wind. Kept to the edges and the near corners,
// off every animal's ground (see animals.js) and clear of the cameras.
import * as THREE from 'three';
import { U, LIGHT, HALL } from './light.js';
import { reg } from './mats.js';
import { rng } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (r, g, b) => [r, g, b];
// a shape being built: triangles with their own colour, and how freely each point sways
function bag() { const pos = [], col = [], sway = []; const tri = (a, b, c, ca, cb = ca, cc = ca, s = [a.y, b.y, c.y]) => { pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); col.push(...ca, ...cb, ...cc); sway.push(...s); };
  return { tri, quad(a, b, c, d, ca, cb = ca, s) { tri(a, b, c, ca, ca, cb, s && [s[0], s[1], s[2]]); tri(a, c, d, ca, cb, cb, s && [s[0], s[2], s[3]]); },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1)); g.computeVertexNormals(); return g; } }; }
// a leaf or petal from `at` along `out`, bowed upward: two halves folded a little along its rib
function blade(B, at, out, up, len, wide, c0, c1, curl = 0.25, lite = false) { const d = out.clone().normalize(), side = V(0, 0, 0).crossVectors(d, up).normalize(), lift = V(0, 0, 0).crossVectors(side, d).normalize();
  const p = (t, w) => at.clone().addScaledVector(d, len * t).addScaledVector(side, wide * w).addScaledVector(lift, len * curl * Math.sin(t * 2.6) + Math.abs(w) * wide * 0.45);
  const a = p(0, 0), m = p(0.45, 0), tip = p(1, 0), l = p(0.42, -1), r = p(0.42, 1), l2 = p(0.75, -0.62), r2 = p(0.75, 0.62);
  if (lite) { const lw = p(0.66, -0.9), rw = p(0.66, 0.9); B.tri(a, lw, tip, c0, c1, c1); B.tri(a, tip, rw, c0, c1, c1); return; }
  B.tri(a, l, m, c0, c1, c0); B.tri(a, m, r, c0, c0, c1); B.tri(m, l, l2, c0, c1, c1); B.tri(m, r2, r, c0, c1, c1); B.tri(m, l2, tip, c0, c1, c1); B.tri(m, tip, r2, c0, c1, c1); }
function stem(B, a, b, r, c, lite = false) { if (lite) { const o = V(r, 0, 0); B.quad(a.clone().sub(o), a.clone().add(o), b.clone().add(o), b.clone().sub(o), c); return; } for (let i = 0; i < 3; i++) { const u = i * 2.094, v = (i + 1) * 2.094, o = (t) => V(Math.cos(t) * r, 0, Math.sin(t) * r); B.quad(a.clone().add(o(u)), a.clone().add(o(v)), b.clone().add(o(v).multiplyScalar(0.6)), b.clone().add(o(u).multiplyScalar(0.6)), c); } }

const LEAF = C(0.030, 0.095, 0.018), LEAF2 = C(0.11, 0.24, 0.030);
// lite: the same plant in a third of the triangles, for the far beds and the water's picture
function flowers(R, petal, petal2, daisy, lite = false) { const B = bag();
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + R(), r = 0.04 + 0.16 * R(); blade(B, V(Math.cos(a) * r * 0.5, 0, Math.sin(a) * r * 0.5), V(Math.cos(a), 0.55 + 0.6 * R(), Math.sin(a)), V(0, 1, 0), 0.12 + 0.13 * R(), 0.028 + 0.02 * R(), LEAF, LEAF2, 0.2, lite); }
  const n = 8 + Math.floor(R() * 4); for (let i = 0; i < n; i++) { const a = R() * 6.283, r = 0.03 + 0.17 * Math.sqrt(R()), top = V(Math.cos(a) * r, 0.13 + 0.22 * R(), Math.sin(a) * r), face = V(Math.cos(a) * 0.5 + (R() - 0.5) * 0.4, 1, Math.sin(a) * 0.5 + (R() - 0.5) * 0.4).normalize();
    stem(B, V(top.x * 0.3, 0, top.z * 0.3), top, 0.006, LEAF2, lite);
    const u = V(1, 0, 0).cross(face).normalize(), w = V(0, 0, 0).crossVectors(face, u), np = daisy ? 9 : 5, size = (daisy ? 0.042 : 0.047) * (0.75 + 0.5 * R());
    for (let k = 0; k < np; k++) { const t = k / np * 6.283 + i, d = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); blade(B, top.clone().addScaledVector(d, size * 0.12), d.addScaledVector(face, 0.22), face, size, size * (daisy ? 0.2 : 0.46), petal, petal2, 0.12, lite); }
    for (let k = 0, nk = lite ? 3 : 5; k < nk; k++) { const t = k * 6.2832 / nk, t2 = t + 6.2832 / nk, ring = (x) => top.clone().addScaledVector(u, Math.cos(x) * size * 0.24).addScaledVector(w, Math.sin(x) * size * 0.24); B.tri(top.clone().addScaledVector(face, size * 0.26), ring(t), ring(t2), C(1.0, 0.62, 0.05), C(0.85, 0.34, 0.02), C(0.85, 0.34, 0.02)); } }
  return B.done(); }
function fern(R, lite = false) { const B = bag(); const n = 8;
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * 0.5, reach = 0.34 + 0.2 * R(), rise = 0.24 + 0.2 * R(), dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x);
    const at = (t) => dir.clone().multiplyScalar(reach * t).add(V(0, rise * Math.sin(t * 2.2) * 1.1, 0));
    for (let k = 1; k <= 9; k++) { const t = k / 10, p = at(t), q = at(t + 0.1), len = 0.10 * Math.sin(t * 2.7) + 0.02; for (const s of [-1, 1]) blade(B, p, side.clone().multiplyScalar(s).addScaledVector(dir, 0.55), V(0, 1, 0), len, len * 0.2, LEAF, LEAF2, -0.1, lite);
      stem(B, p, q, 0.005, LEAF, lite); } }
  return B.done(); }
function grass(R) { const B = bag(); for (let i = 0; i < 16; i++) { const a = R() * 6.283, r = R() * 0.1, h = 0.14 + 0.24 * R(), base = V(Math.cos(a) * r, 0, Math.sin(a) * r), lean = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(h * (0.3 + 0.5 * R())), w = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.009);
    const mid = base.clone().add(V(lean.x * 0.35, h * 0.72, lean.z * 0.35)), tip = base.clone().add(V(lean.x, h, lean.z));
    B.quad(base.clone().sub(w), base.clone().add(w), mid.clone().addScaledVector(w, 0.7), mid.clone().addScaledVector(w, -0.7), LEAF, LEAF2); B.tri(mid.clone().addScaledVector(w, -0.7), mid.clone().addScaledVector(w, 0.7), tip, LEAF2, LEAF2, C(0.25, 0.3, 0.05)); }
  return B.done(); }
// a low stone, mossed on top, for things to grow on where the floor is under water
const hh = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), e = (t) => t * t * (3 - 2 * t), fx = e(x - i), fy = e(y - j), fz = e(z - k), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hh(i, j, k), hh(i + 1, j, k), fx), l(hh(i, j + 1, k), hh(i + 1, j + 1, k), fx), fy), l(l(hh(i, j, k + 1), hh(i + 1, j, k + 1), fx), l(hh(i, j + 1, k + 1), hh(i + 1, j + 1, k + 1), fx), fy), fz); }
function mound(R) { const g = new THREE.IcosahedronGeometry(1, 9), P = g.attributes.position, col = [], v = V(0, 0, 0);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i);
    const r = 0.55 + 0.75 * noise(v.x * 1.7 + 3, v.y * 1.7, v.z * 1.7) + 0.34 * noise(v.x * 4.3, v.y * 4.3 + 7, v.z * 4.3) + 0.13 * noise(v.x * 11, v.y * 11, v.z * 11 + 5); v.multiplyScalar(r); v.y *= v.y > 0 ? 0.36 : 0.14; P.setXYZ(i, v.x, v.y, v.z);
    const moss = Math.min(1, Math.max(0, v.y * 7 - 0.45 + 2.2 * (noise(v.x * 5, v.y * 5, v.z * 5) - 0.5))), tone = noise(v.x * 9 + 11, v.y * 9, v.z * 9);
    col.push(0.085 + (0.03 + 0.07 * tone - 0.085) * moss, 0.068 + (0.09 + 0.11 * tone - 0.068) * moss, 0.052 + (0.015 - 0.052) * moss); }
  g.computeVertexNormals(); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(new Float32Array(P.count), 1)); return g; }
// the moss itself: a cushion of tiny leaves
function moss(R) { const B = bag(); for (let i = 0; i < 16; i++) { const a = R() * 6.283, r = 0.06 * Math.sqrt(R()), at = V(Math.cos(a) * r, 0, Math.sin(a) * r), d = V(Math.cos(a + R()), 0.5 + 1.2 * R(), Math.sin(a + R())).normalize(), len = 0.025 + 0.03 * R(), side = V(-d.z, 0, d.x).normalize().multiplyScalar(0.009);
    B.tri(at.clone().sub(side), at.clone().add(side), at.clone().addScaledVector(d, len), C(0.030, 0.085, 0.012), C(0.030, 0.085, 0.012), C(0.16, 0.30, 0.035), [0, 0, 0]); }
  return B.done(); }
function ivyLeaf() { const B = bag(), c0 = C(0.022, 0.070, 0.016), c1 = C(0.085, 0.19, 0.028), O = V(0, 0, 0), p = (x, y, z = 0) => V(x, y, z), rim = [p(0, 0.34, 0.1), p(0.42, 0.5), p(0.62, 0.06, 0.05), p(0.34, -0.14), p(0, -0.66, 0.12), p(-0.34, -0.14), p(-0.62, 0.06, 0.05), p(-0.42, 0.5)];
  for (let i = 0; i < rim.length; i++) B.tri(O, rim[(i + 1) % rim.length], rim[i], c0, c1, c1, [0.6, 0.9, 0.9]); return B.done(); }

const VERT = /* glsl */`attribute vec3 aCol; attribute float aSway; uniform float uT; varying vec3 vW, vN, vC;
  void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); float ph = w.x * 2.3 + w.z * 3.1;
    w.xyz += vec3(sin(uT * 1.5 + ph) + 0.4 * sin(uT * 3.7 + ph * 1.7), 0.0, cos(uT * 1.2 + ph * 1.3)) * 0.022 * clamp(aSway, 0.0, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vC = aCol * instanceColor; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = /* glsl */`varying vec3 vW, vN, vC; ${LIGHT}
  uniform float uRough;
  void main() { vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
    float grain = ripple2(vW.xz * 11.0 + vW.y * 9.0), fine = ripple2(vW.zx * 34.0 - vW.y * 27.0);       // moss and leaf are never one flat colour
    N = normalize(N + (vec3(ripple2(vW.zy * 14.0), ripple2(vW.xz * 14.0 + 5.0), ripple2(vW.yx * 14.0 + 9.0)) - 0.5) * 0.9);
    vec3 p = vW + N * 0.12; p.y = max(p.y, 0.3);
    vec3 S = sunShell(p, sunSoft(p)) * sunIn(p), W = lanAt(p, lanSoft(p)); float thru = pow(max(dot(-V, uSunD), 0.0), 3.0);
    vec3 L = S * (max(dot(N, uSunD), 0.0) + 0.22 * max(dot(-N, uSunD), 0.0) + 0.35 * thru) + W * (max(dot(N, uLanD), 0.0) + 0.2) + ambient(N) * 2.1 + animalLight(p, N);
    L /= 1.0 + 0.16 * dot(L, vec3(0.333)); vec3 c = mix(vC * (0.6 + 0.5 * grain + 0.3 * fine), vC * (0.12 + 1.5 * grain * grain + 0.9 * fine * fine), uRough);
    gl_FragColor = vec4(c * L * (0.55 + 0.45 * smoothstep(0.0, 0.22, vW.y)), 1.0); }`;

export function makeFlora({ scene, solid }) {
  const R = rng(91), group = new THREE.Group(); scene.add(group);
  const black = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  const leafy = (rough) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uRough: { value: rough } }, side: THREE.DoubleSide }), mat = leafy(0), stony = leafy(1);
  const kinds = { pink: (r, l) => flowers(r, C(0.62, 0.025, 0.24), C(0.92, 0.22, 0.45), false, l), violet: (r, l) => flowers(r, C(0.17, 0.030, 0.55), C(0.45, 0.18, 0.85), false, l), white: (r, l) => flowers(r, C(0.72, 0.68, 0.58), C(0.95, 0.92, 0.85), true, l), fern: (r, l) => fern(r, l) };
  const shapes = { grass: grass(R), mound: mound(R), moss: moss(R), ivy: ivyLeaf() }, light = {};
  Object.entries(kinds).forEach(([k, make], i) => { shapes[k] = make(rng(300 + i), false); light[k] = make(rng(300 + i), true); shapes[k + 'Far'] = light[k]; });
  const put = Object.fromEntries(Object.keys(shapes).map((k) => [k, []]));
  const E = new THREE.Euler(), Q = new THREE.Quaternion(), add = (k, x, y, z, s, turn = R() * 6.283, tilt = 0, tint = 1) => put[k in kinds && (z < -9 || z > 4) ? k + 'Far' : k].push({ m: new THREE.Matrix4().compose(V(x, y, z), Q.setFromEuler(E.set(tilt, turn, 0, 'YXZ')), V(s, s, s)), tint: tint * (0.85 + 0.3 * R()) });
  const pick = () => { const u = R(); return u < 0.34 ? 'pink' : u < 0.6 ? 'violet' : u < 0.72 ? 'white' : u < 0.86 ? 'fern' : 'grass'; };
  // a bed: a mossy stone (r across) with things growing on and round it
  const top = []; { const P = shapes.mound.attributes.position; for (let i = 0; i < P.count; i += 3) if (P.getY(i) > 0.06) top.push(V(P.getX(i), P.getY(i), P.getZ(i))); }
  const bed = (x, z, r, n, big = 1, low = false) => { const turn = R() * 6.283, c = Math.cos(turn), sn = Math.sin(turn); add('mound', x, 0.0, z, r, turn);
    for (let i = 0, k = Math.round(150 * r * r + 14); i < k; i++) { const p = top[Math.floor(R() * top.length)]; add('moss', x + (p.x * c + p.z * sn) * r, p.y * r - 0.006, z + (p.z * c - p.x * sn) * r, 0.7 + 0.8 * R()); }
    for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * r * 0.82, k = low ? (R() < 0.55 ? 'violet' : 'pink') : pick(), y = r * 0.30 * (1 - (d / r) * (d / r)); add(k, x + Math.cos(a) * d, Math.max(0, y - 0.02), z + Math.sin(a) * d, big * (k === 'fern' ? 0.75 + 0.35 * R() : 0.8 + 0.5 * R())); } };
  // the near corners of the first view, as the picture has them
  bed(-0.55, -2.85, 0.6, 16, 0.95); bed(-0.05, -2.2, 0.34, 6, 0.75); bed(-1.2, -2.2, 0.4, 9, 0.85); bed(2.85, -4.6, 0.9, 22, 1.0); bed(2.55, -3.55, 0.42, 9, 0.8); bed(3.6, -3.9, 0.6, 12, 0.95); bed(1.95, -5.15, 0.3, 5, 0.7);
  // along the foot of the walls
  // where the stag runs past (z -8 to 5) they are small, low and hard against the wall
  for (let z = -20.5; z < 11; z += 1.15 + R() * 0.9) { const by = z > -8 && z < 5; bed(by ? -6.15 : -5.95 + R() * 0.25, z, by ? 0.28 + R() * 0.08 : 0.42 + R() * 0.22, 5 + Math.floor(R() * 6), by ? 0.8 : 1.05, by); }
  for (let z = -20; z < 10.5; z += 1.7 + R() * 1.6) bed(4.8 + R() * 0.55, z, 0.4 + R() * 0.35, 4 + Math.floor(R() * 7), 1.0);
  for (const x of [-5.0, -4.0, 2.7, 3.7, 4.6]) bed(x, -21.15 + R() * 0.3, 0.45 + R() * 0.2, 7, 1.1);
  for (const x of [-5.3, -4.1, 2.5, 3.9]) bed(x, 11.2, 0.45 + R() * 0.2, 6, 1.0);
  // ivy down the piers of the left wall and beside the rose, lying on the stone itself
  const vine = (start, dir, len, spread) => { const at = start.clone(), hit = V(0, 0, 0); let sideways = 0;
    for (let d = 0; d < len; d += 0.075) { at.y = start.y - d; sideways += (R() - 0.5) * 0.09; sideways *= 0.96;
      const q = V(at.x, at.y, at.z); if (dir.x) q.z += sideways; else q.x += sideways;
      let found = false; for (let k = 0; k < 40; k++) { hit.copy(q).addScaledVector(dir, k * 0.07); if (solid.at(hit.x, hit.y, hit.z)) { found = true; break; } } if (!found) continue;
      const n = 1 + Math.floor(R() * 2.4 * (1 - d / len * 0.6)); for (let i = 0; i < n; i++) { const off = V(dir.x ? 0 : (R() - 0.5) * spread, (R() - 0.5) * 0.12, dir.x ? (R() - 0.5) * spread : 0), pos = hit.clone().addScaledVector(dir, -0.06 - R() * 0.07).add(off);
        add('ivy', pos.x, pos.y, pos.z, (0.08 + 0.09 * R()) * (1 - 0.35 * d / len), dir.x ? Math.PI / 2 + (R() - 0.5) * 1.1 : (R() - 0.5) * 1.1, (R() - 0.5) * 0.8, 1); } } };
  const W = 0.47 * HALL.BAY, west = V(-1, 0, 0);
  for (let i = 0; i <= 6; i++) { const z = HALL.ZE + W * i + (i === 0 ? 0.5 : 0); for (let k = 0; k < 3; k++) vine(V(-4.6, 10.8 - R() * 2.4, z + (R() - 0.5) * 0.55), west, 2.0 + R() * (k === 0 ? 6.5 : 3.0), 0.3); }
  for (const x of [-5.4, -4.6, 3.6, 4.3]) vine(V(x, 10.5 - R() * 2, -19.5), V(0, 0, -1), 2.5 + R() * 4, 0.3);
  const meshes = {};
  for (const [k, list] of Object.entries(put)) { if (!list.length) continue; const skin = k === 'mound' ? stony : mat, m = new THREE.InstancedMesh(shapes[k], skin, list.length), col = new THREE.Color(); list.forEach((it, i) => { m.setMatrixAt(i, it.m); m.setColorAt(i, col.setScalar(it.tint)); });
    m.computeBoundingSphere(); if (light[k]) m.userData.geo = { main: m.geometry, mirror: light[k] };     /* the water shows the light one */
    reg(m, k.startsWith('mound') || k.startsWith('fern') ? { main: skin, inside: black } : k === 'moss' || k === 'grass' ? { main: skin, mirror: null } : { main: skin }); group.add(m); meshes[k] = m; }
  return { group, meshes, put };
}
