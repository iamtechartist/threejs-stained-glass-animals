// What things are made of, and which picture each is drawn into. Every mesh carries one material per picture:
//   main (and the mirror in the water), sun (the end wall as the sun sees it), lan (the left wall as its light sees it),
//   inside (what stands in the sun's way within the hall). No material for a picture = not drawn in it.
import * as THREE from 'three';
import { U, LIGHT } from './light.js';

export const meshes = [];
export function reg(mesh, mats) { mesh.userData.mats = mats; mesh.material = mats.main; meshes.push(mesh); return mesh; }
// only: 'still' or 'moving' (userData.moves). userData.geo: a lighter shape for some pictures ({ main, mirror })
export function usePass(name, only) { for (const m of meshes) { const u = m.userData, s = u.mats, q = name in s ? s[name] : (name === 'mirror' ? s.main : null);
  if (q && u.on !== false && (!only || (only === 'moving') === !!u.moves)) { m.material = q; m.visible = true; if (u.geo) m.geometry = u.geo[name] || u.geo.main; } else m.visible = false; } }

const VERT = /* glsl */`
  #include <common>
  #include <skinning_pars_vertex>
  varying vec3 vW, vN; varying vec2 vUv;
  void main() { vUv = uv;
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 w = modelMatrix * vec4(transformed, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * objectNormal); gl_Position = projectionMatrix * viewMatrix * w; }`;
// A body made of panes that come from a window (the stag; stag.js). uMake: x = seconds since they began to leave the window (or, y = -1, since they
// began to go back into one), z = where the glass of that window stands, w = how much of them is awake (0: not made of panes now, a plain body).
// uHome: the middle of the window and its two half sizes. Each pane has a place on the glass; it leaves it, nose panes first, turns over on its
// way and sets into the running body. vMade: x = how hot the lead round it still is, y = how far it still is from being part of the body.
const VERT_MADE = /* glsl */`
  #include <common>
  #include <skinning_pars_vertex>
  attribute vec3 aC, aN; attribute vec4 aR; uniform vec4 uMake, uHome; varying vec3 vW, vN; varying vec2 vUv, vMade;
  vec3 turnBy(vec3 p, vec3 ax, float a) { float c = cos(a), s = sin(a); return p * c + cross(ax, p) * s + ax * dot(ax, p) * (1.0 - c); }
  void main() { vUv = uv; vMade = vec2(0.0);
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 w = modelMatrix * vec4(transformed, 1.0); vN = normalize(mat3(modelMatrix) * objectNormal);
    if (uMake.w > 0.0) { bool goes = uMake.y < 0.0; float rel = goes ? 0.02 + 0.34 * aR.w + 0.08 * aR.x : 0.04 + 0.78 * aR.w + 0.20 * aR.x, dur = goes ? 0.40 + 0.12 * aR.y : 0.58 + 0.34 * aR.y, since = uMake.x - rel - dur, q = clamp((uMake.x - rel) / dur, 0.0, 1.0); if (goes) q = 1.0 - q;
      float k = q * q * (3.0 - 2.0 * q), off = 1.0 - k;
      if (off > 0.0) { mat4 sk = bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix;
        vec3 c = (modelMatrix * sk * vec4(aC, 1.0)).xyz, n = normalize(mat3(modelMatrix) * (mat3(sk) * aN) + vec3(1e-5)), l = w.xyz - c, h;
        if (goes) h = vec3(uHome.x + (aR.x * 2.0 - 1.0) * uHome.z, uHome.y + (aR.z * 2.0 - 1.0) * uHome.w, uMake.z - 0.04 - 0.1 * aR.y);
        else { float r = sqrt(aR.y), wake = clamp(uMake.x / 2.4 + 1.0, 0.0, 1.0), a = 6.2832 * aR.x + (0.25 + 0.5 * wake * wake) * wake * (1.6 - r); h = vec3(uHome.x + cos(a) * r * uHome.z, uHome.y + sin(a) * r * uHome.w, uMake.z + 0.12 + wake * wake * (0.15 + 0.9 * aR.z)); }
        vec3 to = vec3(0.0, 0.0, goes ? -1.0 : 1.0), ax = cross(n, to); float sa = length(ax), an = atan(sa, dot(n, to)); ax = sa > 1e-3 ? ax / sa : vec3(0.0, 1.0, 0.0);
        vec3 rx = normalize(aR.xyz - 0.5 + vec3(1e-3)); float tw = 7.0 * (aR.z - 0.5) * q * off * 4.0 * 0.6; l = turnBy(turnBy(l, ax, an * off), rx, tw); vN = turnBy(turnBy(vN, ax, an * off), rx, tw);
        float wakeK = goes ? smoothstep(0.0, 0.5, uMake.w - 0.5 * aR.z) : smoothstep(0.0, 0.3, uMake.w - 0.7 * aR.z);
        vec3 p = mix(h, c, k) + (vec3(aR.z, aR.x, aR.y) - 0.5) * vec3(2.6, 2.2, 1.0) * q * off * 2.0; float face = uMake.z + (goes ? -0.04 : 0.05); if (off > 0.02) p.z = goes ? min(p.z, face) : max(p.z, face);
        w.xyz = p + l * mix(1.0, goes ? 1.0 : 1.3, off) * mix(wakeK, 1.0, k); }
      vMade = vec2(goes ? smoothstep(0.0, 0.2, uMake.x - rel + 0.2) * k : q < 1.0 ? smoothstep(0.75, 1.0, q) : exp(-1.7 * since), off); if (!goes && q >= 1.0) vMade.y = -exp(-9.0 * since); }
    vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HEAD = 'varying vec3 vW, vN; varying vec2 vUv;\n';
const sm = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: HEAD + frag, uniforms, ...extra });
const tex = (t) => ({ value: t });
const black = new THREE.MeshBasicMaterial({ color: 0x000000 });

// weathered stone (the Tripo pieces). cut: the rose wall came with magenta where its glass goes; that is cut away.
export function stone(src, { cut = false, inside = true, sun = false, lan = false, out = false } = {}) {   // out: it stands outside the hall, in the open sun
  const u = { ...U, tBase: tex(src.map), tNorm: tex(src.normalMap), uCut: { value: cut ? 1 : 0 } };
  const main = sm(LIGHT + /* glsl */`uniform sampler2D tBase, tNorm; uniform float uCut;
    void main() { vec4 b = texture2D(tBase, vUv); float mg = min(b.r, b.b) - b.g; if (uCut > 0.5 && mg > 0.08) discard; vec3 alb = b.rgb;
      if (uCut > 0.5) { float l = dot(alb, vec3(0.3, 0.6, 0.1)); alb = mix(alb, l * vec3(1.0, 0.86, 0.62), smoothstep(-0.08, 0.06, mg)); }
      vec3 N = normalize(vN); N = bump(N, vW, vUv, texture2D(tNorm, vUv).xyz * 2.0 - 1.0); vec3 p = vW + N * 0.08;
      vec3 L = ${out ? 'sunFree() * sunOut(p) * max(dot(N, uSunD), 0.0)' : 'sunShell(p, sunSoft(p)) * sunIn(p) * max(dot(N, uSunD), 0.0) + lanAt(p, lanSoft(p)) * max(dot(N, uLanD), 0.0) + animalCast(p, N) + waterLight(vW, N) * mix(vec3(2.6, 1.45, 0.55), vec3(1.2, 0.65, 2.3), ripple2(vec2((vW.z + vW.x) * 0.45, 3.0)))'} + ambient(N);
      L /= 1.0 + 0.16 * dot(L, vec3(0.333));                                       // strong light eases off, so moss and flowers in full sun keep their colour
      gl_FragColor = vec4(${out ? 'hazed(alb * L * mix(0.5, 1.0, smoothstep(0.0, 0.5, vW.y)), vW)' : 'alb * L'}, 1.0); }`, u);
  if (out) return { main };
  const mask = cut ? sm(`uniform sampler2D tBase; void main() { vec4 b = texture2D(tBase, vUv); if (min(b.r, b.b) - b.g > 0.08) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }`, { tBase: u.tBase }) : black;
  const mirror = sm(LIGHT + /* glsl */`uniform sampler2D tBase; uniform float uCut;
    void main() { vec4 b = texture2D(tBase, vUv); float mg = min(b.r, b.b) - b.g; if (uCut > 0.5 && mg > 0.08) discard; vec3 N = normalize(vN), p = vW + N * 0.08;
      vec3 L = sunShell(p, 2.5) * sunIn1(p) * max(dot(N, uSunD), 0.0) + lanAt(p, 2.5) * max(dot(N, uLanD), 0.0) + ambient(N); L /= 1.0 + 0.16 * dot(L, vec3(0.333));
      gl_FragColor = vec4(b.rgb * L, 1.0); }`, u);
  const m = { main, mirror }; if (inside) m.inside = black; if (sun) m.sun = mask; if (lan) m.lan = mask; return m;
}

// the rock of the sea stacks: dark bedded stone against the evening, its sun side edged with gold, turf where it is flat enough to
// hold soil, surf white round its foot. Far off it takes the colour of the sky that stands behind it, so it recedes and never
// turns into a pale board.
export function rock() {
  const main = sm(LIGHT + /* glsl */`uniform sampler2D tSky;
    float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    void main() { vec3 N = normalize(vN), p = vW, to = p - cameraPosition; float far = length(to); vec3 V = -to / far;
      float a = n3(p * 0.23), b = n3(p * 1.1), c = n3(p * 4.0), bi = floor(vUv.x), bf = fract(vUv.x), tone = h3(vec3(bi, 1.0, 2.0)), streak = n3(vec3(p.x * 0.9, p.y * 0.07, p.z * 0.9));
      N = normalize(N + 0.5 * (vec3(n3(p * 1.3 + 3.0), n3(p * 1.3 + 7.0), n3(p * 1.3 + 11.0)) - 0.5) + 0.22 * (vec3(n3(p * 5.0 + 3.0), n3(p * 5.0 + 7.0), n3(p * 5.0 + 11.0)) - 0.5));
      vec3 alb = mix(vec3(0.075, 0.050, 0.052), vec3(0.25, 0.155, 0.11), 0.6 * tone + 0.4 * a) * (0.65 + 0.7 * b) * (0.85 + 0.3 * c);
      alb *= mix(mix(0.45, 1.0, smoothstep(0.0, 0.16, bf)), 0.82, smoothstep(60.0, 170.0, far)) * mix(0.55, 1.0, streak) * (1.0 - 0.65 * vUv.y);                                       // the shadowed foot of each bed, rain streaks, dark joints
      alb = mix(alb, vec3(0.075, 0.12, 0.035) * (0.6 + 0.9 * b), smoothstep(0.45, 0.8, N.y + 0.45 * (a - 0.5)) * smoothstep(2.5, 5.0, p.y));   // turf
      alb *= mix(0.4, 1.0, smoothstep(0.1, 1.8 + a, p.y));
      vec3 sun = sunFree() * sunOut(p); vec3 col = alb * (sun * max(dot(N, uSunD), 0.0) * 1.15 + ambient(N) * 1.25);
      col += sun * vec3(0.075, 0.045, 0.03) * pow(1.0 - abs(dot(N, V)), 3.0) * smoothstep(-0.2, 0.9, dot(-V, uSunD));                            // the low sun catching its edges
      float surf = smoothstep(0.5, 0.0, p.y + 0.4 * n3(vec3(p.x * 0.8, uT * 0.55, p.z * 0.8)) - 0.2) * smoothstep(0.45, 0.8, n3(vec3(p.x * 3.4 + uT * 0.4, p.y * 4.0, p.z * 3.4))) * smoothstep(190.0, 60.0, far);
      col = mix(col, vec3(0.55, 0.38, 0.40), surf * 0.55);
      // the sky just over the horizon in this direction (as sky.js paints it)
      float az = acos(clamp(dot(normalize(to.xz), normalize(uSunD.xz)), -1.0, 1.0)) / 3.14159; vec3 sky = pow(texture2D(tSky, vec2(1.0 - az * 0.94 - 0.03 + uT * 0.0006, 0.13)).rgb, vec3(2.2)) * vec3(0.92, 0.9, 1.06) * (0.46 + 0.4 * pow(1.0 - az, 2.0));
      sky = mix(sky, vec3(0.30, 0.16, 0.27), 0.45);
      col = mix(sky, col, mix(0.22, 1.0, exp(-max(far - 35.0, 0.0) / 210.0)));
      col = mix(col, sky * 1.55, 0.35 * smoothstep(7.0, 0.0, p.y) * smoothstep(60.0, 200.0, far));                                              // sea mist at the foot of the far ones
      gl_FragColor = vec4(col, 1.0); }`, { ...U });
  return { main };
}

// window glass: lit from behind. rect = the part of the picture this pane shows; the rose also burns where the sun stands behind it
export function pane(map, rect, { gain = 1.5, hot = 0, sun = false, lan = false } = {}) {
  const u = { ...U, tGlass: tex(map), uRect: { value: new THREE.Vector4(...rect) }, uGain: { value: gain }, uHot: { value: hot } };
  const main = sm(LIGHT + /* glsl */`uniform sampler2D tGlass; uniform vec4 uRect; uniform float uGain, uHot;
    void main() { vec3 c = texture2D(tGlass, mix(uRect.xy, uRect.zw, vUv)).rgb; vec3 V = normalize(vW - cameraPosition); float a = max(dot(V, uSunD), 0.0);
      vec3 col = c * uGain + (c * 0.6 + 0.4 * dot(c, vec3(0.34))) * cSun * uHot * (0.05 * pow(a, 30.0) + 0.3 * pow(a, 300.0) + 2.2 * pow(a, 3000.0));
      gl_FragColor = vec4(col, 1.0); }`, u, { side: THREE.DoubleSide });
  const through = sm(`uniform sampler2D tGlass; uniform vec4 uRect; void main() { vec3 c = texture2D(tGlass, mix(uRect.xy, uRect.zw, vUv)).rgb; gl_FragColor = vec4(pow(c, vec3(0.85)) * 1.25, 1.0); }`, { tGlass: u.tGlass, uRect: u.uRect }, { side: THREE.DoubleSide });
  const m = { main }; if (sun) m.sun = through; if (lan) { m.lan = through; m.inside = through; } return m;   // a pane of the left wall also stains what little sun slants in through it
}

// Leaded glass, pane by pane. tPane (public/tex/panes-*.webp): R, G = two chances belonging to the pane, B = lead. Each pane sits a
// little out of true, so the panes catch the light one after another as the animal moves; each has its own depth of colour and
// the streaks of its making, and shows something of the hall through it. The lead between is dark, stands proud and takes a gleam.
const GLASS = /* glsl */`
  uniform sampler2D tPane;
  uniform float uCalm;      // for a pale animal: takes the glare out of the sun on it, so its panes keep their own colours
  vec3 glassLit(vec3 base, vec3 N, vec3 V, float glow) { vec3 pd = texture2D(tPane, vUv).rgb; float lead = smoothstep(0.14, 0.46, pd.b);
    vec3 dx = dFdx(vW), dy = dFdy(vW), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1), hx = dFdx(lead), hy = dFdy(lead);
    vec3 Nl = normalize(abs(det) * N - 0.016 * sign(det) * (hx * r1 + hy * r2) + N * 1e-9);
    vec3 k = vec3(pd.r, pd.g, fract(pd.r * 7.31 + pd.g * 3.77)) - 0.5, Np = normalize(N + k * 0.8);
    float an = pd.r * 6.283; vec2 q = mat2(cos(an), -sin(an), sin(an), cos(an)) * vUv; float streak = ripple2(q * vec2(230.0, 55.0)) * 0.65 + ripple2(q * vec2(560.0, 300.0) + 7.0) * 0.35;
    vec3 paneC = base * (0.35 + 1.5 * base) * (0.72 + 0.56 * pd.g) * (0.66 + 0.68 * streak);
    vec3 S = sunShell(vW, 1.5); float Sl = dot(S, vec3(0.3, 0.55, 0.15)); S = mix(S, vec3(Sl), 0.55 * uCalm) / (1.0 + 0.55 * uCalm * Sl); vec3 A = ambient(N) + lanAt(vW, 3.0) * 0.5 + animalLight(vW, N) * 0.12; float nl = dot(N, uSunD), back = pow(max(dot(-V, uSunD) * 0.5 + 0.5, 0.0), 2.0);
    vec3 T = refract(-V, Np, 0.72); vec3 seen = mix(vec3(0.85, 0.40, 0.26), vec3(0.20, 0.34, 0.90), smoothstep(-0.45, 0.6, T.y)) + vec3(2.6, 1.5, 0.55) * pow(max(dot(T, uSunD), 0.0), 10.0) + vec3(1.2, 0.35, 1.3) * pow(max(dot(T, uLanD), 0.0), 5.0);
    vec3 col = paneC * (glow * 0.85 + A * 1.35 + seen * 0.55) + paneC * S * (0.22 + 0.5 * max(nl, 0.0) + (0.25 + 1.1 * back) * max(-nl, 0.0));
    float f = pow(1.0 - max(dot(N, V), 0.0), 3.0); vec3 R = reflect(-V, Np), sky = normalize(vec3(0.3, 0.75, 0.55));
    float glint = pow(max(dot(R, uLanD), 0.0), 40.0) * 2.4 + pow(max(dot(R, sky), 0.0), 55.0) * 1.8 + pow(max(dot(R, uSunD), 0.0), 40.0) * 3.0;
    col += (vec3(1.0, 0.9, 0.78) * glint + S * (0.3 * f * (0.4 + base)) + ambient(R) * f * 1.4) * (0.35 + 0.65 * base);
    vec3 H = normalize(V + uSunD), came = vec3(0.030, 0.022, 0.018) * (0.7 + A * 2.2) + vec3(1.0, 0.72, 0.36) * (S * 0.55 * pow(max(dot(Nl, H), 0.0), 18.0) + 0.55 * pow(max(dot(reflect(-V, Nl), sky), 0.0), 14.0) + 0.05 * pow(1.0 - max(dot(Nl, V), 0.0), 2.0));
    // with the light behind it the lead runs gold, most where the body turns away, and a thin line of gold goes round the whole of it
    float behind = pow(max(dot(-V, uSunD), 0.0), 3.0), side = pow(max(dot(-V, uLanD), 0.0), 4.0) * 0.4, turned = 1.0 - max(dot(N, V), 0.0), gild = (behind + side) * (0.5 + 0.45 * min(Sl, 3.0));
    came += vec3(1.0, 0.58, 0.17) * gild * (0.05 + 1.5 * turned * turned);
    col += vec3(1.0, 0.62, 0.22) * gild * 1.2 * pow(turned, 6.0);
    return mix(col, came, lead * 0.95); }`;
// the same glass as the water shows it: its colours and its lead, without the glints and the look through
const GLASS_FAR = /* glsl */`
  uniform sampler2D tPane;
  vec3 glassFar(vec3 base, vec3 N, float glow) { vec3 paneC = base * (0.35 + 1.5 * base), col = paneC * (glow * 0.85 + ambient(N) * 1.35 + lanAt(vW, 3.0) * 0.68 + 0.38) + paneC * sunShell(vW, 2.5) * (0.35 + 0.5 * max(dot(N, uSunD), 0.0));
    return mix(col, vec3(0.035, 0.026, 0.02), smoothstep(0.14, 0.46, texture2D(tPane, vUv).b) * 0.9); }`;
// the shadow and stain an animal throws: its colours, with the lead dark in them
const TINT = `uniform sampler2D tBase, tPane; vec3 tintOf(vec2 uv) { vec3 c = texture2D(tBase, uv).rgb; return clamp(pow(c, vec3(0.75)) * 1.15, 0.0, 1.0) * (1.0 - 0.85 * smoothstep(0.14, 0.46, texture2D(tPane, uv).b)); }`;

// own colours for the panes of a body painted too much in one: list = [up to this chance, r, g, b]; panes past the last keep their paint.
// Its white and black parts, and what was painted blue or green, stay as they are. Used for every picture of the body: the view, the water, the stain in the sun.
const leanOf = (list) => !list ? 'vec3 own(vec3 b, vec2 uv) { return b; }' : `uniform sampler2D tOwn; vec3 own(vec3 b, vec2 uv) { float h = texture2D(tOwn, uv).r, hi = max(b.r, max(b.g, b.b)), sat = (hi - min(b.r, min(b.g, b.b))) / max(hi, 1e-3), l = dot(b, vec3(0.3, 0.55, 0.15));
  vec3 c = ${list.map(([to, r, g, bl]) => `h < ${to.toFixed(3)} ? vec3(${[r, g, bl].map((x) => x.toFixed(3)).join(', ')}) : `).join('')}vec3(-1.0); if (c.r < 0.0) return b; return mix(b, c * (l * 1.5 + 0.12 * smoothstep(0.02, 0.10, l)), 0.86 * smoothstep(0.25, 0.6, sat) * smoothstep(-0.05, 0.12, (b.r - b.b) / max(hi, 1e-3)) * smoothstep(0.015, 0.06, l)); }`;

export function glassBody(src, panes, { glow = 0.42, made = false, lean = null, calm = 0 } = {}) {
  // made: this body is put together out of a window's panes (VERT_MADE). uClip only says which side of the glass counts
  const u = { ...U, tBase: tex(src.map), tNorm: tex(src.normalMap), tPane: tex(panes), uGlow: { value: glow } }, more = made ? { vertexShader: VERT_MADE, side: THREE.DoubleSide } : {}, V2 = made ? 'varying vec2 vMade;\n' : '', FACE = made ? 'if (!gl_FrontFacing) N = -N;' : '';
  u.uCalm = { value: calm }; if (lean) u.tOwn = u.tPane; const OWN = leanOf(lean) + '\n';
  if (made) { u.uMake = { value: new THREE.Vector4(0, 1, 0, 0) }; u.uHome = { value: new THREE.Vector4() }; u.uClip = { value: new THREE.Vector3(-1e4, 1, 0) }; }
  // a loose pane is lit through like the window it came from; as it sets, a flash, and its lead cools from molten gold through red to dark
  // its panes keep the many colours they were painted with, whatever the colour of the light on them; some lean to gold, some to violet or sea green
  const HEAT = made ? /* glsl */`vec3 pt = texture2D(tPane, vUv).rgb, LU = vec3(0.3, 0.55, 0.15); float ld = smoothstep(0.14, 0.46, pt.b), hot = vMade.x, loose = max(vMade.y, 0.0), set = max(-vMade.y, 0.0);
      vec3 lean = pt.r < 0.24 ? vec3(1.45, 0.82, 0.12) : pt.r < 0.42 ? vec3(0.62, 0.22, 1.85) : pt.r < 0.54 ? vec3(0.10, 0.95, 1.30) : vec3(1.0), pc = base * (0.55 + 0.95 * base); pc = mix(pc, (dot(pc, LU) * 0.8 + 0.10) * lean, pt.r < 0.54 ? 0.62 : 0.0);
      col = mix(col, pc * min(dot(col, LU) / max(dot(base * (0.35 + 1.5 * base), LU), 0.03), 2.4) * 0.85, 0.76 * (1.0 - ld));
      col = mix(col, (pc * 2.5 + 0.03) * (1.0 - 0.8 * ld), loose * 0.85) + (pc * 1.5 + vec3(0.5, 0.3, 0.1)) * set * 0.8;
      col += ld * hot * hot * mix(vec3(1.7, 0.26, 0.03), vec3(4.4, 2.0, 0.5), hot * hot);` : '';
  const main = sm(LIGHT + GLASS + V2 + OWN + /* glsl */`uniform sampler2D tBase, tNorm; uniform float uGlow;
    void main() { vec3 base = own(texture2D(tBase, vUv).rgb, vUv); vec3 N = normalize(vN); ${FACE} N = bump(N, vW, vUv, texture2D(tNorm, vUv).xyz * 2.0 - 1.0); vec3 V = normalize(cameraPosition - vW);
      vec3 col = glassLit(base, N, V, uGlow); ${HEAT}
      gl_FragColor = vec4(col, 1.0); }`, u, more);
  const tint = sm(OWN + TINT.replace('texture2D(tBase, uv).rgb', 'own(texture2D(tBase, uv).rgb, uv)') + ` void main() { gl_FragColor = vec4(tintOf(vUv), 1.0); }`, made ? { tBase: u.tBase, tPane: u.tPane, uMake: u.uMake, uHome: u.uHome } : { tBase: u.tBase, tPane: u.tPane, tOwn: u.tPane }, more);
  const mirror = sm(LIGHT + GLASS_FAR + V2 + OWN + /* glsl */`uniform sampler2D tBase; uniform float uGlow;
    void main() { vec3 base = own(texture2D(tBase, vUv).rgb, vUv), N = normalize(vN); ${FACE} vec3 col = glassFar(base, N, uGlow); ${HEAT}
      gl_FragColor = vec4(col, 1.0); }`, u, more);
  return { main, mirror, inside: tint };
}

// the swallows: one sculpted bird, many of them; the model lies with its head along +y, its back to -z and its wings along x.
// Each wing turns about the line of the body, more the further out, the tips a little late; birds flap in bursts and glide between.
export function glassBird(src, panes, { glow = 0.5 } = {}) {
  const u = { ...U, uCalm: { value: 0 }, tBase: tex(src.map), tNorm: tex(src.normalMap), tPane: tex(panes), uGlow: { value: glow } };
  const vert = /* glsl */`attribute vec2 aPh; uniform float uT; varying vec3 vW, vN; varying vec2 vUv;
    void main() { vUv = uv; vec3 p = position, n = normal; float sx = p.x - 0.03, r = max(abs(sx) - 0.035, 0.0), k = r / 0.46, sg = sign(sx);
      float ph = aPh.x, env = aPh.y, a = (0.8 * sin(ph) * env + mix(0.17, 0.10, env)) * pow(k, 0.85) + 0.3 * sin(ph - 1.1) * env * k * k;
      float c = cos(a), sn = sin(a); p.x = 0.03 + sg * (0.035 * step(0.035, abs(sx)) + min(abs(sx), 0.035) * step(abs(sx), 0.035) + r * c) + sg * 0.0; p.z = p.z * mix(1.0, c, step(0.001, r)) - r * sn;
      n = vec3(n.x * c + sg * n.z * sn * step(0.001, r), n.y, n.z * c - sg * n.x * sn * step(0.001, r));
      vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const main = new THREE.ShaderMaterial({ vertexShader: vert, uniforms: u, fragmentShader: HEAD + LIGHT + GLASS + /* glsl */`uniform sampler2D tBase, tNorm; uniform float uGlow;
    void main() { vec3 base = texture2D(tBase, vUv).rgb; vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; N = bump(N, vW, vUv, texture2D(tNorm, vUv).xyz * 2.0 - 1.0);
      gl_FragColor = vec4(glassLit(base, N, normalize(cameraPosition - vW), uGlow), 1.0); }`, side: THREE.DoubleSide });
  const tint = new THREE.ShaderMaterial({ vertexShader: vert, uniforms: u, fragmentShader: HEAD + TINT + ` void main() { gl_FragColor = vec4(tintOf(vUv), 1.0); }`, side: THREE.DoubleSide });
  const mirror = new THREE.ShaderMaterial({ vertexShader: vert, uniforms: u, fragmentShader: HEAD + LIGHT + GLASS_FAR + /* glsl */`uniform sampler2D tBase; uniform float uGlow;
    void main() { vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; gl_FragColor = vec4(glassFar(texture2D(tBase, vUv).rgb, N, uGlow), 1.0); }`, side: THREE.DoubleSide });
  return { main, mirror, inside: tint };
}

