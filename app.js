const NEW_YEAR = Date.UTC(2026, 11, 31, 18, 30); // midnight in India
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const isNewYear = () => Date.now() >= NEW_YEAR;

/* ---------- numerals: every digit is one single line, so any digit can bend into any other ---------- */
const N = 84, SVGNS = 'http://www.w3.org/2000/svg', cache = new Map();
const probe = document.createElementNS(SVGNS, 'path');
function outline(d, w, h) {
  const r = w / 2, m = h * .47, y0 = h * .42 + r, A = (s, x, y) => `A${r} ${r} 0 0 ${s} ${x} ${y}`;
  switch (+d) {
    case 0: return `M${r} 0${A(1, w, r)}V${h - r}${A(1, 0, h - r)}V${r}${A(1, r, 0)}`;
    case 1: return `M${w * .16} ${r * .8}L${w * .62} 0V${h}`;
    case 2: return `M0 ${r}${A(1, w, r)}V${h * .3}C${w} ${h * .6} 0 ${h * .64} 0 ${h}H${w}`;
    case 3: return `M0 ${r}${A(1, w, r)}V${m - r}${A(1, r, m)}${A(1, w, m + r)}V${h - r}${A(1, 0, h - r)}`;
    case 4: return `M${w} ${h * .72}H0L${w * .7} 0V${h}`;
    case 5: { const y = h * .38 + r; return `M${w * .92} 0H${w * .06}V${y - r * .3}C${w * .06} ${y - r * .7} ${w * .3} ${y - r} ${r} ${y - r}${A(1, w, y)}V${h - r}${A(1, 0, h - r)}`; }
    case 6: return `M${w} ${r}${A(0, 0, r)}V${h - r}${A(0, w, h - r)}V${y0}${A(0, 0, y0)}`;
    case 7: return `M0 0H${w}L${w * .3} ${h}`;
    case 8: return `M${r} ${m}${A(1, 0, m - r)}V${r}${A(1, w, r)}V${m - r}${A(1, r, m)}${A(0, 0, m + r)}V${h - r}${A(0, w, h - r)}V${m + r}${A(0, r, m)}`;
    case 9: return `M0 ${h - r}${A(0, w, h - r)}V${r}${A(0, 0, r)}V${h - y0}${A(0, w, h - y0)}`;
  }
}
function points(d, w, h, n = N) {
  const k = `${d}|${w}|${h}|${n}`;
  if (!cache.has(k)) {
    probe.setAttribute('d', outline(d, w, h));
    const L = probe.getTotalLength(), out = [];
    for (let i = 0; i < n; i++) { const p = probe.getPointAtLength(L * i / (n - 1)); out.push([p.x, p.y]); }
    cache.set(k, out);
  }
  return cache.get(k);
}
const ease = t => 1 - Math.pow(1 - t, 3);

