import { BAR, BEAT, DURATION, KICKS, renderMusic } from "./music";

export const FPS = 30;
const TITLE = "ZAYORA MUSIC";
const W = 1280, H = 720, N = 2048, BANDS = 72;
const canvas = document.createElement("canvas");
canvas.width = W; canvas.height = H;
document.body.append(canvas);
const g = canvas.getContext("2d")!;
const small = document.createElement("canvas");
small.width = W / 4; small.height = H / 4;
const sg = small.getContext("2d")!;

let spectra: Float32Array[] = [], waves: Float32Array[] = [], level: number[] = [], travel: number[] = [];

function fft(re: Float32Array, im: Float32Array) {
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < N; i += len)
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + len / 2;
        const x = re[q]! * c - im[q]! * s, y = re[q]! * s + im[q]! * c;
        re[q] = re[p]! - x; im[q] = im[p]! - y; re[p] = re[p]! + x; im[p] = im[p]! + y;
      }
  }
}

function analyse(buf: AudioBuffer) {
  const l = buf.getChannelData(0), r = buf.getChannelData(1);
  const frames = Math.ceil(DURATION * FPS);
  let prev = new Float32Array(BANDS), dist = 0;
  for (let f = 0; f < frames; f++) {
    const start = Math.floor((f / FPS) * buf.sampleRate);
    const re = new Float32Array(N), im = new Float32Array(N), wave = new Float32Array(256);
    let sum = 0;
    for (let i = 0; i < N; i++) {
      const v = ((l[start + i] ?? 0) + (r[start + i] ?? 0)) / 2;
      re[i] = v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
      sum += v * v;
      if (i % 8 === 0) wave[i / 8] = v;
    }
    fft(re, im);
    const bands = new Float32Array(BANDS);
    for (let b = 0; b < BANDS; b++) {
      const lo = Math.floor(2 * Math.pow(400, b / BANDS)), hi = Math.max(lo + 1, Math.floor(2 * Math.pow(400, (b + 1) / BANDS)));
      let m = 0;
      for (let k = lo; k < hi; k++) m = Math.max(m, Math.hypot(re[k]!, im[k]!));
      const db = 20 * Math.log10(m / (N / 4) + 1e-6) + b * 0.25;
      bands[b] = Math.max(Math.min((db + 58) / 48, 1), prev[b]! * 0.78, 0);
    }
    prev = bands;
    const lv = Math.min(Math.sqrt(sum / N) * 3.2, 1);
    dist += (0.15 + lv * lv * 2.2) / FPS;
    spectra.push(bands); waves.push(wave); level.push(lv); travel.push(dist);
  }
}

const rnd = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const hsl = (h: number, l = 60, a = 1) => `hsla(${h},100%,${l}%,${a})`;
const PALETTES = [[190, 265], [200, 285], [315, 185], [262, 195], [325, 42]];

