// The evening sky over the open roof: gold where the sun is, rose and violet above, lit clouds.
import * as THREE from 'three';
import { U } from './light.js';
import { reg } from './mats.js';

export function makeSky({ scene }) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSunD: U.uSunD, uT: U.uT, tSky: U.tSky, uHas: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`varying vec3 vD; uniform vec3 uSunD; uniform float uT, uHas; uniform sampler2D tSky;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 11.3; a *= 0.5; } return s; }
      void main() { vec3 d = normalize(vD); float h = max(d.y, 0.0), a = max(dot(d, uSunD), 0.0), az = dot(normalize(d.xz), normalize(uSunD.xz)) * 0.5 + 0.5;
        vec3 low = mix(vec3(0.62, 0.30, 0.34), vec3(1.5, 0.78, 0.36), pow(az, 2.2)), high = mix(vec3(0.10, 0.12, 0.34), vec3(0.30, 0.22, 0.44), az);
        vec3 c = mix(low, high, pow(h, 0.55)); c += vec3(1.5, 0.9, 0.42) * pow(a, 40.0) + vec3(9.0, 6.5, 3.6) * pow(a, 1400.0); c *= 0.6;
        // clouds: flat-bottomed drifts, their undersides lit gold and rose by the low sun
        vec2 q = d.xz / (d.y + 0.16) * 1.15 + vec2(uT * 0.004, 0.0); float n = fbm(q), m = fbm(q * 2.7 + 4.0), cl = smoothstep(0.46, 0.72, n * 0.72 + m * 0.28) * smoothstep(0.0, 0.14, d.y);
        vec3 lit = mix(vec3(0.95, 0.52, 0.48), vec3(2.3, 1.35, 0.65), pow(az, 1.6)) * (0.55 + 0.75 * smoothstep(0.5, 0.8, n)); vec3 shade = vec3(0.26, 0.2, 0.36);
        c = mix(c, mix(shade, lit, smoothstep(0.35, 0.75, m + 0.25 * az)), cl * 0.88);
        if (uHas > 0.5) { float az2 = acos(clamp(dot(normalize(d.xz), normalize(uSunD.xz)), -1.0, 1.0)) / 3.14159, el = asin(clamp(d.y, -1.0, 1.0)) / 1.5708;
          vec2 uvS = vec2(1.0 - az2 * 0.94 - 0.03 + uT * 0.0006, clamp(pow(max(el, 0.0), 0.6) * 1.12 + 0.02, 0.0, 1.0)); vec3 p = texture2D(tSky, uvS).rgb; p = pow(p, vec3(2.2));
          c = p * vec3(0.92, 0.9, 1.06) * (0.46 + 0.4 * pow(1.0 - az2, 2.0)) + vec3(1.5, 0.9, 0.42) * pow(a, 40.0) * 0.5 + vec3(9.0, 6.5, 3.6) * pow(a, 1400.0);
          c = mix(c, vec3(1.0, 0.5, 0.3) * (0.4 + 0.5 * (1.0 - az2)), smoothstep(0.06, -0.02, d.y) * 0.85); }
        gl_FragColor = vec4(c, 1.0); }` });
  new THREE.TextureLoader().load('tex/sky.webp', (t) => { t.wrapS = THREE.MirroredRepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; mat.uniforms.tSky.value = t; mat.uniforms.uHas.value = 1; });
  const mesh = reg(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat), { main: mat }); mesh.frustumCulled = false; mesh.renderOrder = -10; scene.add(mesh);
  return { mesh, mat };
}
