// Water thrown up where something strikes it: bright drops, each drawn as a short streak along its way, falling back.
import * as THREE from 'three';

export function makeDrops(water, N = 520) {
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), show = new Float32Array(N), size = new Float32Array(N), age = new Float32Array(N);
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -50;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
  const dyn = (a, n) => new THREE.InstancedBufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPos', dyn(pos, 3)); g.setAttribute('aVel', dyn(vel, 3)); g.setAttribute('aShow', dyn(show, 1)); g.setAttribute('aSize', dyn(size, 1));
  const mat = new THREE.ShaderMaterial({ uniforms: { uH: { value: 900 }, uAsp: { value: 1.6 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aPos, aVel; attribute float aShow, aSize; uniform float uH, uAsp; varying vec2 vQ; varying float vA, vL;
      void main() { mat4 pv = projectionMatrix * modelViewMatrix; vec4 a = pv * vec4(aPos, 1.0), b = pv * vec4(aPos - aVel * 0.022, 1.0); if (b.w < 0.05) b = a;
        if (a.w < 0.05 || aShow <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float r = clamp(aSize * abs(projectionMatrix[1][1]) / a.w, 1.6 / uH, 0.012);
        vec2 d = (b.xy / b.w - a.xy / a.w) * vec2(uAsp, 1.0); float L = length(d); vec2 dir = L > 1e-5 ? d / L : vec2(0.0, 1.0), nr = vec2(-dir.y, dir.x); L = min(L, r * 7.0);
        vec2 q = vec2(mix(-r, L + r, position.x), position.y * r); vQ = q / r; vL = L / r; vA = aShow;
        gl_Position = vec4((a.xy / a.w + (dir * q.x + nr * q.y) / vec2(uAsp, 1.0)) * a.w, a.z, a.w); }`,
    fragmentShader: `varying vec2 vQ; varying float vA, vL; void main() { float dx = max(max(-vQ.x, vQ.x - vL), 0.0), d = length(vec2(dx, vQ.y)), a = smoothstep(1.0, 0.15, d) * mix(1.0, 0.25, clamp(vQ.x / max(vL, 1e-3), 0.0, 1.0)); gl_FragColor = vec4(vec3(1.0, 0.86, 0.7) * 2.3 * a * vA, 1.0); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; let next = 0;
  const R = Math.random;
  return { mesh, mat,
    // n drops from the water at (x, z): up = how high (m/s), out = how wide, (fx, fz) = a lean the way the foot was going
    splash(x, z, n, up = 1.6, out = 0.8, fx = 0, fz = 0) { for (let k = 0; k < n; k++) { const i = next, j = i * 3; next = (next + 1) % N; const a = R() * 6.283, r = R();
        pos[j] = x + Math.cos(a) * 0.07 * r; pos[j + 1] = 0.01; pos[j + 2] = z + Math.sin(a) * 0.07 * r; vel[j] = Math.cos(a) * out * r + fx * R(); vel[j + 1] = up * (0.35 + 0.75 * R()); vel[j + 2] = Math.sin(a) * out * r + fz * R(); size[i] = 0.008 + 0.016 * R() * R(); show[i] = 1; age[i] = 0; } },
    update(dt) { if (dt <= 0) return; let any = false; for (let i = 0; i < N; i++) { if (show[i] <= 0) continue; any = true; const j = i * 3; age[i] += dt; vel[j + 1] -= 7.5 * dt; const k = 1 - 0.8 * dt; vel[j] *= k; vel[j + 2] *= k;
          pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt; show[i] = Math.max(0.001, 1 - age[i] * 0.7);
          if (pos[j + 1] <= 0 && vel[j + 1] < 0) { if (i % 6 === 0) water.drop(pos[j], pos[j + 2], 0.05, 0.004); show[i] = 0; pos[j + 1] = -50; } }
      if (any || this.live) for (const n of ['aPos', 'aVel', 'aShow', 'aSize']) g.attributes[n].needsUpdate = true; this.live = any; } };
}

// Where a hoof of the stag comes down it leaves its print burning in the water: two halves of gold that cool through red and go out, in a pool of one
// of its colours. Each print is a flat square on the water; age is kept in the shader.
export function makePrints(N = 16, LIFE = 5.5) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.instanceCount = N;
  const at = new Float32Array(N * 4), col = new Float32Array(N * 3), born = new Float32Array(N).fill(-99), dyn = (a, n) => new THREE.InstancedBufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', dyn(at, 4)); g.setAttribute('aCol', dyn(col, 3)); g.setAttribute('aBorn', dyn(born, 1));
  const mat = new THREE.ShaderMaterial({ uniforms: { uNow: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: `attribute vec4 aAt; attribute vec3 aCol; attribute float aBorn; uniform float uNow; varying vec2 vQ; varying vec3 vC; varying float vA;
      void main() { vA = uNow - aBorn; vC = aCol; vQ = position.xz * 0.95; if (vA > ${LIFE.toFixed(1)} || vA < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec2 f = aAt.zw, p = aAt.xy + f * vQ.y + vec2(f.y, -f.x) * vQ.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, 0.006, p.y, 1.0); }`,
    // vQ in metres: y the way it ran. each half is a drop, its point in front, a little apart from the other
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vA; uniform float uNow;
      float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 q = vQ + 0.012 * vec2(sin(vQ.y * 21.0 + uNow * 2.3), cos(vQ.x * 19.0 - uNow * 1.9)) * min(vA, 1.0); float t = clamp((q.y + 0.17) / 0.34, 0.0, 1.0), w = 0.078 * (1.0 - 0.55 * t * t), dx = abs(abs(q.x) - 0.092 + 0.022 * t) / w, dy = max(abs(q.y) - 0.13, 0.0) / 0.05, d = length(vec2(dx, dy));
        float k = clamp(vA / ${LIFE.toFixed(1)}, 0.0, 1.0), out_ = (1.0 - k) * (1.0 - k), ember = ns(q * 34.0 + vec2(0.0, -uNow * 0.5)) * 0.6 + ns(q * 80.0 + uNow * 0.7) * 0.4, core = smoothstep(1.05, 0.7, d) * (0.16 + 1.1 * smoothstep(0.35 + 0.35 * k, 0.85, ember)), rim = exp(-pow((d - 0.92) / 0.17, 2.0)) * (0.7 + 0.6 * ember) * (0.75 + 0.5 * t), r = length(q), pool = exp(-r * r * 9.0) * smoothstep(0.95, 0.5, r), hot = exp(-vA * 1.1);
        vec3 c = mix(vec3(1.0, 0.24, 0.05), vec3(1.7, 0.95, 0.34), hot) * (core * 0.8 + rim * 1.5) + vC * pool * (0.42 + 0.7 * hot); gl_FragColor = vec4(c * out_ * smoothstep(0.0, 0.05, vA), 1.0); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; let next = 0; const TONES = [[1, .5, .1], [.75, .15, .9], [.1, .7, .95], [1, .2, .12]];
  return { mesh, mat, at, born,
    put(x, z, fx, fz) { const i = next, l = Math.hypot(fx, fz) || 1; next = (next + 1) % N; at.set([x, z, fx / l, fz / l], i * 4); col.set(TONES[i % 4], i * 3); born[i] = mat.uniforms.uNow.value; for (const n of ['aAt', 'aCol', 'aBorn']) g.attributes[n].needsUpdate = true; },
    update(dt) { mat.uniforms.uNow.value += dt; } };
}