/* the solid clock: a ribbon that reshapes itself */
class Ribbon {
  constructor(svg, { w = 58, h = 200, stroke = 15, gap = 25 } = {}) {
    Object.assign(this, { svg, w, h, stroke, gap, text: '' });
    this.p = stroke / 2 + 1;
    this.slots = [0, 1, 2, 3].map(() => {
      const path = document.createElementNS(SVGNS, 'path'); path.setAttribute('stroke-width', stroke); svg.append(path);
      return { path, pts: null, x: 0, a: 0 };
    });
    this.colon = [0, 1].map(() => { const c = document.createElementNS(SVGNS, 'circle'); c.setAttribute('r', stroke * .6); svg.append(c); return c; });
    this.cx = 0;
  }
  set(text) {
    if (text === this.text) return;
    const first = !this.text; this.text = text;
    const [hh, mm] = text.split(':'), digits = [hh.length > 1 ? hh[0] : null, hh.at(-1), mm[0], mm[1]];
    const { w, h, gap, stroke } = this, colonW = gap + stroke * 1.2 + gap;
    let x = 0; const target = digits.map((d, i) => {
      if (i === 2) { this.tcx = x - gap + colonW / 2; x += colonW - gap; }
      const t = { x, a: d === null ? 0 : 1, pts: points(d ?? 1, w, h) };
      if (d !== null) x += w + gap; return t;
    });
    const width = x - gap;
    const from = this.slots.map(s => ({ x: s.x, a: s.a, pts: s.pts })), fcx = this.cx, fw = this.width ?? width;
    cancelAnimationFrame(this.raf);
    const t0 = performance.now(), dur = first || REDUCED ? 0 : 460;
    const step = now => {
      const t = dur ? Math.min(1, (now - t0) / dur) : 1, k = ease(t);
      this.slots.forEach((s, i) => {
        const f = from[i], g = target[i];
        s.pts = f.pts ? f.pts.map((p, j) => [p[0] + (g.pts[j][0] - p[0]) * k, p[1] + (g.pts[j][1] - p[1]) * k]) : g.pts;
        s.x = f.pts ? f.x + (g.x - f.x) * k : g.x; s.a = f.pts ? f.a + (g.a - f.a) * k : g.a;
        s.path.setAttribute('d', 'M' + s.pts.map(p => `${(p[0] + s.x).toFixed(1)} ${p[1].toFixed(1)}`).join('L'));
        s.path.style.opacity = s.a;
      });
      this.cx = first ? this.tcx : fcx + (this.tcx - fcx) * k; this.width = fw + (width - fw) * k;
      this.colon.forEach((c, i) => { c.setAttribute('cx', this.cx); c.setAttribute('cy', h * (i ? .66 : .34)); });
      this.svg.setAttribute('viewBox', `${-this.p} ${-this.p} ${width + 2 * this.p} ${h + 2 * this.p}`);
      if (t < 1) this.raf = requestAnimationFrame(step);
    };
    if (dur) this.raf = requestAnimationFrame(step); else step(t0);
  }
}

/* ---------- the sky: numerals strung in temple lights, fireworks that open like kolams ---------- */
const sprite = (() => { const memo = {}; return rgb => memo[rgb] ??= (() => {
  const c = el('canvas', { width: 64, height: 64 }), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, `rgba(255,250,235,1)`); r.addColorStop(.16, `rgba(${rgb},1)`); r.addColorStop(.34, `rgba(${rgb},.34)`); r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; })(); })();
