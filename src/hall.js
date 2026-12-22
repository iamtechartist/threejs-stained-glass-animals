// The ruined hall: a left wall of tall window bays, the end wall with its rose window, what is left of the right wall, a low wall across the near end.
// The stone is the sculpted Tripo pieces; the glass is painted panes set into their openings.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HALL } from './light.js';
import { reg, stone, pane, rock } from './mats.js';
import { stackGeometry, STACKS, OUT } from './outside.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { halve } from './util.js';

export const first = (g) => { let m = null; g.scene.traverse((o) => { if (!m && o.isMesh) m = o; }); return m; };
// a model's shape as plain numbers in its own units: the packed files keep them as small integers with a scale on the node
export function flat(mesh) { mesh.updateWorldMatrix(true, false); const src = mesh.geometry, g = new THREE.BufferGeometry();
  for (const n of ['position', 'normal', 'uv']) { const a = src.attributes[n]; if (!a) continue; const out = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k); g.setAttribute(n, new THREE.BufferAttribute(out, a.itemSize)); }
  g.setIndex(src.index); g.applyMatrix4(mesh.matrixWorld); g.computeBoundingSphere(); return g; }
// the same shape with fewer triangles (the same points), for the picture in the water, where the ripples hide the difference
function lighter(g, part) { const P = g.attributes.position.array, I = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: P.length / 3 }, (_, i) => i);
  const [ix] = MeshoptSimplifier.simplify(I, P, 3, Math.floor(I.length * part / 3) * 3, 0.02), low = new THREE.BufferGeometry(); for (const n in g.attributes) low.setAttribute(n, g.attributes[n]); low.setIndex(new THREE.BufferAttribute(ix, 1)); low.boundingSphere = g.boundingSphere; return low; }
// the four tall panes on the lancet sheet (1456 x 819): left, bottom, right, top as fractions
const PANEL = [[18, 348], [380, 712], [745, 1076], [1108, 1440]].map(([a, b]) => [a / 1456, 1 - 810 / 819, b / 1456, 1 - 8 / 819]);

export const ARCHES = [[-16.4, 0], [0.4, Math.PI]];
// x, z, size (the piece is 1 wide, 0.8 deep, 0.5 high), turn
export const RUBBLE = [[-0.7, -3.0, 0.95, 0.9], [2.85, -4.6, 1.45, 0.5], [-6.0, -15.2, 1.8, 1.9], [4.6, -18.6, 2.0, -0.4], [4.4, 3.5, 2.4, -1.3], [-5.9, 5.2, 2.0, 0.7], [3.9, 10.2, 2.2, 2.4], [-5.6, 10.4, 1.8, -2.2]];