function draw(f: number) {
  const t = f / FPS, bar = t / BAR;
  const sec = bar < 4 ? 0 : bar < 12 ? 1 : bar < 24 ? 2 : bar < 26 ? 3 : 4;
  const [h1, h2] = PALETTES[sec]! as [number, number];
  const hot = sec === 2 || sec === 4;
  const sp = spectra[f]!, lv = level[f]!, dist = travel[f]!;
  let last = -9;
  for (const k of KICKS) { if (k > t) break; last = k; }
  const kick = Math.exp(-(t - last) * 9);
  const cx = W / 2, cy = H / 2 - 20;

  g.globalCompositeOperation = "source-over";
  g.fillStyle = `rgba(5,3,16,${hot ? 0.62 : 0.45})`;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "lighter";

  // floor and ceiling grid
  g.lineWidth = 1.5;
  for (const dir of [1, -1]) {
    g.strokeStyle = hsl(h2, 55, (dir === 1 ? 0.2 : 0.08) + kick * 0.12);
    g.beginPath();
    for (let i = -14; i <= 14; i++) { g.moveTo(cx + i * 14, cy + dir * 60); g.lineTo(cx + i * 190, cy + dir * 460); }
    for (let i = 0; i < 10; i++) {
      const z = (i + ((dist * 3) % 1)) / 10, y = cy + dir * (60 + z * z * 400);
      g.moveTo(0, y); g.lineTo(W, y);
    }
    g.stroke();
  }

  // flying particles
  for (let i = 0; i < 360; i++) {
    const z = 1 - ((rnd(i) + dist * 0.35) % 1);
    const a = rnd(i + 999) * Math.PI * 2, rad = 40 + rnd(i + 555) * 190;
    const k = 0.9 / (z + 0.08), k2 = 0.9 / (z + 0.08 + (hot ? 0.035 : 0.012));
    g.strokeStyle = hsl(i % 3 ? h1 : h2, 70, (1 - z) * 0.65);
    g.lineWidth = (1 - z) * 2.6 + 0.4;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * rad * k2, cy + Math.sin(a) * rad * k2);
    g.lineTo(cx + Math.cos(a) * rad * k, cy + Math.sin(a) * rad * k);
    g.stroke();
  }

  // polygon tunnel
  for (let i = 0; i < 7; i++) {
    const z = (i / 7 + dist * 0.22) % 1, r = 40 + z * z * z * 820, rot = t * 0.25 + i * 0.3 * (hot ? 1 : 0.4);
    g.strokeStyle = hsl(i % 2 ? h1 : h2, 60, z * (hot ? 0.5 : 0.25));
    g.lineWidth = 1 + z * 3;
    g.beginPath();
    for (let s = 0; s <= 6; s++) {
      const a = rot + (s / 6) * Math.PI * 2;
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.stroke();
  }

  // circular spectrum
  const R = 128 + kick * 34 + lv * 20;
  g.lineCap = "round";
  g.lineWidth = 5;
  for (let i = 0; i < BANDS * 2; i++) {
    const b = i < BANDS ? i : BANDS * 2 - 1 - i;
    const a = -Math.PI / 2 + ((i + 0.5) / (BANDS * 2)) * Math.PI * 2;
    const len = 4 + Math.pow(sp[b]!, 1.8) * 170;
    g.strokeStyle = hsl(h1 + (h2 - h1) * (b / BANDS), 58, 0.85);
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (R + 10), cy + Math.sin(a) * (R + 10));
    g.lineTo(cx + Math.cos(a) * (R + 10 + len), cy + Math.sin(a) * (R + 10 + len));
    g.stroke();
  }

  // waveform core rings
  const w = waves[f]!;
  for (const [scale, hue, width] of [[1, h1, 4], [0.82, h2, 2]] as const) {
    g.strokeStyle = hsl(hue, 70); g.lineWidth = width;
    g.beginPath();
    for (let i = 0; i <= 256; i++) {
      const m = i <= 128 ? i : 256 - i;
      const a = (i / 256) * Math.PI * 2 - Math.PI / 2, r = R * scale + w[m]! * 42;
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.stroke();
  }

  // bottom spectrum
  for (let i = 0; i < BANDS; i++) {
    const h = 3 + sp[i]! * sp[i]! * 90, x = (i / BANDS) * (W / 2);
    g.fillStyle = hsl(h1 + (h2 - h1) * (i / BANDS), 58, 0.55);
    g.fillRect(cx + x, H - h, 6, h); g.fillRect(cx - x - 6, H - h, 6, h);
  }

  // bloom
  sg.clearRect(0, 0, small.width, small.height);
  sg.filter = "blur(5px)";
  sg.drawImage(canvas, 0, 0, small.width, small.height);
  g.globalAlpha = 0.18 + kick * 0.12;
  g.drawImage(small, 0, 0, W, H);
  g.globalAlpha = 1;

  // title
  g.globalCompositeOperation = "source-over";
  g.textAlign = "center"; g.textBaseline = "middle";
  const title = (size: number, y: number, alpha: number) => {
    g.font = `800 ${size}px "Poppins", "DejaVu Sans", sans-serif`;
    g.letterSpacing = "8px";
    g.shadowColor = hsl(h1); g.shadowBlur = 18;
    g.fillStyle = `rgba(255,255,255,${alpha})`;
    g.fillText(TITLE, cx, y);
    g.shadowBlur = 0; g.letterSpacing = "0px";
  };
  if (bar < 4) title(62, cy, Math.min(1, t / 2) * Math.min(1, (4 - bar) * 1.5));
  else title(20, 40, 0.75);

  // flash on each drop, then fades
  for (const d of [12, 26]) {
    const age = t - d * BAR;
    if (age >= 0 && age < BEAT) { g.fillStyle = `rgba(255,255,255,${0.7 * (1 - age / BEAT) ** 2})`; g.fillRect(0, 0, W, H); }
  }
  const fade = Math.max(1 - t / 1.5, (t - (DURATION - 3)) / 3, 0);
  if (fade > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(fade, 1)})`; g.fillRect(0, 0, W, H); }
}

function wav(buf: AudioBuffer): string {
  const n = buf.length, view = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o: number, s: string) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); view.setUint32(4, 36 + n * 4, true); str(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
  view.setUint32(24, buf.sampleRate, true); view.setUint32(28, buf.sampleRate * 4, true);
  view.setUint16(32, 4, true); view.setUint16(34, 16, true); str(36, "data"); view.setUint32(40, n * 4, true);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) view.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, d[i]!)) * 32767, true);
  }
  let s = ""; const bytes = new Uint8Array(view.buffer);
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}

Object.assign(window, {
  prepare: async () => { const buf = await renderMusic(); analyse(buf); return { frames: spectra.length, wav: wav(buf) }; },
  frame: (f: number) => { draw(f); return canvas.toDataURL("image/jpeg", 0.92).slice(23); },
  warm: (f: number) => draw(f),
});