const COLOURS = ['255,176,64', '236,72,190', '255,214,130', '170,120,255', '255,120,120', '150,220,255'];
class Sky {
  constructor(canvas, { text, box, auto = false }) {
    Object.assign(this, { canvas, g: canvas.getContext('2d'), text, box, auto, sparks: [], shells: [], slots: [], next: 0, on: false });
    new ResizeObserver(() => this.size()).observe(canvas); this.size();
    new IntersectionObserver(([e]) => { e.isIntersecting ? this.play() : this.on = false; }).observe(canvas);
  }
  size() {
    const r = this.canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    if (!r.width) return;
    this.W = r.width; this.H = r.height; this.canvas.width = r.width * d; this.canvas.height = r.height * d; this.g.setTransform(d, 0, 0, d, 0, 0); this.slots = [];
  }
  play() { if (this.on) return; this.on = true; this.last = performance.now(); requestAnimationFrame(t => this.frame(t)); }
  launch(x = this.W * (.12 + Math.random() * .76), y = this.H * (.07 + Math.random() * .3), quick = false) {
    if (quick || REDUCED) return this.burst(x, y);
    this.shells.push({ x: x + (Math.random() - .5) * 60, x1: x, y: this.H * .8, y0: this.H * .8, y1: y, t: 0 });
  }
  burst(x, y) {
    const petals = 4 + 2 * (Math.random() * 3 | 0), size = Math.min(this.W, 760) * (.15 + Math.random() * .1), a = COLOURS[Math.random() * COLOURS.length | 0], b = COLOURS[Math.random() * COLOURS.length | 0], turn = Math.random() * 6.3;
    const add = (ang, rad, c, s) => this.sparks.push({ x, y, dx: Math.cos(ang) * rad, dy: Math.sin(ang) * rad, c: sprite(c), s, t: 0, life: 1.7 + Math.random() * .7 });
    for (let i = 0; i < 84; i++) { const q = i / 84 * Math.PI * 2; add(q + turn, size * (.42 + .58 * Math.abs(Math.cos(q * petals / 2))), a, 9); }
    for (let i = 0; i < petals * 2; i++) add(i / petals * Math.PI + turn, size * .3, b, 13);
    for (let i = 0; i < petals; i++) add((i + .5) / petals * Math.PI * 2 + turn, size * .86, b, 14);
  }
  frame(now) {
    if (!this.on) return;
    const { g, W, H } = this, dt = Math.min(.05, (now - this.last) / 1000); this.last = now;
    g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    if (this.auto && !REDUCED && now > this.next) { this.launch(); this.next = now + 700 + Math.random() * 1100; }
    this.shells = this.shells.filter(s => {
      s.t += dt / .85; const k = ease(Math.min(1, s.t)); const y = s.y0 + (s.y1 - s.y0) * k, x = s.x + (s.x1 - s.x) * k;
      g.globalAlpha = .9; g.drawImage(sprite('255,214,130'), x - 5, y - 5, 10, 10); g.globalAlpha = .3; g.drawImage(sprite('255,176,64'), x - 3, y + 4, 6, 26);
      if (s.t >= 1) { this.burst(s.x1, s.y1); return false; } return true;
    });
    this.sparks = this.sparks.filter(p => {
      p.t += dt; const k = p.t / p.life; if (k >= 1) return false;
      const o = 1 - Math.pow(1 - Math.min(1, p.t / 1), 4), s = p.s * (1 - k * .5);
      g.globalAlpha = (1 - k) * (k > .5 ? .55 + .45 * Math.random() : 1);
      g.drawImage(p.c, p.x + p.dx * o - s / 2, p.y + p.dy * o + 34 * k * k - s / 2, s, s); return true;
    });
    this.lights(now); g.globalAlpha = 1;
    requestAnimationFrame(t => this.frame(t));
  }
  lights(now) {
    const text = this.text(); if (!text) return;
    const b = this.box(this.W, this.H), chars = [...text], nd = chars.filter(c => c !== ':').length, nc = chars.length - nd;
    const w = Math.min(b.maxDigit ?? 1e9, b.w / (nd + nc * .5 + (chars.length - 1) * .42)), gap = w * .42, h = Math.min(b.h, w * 3.1), total = nd * w + nc * w * .5 + (chars.length - 1) * gap;
    let x = b.align === 'left' ? b.x : b.x + (b.w - total) / 2; const n = 30, s = Math.max(9, w * .3), lamp = sprite('255,176,64');
    if (this.slots.length !== chars.length) this.slots = chars.map(() => ({}));
    chars.forEach((c, i) => {
      const slot = this.slots[i];
      if (c === ':') { for (const f of [.33, .67]) { this.g.globalAlpha = .95; this.g.drawImage(lamp, x + w * .25 - s * .65, b.y + h * f - s * .65, s * 1.3, s * 1.3); } x += w * .5 + gap; return; }
      const goal = points(c, w, h, n);
      slot.pts = slot.pts && !REDUCED ? slot.pts.map((p, j) => [p[0] + (goal[j][0] - p[0]) * .17, p[1] + (goal[j][1] - p[1]) * .17]) : goal.map(p => [...p]);
      slot.pts.forEach((p, j) => { this.g.globalAlpha = REDUCED ? 1 : .84 + .16 * Math.sin(now / 420 + j * 1.9 + i * 3); this.g.drawImage(lamp, x + p[0] - s / 2, b.y + p[1] - s / 2, s, s); });
      x += w + gap;
    });
  }
}

