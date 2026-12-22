// The light of the hall. The sun stands low behind the rose window; whatever reaches a point inside came through that glass
// (or over the broken wall), so its colour is read from a picture of the end wall as the sun sees it (tShell). Things inside
// the hall then stop it or stain it: a second picture from the sun, with depth (tIn, tInZ), holds the stone as black and the
// glass animals as their own colours. The tall windows of the left wall give a second, softer light the same way (tLan).
import * as THREE from 'three';

const D = Math.PI / 180;
// The hall: the left wall runs along z at x = -XW; the rose wall closes the far end at z = ZE; what is left of the right wall stands at x = XR;
// a low wall of three bays closes the near end at z = Z0. BAY, ROSE: the height the two wall pieces are built to.
export const HALL = { XW: 7, XR: 5.6, ZE: -22, Z0: 12, BAY: 11, ROSE: 13.8, ROSE_X: -0.7, ROSE_Y: 0.592 * 13.8, ROSE_R: 0.282 * 13.8 };
export const U = {
  uT: { value: 0 }, uSunD: { value: new THREE.Vector3() }, uLanD: { value: new THREE.Vector3() }, uSunM: { value: new THREE.Matrix4() }, uShellM: { value: new THREE.Matrix4() }, uLanM: { value: new THREE.Matrix4() },
  tShell: { value: null }, tIn: { value: null }, tInZ: { value: null }, tLan: { value: null }, tSky: { value: null },
  cSun: { value: new THREE.Color(4.4, 3.3, 2.2) }, cLan: { value: new THREE.Color(1.1, 1.1, 1.2) }, cAmbUp: { value: new THREE.Color(0.066, 0.078, 0.165) }, cAmbDn: { value: new THREE.Color(0.095, 0.068, 0.070) },
  // the animals are lamps of coloured glass: where each is, how far it reaches, and its light (animals.js keeps these)
  uAni: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -99, 0, 1)) }, uAniC: { value: Array.from({ length: 6 }, () => new THREE.Color(0, 0, 0)) },
  // ... which way it faces (cos, sin), which slide of tCast it throws, and how much of its light goes through that slide
  uAniP: { value: Array.from({ length: 6 }, () => new THREE.Vector4(1, 0, 0, 0)) }, tCast: { value: null },
};
export const LIGHT = /* glsl */`
  uniform vec3 uSunD, uLanD, cSun, cLan, cAmbUp, cAmbDn; uniform mat4 uSunM, uShellM, uLanM; uniform sampler2D tShell, tIn, tInZ, tLan; uniform float uT;
  // the sun as it arrives through the end wall; soft = how blurred (0 sharp .. 5)
  vec3 sunShell(vec3 p, float soft) { vec4 q = uShellM * vec4(p, 1.0); return textureLod(tShell, q.xy * 0.5 + 0.5, soft).rgb * cSun; }
  // ... and after the things standing inside the hall
  vec3 sunIn(vec3 p) { vec4 q = uSunM * vec4(p, 1.0); vec3 s = q.xyz * 0.5 + 0.5; vec2 e = vec2(1.3 / 2048.0, 0.0); vec3 k = vec3(0.0);
    #define TAP(o) { float z = texture2D(tInZ, s.xy + o).r; k += s.z > z + 0.0016 ? texture2D(tIn, s.xy + o).rgb : vec3(1.0); }
    TAP(e.xy) TAP(-e.xy) TAP(e.yx) TAP(-e.yx) return k * 0.25; }
  vec3 sunIn1(vec3 p) { vec4 q = uSunM * vec4(p, 1.0); vec3 s = q.xyz * 0.5 + 0.5; return s.z > texture2D(tInZ, s.xy).r + 0.0016 ? texture2D(tIn, s.xy).rgb : vec3(1.0); }
  vec3 lanAt(vec3 p, float soft) { vec4 q = uLanM * vec4(p, 1.0); return textureLod(tLan, q.xy * 0.5 + 0.5, soft).rgb * cLan; }
  float sunSoft(vec3 p) { return clamp((p.z - (${HALL.ZE.toFixed(1)})) * 0.14 + 0.8, 0.8, 4.2); }
  float lanSoft(vec3 p) { return clamp((p.x + ${HALL.XW.toFixed(1)}) * 0.3 + 0.6, 0.6, 4.5); }
  vec3 ambient(vec3 n) { return mix(cAmbDn, cAmbUp, n.y * 0.5 + 0.5); }
  // the coloured light the glass animals throw on what is near them
  uniform vec4 uAni[6]; uniform vec3 uAniC[6];
  vec3 animalLight(vec3 p, vec3 n) { vec3 s = vec3(0.0); for (int i = 0; i < 6; i++) { vec3 d = uAni[i].xyz - p; float q = dot(d, d) / (uAni[i].w * uAni[i].w); if (q >= 1.0) continue; float f = 1.0 - q; s += uAniC[i] * f * f * f * (0.45 + 0.55 * max(dot(n, normalize(d)), 0.0)); } return s; }
  // the same light on stone and floor: it leaves through the animal's panes, so it lands as patches of their colours with the lead
  // dark between them, spreading and softening with distance, and it travels and turns with the animal. The slide is wrapped on the
  // directions round the body (stereographic, straight down in the middle), so there is no seam and the patches stretch as they should.
  uniform highp sampler2DArray tCast; uniform vec4 uAniP[6];
  vec3 animalCast(vec3 p, vec3 n) { vec3 s = vec3(0.0); for (int i = 0; i < 6; i++) { vec3 d = uAni[i].xyz - p; float r2 = dot(d, d), q = r2 / (uAni[i].w * uAni[i].w); if (q >= 1.0) continue; float f = 1.0 - q, r = sqrt(r2), fc = max(dot(n, d / r), 0.0); vec3 c = uAniC[i]; vec4 k = uAniP[i];
      vec3 plain = c * f * f * f * (0.45 + 0.55 * fc); if (k.w <= 0.0) { s += plain; continue; }
      vec3 o = -d / r; o.xz = vec2(o.x * k.x - o.z * k.y, o.x * k.y + o.z * k.x); vec2 g = o.xz / max(1.0 - o.y, 0.14) * 0.62 + 0.5;
      vec3 t = textureLod(tCast, vec3(g, k.z), 0.7 + 0.32 * r + 0.10 * distance(p, cameraPosition)).rgb;
      s += mix(plain, t * max(c.r, max(c.g, c.b)) * f * f * (0.25 + 0.75 * fc) * 1.75, k.w); } return s; }
  // the sun thrown back up off the moving water: bright threads that wander over the foot of the walls
  float ripple2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453), b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5453), c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5453), d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5453); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
  float waterLight(vec3 p, vec3 n) { float fall = smoothstep(3.8, 0.2, p.y) * smoothstep(-0.02, 0.2, p.y) * smoothstep(0.8, 0.2, abs(n.y)); if (fall <= 0.0) return 0.0; vec2 q = vec2(p.x + p.z, p.y * 1.7);      /* from the place alone: the stone's own roughness must not break the threads up */
    q += 0.35 * vec2(ripple2(q * 0.9 + uT * 0.23), ripple2(q * 0.9 - uT * 0.19 + 7.3));
    float a = ripple2(q * 1.7 + vec2(uT * 0.34, -uT * 0.55)), b = ripple2(q * 2.1 - vec2(uT * 0.29, uT * 0.47) + 11.7); return fall * pow(clamp(1.0 - abs(a - b) * 2.8, 0.0, 1.0), 9.0) * smoothstep(0.42, 0.75, ripple2(q * 0.33 + vec2(uT * 0.05, 3.1))) * 0.36; }
  // ---- outside the walls ----
  // the hall's footprint on the ground (to the middle of its walls): below 0 inside, metres from it outside
  float sdHall(vec2 p) { vec2 d = abs(p - vec2(-0.7, -5.2)) - vec2(7.2, 18.1); return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
  // the open sun there, and how much of it the hall's own walls leave (the end wall, what stands of the east wall, the near wall)
  vec3 sunFree() { return vec3(0.6, 0.38, 0.18) * cSun; }
  float sunOut(vec3 p) { float lit = 1.0, t = (${HALL.ZE.toFixed(1)} - p.z) / uSunD.z; vec3 h;
    if (t > 0.0) { h = p + uSunD * t; lit *= 1.0 - smoothstep(-8.0, -7.2, h.x) * smoothstep(6.7, 5.9, h.x) * smoothstep(13.0, 11.4, h.y); }
    t = (6.6 - p.x) / uSunD.x; if (t > 0.0) { h = p + uSunD * t; lit *= 1.0 - smoothstep(-25.0, -24.0, h.z) * smoothstep(-5.8, -6.8, h.z) * smoothstep(11.4, 10.0, h.y); }
    t = (12.6 - p.z) / uSunD.z; if (t > 0.0) { h = p + uSunD * t; lit *= 1.0 - smoothstep(-8.6, -7.8, h.x) * smoothstep(7.2, 6.4, h.x) * smoothstep(10.4, 9.2, h.y); }
    return lit; }
  // things far off sink into the haze: the colour the sky has at the horizon that way
  vec3 hazed(vec3 col, vec3 p) { vec3 d = p - cameraPosition; float az = acos(clamp(dot(normalize(d.xz), normalize(uSunD.xz)), -1.0, 1.0)) / 3.14159; return mix(vec3(1.0, 0.5, 0.3) * (0.4 + 0.5 * (1.0 - az)) * 0.85, col, exp(-max(length(d) - 28.0, 0.0) / 150.0)); }
  // a surface normal from a normal map, with no tangents in the mesh
  vec3 bump(vec3 N, vec3 p, vec2 uv, vec3 m) { vec3 q0 = dFdx(p), q1 = dFdy(p); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1, N), b = cross(N, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B)), k = d == 0.0 ? 0.0 : inversesqrt(d); return normalize(T * (m.x * k) + B * (m.y * k) + N * m.z); }
`;

