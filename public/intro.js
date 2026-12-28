/* Abertura do Maestric Life: barras, estilhaços que montam o M, nome e corte diagonal que revela o app.
   Tudo é desenhado em função do tempo, em um canvas por cima da página. */
{
const LINE = 'DISCIPLINA TODO DIA', NAME = 'MAESTRIC LIFE';
const HOLD = 2.95, SPLIT = .7, SKEW = .25;
const DIR = [Math.SQRT1_2, -Math.SQRT1_2];
const clamp = x => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const out = x => 1 - (1 - x) ** 4;
const inn = x => x ** 3;
const mix = (a, b, x) => a + (b - a) * x;
const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

const STEMS = [[[-.56, -.5], [-.3, -.5], [-.3, .5], [-.56, .5]], [[.3, -.5], [.56, -.5], [.56, .5], [.3, .5]]];
const DIAGS = [[[-.26, -.5], [-.02, -.06], [-.02, .36], [-.26, -.08]], [[.26, -.5], [.02, -.06], [.02, .36], [.26, -.08]]];

function poly(c, pts, s) {
  c.beginPath();
  pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo']((x - SKEW * y) * s, y * s));
  c.closePath();
}
const slab = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

function mark(c, s) {
  const g = c.createLinearGradient(0, -s / 2, 0, s / 2);
  g.addColorStop(0, '#ff6a5c'); g.addColorStop(1, '#e01822');
  c.fillStyle = g;
  DIAGS.forEach(p => { poly(c, p, s); c.fill(); });
  c.fillStyle = '#fff';
  STEMS.forEach(p => { poly(c, p, s); c.fill(); });
}

function backdrop(c, w, h, t) {
  const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) * .55);
  g.addColorStop(0, '#8c0a0c'); g.addColorStop(.5, '#4a0306'); g.addColorStop(1, '#160002');
  c.fillStyle = g; c.fillRect(-w, -h, 3 * w, 3 * h);
  const s = seg(t, 1.95, 3.1);
  if (s > 0) {
    const d = Math.hypot(w, h), p = mix(-.7, .25, out(s)) * d, a = .5 * Math.sin(Math.PI * Math.min(s, .72));
    c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 4);
    const b = c.createLinearGradient(0, p - d * .3, 0, p + d * .3);
    b.addColorStop(0, 'rgba(214,30,30,0)'); b.addColorStop(.5, `rgba(214,30,30,${a})`); b.addColorStop(1, 'rgba(214,30,30,0)');
    c.fillStyle = b; c.fillRect(-d, -d, 2 * d, 2 * d); c.restore();
  }
}

