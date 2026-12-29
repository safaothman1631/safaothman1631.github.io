/* Seven houses, one road. No library, no tracking, nothing is stored. */
(() => {
'use strict';
const D = document, R = D.documentElement, $ = (s, e = D) => e.querySelector(s), $$ = (s, e = D) => [...e.querySelectorAll(s)];
const MAP = JSON.parse($('#map').textContent), tallQ = matchMedia('(max-aspect-ratio:6/5)'), calmQ = matchMedia('(prefers-reduced-motion:reduce)');
const ST = Math.sin(28 * Math.PI / 180), FULL = Math.PI / 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
const village = $('.village'), page = $('.page'), save = !!(navigator.connection && navigator.connection.saveData);
let Y = 0, docH = 0, airW = 0, airH = 0, calm = calmQ.matches, tall = tallQ.matches, M, vw = 0, vh = 0, W = 0, HH = 0, top0 = 0, seen = true;

/* ---------- the doors ---------- */
const houses = $$('.house').map((el, i) => ({ el, i, a: 0, v: 0, to: 0, t0: 0, near: false, ready: false, asked: false, last: -1,
  spill: $('.spill', el), inn: $('.in', el), l: $('.leaf.l', el), r: $('.leaf.r', el), go: $('.go', el) }));
/* The picture is taken by a camera without perspective that looks down 28 degrees, so a turning leaf is one matrix, exactly. */
const paint = h => {
  if (h.a === h.last) return; h.last = h.a;
  const c = Math.cos(h.a), s = Math.sin(h.a), k = s * ST, e = h.el.style;
  h.l.style.transform = `matrix(${c.toFixed(4)},${(-k).toFixed(4)},0,1,0,0)`; h.r.style.transform = `matrix(${c.toFixed(4)},${k.toFixed(4)},0,1,0,0)`;
  h.inn.style.opacity = h.a > .004 ? 1 : 0; h.spill.style.opacity = clamp(Math.pow(1 - c, .8), 0, 1).toFixed(3);
  const o = h.a > 1.1; if (o !== h.o) { h.o = o; h.el.classList.toggle('open', o && !calm); }
  e.setProperty('--sh', (s * .5).toFixed(3)); e.setProperty('--eg', (.3 + .6 * Math.min(1, h.a * 5) * Math.max(0, c)).toFixed(3));
};
/* AVIF or WebP: whatever the browser itself has just taken for the walls */
const tile = $$('.ground img'); let ext = '';
const kind = () => { if (!ext) for (const t of tile) { const m = /\.(avif|webp)/.exec(t.currentSrc || ''); if (m) { ext = m[1]; break; } } return ext; };
const fetchLight = h => {
  if (h.asked || !kind()) return; h.asked = true;
  const px = W * Math.min(devicePixelRatio || 1, 3), size = px > M.s[0] * 1.12 && !save ? M.s[1] : M.s[0], src = `a/${tall ? 't' : 'w'}o${h.i}-${size}.${ext}?${MAP.v}`, im = h.spill, key = src;
  h.key = key; im.onload = () => { const done = () => { if (h.key !== key) return; h.inn.style.backgroundImage = `url(${src})`; h.ready = true; wake(); }; im.decode ? im.decode().then(done, done) : done(); }; im.onerror = () => setTimeout(() => { if (h.key === key && !h.ready) { h.asked = false; wake(); } }, 4000); im.src = src;
};

/* ---------- the road: arc length along the cable ---------- */
let P = [], L = 0, hookAt = [];
const measureRoad = () => { P = []; L = 0; let q = null; for (const [x, y] of M.p) { const p = { x: x * W, y: y * HH }; if (q) L += Math.hypot(p.x - q.x, p.y - q.y); p.s = L; P.push(p); q = p; } hookAt = M.h.map(k => P[clamp(k, 0, P.length - 1)].s); };
const at = s => { s = clamp(s, 0, L); let a = 0, b = P.length - 1; while (b - a > 1) { const m = (a + b) >> 1; P[m].s <= s ? a = m : b = m; } const p = P[a], q = P[b] || p, t = q.s > p.s ? (s - p.s) / (q.s - p.s) : 0; return [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t]; };
const TAIL = 14, sparks = Array.from({ length: TAIL }, (_, k) => { const e = D.createElement('i'); e.className = 'spark'; e.style.setProperty('--k', (1 - k / TAIL).toFixed(3)); village.append(e); return { e, s: 0 }; });
let spark = 0, sparkTo = 0, sparkV = 0;
const drawSpark = () => { sparks.forEach((q, k) => { q.s = k ? q.s + (sparks[k - 1].s - q.s) * .42 : spark; const [x, y] = at(q.s); q.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }); };

/* ---------- who is at the door ---------- */
let guest = null, tour = -1, tourAt = 0;
const wideOrder = [0, 1, 3, 2, 4, 5, 6];
const aim = now => {
  if (calm) { houses.forEach(h => { fetchLight(h); h.to = h.ready ? FULL : 0; }); return; }
  if (tall) {
    const y = Y, max = Math.max(1, docH - vh), line = vh * (.5 + .27 * clamp(1 - y / (.55 * vh), 0, 1) - .12 * clamp(1 - (max - y) / (.4 * vh), 0, 1)); let best = null, bd = 1e9;
    houses.forEach((h, i) => {
      const d = Math.abs(top0 + M.d[i][1] * HH - y - line); if (d < vh * 1.7) fetchLight(h);
      const open = d < vh * .33 || guest === h; if (open && !h.near) h.t0 = now; h.near = open; if (d < bd) { bd = d; best = h; }
    });
    if (guest) best = guest; sparkTo = hookAt[best.i];
    houses.forEach(h => { h.to = h.near && h.ready && (Math.abs(spark - hookAt[h.i]) < W * .35 || now - h.t0 > 650) ? FULL : 0; });
  } else {
    houses.forEach(fetchLight);
    const lit = houses.filter(h => h.ready && (h.near || h === guest || spark >= hookAt[h.i] - W * .012)); lit.forEach(h => h.near = true);
    if (guest) sparkTo = hookAt[guest.i];
    else if (houses.some(h => !h.near)) sparkTo = L;
    else { if (now - tourAt > 5200) { tour = (tour + 1) % 7; tourAt = now; } sparkTo = hookAt[wideOrder[Math.max(0, tour)]]; }
    const host = guest || (tour >= 0 && Math.abs(spark - sparkTo) < W * .02 ? houses[wideOrder[tour]] : null);
    houses.forEach(h => { h.to = h.near ? FULL : 0; h.el.classList.toggle('tell', h === host); h.el.classList.toggle('dim', !!guest && guest !== h); });
  }
};

/* ---------- where the words are: in this script a dot is part of a letter, so no star and no flake may lie on one ---------- */
let words = [];
const findWords = () => { if (R.classList.contains('enter')) return; words = $$('.logo,h1>span,.lead,.who,.sign h2,.share,.end' + (tall ? ',.sign p' : '')).map(e => e.getBoundingClientRect()).filter(b => b.width).map(b => [b.left - 4, b.top + scrollY - 2, b.right + 4, b.bottom + scrollY + 2]); };
const clear = (x, y) => { let k = 1; for (const w of words) { const d = Math.max(w[0] - x, x - w[2], w[1] - y, y - w[3]); if (d < 16) k = Math.min(k, clamp(d / 16, 0, 1)); } return k; };

/* ---------- the sky ---------- */
const sky = $('.sky'), sc = $('#stars'), sx = sc.getContext('2d'); let stars = [], sw = 0, sh = 0, shot = null, shotAt = 0;
const rnd = (a, b) => a + Math.random() * (b - a);
const seedSky = () => {
  const d = Math.min(devicePixelRatio || 1, 2); sw = sky.clientWidth; sh = sky.clientHeight; sc.width = sw * d; sc.height = sh * d; sx.setTransform(d, 0, 0, d, 0, 0);
  stars = Array.from({ length: Math.round(clamp(sw * sh / 5200, 90, 260)) }, () => ({ x: rnd(0, sw), y: Math.pow(Math.random(), 1.35) * sh * .8, r: Math.random() < .06 ? rnd(1.2, 1.9) : rnd(.45, 1.05), p: rnd(0, 6.3), f: rnd(.4, 1.7), c: Math.random() < .2 ? '255,222,180' : Math.random() < .25 ? '180,200,255' : '255,255,255' }));
  stars = stars.filter(s => clear(s.x, s.y) > .9);
};
const drawSky = now => {
  sx.clearRect(0, 0, sw, sh);
  for (const s of stars) { const a = calm ? .7 : .55 + .4 * Math.sin(now / 1000 * s.f + s.p); sx.fillStyle = `rgba(${s.c},${(a * (1 - s.y / sh * .55)).toFixed(3)})`; sx.beginPath(); sx.arc(s.x, s.y, s.r, 0, 7); sx.fill(); }
  if (calm) return;
  if (!shot && now > shotAt) { shotAt = now + rnd(9000, 21000); shot = { x: rnd(.25, .95) * sw, y: rnd(.03, .26) * sh, t: now, k: rnd(.28, .5), n: rnd(150, 280) }; }
  if (shot) { const t = (now - shot.t) / 850; if (t > 1) shot = null; else { const e = 1 - Math.pow(1 - t, 2), x = shot.x - e * shot.n, y = shot.y + e * shot.n * shot.k, n = 70 * Math.sin(t * Math.PI), g = sx.createLinearGradient(x, y, x + n, y - n * shot.k); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); sx.strokeStyle = g; sx.lineWidth = 1.7; sx.lineCap = 'round'; sx.beginPath(); sx.moveTo(x, y); sx.lineTo(x + n, y - n * shot.k); sx.stroke(); } }
};
/* The moon of tonight: a photo by NASA under the light the sun really gives it today. */
const moon = () => {
  const c = $('#moon canvas'), x = c.getContext('2d', { willReadFrequently: true }), im = new Image(); im.onload = () => {
    const N = 360; x.drawImage(im, 0, 0, N, N); const psi = ((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853 % 1) * 2 * Math.PI, lx = Math.sin(psi), lz = -Math.cos(psi);
    try { const d = x.getImageData(0, 0, N, N), a = d.data, r = N / 2 - 1; for (let j = 0, p = 0; j < N; j++) for (let i = 0; i < N; i++, p += 4) { const u = (i + .5 - N / 2) / r, v = (j + .5 - N / 2) / r, q = u * u + v * v; if (q > 1.02) { a[p + 3] = 0; continue; } const l = ease((u * lx + Math.sqrt(Math.max(0, 1 - q)) * lz + .03) / .22), k = .075 + 1.12 * l; a[p] = Math.min(255, a[p] * k * 1.03 + 5); a[p + 1] = Math.min(255, a[p + 1] * k + 7); a[p + 2] = Math.min(255, a[p + 2] * k * .94 + 15); a[p + 3] = 255 * clamp((1.0 - Math.sqrt(q)) * r / 1.5, 0, 1); } x.putImageData(d, 0, 0); } catch (e) { /* the plain photo stays */ }
  }; im.src = 'a/moon.webp?' + MAP.v;
};

/* ---------- the air of the season ---------- */
const ac = $('#air'), ax = ac.getContext('2d'); let bits = [];
const season = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0][new Date().getMonth()];      // snow, petals, fireflies, leaves
const seedAir = () => {
  airW = vw; airH = vh; const d = 1; ac.width = vw * d; ac.height = vh * d; ax.setTransform(d, 0, 0, d, 0, 0);
  const n = calm || save ? 0 : Math.round(clamp(vw * vh / [9500, 30000, 34000, 42000][season], 6, 110));
  bits = Array.from({ length: n }, () => ({ x: rnd(0, vw), y: rnd(0, vh), z: Math.pow(Math.random(), 1.6), p: rnd(0, 6.3), w: rnd(.5, 1.4), g: rnd(0, 6.3) }));
};
let lastScroll = 0, wind = 0;
const drawAir = (now, dt) => {
  ax.clearRect(0, 0, vw, airH); const dy = Y - lastScroll; lastScroll = Y; wind += (Math.sin(now / 5200) * 14 + Math.sin(now / 1900) * 5 - wind) * .03;
  for (const b of bits) {
    const t = now / 1000 * b.w + b.p; b.y -= dy * (.25 + .5 * b.z); ax.globalAlpha = clear(b.x, b.y + Y);
    if (season === 0) { b.y += (16 + 34 * b.z) * dt; b.x += (wind * (.4 + b.z) + Math.sin(t) * 7) * dt; ax.fillStyle = `rgba(236,242,255,${(.3 + .5 * b.z).toFixed(2)})`; ax.beginPath(); ax.arc(b.x, b.y, .8 + 1.9 * b.z, 0, 7); ax.fill(); }
    else if (season === 2) { b.x += Math.sin(t * .7) * 16 * dt; b.y += Math.cos(t * .9) * 12 * dt; const a = Math.max(0, Math.sin(t * 1.4)); const r = 2 + 5 * b.z, g = ax.createRadialGradient(b.x, b.y, 0, b.x, b.y, r * 2.4); g.addColorStop(0, `rgba(236,255,150,${a.toFixed(2)})`); g.addColorStop(1, 'rgba(200,255,90,0)'); ax.fillStyle = g; ax.fillRect(b.x - r * 2.4, b.y - r * 2.4, r * 4.8, r * 4.8); }
    else { b.y += (22 + 22 * b.z) * dt; b.x += (wind + Math.sin(t * 1.3) * 22) * dt; b.g += dt * (1 + b.z); ax.save(); ax.translate(b.x, b.y); ax.rotate(b.g); ax.scale(1, .45 + .5 * Math.abs(Math.sin(t))); ax.fillStyle = season === 1 ? `rgba(255,214,226,${(.45 + .4 * b.z).toFixed(2)})` : `rgba(${b.p > 3 ? '226,140,44' : '196,72,34'},${(.5 + .4 * b.z).toFixed(2)})`; ax.beginPath(); ax.ellipse(0, 0, 2.6 + 2.6 * b.z, 1.6 + 1.5 * b.z, 0, 0, 7); ax.fill(); ax.restore(); }
    if (b.y > airH + 12) { b.y -= airH + 24; b.x = rnd(0, vw); } else if (b.y < -12) b.y += airH + 24; if (b.x > vw + 12) b.x -= vw + 24; else if (b.x < -12) b.x += vw + 24;
  }
};

/* ---------- parallax ---------- */
const far = $('.hill.far'), near = $('.hill.near'), mo = $('#moon'); let mx = 0, tx = 0;
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') tx = (e.clientX / vw - .5) * 2; }, { passive: true });
const drift = () => { mx += (tx - mx) * .05; const y = tall ? Y : 0; if (y > sh * 1.2) return; far.style.transform = `translate3d(${(-mx * 9).toFixed(1)}px,${(y * .34).toFixed(1)}px,0)`; near.style.transform = `translate3d(${(-mx * 17).toFixed(1)}px,${(y * .2).toFixed(1)}px,0)`; mo.style.transform = `translate3d(${(-mx * 4).toFixed(1)}px,${(y * .5).toFixed(1)}px,0)`; };

/* ---------- one clock for everything ---------- */
let raf = 0, prev = 0, skyT = 0, airT = 0, mark = 0;      // mark: where in the village one stands, for a phone that is turned and turned back
const wake = () => { if (!raf && seen) raf = requestAnimationFrame(tick); };
const tick = now => {
  raf = 0; Y = scrollY; if (tall && vh) mark = Y > vh * .3 ? (Y + vh / 2 - top0) / HH : 0; const dt = clamp((now - prev) / 1000, .001, .04); prev = now; aim(now); let busy = false;
  for (const h of houses) {
    if (calm) h.a = h.to; else { h.v += ((h.to - h.a) * 58 - h.v * 9.5) * dt; h.a += h.v * dt; if (h.a < 0) { h.a = 0; h.v *= -.25; } if (h.a > 1.66) { h.a = 1.66; h.v = 0; } if (Math.abs(h.v) < .002 && Math.abs(h.to - h.a) < .002) { h.a = h.to; h.v = 0; } else busy = true; }
    paint(h);
  }
  if (!calm) {
    const d = sparkTo - spark, top = tall ? Math.max(W * 1.6, Math.abs(d) * 4.5) : guest || houses.every(h => h.near) ? W * .42 : W * .5; sparkV += (clamp(d * 7, -top, top) - sparkV) * Math.min(1, dt * 9); spark += sparkV * dt; drawSpark(); drift(); if (now - airT > 32) { drawAir(now, clamp((now - airT) / 1000, .001, .05)); airT = now; }
    if (now - skyT > 45 && Y < sh) { skyT = now; drawSky(now); }
    wake();
  } else { drawSky(now); if (busy) wake(); }
};

/* ---------- sizes ---------- */
const lay = () => {
  const was = tall; tall = tallQ.matches; calm = calmQ.matches; M = tall ? MAP.tall : MAP.wide; const w0 = vw; vw = R.clientWidth; vh = innerHeight; W = village.clientWidth; HH = village.clientHeight; top0 = page.offsetTop + village.offsetTop; docH = R.scrollHeight; Y = scrollY;
  measureRoad(); findWords(); R.classList.toggle('calm', calm);
  if (was !== tall || !w0) { houses.forEach(h => { Object.assign(h, { a: 0, v: 0, to: 0, near: false, ready: false, asked: false, last: -1, key: '' }); h.inn.style.backgroundImage = ''; h.el.classList.remove('tell', 'dim'); paint(h); }); guest = null; tour = -1; tourAt = 0; spark = sparkTo = tall ? hookAt[0] * .2 : 0; sparkV = 0; sparks.forEach(q => q.s = spark); }
  if (tall && !was && w0 && mark) { scrollTo(0, top0 + mark * HH - vh / 2); Y = scrollY; }
  if (vw !== airW || Math.abs(vh - airH) > 130) { seedSky(); seedAir(); drawSky(performance.now()); }
  wake();
};
addEventListener('resize', lay); tallQ.addEventListener('change', lay); calmQ.addEventListener('change', () => { lay(); seedAir(); ax.clearRect(0, 0, vw, vh); }); addEventListener('scroll', wake, { passive: true });
D.addEventListener('visibilitychange', () => { seen = !D.hidden; if (seen) { prev = performance.now(); leave(); wake(); } });
addEventListener('load', lay); D.fonts && D.fonts.ready.then(lay);

/* ---------- the walls first, then the doors ---------- */
const settle = () => {
  if (!R.classList.contains('wait')) return; const near = tile.filter(t => { const b = t.getBoundingClientRect(); return b.width && b.top < vh && b.bottom > 0 && !/^data/.test(t.currentSrc || 'data'); });
  if (near.length && near.every(t => t.complete && t.naturalWidth > 1)) Promise.all(near.map(t => t.decode ? t.decode().catch(() => {}) : 0)).then(() => R.classList.remove('wait'));
};
D.addEventListener('load', settle, true);

/* ---------- to walk in ---------- */
let back = 0;
const leave = () => { clearTimeout(back); R.classList.remove('enter'); };
houses.forEach(h => {
  const come = () => { guest = h; wake(); }, gone = () => { if (guest === h) { guest = null; tourAt = performance.now(); tour = wideOrder.indexOf(h.i); } };
  h.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') come(); }); h.el.addEventListener('pointerleave', gone);
  h.el.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) come(); }); h.el.addEventListener('focusout', gone);
  h.go.addEventListener('click', e => {
    if (calm || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    village.style.transformOrigin = `${M.d[h.i][0] * 100}% ${M.d[h.i][1] * 100}%`; R.classList.add('enter'); clearTimeout(back); back = setTimeout(leave, 5000);
  });
});
addEventListener('pageshow', leave);