/* ---------- unlocking ---------- */
let key, data, salt;
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function open(buf, k = key) { const u = new Uint8Array(buf); return crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, k, u.subarray(12)); }
async function tryCode(code) {
  const box = await (this_box ??= fetch('box.json').then(r => r.json()).catch(e => { this_box = null; throw e; }));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(box.salt), iterations: box.rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let plain; try { plain = await open(b64(box.words), k); } catch { return false; }
  key = k; data = JSON.parse(new TextDecoder().decode(plain)); return true;
}
let this_box = null;
const urls = new Map();
function media(name, type) {
  if (!urls.has(name)) urls.set(name, fetch(`m/${name}`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => open(b)).then(b => URL.createObjectURL(new Blob([b], { type }))).catch(e => { urls.delete(name); throw e; }));
  return urls.get(name);
}
const remember = c => { try { sessionStorage.setItem('code', c); } catch {} };
const recall = () => { try { return sessionStorage.getItem('code'); } catch { return null; } };

(function gate() {
  const gateEl = $('#gate'), line = $('#gateLine'), dots = $('#dots'), pad = $('#pad'); let code = '', misses = 0;
  $('#gateDate').textContent = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  new Ribbon($('#gateClock')).set('11:11');
  const draw = () => [...dots.children].forEach((d, i) => d.classList.toggle('on', i < code.length));
  const press = async k => {
    if (gateEl.classList.contains('busy')) return;
    if (k === 'del') code = code.slice(0, -1); else if (code.length < 4) code += k; draw();
    if (code.length < 4) return;
    gateEl.classList.add('busy');
    try {
      if (await tryCode(code)) { remember(code); return enter(); }
      misses++; line.textContent = misses > 1 ? 'The answer is written in lights above.' : 'Not that one. Look at the clock.';
      dots.classList.add('no'); setTimeout(() => dots.classList.remove('no'), 450);
    } catch (e) { line.textContent = 'This didn’t load. Check your internet and try again.'; }
    code = ''; draw(); gateEl.classList.remove('busy');
  };
  for (const k of [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'del']) pad.append(k === '' ? el('span') : el('button', { type: 'button', textContent: k === 'del' ? 'Delete' : k, className: k === 'del' ? 'del' : '', onclick: () => press(String(k)) }));
  addEventListener('keydown', e => { if (gateEl.hidden) return; if (/^\d$/.test(e.key)) press(e.key); if (e.key === 'Backspace') press('del'); });
  const saved = recall(); if (saved) { gateEl.classList.add('busy'); tryCode(saved).then(ok => ok ? enter() : gateEl.classList.remove('busy')).catch(() => gateEl.classList.remove('busy')); }
})();

function enter() {
  build(); const g = $('#gate'); g.classList.add('open'); $('#site').hidden = false; scrollTo(0, 0);
  setTimeout(() => { g.hidden = true; document.body.classList.remove('locked'); }, REDUCED ? 0 : 560);
  g.style.cssText = 'position:fixed;inset:0;z-index:50';
}

