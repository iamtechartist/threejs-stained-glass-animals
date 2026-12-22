// The camera: four places to stand, and a tour that goes round the sights by itself. Hall is the first view.
// In each, drag looks round within a held arc and the wheel or a pinch moves in and out. From place to place it goes by a
// short dark fade (the camera moves at the half, when nothing shows), so it never passes through stone or an animal.
import * as THREE from 'three';
import { HALL } from './light.js';

const D = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function makeViews({ camera, canvas, animals }) {
  const V = {
    hall: { pos: V3(3, 1.3, -2), yaw: 38.3 * D, pitch: 5 * D, fov: 52, yawLim: [-44 * D, 48 * D], pitchLim: [-17 * D, 22 * D], tallYaw: -19 * D },
    nave: { pos: V3(0.3, 1.7, 6), yaw: 2 * D, pitch: 9 * D, fov: 50, yawLim: [-60 * D, 60 * D], pitchLim: [-18 * D, 24 * D], tallYaw: 0 },
    water: { pos: V3(-1.6, 0.45, -0.6), yaw: 26 * D, pitch: 8 * D, fov: 56, yawLim: [-55 * D, 50 * D], pitchLim: [-9 * D, 26 * D], tallYaw: -6 * D },
    above: { pos: V3(4.4, 9.6, 9.5), yaw: 16.8 * D, pitch: -25 * D, fov: 52, yawLim: [-34 * D, 42 * D], pitchLim: [-22 * D, 20 * D], tallYaw: 0 },
    tour: { pos: V3(3, 1.3, -2), yaw: 0, pitch: 0, fov: 50, yawLim: [-24 * D, 24 * D], pitchLim: [-14 * D, 14 * D], tallYaw: 0 },
  };
  { const c = new URLSearchParams(location.search).get('cam'); if (c) { const [x, y, z, yw, pt, fv] = c.split(',').map(Number); V.hall.pos.set(x, y, z); V.hall.yaw = yw * D; V.hall.pitch = pt * D; V.hall.fov = fv || 52; V.hall.tallYaw = 0; } }

  // the tour: each shot says where the camera is (P) and what it looks at (L), u running 0 to 1 over its time
  const { fox, hare, stag, heron, birds } = animals, rose = V3(HALL.ROSE_X, HALL.ROSE_Y, HALL.ZE), mid = V3(1.4, 1.6, -7), far = V3(-1, 3.5, -9);
  const aim = (yaw, pitch, P, L) => L.set(P.x - Math.sin(yaw) * Math.cos(pitch) * 10, P.y + Math.sin(pitch) * 10, P.z - Math.cos(yaw) * Math.cos(pitch) * 10);
  const SHOTS = [
    // the whole hall, as the picture has it: the stag comes out of the rose
    { name: 'hall', T: 10, fov: 52, start() { stag.call(0, true); }, at(u, P, L) { P.set(3 - 0.2 * u, 1.3, -2 - 0.6 * u); aim((38.3 - 2.5 * u) * D, 5 * D, P, L); } },
    // the heron, against the windows of the left wall
    { name: 'heron', T: 9, fov: 44, start() { heron.cue?.(); }, at(u, P, L) { P.set(-0.95 - 0.3 * u, 1.0, -1.35 + 0.2 * u); L.copy(heron.root.position); L.y = 0.82; } },
    // the fox trots round you
    { name: 'fox', T: 10, fov: 50, at(u, P, L) { P.set(-1.35, 0.8, -9.8); L.copy(fox.root.position); L.y = 0.78; } },
    // what has grown back: down among the flowers on the right, then up across the water to the rose
    { name: 'garden', T: 9, fov: 48, at(u, P, L) { const e = ease(clamp(u * 1.25 - 0.2, 0, 1)); P.set(1.45 + 0.35 * u, 0.62 + 0.28 * e, -2.05 - 0.35 * u); L.set(3.0 - 1.9 * e, 0.22 + 3.2 * e, -4.55 - 7.0 * e); } },
    // the stag: out of the rose, down to the water beyond the heron and past you along the wall
    { name: 'stag', T: 11.5, fov: 54, start() { stag.call(0.2, true); }, at(u, P, L) { P.set(-2.2, 1.0, 0.9); if (stag.on) { L.copy(stag.root.position); L.y += 1.9; } else L.copy(rose); } },
    // the hare bounds up to you from the far end, the light behind you
    { name: 'hare', T: 9, fov: 50, at(u, P, L) { P.set(2.6 - 0.3 * u, 0.6, -17.3); L.copy(hare.root.position).lerp(mid, 0.45); } },
    // from the height of the swallows, down the whole hall
    { name: 'swallows', T: 10, fov: 50, at(u, P, L) { P.set(4.4 - 0.5 * u, 9.6 - 0.4 * u, 9.5 - 1.6 * u); birds.at(3, L).lerp(far, 0.45); } },
    // out of the open east side: the fallen wall's stone, the arch and the two bays still standing in the sea, the stacks beyond
    { name: 'sea', T: 9, fov: 56, at(u, P, L) { P.set(3.0 + 0.6 * u, 2.0 + 0.2 * u, 8.2 - 1.2 * u); L.set(17, 3.6, 7 - 4.5 * u); } },
    // along the left wall, low over the water: the glass and its picture in the water
    { name: 'glass', T: 9, fov: 54, at(u, P, L) { P.set(-1.5, 0.5, 1.6 + 2.6 * u); L.set(-7.5, 4.2, P.z - 8.5); } },
  ];
  let name = 'hall', at = 'hall', dy = 0, dp = 0, ty = 0, tp = 0, zoom = 1, tz = 1, cut = 0, shot = 0, ts = 0, nextShot = -1, snapL = true;
  const FADE = 0.9, e = new THREE.Euler(0, 0, 0, 'YXZ'), P = V3(0, 0, 0), L = V3(0, 0, 0), Ls = V3(0, 0, 0), ease = (u) => u * u * (3 - 2 * u);
  function arrive() { at = name; dy = dp = ty = tp = 0; zoom = tz = 1; if (at === 'tour') { shot = nextShot >= 0 ? nextShot : 0; nextShot = -1; ts = 0; snapL = true; SHOTS[shot].start?.(); } }
  const api = { V, SHOTS, onDrag: null, onTap: null, get name() { return name; }, get at() { return at; }, get shot() { return at === 'tour' ? SHOTS[shot].name : ''; }, get settled() { return cut === 0; },
    go(n, snap) { if (!V[n] || (n === name && !snap)) return; name = n; nextShot = -1; if (snap) { arrive(); cut = 0; return; } if (cut > 0 && cut < 0.5) return; cut = cut > 0 ? 1 - cut : 1e-6; },
    // straight to one of the tour's shots (checks)
    toShot(i) { name = 'tour'; nextShot = i; arrive(); cut = 0; },
    get veil() { const q = 1 - Math.abs(2 * cut - 1), u = cut > 0 ? clamp(q * 1.25, 0, 1) : 0; return u * u * (3 - 2 * u); },
    update(t, dt) {
      if (cut > 0) { const was = cut; cut += dt / FADE; if (was < 0.5 && cut >= 0.5) arrive(); if (cut >= 1) cut = 0; }
      const v = V[at], k = 1 - Math.exp(-dt * 7); dy += (ty - dy) * k; dp += (tp - dp) * k; zoom += (tz - zoom) * k;
      const tall = clamp((1.25 - camera.aspect) / 0.6, 0, 1); let yaw, pitch, fov = v.fov;
      if (at === 'tour') { const s = SHOTS[shot]; ts += dt; if (ts > s.T - FADE / 2 && cut === 0 && name === 'tour') { nextShot = (shot + 1) % SHOTS.length; cut = 1e-6; }
        s.at(ease(clamp(ts / s.T, 0, 1)), P, L); if (snapL) { Ls.copy(L); snapL = false; } else Ls.lerp(L, 1 - Math.exp(-dt * 3.2)); fov = s.fov;
        const dx = Ls.x - P.x, dyy = Ls.y - P.y, dz = Ls.z - P.z; yaw = Math.atan2(-dx, -dz); pitch = Math.atan2(dyy, Math.hypot(dx, dz)); }
      else { P.copy(v.pos); yaw = v.yaw + v.tallYaw * tall; pitch = v.pitch; }
      // a slow breath, so a still view is never quite still
      yaw += dy + 0.004 * Math.sin(t * 0.21); pitch += dp + 0.003 * Math.sin(t * 0.17 + 1.0);
      e.set(pitch, yaw, 0); camera.quaternion.setFromEuler(e); camera.position.copy(P);
      // on a squarer or tall screen, widen: the hall keeps the width it has on a screen 16 by 10, as far as 82 degrees allows
      camera.fov = clamp(2 * Math.atan(Math.tan(fov * D / 2) * Math.max(1, 1.6 / camera.aspect)) / D, fov, 82) * zoom; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    } };

  // drag, pinch, wheel, tap
  const pts = new Map(); let pinch = 0, down = null;
  function look(v, dx, dyy) { const k = camera.fov * D / canvas.clientHeight * 1.1; ty = clamp(ty + dx * k, v.yawLim[0], v.yawLim[1]); tp = clamp(tp + dyy * k, v.pitchLim[0], v.pitchLim[1]); if (api.onDrag && Math.abs(dx) + Math.abs(dyy) > 1) api.onDrag(); }
  canvas.addEventListener('pointerdown', (ev) => { pts.set(ev.pointerId, [ev.clientX, ev.clientY]); try { canvas.setPointerCapture(ev.pointerId); } catch { /* synthetic pointers */ } canvas.classList.add('drag');
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); down = null; } else down = [ev.clientX, ev.clientY, ev.timeStamp]; });
  canvas.addEventListener('pointermove', (ev) => { const p = pts.get(ev.pointerId); if (!p) return; const dx = ev.clientX - p[0], dyy = ev.clientY - p[1]; p[0] = ev.clientX; p[1] = ev.clientY; const v = V[at];
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0) tz = clamp(tz * pinch / d, 0.6, 1.1); pinch = d; look(v, dx / 2, dyy / 2); return; } look(v, dx, dyy); });
  const up = (ev) => { const was = pts.delete(ev.pointerId); if (was && down && ev.type === 'pointerup' && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) < 7 && ev.timeStamp - down[2] < 400) api.onTap?.(ev.clientX, ev.clientY); if (was) down = null; if (!pts.size) canvas.classList.remove('drag'); pinch = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
  canvas.addEventListener('wheel', (ev) => { ev.preventDefault(); tz = clamp(tz * Math.exp(ev.deltaY * 0.0012), 0.6, 1.1); }, { passive: false });
  return api;
}
