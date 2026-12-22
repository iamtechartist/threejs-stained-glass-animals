// What lies beyond the walls: the hall stands on a rock shelf in a shallow sea. Near it, more of the ruin still stands in the
// water (two bays of an outer wall, an arch of its arcade, fallen stone); far off, sea stacks stand against the evening sky.
// The stacks are built here, as real rock: columns of beds of unequal hardness (ledges and overhangs), cut into buttresses by
// joints, with broken tops, lesser pinnacles round their feet, a notch cut by the waves and turf where it can hold.
import * as THREE from 'three';

// repeatable noise in space
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); };
const fbm = (x, y, z) => 0.5 * n3(x, y, z) + 0.25 * n3(x * 2.1 + 7, y * 2.1, z * 2.1) + 0.125 * n3(x * 4.3, y * 4.3 + 3, z * 4.3) + 0.0625 * n3(x * 8.7, y * 8.7, z * 8.7 + 5);

// one column of rock: R its girth, H its height (m); wide = how much longer than broad (a headland is a long one). Its top is
// broken into turrets and notches, its sides cut by joints into buttresses, its beds stand in and out in steps. In its uv: which bed
// a point lies in (whole number = bed, fraction = how far up it), and how deep in a cleft.
function column(R, H, seed, wide, lean, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3(), s = seed * 17.3, turn = h3(seed, 3, 4) * 6.28, ca = Math.cos(turn), sa = Math.sin(turn), FOOT = -2;
  const clefts = Array.from({ length: 5 + Math.floor(h3(seed, 6, 1) * 5) }, (_, k) => [h3(seed, k, 11) * 6.283, 0.05 + 0.13 * h3(seed, k, 12), 0.3 + 0.55 * h3(seed, k, 13)]);     // bearing, width, depth
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const up = v.y * 0.5 + 0.5, az = Math.atan2(v.z, v.x), hr = Math.hypot(v.x, v.z) || 1e-6, dx = v.x / hr, dz = v.z / hr;
    const lobe = 0.45 + 1.0 * fbm(dx * 1.1 + s, 0.3 * seed, dz * 1.1 + s);                                // its plan: no circle
    let cleft = 0; for (const [a0, w, d] of clefts) { let da = Math.abs(az - a0); if (da > Math.PI) da = 6.283 - da; cleft = Math.max(cleft, d * Math.max(0, 1 - da / (w * 2.2))); }      // sharp-sided joints
    // the skyline: high where the rock held, notched where a joint runs up through it
    const along = wide > 2 ? fbm(v.x * 2.6 + s, 0, v.z * 0.9) : fbm(v.x * 2.2 + s, 5, v.z * 2.2), crest = Math.min(1, Math.max(0.25, (along - 0.22) * 1.85));
    const topY = H * (0.5 + 0.5 * crest) * (1 - 0.28 * cleft), side = Math.min(1, Math.max(0, (up - 0.1) / 0.62));
    let y = FOOT + (topY - FOOT) * side, shrink = 1;
    if (up < 0.1) shrink = Math.sqrt(up / 0.1); else if (up > 0.72) { const k = (up - 0.72) / 0.28; shrink = Math.sqrt(Math.max(0, 1 - k * k)); y = topY + 0.1 * H * k * n3(dx * 3 + s, 1, dz * 3); }
    const bedc = y * 0.3 + 1.6 * n3(dx * 0.7 + s, y * 0.1, dz * 0.7), hard = h3(Math.floor(bedc), seed, 5), t = y / H;
    let r = R * lobe * (1 - 0.62 * cleft) * (1.16 - 0.42 * Math.max(t, 0) * Math.max(t, 0) + 0.34 * (fbm(dx * 2.3 + s, y * 0.07, dz * 2.3) - 0.5));   // buttresses, broad at the foot
    r *= 0.86 + 0.28 * hard; r *= 1 - 0.16 * Math.exp(-Math.pow((y - 0.8) / 0.8, 2)); r *= 1 + 0.12 * (n3(dx * 7 + s, y * 0.5, dz * 7) - 0.5);        // ledges; the waves' notch; broken faces
    r *= shrink; const x = dx * r * wide, z = dz * r; v.set(x * ca - z * sa + lean * Math.max(y, 0) * ca, y, x * sa + z * ca + lean * Math.max(y, 0) * sa); P.setXYZ(i, v.x, v.y, v.z); uv.setXY(i, bedc, cleft); }
  return g;
}
// a stack with the lesser pinnacles and fallen blocks that stand round its foot, as one shape
export function stackGeometry(R, H, seed, wide = 1.2, lean = 0.05) {
  const parts = [column(R, H, seed, wide, lean, 20)], n = wide > 2 ? 4 : 3;
  for (let k = 0; k < n; k++) { const a = h3(seed, k, 21) * 6.283, small = k === n - 1, d = R * (wide > 2 ? 1.0 + 1.6 * h3(seed, k, 22) : 1.15 + 0.7 * h3(seed, k, 22)), rr = R * (small ? 0.22 : 0.3 + 0.2 * h3(seed, k, 23)), hh = H * (small ? 0.14 : 0.28 + 0.34 * h3(seed, k, 24));
    parts.push(column(rr, hh, seed * 7 + k + 3, 1.15, (h3(seed, k, 25) - 0.5) * 0.22, 9).translate(Math.cos(a) * d, 0, Math.sin(a) * d)); }
  const g = new THREE.BufferGeometry(); for (const name of ['position', 'uv']) { const list = parts.map((q) => q.attributes[name].array), all = new Float32Array(list.reduce((t, x) => t + x.length, 0)); let o = 0; for (const x of list) { all.set(x, o); o += x.length; } g.setAttribute(name, new THREE.BufferAttribute(all, parts[0].attributes[name].itemSize)); }
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

// x, z, girth, height, how long: stacks in twos and threes off every quarter, and two long headlands on the horizon
export const STACKS = [[-30, -128, 6, 22, 1.2], [-39, -140, 3, 12, 1], [16, -172, 9, 31, 1.4], [-110, -250, 28, 24, 3.4],
  [86, -54, 8, 30, 1.3], [97, -41, 3.4, 15, 1], [74, 40, 7, 20, 1.5], [152, -150, 12, 40, 1.6], [250, 30, 32, 26, 3.6],
  [-36, 98, 8, 24, 1.3], [44, 124, 10, 30, 1.5], [-88, -22, 9, 28, 1.4], [-78, 46, 5, 16, 1.2]];
// the rest of the ruin still standing in the sea, east of the nave: bays of an outer wall (x, z), an arch of its arcade, fallen stone
export const OUT = { bays: [[17.6, -13.2], [17.6, -8.03]], sink: -0.4, arch: [16.9, -0.5, 3.4, 1.47, 12, 9, 6], rubble: [[7.7, -3.0, 2.6, 0.4], [8.6, 5.2, 3.0, 2.0], [7.4, 11.2, 2.4, -0.9], [16.0, -5.0, 3.2, 1.1], [19.0, -16.4, 2.8, -2.0], [13.6, 9.4, 2.6, 0.3]] };
