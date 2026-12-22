// The stone and glass of the hall as a coarse solid map (0.25 m cells, baked from the models), so that what
// flies loose in it (splinters of glass, dust) meets the walls, the arches and the fallen stone instead of passing through them.
import DATA from './solid-data.js';

export async function loadSolid() {
  const { cs, X0, Y0, Z0, nx, ny, nz } = DATA; let bits = null;
  try { const bin = Uint8Array.from(atob(DATA.gz), (c) => c.charCodeAt(0)); bits = new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); } catch (e) { bits = null; }   // no map: nothing is stopped
  const cell = (i, j, l) => { if (i < 0 || j < 0 || l < 0 || i >= nx || j >= ny || l >= nz) return false; const k = (l * ny + j) * nx + i; return (bits[k >> 3] >> (k & 7) & 1) === 1; };
  return { ok: !!bits,
    at(x, y, z) { return !!bits && cell(Math.floor((x - X0) / cs), Math.floor((y - Y0) / cs), Math.floor((z - Z0) / cs)); },
    // which way the surface at (x, y, z) faces, from where the solid cells round it lie. False if it cannot be told
    normal(x, y, z, out) { if (!bits) return false; const ci = Math.floor((x - X0) / cs), cj = Math.floor((y - Y0) / cs), cl = Math.floor((z - Z0) / cs); let ax = 0, ay = 0, az = 0;
      for (let l = -2; l <= 2; l++) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (cell(ci + i, cj + j, cl + l)) { ax -= i; ay -= j; az -= l; }
      const n = Math.hypot(ax, ay, az); if (n < 1.5) return false; out.set(ax / n, ay / n, az / n); return true; } };
}