// the slides: one square of leaded panes for each kind of animal, in its own colours (0 fox, 1 hare, 2 heron, 3 stag, 4 swallow)
function slides(N = 256, C = 7) {
  const SETS = [[[1, .24, .02], [1, .45, .03], [1, .06, .02], [1, .52, .12], [.02, .55, .60]], [[1, .55, .10], [1, .68, .28], [1, .20, .22], [.14, .42, 1], [.5, .22, 1]], [[.03, .16, 1], [.02, .60, .72], [.28, .08, 1], [.15, .42, 1], [1, .52, .06]], [[1, .06, .03], [1, .42, .03], [.80, .05, .62], [.28, .07, 1], [.03, .55, .75]], [[.3, .6, 1], [1, .75, .3], [.6, .4, 1], [.2, .9, .9], [1, .4, .3]]];
  const data = new Uint8Array(N * N * 4 * SETS.length); let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  SETS.forEach((set, l) => { const P = Array.from({ length: C * C }, (_, i) => ({ x: 0.12 + 0.76 * R(), y: 0.12 + 0.76 * R(), c: set[(i * 3 + ((R() * 3) | 0)) % set.length], b: 0.12 + 0.88 * R() ** 1.6 }));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * C, w = y / N * C, iu = Math.floor(u), iw = Math.floor(w); let a = 9, b = 9, best = null;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = P[((iw + j + C) % C) * C + (iu + i + C) % C], d = Math.hypot(iu + i + q.x - u, iw + j + q.y - w); if (d < a) { b = a; a = d; best = q; } else if (d < b) b = d; }
      const lead = Math.min(1, Math.max(0, (b - a - 0.05) / 0.09)), k = (l * N * N + y * N + x) * 4; for (let c = 0; c < 3; c++) data[k + c] = 255 * best.c[c] * best.b * lead; data[k + 3] = 255; } });
  const t = new THREE.DataArrayTexture(data, N, N, SETS.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// a camera that looks along a light and holds a box (the whole hall, or just the wall that light comes through)
function lightCam(dir, lo3, hi3, pad = 1.0) {
  const c = lo3.clone().add(hi3).multiplyScalar(0.5), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200); cam.position.copy(c).addScaledVector(dir, 90); cam.up.set(0, 1, 0); cam.lookAt(c); cam.updateMatrixWorld();
  const lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = lo.clone().negate(), v = new THREE.Vector3();
  for (const x of [lo3.x, hi3.x]) for (const y of [lo3.y, hi3.y]) for (const z of [lo3.z, hi3.z]) { v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); lo.min(v); hi.max(v); }
  cam.left = lo.x - pad; cam.right = hi.x + pad; cam.bottom = lo.y - pad; cam.top = hi.y + pad; cam.near = -hi.z - 2; cam.far = -lo.z + 2; cam.updateProjectionMatrix(); return cam;
}