// Texto que se decifra da esquerda para a direita e, se pedido, some do mesmo jeito.
function type(c, text, y, size, on, off, t) {
  if (on <= 0 || off >= 1) return;
  const gap = size * .92, n = text.length, x0 = -gap * (n - 1) / 2, junk = '/<>_#*+=X';
  c.font = `700 ${size}px 'Barlow Condensed', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
  for (let i = 0; i < n; i++) {
    const k = on * (n + 4) - i;
    if (k <= 0 || off * n > i) continue;
    c.globalAlpha = k < 4 ? .6 : 1;
    c.fillText(k < 4 && text[i] !== ' ' ? junk[Math.floor(rnd(i * 7 + Math.floor(t * 24)) * junk.length)] : text[i], x0 + i * gap, y);
  }
  c.globalAlpha = 1;
}

function scene(c, w, h, t) {
  backdrop(c, w, h, t);
  const s = Math.min(w * .34, h * .27, 240), size = Math.max(13, s * .1);
  c.save(); c.translate(w / 2, h / 2 - s * .1);

  // 1. Duas barras batem no centro, se afastam e viram faíscas vermelhas.
  const hit = out(seg(t, 0, .32)), go = seg(t, .92, 1.32);
  if (go < 1) [-1, 1].forEach(k => {
    const e = inn(go), drift = seg(t, .32, .95) * .03;
    const y = k * mix(h * .75 / s, .17 + drift + e * .16, hit), x = k * .2 - SKEW * y;
    c.save(); c.translate(x * s, y * s); c.rotate(e * .5);
    c.globalAlpha = 1 - seg(go, .8, 1);
    c.fillStyle = `rgb(255,${mix(255, 26, seg(go, 0, .7))},${mix(255, 30, seg(go, 0, .7))})`;
    if (go > .3) { c.shadowColor = '#ff2020'; c.shadowBlur = 24 * go; }
    poly(c, slab(.3, .92 * (1 - .6 * e)), s); c.fill(); c.restore();
  });
  type(c, LINE, s * .86, size, seg(t, .34, .78), seg(t, .95, 1.2), t);

  // 2. Fatias diagonais entram dos dois lados e montam o M.
  if (t > 1.12) {
    const B = 9, span = s * 1.7, bw = span / B, pop = 1 + .07 * Math.sin(Math.PI * seg(t, 1.76, 2));
    c.save(); c.scale(pop, pop);
    if (t >= 1.78) { c.shadowColor = `rgba(255,70,60,${.7 * (1 - seg(t, 1.78, 2.7))})`; c.shadowBlur = 40; mark(c, s); }
    else for (let i = 0; i < B; i++) {
      const a = 1.12 + rnd(i + 3) * .26, e = out(seg(t, a, a + .38)), side = i % 2 ? 1 : -1;
      if (t < a) continue;
      for (let g = 3; g >= 0; g--) {
        const d = side * (1 - e) * (1 + g * .12) * Math.hypot(w, h) * .55;
        if (g && e > .985) continue;
        c.save(); c.globalAlpha = g ? .16 : 1; c.translate(DIR[0] * d, DIR[1] * d);
        c.save(); c.rotate(-Math.PI / 4); c.beginPath(); c.rect(-s * 2, -span / 2 + i * bw - .5, s * 4, bw + 1); c.restore();
        c.clip(); mark(c, s); c.restore();
      }
    }
    c.restore();
  }

  // 3. Impacto: contornos que se expandem e faíscas na diagonal.
  [0, .09].forEach((d, i) => {
    const r = seg(t, 1.76 + d, 2.5 + d);
    if (r <= 0 || r >= 1) return;
    c.strokeStyle = `rgba(255,${i ? 90 : 225},${i ? 80 : 220},${(1 - r) * .9})`; c.lineWidth = mix(3, .8, r);
    poly(c, slab(1.42, 1.3), s * mix(.95, 1.9, out(r))); c.stroke();
  });
  const p = seg(t, 1.76, 2.75);
  if (p > 0 && p < 1) for (let i = 0; i < 34; i++) {
    const a = rnd(i) * Math.PI * 2, d = s * (.35 + rnd(i + 50) * 1.5 * out(p)), l = s * (.03 + rnd(i + 90) * .06) * (1 - p);
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    c.strokeStyle = i % 3 ? '#ff6a58' : '#fff'; c.globalAlpha = 1 - p; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x - DIR[0] * l, y - DIR[1] * l); c.lineTo(x + DIR[0] * l, y + DIR[1] * l); c.stroke();
  }
  c.globalAlpha = 1;
  type(c, NAME, s * .86, size * 1.5, seg(t, 2, 2.4), 0, t);
  c.restore();

  const flash = t < 1 ? .1 * (1 - seg(t, .3, .45)) * (t > .28) : .38 * (1 - out(seg(t, 1.76, 2.1))) * (t > 1.76);
  if (flash > 0) { c.fillStyle = `rgba(255,225,225,${flash})`; c.fillRect(0, 0, w, h); }
}

// cut vai de 0 a 1: a cena é cortada na diagonal e as metades saem, deixando o app à vista.
function draw(c, w, h, t, cut) {
  c.clearRect(0, 0, w, h);
  if (cut <= 0) return scene(c, w, h, t);
  const D = Math.hypot(w, h), e = cut * cut * (3 - 2 * cut);
  [-1, 1].forEach(k => {
    c.save();
    c.translate(k * e * D * .36 + k * e * D * .2, k * e * D * .36 + k * e * D * .2);
    c.beginPath();
    const o = [w / 2, h / 2], a = [o[0] - DIR[0] * D, o[1] - DIR[1] * D], b = [o[0] + DIR[0] * D, o[1] + DIR[1] * D];
    c.moveTo(...a); c.lineTo(...b); c.lineTo(b[0] + k * D, b[1] + k * D); c.lineTo(a[0] + k * D, a[1] + k * D); c.closePath();
    c.clip(); scene(c, w, h, t); c.restore();
  });
}

/* Começa a abertura. open() libera o corte final quando o app estiver pronto; stop() encerra na hora. */
function play(onReveal = () => {}) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return { open: onReveal, stop() {} };
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:20;cursor:pointer';
  document.body.append(cv);
  let t = 0, last = 0, cut = 0, ready = false, skip = false, raf = 0, w, h;
  const size = () => {
    const r = Math.min(2, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight; cv.width = w * r; cv.height = h * r; c.setTransform(r, 0, 0, r, 0, 0);
  };
  const stop = () => { cancelAnimationFrame(raf); cv.remove(); removeEventListener('resize', size); removeEventListener('keydown', jump); };
  const jump = () => { skip = true; };
  const frame = now => {
    const dt = Math.min(.05, last ? (now - last) / 1000 : 0);
    last = now; t += dt;
    if (skip) t = Math.max(t, HOLD);
    if (ready && t >= HOLD) { if (!cut) onReveal(); cut += dt / SPLIT; cv.style.pointerEvents = 'none'; }
    if (cut >= 1) return stop();
    draw(c, w, h, t, cut);
    raf = requestAnimationFrame(frame);
  };
  size(); addEventListener('resize', size); addEventListener('keydown', jump); cv.addEventListener('click', jump);
  raf = requestAnimationFrame(frame);
  return { open() { ready = true; }, stop };
}
window.maestricIntro = { play, draw };
}