/* ---------- time ---------- */
const parts = ts => { const [d, t] = ts.split('T'), [y, m, day] = d.split('-').map(Number), [h, mi, s] = t.split(':').map(Number); return { date: new Date(Date.UTC(y, m - 1, day)), h12: h % 12 || 12, mi, s, ap: h < 12 ? 'am' : 'pm' }; };
const fmt = (d, o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(d);
const clockOf = ts => { const p = parts(ts); return `${p.h12}:${String(p.mi).padStart(2, '0')}`; };
const stamp = (ts, sec) => { const p = parts(ts); return `${fmt(p.date, { day: 'numeric', month: 'long' })}, ${clockOf(ts)}${sec ? ':' + String(p.s).padStart(2, '0') : ''}\u00a0${p.ap}`; };

/* ---------- the page ---------- */
function build() {
  const { words, months, notes, shots } = data, site = $('#site'), byKey = Object.fromEntries(shots.map(s => [s.key, s]));
  const album = shots.filter(s => s.t === 'img');
  const wide = () => innerWidth >= 900;
  const left = () => { const d = NEW_YEAR - Date.now(); if (d <= 0) return '2027'; const s = Math.ceil(d / 1000), h = s / 3600 | 0, p = n => String(n).padStart(2, '0'); return (h ? h + ':' : '') + (h ? p(s / 60 % 60 | 0) : String(s / 60 | 0)) + ':' + p(s % 60); };

  /* opening */
  const hero = el('section', { className: 'sky' }), hc = el('canvas'), temple = el('img', { className: 'temple', alt: 'Soju in a magenta silk saree in front of a temple tower covered in lights' });
  media('hero', 'image/webp').then(u => temple.src = u).catch(() => {});
  const label = el('p', { className: 'count-label' }), h1 = el('h1'), sub = el('p');
  hero.append(hc, temple, label, el('div', { className: 'sky-text' }, h1, sub, el('button', { type: 'button', className: 'btn', textContent: words.start, onclick: () => $('.walk').scrollIntoView() })));
  const heroBox = (W, H) => wide() ? { x: W * .044, y: H * .13, w: W * .5, h: H * .38, align: 'left', maxDigit: 120 } : { x: 24, y: Math.max(62, H * .085), w: W - 48, h: H * .155, maxDigit: 58 };
  const placeLabel = () => { const r = hero.getBoundingClientRect(), b = heroBox(r.width || innerWidth, r.height || innerHeight); label.style.cssText = wide() ? `left:${b.x}px;top:${b.y - 48}px` : `left:0;right:0;text-align:center;top:${b.y - 34}px`; };
  addEventListener('resize', placeLabel); placeLabel();
  const say = () => { const w = isNewYear() ? words.heroAfter : words.heroBefore; h1.textContent = w.title; sub.textContent = w.text; label.textContent = isNewYear() ? 'It’s here' : 'Until 2027'; };
  say();
  const heroSky = new Sky(hc, { text: left, box: heroBox, auto: isNewYear() });
  hero.addEventListener('click', e => { if (!e.target.closest('button')) { const r = hero.getBoundingClientRect(); heroSky.launch(e.clientX - r.left, Math.min(e.clientY - r.top, r.height * .4), true); } });

  /* a photo */
  const loader = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { loader.unobserve(e.target); fill(e.target); } }), { rootMargin: '1400px 0px' });
  const player = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting) v.play?.().catch(() => {}); else v.pause?.(); }), { threshold: .35 });
  async function fill(f) {
    const m = f.firstElementChild, s = f._shot;
    try { const u = await media(s.n, s.t === 'img' ? 'image/webp' : 'video/mp4'); m.onload = m.onloadeddata = () => m.classList.add('in'); m.src = u; if (s.t === 'vid') player.observe(m); }
    catch { setTimeout(() => loader.observe(f), 3000); }
  }
  function shot(s, { echo, note = notes[s.key], sec } = {}) {
    const vid = s.t === 'vid', when = sec ? stamp(s.ts, true).replace(', ', '\n') : stamp(s.ts);
    const m = vid ? el('video', { muted: true, loop: true, playsInline: true, preload: 'auto' }) : el('img', { alt: `Photo from ${when}${note ? '. ' + note : ''}`, decoding: 'async' });
    if (vid) m.setAttribute('playsinline', '');
    const f = el('button', { type: 'button', className: 'frame' }, m); f._shot = s;
    if (vid) { const b = el('span', { className: 'sound', textContent: 'Tap for sound' }); f.setAttribute('aria-label', `Video from ${when}. Tap for sound`); f.append(b); f.onclick = () => { m.muted = !m.muted; b.textContent = m.muted ? 'Tap for sound' : 'Mute'; m.play().catch(() => {}); }; }
    else f.onclick = () => showBox(album.indexOf(s));
    loader.observe(f);
    const cap = el('figcaption', {}, el('time', { dateTime: s.ts + '+05:30', textContent: when })); if (note) cap.append(el('span', { textContent: note }));
    const fig = el('figure', { className: `shot ${s.cam}` }, f, cap); fig.style.setProperty('--ar', (s.w / s.h).toFixed(4)); fig.style.setProperty('--c', s.c);
    if (!echo) fig._shot = s; return fig;
  }

  /* the year */
  const walk = el('div', { className: 'walk' }), clock = document.createElementNS(SVGNS, 'svg'), bar = el('div', { className: 'clockbar' }), when = el('p', { className: 'when' }), years = el('nav', { className: 'years', ariaLabel: 'Months' }), roll = el('div');
  clock.setAttribute('class', 'ribbon'); clock.setAttribute('aria-hidden', 'true'); bar.append(clock, when, years); walk.append(bar, roll);
  let flip = false;
  months.forEach(m => {
    const sec = el('section', { className: 'month', id: m.name.toLowerCase() }, el('header', {}, el('h2', { textContent: m.name }), el('p', { textContent: m.note }))); sec._m = m;
    m.rows.forEach(r => {
      const ids = r.ids ?? r, figs = ids.map(id => id[0] === '=' ? shot(byKey[id.slice(1)], { echo: true, note: '' }) : shot(byKey[id]));
      const row = el('div', { className: 'row' + (ids.length > 1 ? ' duo' : '') }, ...figs);
      row.style.setProperty('--s', ids.reduce((a, id) => { const s = byKey[id.replace('=', '')]; return a + s.w / s.h; }, 0).toFixed(3));
      if (r.say) return sec.append(el('div', { className: 'twin' }, row, el('p', { textContent: r.say })));
      if (ids.length === 1 && (flip = !flip)) row.classList.add('end'); sec.append(row);
    });
    roll.append(sec); years.append(el('a', { href: '#' + sec.id, textContent: m.name.slice(0, 3) }));
  });

  /* 11:11 and the letter */
  const eleven = el('section', { className: 'eleven' }), big = document.createElementNS(SVGNS, 'svg'); big.setAttribute('class', 'ribbon'); big.setAttribute('role', 'img'); big.setAttribute('aria-label', '11:11'); new Ribbon(big).set('11:11');
  const three = el('div', { className: 'three' }, ...['7102', '8269', '8762'].map(k => shot(byKey[k], { echo: true, note: '', sec: true })));
  const letter = el('div', { className: 'letter', hidden: true, tabIndex: -1 }, ...words.letter.map(t => el('p', { textContent: t })), el('p', { className: 'ta', lang: 'ta', textContent: words.closing.tamil }), el('p', { className: 'la', textContent: words.closing.latin }), el('p', { className: 'sign', textContent: words.sign }));
  const last = el('section', { className: 'sky last', hidden: true }), lc = el('canvas');
  last.append(lc, el('div', { className: 'sky-text' }, el('h2', { lang: 'ta', textContent: words.greeting }), el('p', { textContent: words.tap })));
  const btn = el('button', { type: 'button', className: 'btn', textContent: words.wish.button, onclick: () => {
    letter.hidden = last.hidden = false; btn.hidden = true; letter.focus({ preventScroll: true }); letter.scrollIntoView();
    const sky = new Sky(lc, { text: () => '2027', auto: true, box: (W, H) => ({ x: W * .08, y: H * .16, w: W * .84, h: H * .4, maxDigit: 120 }) });
    last.onclick = e => { const r = last.getBoundingClientRect(); sky.launch(e.clientX - r.left, e.clientY - r.top, true); };
  } });
  eleven.append(big, el('h2', { textContent: words.wish.title }), el('p', { textContent: words.wish.text }), three, btn, letter);
  site.append(hero, walk, eleven, last);

  /* the clock follows the photo in the middle of the screen */
  const ribbon = new Ribbon(clock, wide() ? { w: 58, h: 280 } : { w: 58, h: 200 }), figs = [...roll.querySelectorAll('figure')].filter(f => f._shot), root = document.documentElement.style, theme = $('meta[name=theme-color]');
  let cur, tint, queued;
  const paint = (name, bg, ink, ck) => { if (tint === name) return; tint = name; root.setProperty('--bg', bg); root.setProperty('--ink', ink); root.setProperty('--clock', ck); theme.content = bg; };
  const sync = () => {
    queued = false; const mid = innerHeight * .56;
    const top = walk.getBoundingClientRect(), end = eleven.getBoundingClientRect().top;
    if (top.top > innerHeight * .5) paint('night', '#170d24', '#fff6ec', '#ffc46b');
    else if (end < innerHeight * .6) paint('wish', '#11132a', '#fff6ec', '#ffc46b');
    else { const s = [...roll.children].findLast(x => x.getBoundingClientRect().top < innerHeight * .62) ?? roll.firstChild; paint(s._m.name, s._m.bg, s._m.ink, s._m.clock); for (const a of years.children) a.toggleAttribute('aria-current', a.hash === '#' + s.id); }
    let best, bd = 1e9;
    for (const f of figs) { const r = f.getBoundingClientRect(); if (r.bottom < -900 || r.top > innerHeight + 900) continue; const sib = f.parentNode.children, i = [...sib].indexOf(f), y = r.top + r.height * (i + .5) / sib.length, d = Math.abs(y - mid); if (d < bd) { bd = d; best = f; } }
    best ??= top.top > 0 ? figs[0] : figs.at(-1);
    if (best !== cur) { cur = best; const s = best._shot, p = parts(s.ts); ribbon.set(clockOf(s.ts)); when.replaceChildren(el('b', { textContent: `${p.ap === 'am' ? 'in the morning' : p.h12 === 12 || p.h12 < 5 ? 'in the afternoon' : p.h12 < 9 ? 'in the evening' : 'at night'}` }), fmt(p.date, { weekday: 'long' }), el('br'), fmt(p.date, { day: 'numeric', month: 'long' })); if (p.ap === 'am' && p.h12 === 12) when.firstChild.textContent = 'past midnight'; }
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(sync); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); sync();

  /* midnight, if she is here for it */
  if (!isNewYear()) {
    const tick = setInterval(() => {
      if (!isNewYear()) return; clearInterval(tick); say(); heroSky.auto = true;
      const o = $('#midnight'); $('h2', o).textContent = words.midnight.title; const b = $('button', o); b.textContent = words.midnight.button; if ($('#box').open) $('#box').close(); o.hidden = false; b.focus();
      const sky = new Sky($('canvas', o), { text: () => '2027', auto: true, box: (W, H) => ({ x: W * .08, y: H * .2, w: W * .84, h: H * .4, maxDigit: 130 }) });
      for (let i = 0; i < 5; i++) setTimeout(() => sky.launch(), i * 260);
      b.onclick = () => { o.hidden = true; sky.on = false; };
    }, 250);
  }

  /* one photo at a time */
  const box = $('#box'), img = $('img', box); let at = 0, sx = null;
  async function showBox(i) {
    at = (i + album.length) % album.length; const s = album[at]; if (!box.open) { box.showModal(); history.pushState({ box: 1 }, ''); }
    $('time', box).textContent = `${fmt(parts(s.ts).date, { weekday: 'long' })} ${stamp(s.ts)}`; $('span', box).textContent = notes[s.key] ?? ''; img.alt = `Photo from ${stamp(s.ts)}`; img.style.opacity = .3;
    try { const u = await media(s.n, 'image/webp'); if (album[at] === s) { img.src = u; img.style.opacity = 1; } } catch {}
    [1, -1].forEach(d => media(album[(at + d + album.length) % album.length].n, 'image/webp').catch(() => {}));
  }
  box.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) showBox(at + +g.dataset.go); if (e.target.closest('.box-x')) history.back(); });
  box.addEventListener('cancel', e => { e.preventDefault(); history.back(); });
  addEventListener('popstate', () => { if (box.open) box.close(); });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') showBox(at + 1); if (e.key === 'ArrowLeft') showBox(at - 1); });
  box.addEventListener('touchstart', e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  box.addEventListener('touchend', e => { if (sx === null || (visualViewport?.scale ?? 1) > 1.05) return; const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) showBox(at + (d < 0 ? 1 : -1)); });
}
