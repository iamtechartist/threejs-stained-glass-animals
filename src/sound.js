// The sound of the hall, all made here: a slow chord held in a long stone echo, air moving, and glass. Every footfall on the
// water rings a small glass bell (each animal has its own notes), the rose breaks with a crash of splinters, a touch on the
// water drips. Nothing plays before the visitor's first click (the Enter button, or the sound button).
import * as THREE from 'three';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// D dorian. Four chords, each held a while: low root, fifth, and two colours above
const CHORDS = [[38, 50, 57, 65, 69, 76], [34, 46, 53, 62, 65, 72], [41, 48, 57, 60, 67, 72], [36, 48, 55, 62, 64, 71]];
const TUNE = { fox: [81, 84, 86, 84, 81, 79, 81, 77], hare: [89, 93, 91, 96, 93, 89], stag: [50, 57, 62, 57], heron: [79, 76] };
export function makeSound(camera) {
  let ctx = null, master = null, wet = null, dry = null, padBus = null, chord = 0, nextChord = 0, lastTing = 0, n = { fox: 0, hare: 0, stag: 0, heron: 0 };
  const v = new THREE.Vector3(), api = { on: false };
  function begin() { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0; const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; master.connect(comp).connect(ctx.destination);
    dry = ctx.createGain(); dry.gain.value = 0.8; dry.connect(master);
    // the stone echo: five seconds of falling noise, darker as it dies
    const len = Math.round(ctx.sampleRate * 5.2), ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len, a = 0.06 + 0.5 * t; lp += ((Math.random() * 2 - 1) - lp) * (1 - a * 0.9); d[i] = lp * Math.pow(1 - t, 2.6) * (i < 400 ? i / 400 : 1); } }
    const conv = ctx.createConvolver(); conv.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.5; wet.connect(conv).connect(master);
    // the held chord goes through a soft filter that opens and closes very slowly
    padBus = ctx.createBiquadFilter(); padBus.type = 'lowpass'; padBus.frequency.value = 780; padBus.Q.value = 0.4; const pg = ctx.createGain(); pg.gain.value = 0.5; padBus.connect(pg); pg.connect(dry); pg.connect(wet);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.05; lg.gain.value = 260; lfo.connect(lg).connect(padBus.frequency); lfo.start();
    // air in a big roofless room
    const nb = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = b * 3.2; } for (let i = 0; i < 2000; i++) { const k = i / 2000; nd[i] = nd[i] * k + nd[nd.length - 2000 + i] * (1 - k); }
    const air = ctx.createBufferSource(); air.buffer = nb; air.loop = true; air.loopEnd = (nd.length - 2000) / ctx.sampleRate; const af = ctx.createBiquadFilter(); af.type = 'bandpass'; af.frequency.value = 420; af.Q.value = 0.4; const ag = ctx.createGain(); ag.gain.value = 0.22; air.connect(af).connect(ag).connect(dry); air.start();
    nextChord = ctx.currentTime + 0.1; }
  function hold() { const t = ctx.currentTime, notes = CHORDS[chord % CHORDS.length], LEN = 13; chord++; nextChord = t + LEN;
    notes.forEach((m, i) => { const g = ctx.createGain(), lvl = (i < 2 ? 0.075 : 0.05) * (i === 5 ? 0.6 : 1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 4.5); g.gain.setValueAtTime(lvl, t + LEN - 1); g.gain.linearRampToValueAtTime(0, t + LEN + 6); g.connect(padBus);
      for (const det of [-5, 6]) { const o = ctx.createOscillator(); o.type = i < 2 ? 'sine' : 'triangle'; o.frequency.value = NOTE(m); o.detune.value = det + (i % 2 ? 2 : -2); o.connect(g); o.start(t); o.stop(t + LEN + 6.2); } }); }
  // where a thing in the hall sits for the ear: how loud, and how far left or right
  function ear(x, y, z) { v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); const d = v.length(); return { g: 1 / (1 + d * d / 70), pan: clamp(v.x / (d + 1.5), -0.85, 0.85) }; }
  // a small bell of glass: a note and the untuned partials a struck pane has
  function ting(f, gain, pan, when = 0, decay = 1.5, bright = 1) { if (!api.on || !ctx || gain < 0.0015) return; const t = ctx.currentTime + when; if (!when) { if (t - lastTing < 0.03) return; lastTing = t; }
    const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(dry); const s = ctx.createGain(); s.gain.value = 0.9; p.connect(s); s.connect(wet);
    [[1, 1, 1], [2.76, 0.42 * bright, 0.55], [5.4, 0.2 * bright, 0.3], [8.93, 0.08 * bright, 0.18]].forEach(([r, a, dk]) => { if (f * r > 15000) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * a, t + 0.004); g.gain.exponentialRampToValueAtTime(gain * a * 0.001, t + decay * dk + 0.05); o.connect(g).connect(p); o.start(t); o.stop(t + decay * dk + 0.1); }); }
  function hiss(gain, pan, hp, len) { const t = ctx.currentTime, nb = ctx.createBuffer(1, Math.round(ctx.sampleRate * len), ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5);
    const s = ctx.createBufferSource(); s.buffer = nb; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = ctx.createGain(); g.gain.value = gain; const p = ctx.createStereoPanner(); p.pan.value = pan; s.connect(f).connect(g).connect(p); p.connect(dry); p.connect(wet); s.start(t); }
  Object.assign(api, {
    // on: starts the sound if it never started (inside the click that asks for it)
    setOn(on) { if (on && !ctx) { try { begin(); } catch { return; } } if (!ctx) return; api.on = on; if (on) ctx.resume(); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, on ? 0.5 : 0.08); },
    update() { if (api.on && ctx && ctx.currentTime > nextChord - 0.05) hold(); },
    // a foot comes down on the water
    step(who, i, x, z) { if (!api.on) return; const e = ear(x, 0, z), T = TUNE[who]; if (who === 'fox' && i % 2) return; if (who === 'hare' && i % 2) return;
      const m = T[n[who]++ % T.length]; if (who === 'stag') { ting(NOTE(m), 0.2 * e.g, e.pan, 0, 2.4, 0.7); ting(NOTE(m + 24), 0.03 * e.g, e.pan, 0.01, 0.8, 1.4); } else ting(NOTE(m), (who === 'hare' ? 0.05 : who === 'heron' ? 0.07 : 0.06) * e.g, e.pan, 0, who === 'heron' ? 2.2 : 1.2, 1); },
    // the rose gathers light: a shimmer of small panes that climbs and thickens over `len` seconds, on a breath of air that swells with it
    gather(x, y, z, len) { if (!api.on || !ctx || len < 0.3) return; const e = ear(x, y, z), k = e.g + 0.12, t = ctx.currentTime, n = Math.round(9 * len);
      for (let i = 0; i < n; i++) { const u = (i + Math.random() * 0.6) / n; ting(1100 * Math.pow(3.6, u) * (1 + 0.06 * (Math.random() - 0.5)), (0.012 + 0.06 * u * u) * k, clamp(e.pan + Math.random() * 0.5 - 0.25, -1, 1), 0.02 + len * Math.pow(u, 0.8), 0.5 + 0.5 * Math.random(), 1.3); }
      const nb = ctx.createBuffer(1, Math.round(ctx.sampleRate * (len + 0.5)), ctx.sampleRate), d = nb.getChannelData(0), m = Math.round(ctx.sampleRate * len); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (i < m ? Math.pow(i / m, 2.4) : Math.pow(1 - (i - m) / (d.length - m), 2));
      const src = ctx.createBufferSource(); src.buffer = nb; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(5200, t + len); const g = ctx.createGain(); g.gain.value = 0.16 * k; const p = ctx.createStereoPanner(); p.pan.value = e.pan; src.connect(f).connect(g).connect(p); p.connect(dry); p.connect(wet); src.start(t); },
    // glass breaks: n splinters ringing over most of a second, and the crash itself
    shatter(x, y, z, big) { if (!api.on) return; const e = ear(x, y, z), k = big ? 1 : 0.55; hiss(0.5 * k * e.g + 0.04, e.pan, 3200, 0.5); hiss(0.25 * k * e.g, e.pan, 900, 0.22);
      for (let i = 0; i < (big ? 22 : 10); i++) ting(1400 + 4200 * Math.random() * Math.random(), (0.05 + 0.1 * Math.random()) * k * (e.g + 0.08), clamp(e.pan + Math.random() * 0.6 - 0.3, -1, 1), 0.02 + Math.random() * Math.random() * (big ? 1.1 : 0.6), 0.35 + 0.6 * Math.random(), 1.6); },
    // a splinter reaches the water
    // a splinter of glass strikes stone
    chink(x, y, z) { if (!api.on) return; const e = ear(x, y, z); ting(2600 + 3200 * Math.random(), 0.03 * e.g, e.pan, 0, 0.3, 1.5); },
    plink(x, z) { if (!api.on) return; const e = ear(x, 0, z); ting(2000 + 2600 * Math.random(), 0.035 * e.g, e.pan, 0, 0.5, 1.2); },
    // the heron's bill, or a finger, goes into the water
    drip(x, z, k = 1) { if (!api.on || !ctx) return; const e = ear(x, 0, z), t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = e.pan; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(1250, t + 0.07); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22 * k * (e.g + 0.1), t + 0.008); g.gain.exponentialRampToValueAtTime(0.0002, t + 0.16);
      o.connect(g).connect(p); p.connect(dry); p.connect(wet); o.start(t); o.stop(t + 0.2); ting(NOTE(86 + [0, 3, 5, 7, 10][Math.floor(Math.random() * 5)]), 0.05 * k * (e.g + 0.1), e.pan, 0.05, 1.8, 0.8); },
  });
  return api;
}
