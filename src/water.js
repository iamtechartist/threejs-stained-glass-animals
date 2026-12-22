// The flooded floor: a few centimetres of rainwater over old flagstones. The water mirrors the hall (a second picture taken
// from under the floor), shows the lit stones beneath it, and carries rings: a small wave sheet that anything touching the
// water drops a pulse into.
import * as THREE from 'three';
import { U, LIGHT, HALL } from './light.js';
import { reg } from './mats.js';

const BOX = { x0: -9, z0: HALL.ZE - 2, w: 18, d: HALL.Z0 + 5 - (HALL.ZE - 2) }, RW = 432, RH = Math.round(RW * BOX.d / BOX.w / 8) * 8, ND = 12;
export function makeWater({ renderer, scene, phone }) {
  // ---- the wave sheet: r height, g height before, b/a slope ----
  const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping };
  let a = new THREE.WebGLRenderTarget(RW, RH, o), b = new THREE.WebGLRenderTarget(RW, RH, o);
  const drops = Array.from({ length: ND }, () => new THREE.Vector4(0, 0, 0, 0)); let nd = 0;
  const qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad);
  const step = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tA: { value: null }, uTx: { value: new THREE.Vector2(1 / RW, 1 / RH) }, uDrops: { value: drops }, uBox: { value: new THREE.Vector4(BOX.x0, BOX.z0, BOX.w, BOX.d) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tA; uniform vec2 uTx; uniform vec4 uDrops[${ND}], uBox;
      void main() { vec4 c = texture2D(tA, vUv); float l = texture2D(tA, vUv - vec2(uTx.x, 0.0)).r, r = texture2D(tA, vUv + vec2(uTx.x, 0.0)).r, d = texture2D(tA, vUv - vec2(0.0, uTx.y)).r, u = texture2D(tA, vUv + vec2(0.0, uTx.y)).r;
        float h = (2.0 * c.r - c.g + 0.16 * (l + r + d + u - 4.0 * c.r)); h *= 0.9925; vec2 p = uBox.xy + vUv * uBox.zw;
        for (int i = 0; i < ${ND}; i++) { vec4 q = uDrops[i]; if (q.w != 0.0) { vec2 e = (p - q.xy) / q.z; h += q.w * exp(-dot(e, e)); } }
        vec2 edge = min(vUv, 1.0 - vUv); h *= smoothstep(0.0, 0.02, min(edge.x, edge.y));
        gl_FragColor = vec4(h, c.r, (r - l) * 0.5 / (uTx.x * uBox.z), (u - d) * 0.5 / (uTx.y * uBox.w)); }` });

  // ---- the mirror: the hall seen from under the floor ----
  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: phone ? 0 : 2 }), mcam = new THREE.PerspectiveCamera();
  const n = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3(), cp = new THREE.Vector3(), view = new THREE.Vector3(), rot = new THREE.Matrix4(), look = new THREE.Vector3(), tgt = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), tm = new THREE.Matrix4();
  function aim(camera) { cp.setFromMatrixPosition(camera.matrixWorld); view.subVectors(O, cp).reflect(n).negate().add(O); rot.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(cp); tgt.subVectors(O, look).reflect(n).negate().add(O);
    mcam.position.copy(view); mcam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); mcam.lookAt(tgt); mcam.near = camera.near; mcam.far = camera.far; mcam.updateMatrixWorld(); mcam.projectionMatrix.copy(camera.projectionMatrix); mcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(n, O).applyMatrix4(mcam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = mcam.projectionMatrix.elements;
    q.x = (Math.sign(clip.x) + e[8]) / e[0]; q.y = (Math.sign(clip.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14]; clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - 0.003; e[14] = clip.w; }

  // ---- the floor itself ----
  const u = { ...U, tMirror: { value: mirror.texture }, uMirror: { value: tm }, tRip: { value: a.texture }, uBox: { value: new THREE.Vector4(BOX.x0, BOX.z0, 1 / BOX.w, 1 / BOX.d) }, tFloor: { value: null } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: LIGHT + /* glsl */`varying vec3 vW; uniform sampler2D tMirror, tRip, tFloor; uniform mat4 uMirror; uniform vec4 uBox;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      // old flagstones: slabs of uneven size, worn, mossy in the joints. Returns colour, and in a how deep under the water this spot lies (m)
      float gHas;      // 1 where a slab of the paving lies
      vec4 flags(vec2 p) { vec2 g = p / vec2(1.35, 0.92); g.x += floor(g.y) * 0.37; vec2 id = floor(g), f = fract(g); float r = hash(id), r2 = hash(id + 7.7);
        gHas = step(sdHall(vec2((id.x + 0.5 - id.y * 0.37) * 1.35, (id.y + 0.5) * 0.92)) + (hash(id + 3.1) - 0.5) * 2.0, 0.3);      /* the paving ends at the walls, slab by slab, raggedly */ vec2 e = min(f, 1.0 - f) * vec2(1.35, 0.92); float joint = smoothstep(0.0, 0.035, min(e.x, e.y));
        float n1 = vn(p * 3.1), n2 = vn(p * 11.0), n3 = vn(p * 0.45 + 3.0); vec3 c = mix(vec3(0.34, 0.31, 0.27), vec3(0.50, 0.46, 0.39), r) * (0.72 + 0.4 * n1) * (0.9 + 0.2 * n2);
        c = mix(vec3(0.07, 0.10, 0.04), c, joint); c = mix(c, vec3(0.13, 0.19, 0.07), smoothstep(0.62, 0.9, n3 * 0.7 + n2 * 0.3) * 0.55);
        return vec4(c, 0.05 + 0.05 * r2 + 0.05 * n3 + (1.0 - joint) * 0.03); }
      // the bed of the water anywhere: the paving, or off it the rock shelf the hall stands on, weedy, shelving away into the sea
      vec4 ground(vec2 p) { vec4 f = flags(p); if (gHas > 0.5) return f; float s = max(sdHall(p), 0.0), n1 = vn(p * 0.9), n2 = vn(p * 4.3), n3 = vn(p * 0.21 + 5.0);
        vec3 c = mix(vec3(0.27, 0.23, 0.18), vec3(0.42, 0.36, 0.27), n1) * (0.7 + 0.6 * n2); c = mix(c, vec3(0.09, 0.16, 0.07), smoothstep(0.5, 0.8, n2 * 0.4 + n3 * 0.6) * 0.75);
        return vec4(c, 0.17 + 0.1 * n1 + s * (0.1 + 0.22 * n3) + 0.012 * s * s); }
      void main() { vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
        vec2 ru = (vW.xz - uBox.xy) * uBox.zw; vec4 rp = texture2D(tRip, ru); vec2 slope = rp.ba; slope /= 1.0 + 3.5 * length(slope);      /* a steep ring still shows the hall near it, never a far dark corner of it */
        // a breath of wind over the pools: fine, slow, never a pattern
        float sd = sdHall(vW.xz), open = smoothstep(0.0, 1.0, sd), sea = smoothstep(2.0, 14.0, sd) / (1.0 + dist * 0.015);
        vec2 w1 = vW.xz * 2.3 + vec2(uT * 0.21, uT * 0.13), w2 = vW.xz * 5.1 - vec2(uT * 0.17, -uT * 0.24); slope += 0.012 * vec2(vn(w1 + 3.1) - vn(w1), vn(w1 + 9.4) - vn(w1 + 5.2)) + 0.007 * vec2(vn(w2 + 1.7) - vn(w2), vn(w2 + 6.3) - vn(w2 + 2.9));
        // out on the open sea: a low swell from three quarters, and the wind's chop
        vec2 k1 = vec2(0.31, 0.95), k2 = vec2(-0.62, 0.78), k3 = vec2(0.9, 0.44), w3 = vW.xz * 0.9 + vec2(uT * 0.3, -uT * 0.22);
        slope += sea * (0.045 * k1 * cos(dot(k1, vW.xz) * 0.55 - uT * 0.9) + 0.03 * k2 * cos(dot(k2, vW.xz) * 0.93 - uT * 1.2 + 1.7) + 0.02 * k3 * cos(dot(k3, vW.xz) * 1.7 - uT * 1.6 + 4.0) + 0.07 * vec2(vn(w3 + 3.1) - vn(w3), vn(w3 + 9.4) - vn(w3 + 5.2)));
        vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
        // the stones under the water, seen bent by it
        vec3 R = refract(-V, N, 0.752); vec4 f0 = ground(vW.xz); vec2 fp = vW.xz + R.xz / max(-R.y, 0.25) * min(f0.a, 0.5); vec4 fl = ground(fp); vec3 P = vec3(fp.x, -fl.a, fp.y);
        vec3 Ls = mix(sunShell(P, sunSoft(P)) * sunIn(P) * uSunD.y * 1.25 + lanAt(P, lanSoft(P)) * uLanD.y, sunFree() * sunOut(vW) * uSunD.y * 1.25, open) + ambient(vec3(0.0, 1.0, 0.0));
        float crest = rp.r * 26.0; vec3 thrown = animalCast(P, vec3(0.0, 1.0, 0.0)); Ls += thrown; vec3 under = fl.rgb * Ls * (1.0 + clamp(crest, -0.12, 1.2)) * exp(-fl.a * vec3(2.2, 1.2, 1.6));          // rings gather the light on the bed
        under = mix(vec3(0.016, 0.050, 0.066) * (0.5 + 0.5 * sunOut(vW)), under, exp(-max(fl.a - 0.2, 0.0) * 0.8));                                  // deep water has its own colour
        // and the animals' colour lying on the face of the water round them
        under += thrown * 0.03 * (1.0 + clamp(crest, 0.0, 1.5));
        // the hall in the water
        vec4 mc = uMirror * vec4(vW, 1.0); vec2 mu = mc.xy / mc.w + N.xz * (0.55 / (1.0 + dist * 0.12)); vec3 refl = texture2D(tMirror, clamp(mu, 0.001, 0.999)).rgb;
        float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 col = mix(under, refl, F);
        // the sun's own glitter on the rings
        vec3 H = normalize(V + uSunD); vec3 S = mix(sunShell(vW, 1.0) * sunIn1(vW), sunFree() * sunOut(vW), open); col += mix(S, vec3(dot(S, vec3(0.333))) * vec3(1.0, 0.8, 0.5), 0.6) * 1.6 * pow(max(dot(N, H), 0.0), 1600.0);
        gl_FragColor = vec4(hazed(col, vW), 1.0); }` });
  const mesh = reg(new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2).translate(0, 0, -5), mat), { main: mat, mirror: null }); scene.add(mesh);

  return { mesh, mirror, mcam, BOX, mat,
    // something touches the water at (x, z): r = how wide (m), k = how hard
    drop(x, z, r = 0.12, k = 0.012) { if (nd < ND) drops[nd++].set(x, z, r, k); },
    setSize(w, h) { mirror.setSize(Math.max(2, Math.round(w * 0.6)), Math.max(2, Math.round(h * 0.6))); },
    waves() { step.uniforms.tA.value = a.texture; quad.material = step; renderer.setRenderTarget(b); renderer.render(qs, qcam); [a, b] = [b, a]; u.tRip.value = a.texture; for (let i = 0; i < nd; i++) drops[i].w = 0; nd = 0; },
    aim };
}
