// manupinto.design — versione "Cinetica"
// Il movimento legato allo scorrimento lo fa il CSS; qui solo preparazione, misure e piccole interazioni.
(() => {
const html = document.documentElement;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const anim = html.classList.contains('anim');
const sda = html.classList.contains('sda');
const fine = html.classList.contains('fine');

// ---------- orologio di Barletta ----------
const clock = $('#clock');
if (clock){
  const f = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
  const t = () => clock.textContent = f.format(new Date());
  t(); setInterval(t, 30000);
}

// ---------- titolo: ogni lettera diventa un pezzo animabile ----------
let i = 0;
$$('.kw').forEach(w => {
  const txt = w.textContent; w.textContent = '';
  for (const c of txt){
    if (c === ' ') { w.append(' '); continue; }
    const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; s.style.setProperty('--i', i++); w.append(s);
  }
});

// il punto giallo deve crescere abbastanza da coprire tutto lo schermo, da dovunque si trovi
const dot = $('.kdot');
const sizeDot = () => {
  if (!dot) return;
  const r = dot.getBoundingClientRect(), s = dot.offsetWidth || 20;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2 + scrollY;
  const W = innerWidth, H = innerHeight;
  const far = Math.hypot(Math.max(cx, W - cx) + W * .16, Math.max(cy, H - cy));
  dot.style.setProperty('--ds', Math.ceil(far * 2.1 / s));
};

// il peso delle lettere reagisce al puntatore (solo mouse): vicino diventano sottili, lontano tornano nere
const hero = $('.hero');
if (fine && anim && hero){
  const chars = $$('.ch', hero); let px = -1e4, py = -1e4, raf = 0, boxes = null;
  const measure = () => boxes = chars.map(c => { const b = c.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  const paint = () => {
    raf = 0; if (!boxes) measure();
    chars.forEach((c, k) => {
      const d = Math.hypot(boxes[k][0] - px, boxes[k][1] - py), t = Math.max(0, 1 - d / 220);
      c.style.fontWeight = Math.round(900 - 720 * t * t);
    });
  };
  hero.addEventListener('pointermove', e => { if (scrollY > innerHeight * .4) return; px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(paint); });
  hero.addEventListener('pointerenter', () => boxes = null);
  hero.addEventListener('pointerleave', () => { px = py = -1e4; if (!raf) raf = requestAnimationFrame(paint); });
  addEventListener('scroll', () => boxes = null, { passive: true });
}

// ---------- manifesto: ogni parola si accende per conto suo ----------
const mani = $('#mani');
if (mani){
  let k = 0; const out = document.createDocumentFragment();
  [...mani.childNodes].forEach(n => {
    if (n.nodeType === 3){
      n.textContent.split(/(\s+)/).forEach(p => {
        if (!p) return;
        if (/^\s+$/.test(p)) { out.append(p); return; }
        const s = document.createElement('span'); s.className = 'w'; s.textContent = p; s.style.setProperty('--i', k++); out.append(s);
      });
    } else { n.classList.add('w'); n.style.setProperty('--i', k++); out.append(n); }
  });
  mani.textContent = ''; mani.append(out);
}

// ---------- lavori: quanto deve scorrere la fila orizzontale (computer e telefono) ----------
const work = $('.work'), track = $('#track');
const mqWide = matchMedia('(min-width: 900px) and (orientation: landscape)');
const sizeWork = () => {
  if (!work || !track) return;
  if (!sda) { work.style.removeProperty('--wh'); work.style.removeProperty('--dx'); return; }
  const dist = Math.max(0, track.scrollWidth - track.clientWidth);
  work.style.setProperty('--dx', -dist + 'px');
  work.style.setProperty('--wh', `calc(100svh + ${dist}px)`);
};

const sw = $('.swipe'); if (sw && sda) sw.textContent = 'Scorri giù, i lavori arrivano di lato →';
const layout = () => { sizeDot(); sizeWork(); };
layout();
(document.fonts ? document.fonts.ready : Promise.resolve()).then(layout);
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 150); });
mqWide.addEventListener?.('change', layout);

// ---------- comparse all'ingresso ----------
const reveal = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in'); reveal.unobserve(e.target);
  $$('.num[data-to]', e.target).forEach(count);
}), { rootMargin: '0px 0px -12% 0px' });
$$('.rv, .steps, .mani-t').forEach(el => anim ? reveal.observe(el) : el.classList.add('in'));

// i numeri contano da zero
function count(el){
  if (!anim) return;
  const to = +el.dataset.to, t0 = performance.now(), T = 1100;
  const step = t => { const p = Math.min(1, (t - t0) / T); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
  el.textContent = '0'; requestAnimationFrame(step);
}

// i riquadri dei servizi animano solo quando si vedono (risparmio di batteria)
const live = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('live', e.isIntersecting)), { threshold: .15 });
$$('.card').forEach(c => live.observe(c));

// luce che segue il puntatore sui riquadri
if (fine) $$('.card').forEach(c => c.addEventListener('pointermove', e => {
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
}));

// ---------- menu da telefono ----------
const btn = $('.dock-menu'), sheet = $('#sheet');
if (btn && sheet){
  sheet.hidden = false;
  const lbl = $('.dock-lbl', btn);
  const set = open => {
    sheet.classList.toggle('open', open); btn.setAttribute('aria-expanded', open);
    lbl.textContent = open ? 'Chiudi' : 'Menu'; html.style.overflow = open ? 'hidden' : '';
    sheet.inert = !open;
  };
  set(false);
  btn.addEventListener('click', () => set(!sheet.classList.contains('open')));
  $$('a', sheet).forEach(a => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
}

// ---------- preferenza animazioni ----------
const pref = $('.pref');
if (pref){
  let p = {}; try { p = JSON.parse(localStorage.getItem('cin-prefs') || '{}'); } catch(e){}
  const calm = html.classList.contains('calm');
  pref.setAttribute('aria-pressed', calm); $('b', pref).textContent = calm ? 'ridotte' : 'attive';
  pref.addEventListener('click', () => {
    p.calm = !calm; try { localStorage.setItem('cin-prefs', JSON.stringify(p)); } catch(e){}
    location.reload();
  });
}

// ---------- appunti: il video di Instagram si carica solo quando premi play (niente cookie prima) ----------
$$('.ap-video').forEach(v => {
  const b = $('.ap-vbtn', v); if (!b) return;
  b.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = v.dataset.src; f.title = v.dataset.title || 'Video da Instagram';
    f.loading = 'lazy'; f.allow = 'autoplay; encrypted-media; picture-in-picture; clipboard-write'; f.allowFullscreen = true;
    b.replaceWith(f); f.focus?.();
  });
});
})();