export function makeLight(renderer) {
  U.tCast.value = slides();
  // the sun stands low behind the rose, on the line from where you first stand (3, 1.3, -2) through the middle of the window
  U.uSunD.value.set(HALL.ROSE_X - 0.03 - 3, HALL.ROSE_Y - 1.3, HALL.ZE + 2).normalize(); U.uLanD.value.set(-0.80, 0.58, -0.14).normalize(); const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const sunCam = lightCam(U.uSunD.value, V(-HALL.XW - 2.5, -0.3, HALL.ZE - 3), V(HALL.XR + 2.5, 17, HALL.Z0 + 2)), shellCam = lightCam(U.uSunD.value, V(-HALL.XW - 1, 0, HALL.ZE - 3.2), V(HALL.XR + 1, HALL.ROSE + 0.5, HALL.ZE + 0.6), 1.5),
    lanCam = lightCam(U.uLanD.value, V(-HALL.XW - 2.2, 0, HALL.ZE), V(-HALL.XW + 0.2, HALL.BAY, HALL.Z0), 0.5);
  const map = (type) => { const t = new THREE.WebGLRenderTarget(1024, 1024, { type, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true }); t.texture.wrapS = t.texture.wrapT = THREE.ClampToEdgeWrapping; return t; };
  const shell = map(THREE.HalfFloatType), lan = map(THREE.HalfFloatType);
  const depth = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
  const inside = new THREE.WebGLRenderTarget(2048, 2048, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, depthTexture: depth });
  U.tShell.value = shell.texture; U.tLan.value = lan.texture; U.tIn.value = inside.texture; U.tInZ.value = depth;
  const set = (cam, m) => m.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); set(sunCam, U.uSunM); set(shellCam, U.uShellM); set(lanCam, U.uLanM);
  const white = new THREE.Color(1, 1, 1), black = new THREE.Color(0, 0, 0), keep = new THREE.Color();
  const stillZ = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); stillZ.minFilter = stillZ.magFilter = THREE.NearestFilter;
  const still = new THREE.WebGLRenderTarget(2048, 2048, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, depthTexture: stillZ }); renderer.initRenderTarget(inside); let kept = false;
  function draw(scene, cam, target, clear) { renderer.getClearColor(keep); const a = renderer.getClearAlpha(); renderer.setClearColor(clear, 1); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); renderer.setClearColor(keep, a); }
  return { sunCam, shellCam, lanCam, shell, lan, inside,
    // the things inside the hall, every picture. pick(which) shows only the 'still' or only the 'moving' things
    within(scene, pick) {
      if (!kept) { pick('still'); draw(scene, sunCam, still, white); kept = true; }
      renderer.copyTextureToTexture(still.texture, inside.texture); renderer.copyTextureToTexture(stillZ, depth);
      pick('moving'); const was = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(inside); renderer.render(scene, sunCam); renderer.autoClear = was; },
    // something still was added or changed
    again() { kept = false; } };
}