export async function makeHall({ scene, phone = false, onProgress = () => {} }) {
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader(), group = new THREE.Group(); scene.add(group);
  const load = (f) => gl.loadAsync(f), pic = async (f) => { const t = await tl.loadAsync(f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  let done = 0; const tick = (p) => p.then((v) => { onProgress(++done / 6); return v; });
  const [bayG, roseG, roseT, lanT, archG, rubG] = await Promise.all([tick(load('models/wall-bay.glb')), tick(load('models/rose-wall.glb')), tick(pic('tex/rose-glass.webp')), tick(pic('tex/lancet-glass.webp')), tick(load('models/arch.glb')), tick(load('models/rubble.glb'))]);
  await MeshoptSimplifier.ready;
  const piece = (g) => { const m = first(g), geometry = flat(m); if (phone) for (const t of [m.material.map, m.material.normalMap]) halve(t); return { geometry, material: m.material, geo: { main: geometry, mirror: lighter(geometry, 0.3) } }; };
  const bay = piece(bayG), rose = piece(roseG); for (const m of [bay, rose]) for (const t of [m.material.map, m.material.normalMap]) t.anisotropy = 8;
  const S = HALL.BAY, W = 0.47 * S, half = 0.086 * S;   // the bays overlap a little: their broken ends leave gaps otherwise

  // the bays. side -1: the left wall (its stone and glass are what the second light comes through); +1: the far half of the right wall; 0: across the near end
  const place = (side, i, mats, n) => { const m = reg(new THREE.Mesh(bay.geometry, mats), mats); m.userData.geo = bay.geo; m.scale.setScalar(S);
    if (side < 0) { m.rotation.y = Math.PI / 2; m.position.set(-(HALL.XW + half), 0, HALL.ZE + W * (i + 0.5)); } else if (side > 0) { m.rotation.y = -Math.PI / 2; m.position.set(HALL.XR + half, 0, HALL.ZE + W * (i + 0.5)); }
    else { m.scale.setScalar(S * 0.94); m.rotation.y = Math.PI; m.position.set(HALL.ROSE_X + (i - 1) * W * 0.94, 0, HALL.Z0 + half * 0.6); } group.add(m);
    const g = (x0, y0, x1, y1, r) => { const p = pane(lanT, r, { gain: side < 0 ? 1.55 : 1.15, lan: side < 0 }), q = reg(new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), p.main), p); m.add(q); };
    const r = PANEL[n % 4]; g(-0.112, 0.14, 0.117, 0.67, r); const c = PANEL[(n + 2) % 4], cu = (c[0] + c[2]) / 2, cv = (c[1] + c[3]) / 2; g(-0.045, 0.78, 0.045, 0.935, [cu - 0.05, cv - 0.16, cu + 0.05, cv + 0.16]); return m; };
  const left = stone(bay.material, { lan: true }), other = stone(bay.material);
  for (let i = -1; i < 7; i++) place(-1, i, left, i + 5);      // one bay runs on behind the rose wall, to close the corner
  for (let i = -1; i < 3; i++) place(1, i, other, i + 6);
  for (let i = 0; i < 3; i++) place(0, i, other, i);

  // the wall of the rose, across the far end: this is what the sun comes through
  const rs = HALL.ROSE, rm = stone(rose.material, { cut: true, inside: false, sun: true }), wall = reg(new THREE.Mesh(rose.geometry, rm.main), rm); wall.userData.geo = rose.geo; wall.scale.setScalar(rs); wall.position.set(HALL.ROSE_X, 0, HALL.ZE - 0.103 * rs); group.add(wall);
  const gm = pane(roseT, [0, 0, 1, 1], { gain: 1.25, hot: 1, sun: true }), disc = reg(new THREE.Mesh(new THREE.CircleGeometry(0.29, 96).translate(-0.002, 0.592, 0.005), gm.main), gm); wall.add(disc);

  // what is left of the vault: three arches still standing across the nave. Their piers stand in the line of the walls, on the piers between the bays
  const arch = piece(archG), am = stone(arch.material); for (const t of [arch.material.map, arch.material.normalMap]) t.anisotropy = 8;
  for (const [z, ry] of ARCHES) { const m = reg(new THREE.Mesh(arch.geometry, am.main), am); m.userData.geo = arch.geo; m.scale.set(17.6, 11.5, 8); m.position.set(HALL.ROSE_X, -0.05, z); m.rotation.y = ry; group.add(m); }
  // fallen stone, moss, ferns and flowers: in the two near corners of the first view, and in the corners and along the foot of the walls, off every animal's ground
  const rub = piece(rubG), rm2 = stone(rub.material); for (const t of [rub.material.map, rub.material.normalMap]) t.anisotropy = 8;
  for (const [x, z, sc, ry] of RUBBLE) { const m = reg(new THREE.Mesh(rub.geometry, rm2.main), rm2); m.userData.geo = rub.geo; m.scale.setScalar(sc); m.position.set(x, -0.04, z); m.rotation.y = ry; group.add(m); }

  // ---- beyond the walls (see outside.js) ----
  const outer = new THREE.Group(); group.add(outer); const bo = stone(bay.material, { out: true }), ao = stone(arch.material, { out: true }), ro = stone(rub.material, { out: true });
  OUT.bays.forEach(([x, z], n) => { const m = reg(new THREE.Mesh(bay.geometry, bo.main), bo); m.userData.geo = bay.geo; m.scale.setScalar(S); m.rotation.y = -Math.PI / 2; m.position.set(x, OUT.sink, z); outer.add(m);
    const g = (x0, y0, x1, y1, r) => { const p = pane(lanT, r, { gain: 1.1 }), q = reg(new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), p.main), { main: p.main }); m.add(q); };
    g(-0.112, 0.14, 0.117, 0.67, PANEL[(n + 1) % 4]); const c = PANEL[(n + 3) % 4], cu = (c[0] + c[2]) / 2, cv = (c[1] + c[3]) / 2; g(-0.045, 0.78, 0.045, 0.935, [cu - 0.05, cv - 0.16, cu + 0.05, cv + 0.16]); });
  { const [x, y, z, ry, sx, sy, sz] = OUT.arch, m = reg(new THREE.Mesh(arch.geometry, ao.main), ao); m.userData.geo = arch.geo; m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.y = ry; outer.add(m); }
  for (const [x, z, sc, ry] of OUT.rubble) { const m = reg(new THREE.Mesh(rub.geometry, ro.main), ro); m.userData.geo = rub.geo; m.scale.setScalar(sc); m.position.set(x, -0.1, z); m.rotation.y = ry; outer.add(m); }
  const rk = rock(); STACKS.forEach(([x, z, R, H, wide], i) => { const m = reg(new THREE.Mesh(stackGeometry(R, H, i + 1, wide), rk.main), rk); m.position.set(x, 0, z); outer.add(m); });
  return { group, outer, wall, disc, roseT, lanT };
}
