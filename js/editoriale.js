/* manupinto.design · EDITORIALE — interazioni (niente librerie).
   Lo scorrimento muove solo CSS: qui comparse, fisarmonica, testata e cursore. */
(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement, anim = html.classList.contains('anim');

// ---------- apertura: il titolo sale quando i caratteri sono pronti ----------
const go = () => requestAnimationFrame(() => html.classList.add('ready'));
const fontsOk = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 900))]) : Promise.resolve();

// ---------- introduzione: la m. si disegna, il puntino giallo cresce fino a riempire lo schermo,
// poi si rimpicciolisce e va a posarsi sul punto giallo del logo nella testata ----------
const intro = $('.intro');
if (intro && html.classList.contains('intro-on')){
  const rect = $('rect', intro); let d = null, r0 = null;
  let done = false; const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  // dove si trova il punto del logo "manupinto.design" (l'inchiostro del carattere, non la sua scatola)
  const target = () => {
    const i = $('.logotype i'), cs = getComputedStyle(i), rg = document.createRange();
    rg.selectNodeContents(i); const r = rg.getBoundingClientRect();
    const c = document.createElement('canvas').getContext('2d');
    c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = c.measureText('.'), base = r.top + (r.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
    const L = r.left - m.actualBoundingBoxLeft, R = r.left + m.actualBoundingBoxRight;
    const T = base - m.actualBoundingBoxAscent, B = base + m.actualBoundingBoxDescent;
    return { cx: (L + R) / 2, cy: (T + B) / 2, size: Math.max(2, Math.min(R - L, B - T)) };
  };
  const finish = () => {
    if (done) return; done = true; timers.forEach(clearTimeout);
    html.classList.remove('intro-on', 'dot-wait'); intro.remove(); go();
  };
  const grow = () => {
    // un quadrato vero al posto del puntino dell'SVG, così può crescere e poi viaggiare fino al logo
    r0 = rect.getBoundingClientRect();
    d = document.createElement('i'); d.className = 'idot';
    Object.assign(d.style, { left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', height: r0.height + 'px' });
    intro.appendChild(d); rect.style.opacity = 0; intro.classList.add('grow');
    const cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    const S = (Math.max(cx, innerWidth - cx) + Math.max(cy, innerHeight - cy)) * 2.2 / r0.width;
    d.getBoundingClientRect();
    d.style.transform = `translate(0px,0px) scale(${S.toFixed(1)})`;
    later(shrink, 1350);
  };
  const shrink = () => {
    // schermo tutto giallo: dietro c'è già il sito, il giallo si stringe fino al punto del logo
    intro.classList.add('open'); html.classList.add('dot-wait'); html.classList.remove('intro-on'); go();
    const t = target(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    // il restringimento segue la scala in modo logaritmico: si vede rimpicciolire in modo regolare, non solo alla fine
    const S = parseFloat(d.style.transform.split('scale(')[1]), k = t.size / r0.width;
    const dx = t.cx - cx, dy = t.cy - cy, t0 = performance.now(), T = 1500;
    const ease = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
    d.style.transition = 'none';
    const step = now => {
      if (done) return;
      const e = ease(Math.min(1, (now - t0) / T)), sc = Math.exp(Math.log(S) + (Math.log(k) - Math.log(S)) * e);
      d.style.transform = `translate(${(dx * e).toFixed(2)}px,${(dy * e).toFixed(2)}px) scale(${sc.toFixed(5)})`;
      d.style.borderRadius = (50 * Math.min(1, e * 1.6)).toFixed(1) + '%';
      if (e < 1) requestAnimationFrame(step); else later(finish, 120);
    };
    requestAnimationFrame(step);
  };
  fontsOk.then(() => { intro.classList.add('play'); later(grow, 2500); });
  // chi ha fretta: un tocco, un clic o un tasto saltano l'introduzione
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, finish, { once: true, passive: true }));
} else fontsOk.then(go);

// ---------- orologio di Barletta ----------
const clock = $('#clock');
if (clock){
  const f = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
  const tick = () => { clock.textContent = f.format(new Date()); };
  tick(); setInterval(tick, 20000);
}

// ---------- menu ----------
const nav = $('#nav'), burger = $('.burger');
$$('.nav ul a span').forEach(s => s.dataset.t = s.textContent);
if (burger){
  const set = o => { nav.classList.toggle('open', o); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Chiudi il menu' : 'Apri il menu'); document.body.style.overflow = o ? 'hidden' : ''; };
  burger.addEventListener('click', () => set(!nav.classList.contains('open')));
  $$('a', nav).forEach(a => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
}

// ---------- testata: colore secondo la sezione sotto, si nasconde scendendo ----------
const heads = $$('[data-head]');
if ('IntersectionObserver' in window){
  const hio = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) html.classList.toggle('on-light', e.target.dataset.head === 'light');
  }), { rootMargin: '-30px 0px -95% 0px' });
  heads.forEach(h => hio.observe(h));
}
let lastY = scrollY, ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => {
    const y = scrollY;
    html.classList.toggle('scrolled', y > 40);
    if (!nav.classList.contains('open')) html.classList.toggle('head-hide', y > lastY + 4 && y > 600);
    if (y < lastY - 4) html.classList.remove('head-hide');
    lastY = y; ticking = false;
  });
}, { passive: true });