/* ---------- the cat ---------- */
const cat = $('.cat'), says = $('span', cat), LINES = ['میاو! من لینک نیم، پشیلەم.', 'لە هەر حەوت ماڵەکەدا نانم خواردووە، هێشتا برسیمە!', 'چاوەڕێی چی دەکەیت؟ دەرگاکان کراوەن!']; let ci = 0, ct = 0;
$('button', cat).addEventListener('click', () => { says.textContent = LINES[ci++ % LINES.length]; cat.classList.add('on'); clearTimeout(ct); ct = setTimeout(() => cat.classList.remove('on'), 3200); });

/* ---------- to send the road on ---------- */
const box = $('#send'), url = $('link[rel=canonical]').href, copy = $('.copy', box), nat = $('.native', box), copyText = copy.textContent;
const shut = () => { box.close ? box.close() : box.removeAttribute('open'); };
$('.share').addEventListener('click', () => { box.showModal ? box.showModal() : box.setAttribute('open', ''); });
$('form', box).addEventListener('submit', e => { if (!box.close) { e.preventDefault(); shut(); } });
box.addEventListener('click', e => { const b = box.getBoundingClientRect(); if (e.target === box && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) shut(); });
copy.addEventListener('click', async () => {
  let ok = false; try { await navigator.clipboard.writeText(url); ok = true; } catch (e) { const t = D.createElement('textarea'); t.value = url; box.append(t); t.select(); try { ok = D.execCommand('copy'); } catch (e2) { /* the address stands below */ } t.remove(); }
  if (ok) { copy.textContent = 'کۆپی کرا ✓'; setTimeout(() => { copy.textContent = copyText; }, 2200); } else { const r = D.createRange(), s = getSelection(); r.selectNodeContents($('.url', box)); s.removeAllRanges(); s.addRange(r); }
});
if (navigator.share) { nat.hidden = false; nat.addEventListener('click', () => navigator.share({ title: 'حەوت ماڵ، یەک ڕێگا', text: 'سەیری ئەم گوندە بکە، حەوت ماڵی هەیە. تۆ سەرەتا سەر لە کامیان دەدەیت؟', url }).catch(() => {})); }

M = tall ? MAP.tall : MAP.wide; lay(); moon(); settle();
})();