// splinters of coloured glass (thrown when the stag breaks out of the rose): each a pane of its own colour with a dark lead edge,
// thin, turning, the colour burning when the sun is behind it. uv.x runs 0 at the rim to 1 in the middle of the pane.
export function shardGlass() {
  const vert = /* glsl */`varying vec3 vW, vN, vC; varying vec2 vUv;
    void main() { vUv = uv; vC = instanceColor; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const main = new THREE.ShaderMaterial({ vertexShader: vert, uniforms: { ...U }, fragmentShader: 'varying vec3 vC;\n' + HEAD + LIGHT + /* glsl */`
    void main() { vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 V = normalize(cameraPosition - vW); float lead = smoothstep(0.16, 0.1, vUv.x);
      vec3 S = sunShell(vW, 1.5); float back = pow(max(dot(-V, uSunD) * 0.5 + 0.5, 0.0), 2.0), nv = abs(dot(N, V)), sp = pow(max(dot(N, normalize(V + uSunD)), 0.0), 90.0);
      vec3 pane = vC * (0.55 + 0.5 * vUv.x) * (0.75 + ambient(N) * 1.2 + S * (0.5 + 1.6 * back)) + mix(vC, vec3(1.0), 0.6) * (pow(1.0 - nv, 2.0) * 0.5 + sp * 3.0) * (0.4 + S);
      vec3 came = vec3(0.07, 0.055, 0.04) + vec3(1.0, 0.8, 0.45) * sp * (0.5 + S);
      gl_FragColor = vec4(mix(pane, came, lead), 1.0); }`, side: THREE.DoubleSide });
  return { main };
}