// ---------- preferenze ----------
let prefs = {}; try { prefs = JSON.parse(localStorage.getItem('edi-prefs') || '{}'); } catch (e) {}
$$('.pref').forEach(b => {
  const on = !!prefs[b.dataset.pref];
  b.setAttribute('aria-pressed', on); b.querySelector('b').textContent = on ? 'ferme' : 'attive';
  b.addEventListener('click', () => {
    prefs[b.dataset.pref] = !prefs[b.dataset.pref];
    try { localStorage.setItem('edi-prefs', JSON.stringify(prefs)); } catch (e) {}
    location.reload();
  });
});

// ---------- manifesto: ogni parola ha la sua soglia di accensione ----------
const mf = $('#mf');
if (mf){
  // testo semplice e parole in <b> (gialle): ogni parola diventa uno <span>
  const parts = [];
  mf.childNodes.forEach(n => n.textContent.split(/(\s+)/).forEach(t => { if (t) parts.push(t.trim() ? { t, b: n.nodeType === 1 } : {}); }));
  const words = parts.filter(p => p.t), n = words.length;
  let i = 0;
  mf.innerHTML = parts.map(p => p.t ? `<span class="w" style="--k:${(i++ / n).toFixed(3)}">${p.b ? `<b>${p.t}</b>` : p.t}</span>` : ' ').join('');
}

// ---------- lavori a schermo diviso (computer): due colonne che scorrono in direzioni opposte ----------
// Ogni colonna contiene la composizione intera, tagliata a metà: nel passaggio titolo e immagine si "strappano" sulla linea centrale.
// Il movimento lo fa il CSS (animation-timeline); qui si costruisce solo la struttura a partire dai casi già nella pagina.
const cs = $('.cases');
if (cs && html.classList.contains('sda')){
  const data = $$('.case', cs).map(c => ({
    href: $('a', c).getAttribute('href'),
    img: $('img', c).getAttribute('src'), alt: $('img', c).alt,
    tags: $$('.case-top .lbl', c).map(l => l.textContent),
    title: $('.case-t', c).innerHTML, desc: $('.case-d', c).textContent
  }));
  const n = data.length;
  const cell = (d, hidden) => `<div class="wcell"><a class="wfull" href="${d.href}" data-cursor="Apri"${hidden ? ' tabindex="-1" aria-hidden="true"' : ''}>
      <img src="${d.img}" alt="${hidden ? '' : d.alt}" loading="lazy">
      <span class="wfull-ui"><span class="wtags">${d.tags.map(t => `<span>${t}</span>`).join('<i></i>')}</span>
      <span class="wname">${d.title}</span>
      <span class="wdesc">${d.desc}</span><span class="wgo">Leggi il caso <b>→</b></span></span></a></div>`;
  const w = document.createElement('div');
  w.className = 'wsplit'; w.style.setProperty('--n', n);
  w.innerHTML = `<div class="wshow">
    <div class="wcol wl"><div class="wtrack">${data.map(d => cell(d)).join('')}</div></div>
    <div class="wcol wr" aria-hidden="true"><div class="wtrack">${data.slice().reverse().map(d => cell(d, true)).join('')}</div></div>
    <span class="wcount"><span class="wnum"><b>${data.map((_, i) => String(i + 1).padStart(2, '0')).join('</b><b>')}</b></span> / ${String(n).padStart(2, '0')}</span>
    <span class="whint">Continua a scorrere <span aria-hidden="true">↓</span></span>
  </div>`;
  cs.insertBefore(w, $('.case', cs));
  cs.classList.add('has-split');
}

// ---------- titoli che salgono riga per riga ----------
if (anim && 'IntersectionObserver' in window){
  const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  $$('.rv').forEach(el => rio.observe(el));
} else $$('.rv').forEach(el => el.classList.add('in'));

// ---------- numeri che contano ----------
if (anim && 'IntersectionObserver' in window){
  const nio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; nio.unobserve(e.target);
    const el = e.target, to = +el.dataset.to, t0 = performance.now();
    const run = now => { const t = Math.min(1, (now - t0) / 1200); el.textContent = Math.round(to * (1 - (1 - t) ** 3)); if (t < 1) requestAnimationFrame(run); };
    el.textContent = '0'; requestAnimationFrame(run);
  }), { threshold: .8 });
  $$('.num[data-to]').forEach(el => nio.observe(el));
}

// ---------- servizi a fisarmonica (uno aperto alla volta) ----------
const items = $$('.acc-i');
items.forEach(it => {
  const b = $('button', it);
  b.addEventListener('click', () => {
    const open = !it.classList.contains('open');
    items.forEach(o => { o.classList.remove('open'); $('button', o).setAttribute('aria-expanded', 'false'); });
    if (open){ it.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
  });
});

// ---------- cursore: il quadratino giallo, diventa un cerchio sulle cose da aprire ----------
const cur = $('.cursor');
if (cur && anim && html.classList.contains('fine')){
  const span = cur.firstElementChild; let x = -100, y = -100, cx = -100, cy = -100, raf = 0;
  const loop = () => {
    cx += (x - cx) * .25; cy += (y - cy) * .25;
    cur.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
    raf = Math.abs(x - cx) + Math.abs(y - cy) > .3 ? requestAnimationFrame(loop) : 0;
  };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(loop);
    const big = e.target.closest('[data-cursor]'), link = !big && e.target.closest('a,button,summary');
    cur.classList.toggle('big', !!big); cur.classList.toggle('link', !!link);
    span.textContent = big ? big.dataset.cursor : '';
  }, { passive: true });
  document.addEventListener('pointerleave', () => { x = y = -100; if (!raf) raf = requestAnimationFrame(loop); });
}
})();
