/* manupinto.design — LAB
   Una sola scena WebGL dietro la pagina: la m. è una lente di vetro liquido.
   Scorrendo si scioglie in gocce che accompagnano le sezioni e, ai contatti, si ricompongono nella m.
   Tutto il resto (testi, confronto, lavori, metodo) è guidato dallo scroll nativo: niente scroll-jacking. */

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Preferenze di accessibilità (salvate solo su questo dispositivo)
const store = {
  get(){ try { return JSON.parse(localStorage.getItem('mp-a11y')) || {}; } catch (e){ return {}; } },
  set(v){ try { localStorage.setItem('mp-a11y', JSON.stringify(v)); } catch (e){} }
};
const prefs = store.get();
// modalità leggera: niente WebGL né animazioni. Di default le animazioni sono ACCESE:
// si spengono solo se il visitatore lo sceglie dal pallino accessibilità
let reduce = prefs.calm === true;
document.documentElement.classList.toggle('calm', reduce);
document.documentElement.classList.toggle('big', !!prefs.big);
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
// Telefono/tablet: animazioni attive ma SENZA elementi agganciati allo schermo (sticky/fixed),
// che su Safari iPhone tremano durante lo scroll. Tutto scorre in modo nativo e le animazioni seguono lo scroll.
let flowOn = !finePointer && !reduce;
document.documentElement.classList.toggle('mflow', flowOn);
const sdaOK = !!(window.CSS && CSS.supports('animation-timeline: view()'));
document.documentElement.classList.toggle('sda', sdaOK);
const heroPinned = () => flowOn && sdaOK && !!hero;

// Chromium: abilita la rifrazione SVG sul vetro dei pannelli (altrove resta il vetro sfocato)
if (navigator.userAgentData && navigator.userAgentData.brands.some(b => /Chrom/.test(b.brand))) document.documentElement.classList.add('chromium');

/* ---------- Testi divisi in parole (per le animazioni parola per parola) ---------- */
function splitWords(el){
  const walk = (node, hl) => [...node.childNodes].forEach(n => {
    if (n.nodeType === 3){
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(t => {
        if (!t) return;
        if (/^\s+$/.test(t)){ frag.append(t); return; }
        const s = document.createElement('span'); s.className = 'w' + (hl ? ' hl' : ''); s.textContent = t; frag.append(s);
      });
      n.replaceWith(frag);
    } else if (n.nodeType === 1) walk(n, hl || n.tagName === 'EM');
  });
  walk(el, false);
  return [...el.querySelectorAll('.w')];
}
const heroWords = $('#hero') ? splitWords($('#h1')) : [];
heroWords.forEach((w, i) => w.style.setProperty('--i', i));
// pagine caso studio: il titolo emerge parola per parola appena si apre la pagina
$$('.cs-title').forEach(el => splitWords(el).forEach((w, i) => { w.style.setProperty('--i', i); requestAnimationFrame(() => requestAnimationFrame(() => w.style.setProperty('--r', 1))); }));
const litBlocks = $$('.lit').map(el => ({ el, words: splitWords(el) }));


/* ---------- Scritture minime: uno stile si aggiorna solo se cambia davvero ---------- */
const setV = (el, k, v) => {
  if (typeof v === 'number') v = Math.round(v * 1000) / 1000;
  const m = el.__v || (el.__v = {});
  if (m[k] !== v){ m[k] = v; el.style.setProperty(k, v); }
};

/* ---------- Le 4 righe di parole giganti dello sfondo ---------- */
function typeCanvas(){
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const x = c.getContext('2d');
  const words = (document.body.dataset.words || 'WEB DESIGN|BRAND IDENTITY|UX / UI|SOCIAL & CONTENUTI').split('|');
  words.forEach((t, i) => {
    x.font = '178px "Archivo Black", Arial Black, sans-serif';
    const unit = t + '  ✦  ', w = x.measureText(unit).width;
    const n = Math.max(1, Math.round(2048 / w)), sx = 2048 / (n * w);
    x.save(); x.translate(0, i * 256 + 196); x.scale(sx, 1); x.fillStyle = '#fff';
    for (let k = 0; k < n; k++) x.fillText(unit, k * w, 0);
    x.restore();
  });
  return c;
}
// Telefono: lo sfondo di parole è un livello della pagina che scorre con essa (niente canvas fisso che trema)
const bgw = document.createElement('div');
bgw.className = 'bgw'; bgw.setAttribute('aria-hidden', 'true');
document.body.prepend(bgw);
function paintBgw(){ try { bgw.style.backgroundImage = `url(${typeCanvas().toDataURL('image/png')})`; } catch (e){} }
paintBgw();
(document.fonts ? document.fonts.load('178px "Archivo Black"') : Promise.resolve()).then(paintBgw).catch(() => {});

/* ---------- Stato condiviso ---------- */
let vw = innerWidth, vh = innerHeight, sy = scrollY, vel = 0, lastSy = sy;
const mouse = { x: vw / 2, y: vh * .4, sx: vw / 2, sy: vh * .4, on: 0, son: 0 };
const hero = $('#hero'), contact = $('#contatti'), ctaTitle = $('#cta-t');
const rectTop = el => el.getBoundingClientRect().top + scrollY;
let heroTop = 0, heroH = 1, contactTop = 0, ctaDocTop = 1e9, docEnd = 1e9, heroFlowH = 1;
// Altezza di riferimento STABILE: il canvas è alto 100vh (su telefono = schermo con barre nascoste),
// così quando la barra dell'indirizzo compare/scompare durante lo scroll niente salta o vibra
const glEl = $('#gl');
const stableVh = () => (glEl && glEl.clientHeight) || innerHeight;
// zona libera della hero su telefono: tra la riga in alto e il titolo
const heroCopy = $('.hero-copy'), heroEyebrow = $('.hero-eyebrow');
let band = null;
function measure(){
  vw = innerWidth; vh = stableVh();
  // prima la hero (da telefono si allunga per "fermarsi"): tutte le altre posizioni dipendono da lei
  if (hero){
    hero.style.height = heroPinned() ? Math.round(vh * 2.4) + 'px' : '';
    hero.style.setProperty('--heroh', hero.offsetHeight);
  }
  hz && hz.measure();   // anche la sezione dei lavori cambia altezza: va misurata prima delle posizioni

  band = (hero && heroCopy && (vw < 700 || flowOn)) ? { top: heroEyebrow.offsetTop + heroEyebrow.offsetHeight + 14, bot: heroCopy.offsetTop - 16 } : null;
  if (hero){ heroTop = rectTop(hero); heroH = hero.offsetHeight - vh; }
  contactTop = contact ? rectTop(contact) : 1e9;
  ctaDocTop = ctaTitle ? rectTop(ctaTitle) : 1e9;
  const ft = $('footer');
  docEnd = ft ? rectTop(ft) + ft.offsetHeight : document.documentElement.scrollHeight;
  heroFlowH = hero ? hero.offsetHeight : 1;
  bgw.style.backgroundSize = `${Math.round(vh * 2)}px ${Math.round(vh)}px`;
}

/* ---------- Puntatore: la goccia-cursore si fonde con il vetro ---------- */
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; if (e.pointerType === 'mouse' || e.buttons) mouse.on = 1; }, { passive: true });
addEventListener('pointerdown', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = 1; }, { passive: true });
addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') mouse.on = 0; });
document.addEventListener('pointerleave', () => mouse.on = 0);

/* =====================================================================
   SCENA WebGL: vetro liquido
   ===================================================================== */
function makeScene(){
  const canvas = $('#gl');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl){ document.documentElement.classList.add('no-gl'); return null; }

  const VS = `#version 300 es
  in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

  const FS = `#version 300 es
  precision highp float;
  uniform vec2 uRes; uniform float uTime, uMorph, uLiquid, uDpr, uScale;
  uniform vec2 uMPos, uLight; uniform vec4 uRow; uniform vec3 uD[5];
  uniform sampler2D uType;
  uniform float uClear, uYOff;
  out vec4 o;

  float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
  float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
  // arco superiore (semicerchio) della m., con le estremità che si raccordano alle aste
  float arc(vec2 q, vec2 c, float r, float w){
    vec2 p = q - c;
    if (p.y > 0.) return length(vec2(abs(abs(p.x) - r), p.y)) - w;
    return abs(length(p) - r) - w;
  }
  // il simbolo "m" nelle coordinate del logo (viewBox 475 145 248 157)
  float sdM(vec2 q){
    float w = 18.14;
    float d = sdBox(q - vec2(493.46, 252.14), vec2(w - 3., 48.98 - 3.)) - 3.;
    d = min(d, sdBox(q - vec2(573.27, 252.14), vec2(w - 3., 48.98 - 3.)) - 3.);
    d = min(d, sdBox(q - vec2(653.08, 252.14), vec2(w - 3., 48.98 - 3.)) - 3.);
    d = min(d, arc(q, vec2(533.365, 203.16), 39.905, w));
    d = min(d, arc(q, vec2(613.175, 203.16), 39.905, w));
    return d;
  }
  float sdDot(vec2 q){ return sdBox(q - vec2(703.88, 282.98), vec2(15.14)) - 3.; }

  // campo del vetro: x = distanza, y = quanto è "giallo" (il punto della m. e la sua goccia)
  vec2 field(vec2 p){
    vec2 q = (p - uMPos) / uScale + vec2(599., 223.5);
    float k = .05 * min(uRes.x, uRes.y);
    float dm = sdM(q) * uScale + uMorph * uScale * 70.;
    float dd = sdDot(q) * uScale + uMorph * uScale * 70.;
    float dw = 1e5;
    for (int i = 1; i < 4; i++) dw = smin(dw, length(p - uD[i].xy) - uD[i].z, k);
    float dy = length(p - uD[0].xy) - uD[0].z;
    float wf = smin(dm, dw, k * 1.4);
    float yf = smin(dd, dy, k * 1.4);
    wf = smin(wf, length(p - uD[4].xy) - uD[4].z, k * 1.6);     // goccia-cursore
    float d = smin(wf, yf, k * .8);
    d += uLiquid * sin(p.x * .009 / uDpr + uTime * 1.3) * sin(p.y * .011 / uDpr - uTime * 1.05) * 3.5 * uDpr;
    return vec2(d, smoothstep(k * .4, -k * .4, yf - wf));
  }

  // sfondo: 4 righe di parole giganti che scorrono. Fuori dal vetro quasi invisibili, dentro si accendono
  vec3 bg(vec2 p, float inside){
    float rowH = uRes.y / 4.;
    float py = mod(p.y + uYOff, uRes.y);
    float i = clamp(floor(py / rowH), 0., 3.);
    float v = clamp(py / rowH - i, 0., 1.);
    float off = i < 1. ? uRow.x : i < 2. ? uRow.y : i < 3. ? uRow.z : uRow.w;
    float a = texture(uType, vec2(p.x / (rowH * 8.) + off, (i + v) / 4.)).a;
    float g = exp(-length(p - uLight) / (.5 * uRes.y));
    vec3 ink = vec3(.055, .055, .063), yel = vec3(1., .885, 0.);
    vec3 outC = ink + yel * g * .06 + a * .04;
    vec3 word = mod(i, 2.) < 1. ? vec3(1.) : yel;
    vec3 inC = mix(vec3(.09, .09, .11) + yel * g * .25, word, a);
    return mix(outC, inC, inside);
  }

  void main(){
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec2 f = field(p);
    float d = f.x, e = 1.5 * uDpr;
    vec2 n = vec2(field(p + vec2(e, 0.)).x - d, field(p + vec2(0., e)).x - d);
    n = n / (length(n) + 1e-5);
    float bevel = .045 * min(uRes.x, uRes.y);
    float h = clamp(-d / bevel, 0., 1.);
    float edge = pow(1. - h, 2.2);
    vec2 off = n * edge * bevel * 1.1;                 // rifrazione: il bordo piega lo sfondo
    vec3 g;
    g.r = bg(p + off * .92, 1.).r;
    g.g = bg(p + off * 1.06, 1.).g;
    g.b = bg(p + off * 1.22, 1.).b;                     // aberrazione cromatica
    vec3 tint = mix(vec3(.93, .96, 1.), vec3(1., .87, 0.), f.y);
    g = mix(g * tint, tint * .9 + g * .2, f.y * .55);   // il vetro giallo è più pieno
    vec2 L = normalize(uLight - p + 1e-3);
    float spec = pow(max(dot(n, L), 0.), 8.) * edge;
    float rim = edge * .28 + smoothstep(e * 2., 0., abs(d)) * .35;
    g += vec3(spec * 1.1 + rim);
    vec3 outside = bg(p, 0.) * (1. - .5 * exp(-max(d, 0.) / (bevel * .9)));   // ombra morbida
    float a = smoothstep(e, -e, d);
    if (uClear > .5){
      // telefono: fuori dal vetro si vede lo sfondo della pagina (stesse parole), resta solo l'ombra morbida
      float sh = .5 * exp(-max(d, 0.) / (bevel * .9));
      o = vec4(g * a, a + (1. - a) * sh);
    } else o = vec4(mix(outside, g, a), 1.);
  }`;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  try { gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); }
  catch (err){ console.warn(err); document.documentElement.classList.add('no-gl'); return null; }
  gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ['uRes','uTime','uMorph','uLiquid','uDpr','uScale','uMPos','uLight','uRow','uD','uType','uClear','uYOff'].forEach(k => U[k] = gl.getUniformLocation(prog, k));

  // texture delle parole: 4 righe ripetibili all'infinito in orizzontale
  const tex = gl.createTexture();
  function makeType(){
    const c = typeCanvas();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  makeType();
  (document.fonts ? document.fonts.load('178px "Archivo Black"') : Promise.resolve()).then(makeType).catch(() => {});
  gl.uniform1i(U.uType, 0);

  let dpr = 1;
  function resize(){
    dpr = Math.min(devicePixelRatio || 1, finePointer ? 1.25 : 1);   // su telefono più leggero: lo scroll resta fluido
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  // posizioni delle gocce "a riposo" nella pagina (frazioni dello schermo, raggio in frazione del lato corto)
  const PAGE = [[.95, .2, .065], [.0, .62, .11], [.93, .86, .05], [.07, .1, .035]];
  // punti della m. da cui nascono le gocce (coordinate del logo): punto giallo, tre aste
  const SRC = [[703.88, 282.98], [493.46, 262], [573.27, 262], [653.08, 262]];
  const drops = new Float32Array(15);
  const st = { morph: 0, mx: 0, my: 0, sc: 1, cur: 0 };

  function drawFlow(t){
    const H = vh, S = Math.min(vw, H);
    let mW, mX = vw / 2, mY, morphT, out;
    if (flowZone === 'hero' && heroPinned()){
      // m. grande al centro; scorrendo si scioglie in gocce (poi compaiono i testi, via CSS)
      const hp = clamp(sy / Math.max(1, heroFlowH - vh));
      mW = Math.min(vw * .88, H * .5 * 248 / 157);
      mY = H * .44;
      morphT = smooth(.04, .34, hp); out = smooth(.1, .62, hp);
    } else if (flowZone === 'hero'){
      // la m. sta sopra il titolo; scorrendo via dalla hero si scioglie in gocce
      const p = clamp(sy / Math.max(1, heroFlowH * .7));
      const avail = band ? Math.max(40, band.bot - band.top) : H * .3;
      mW = Math.min(vw * .74, H * .48 * 248 / 157, avail * .92 * 248 / 157);
      mY = band ? band.top + avail / 2 : H * .3;
      morphT = smooth(.1, .55, p); out = smooth(.25, 1, p);
    } else {
      // dopo le FAQ: le gocce si riuniscono nella m. in uno spazio tutto suo, prima della call to action
      const cTop = contact.getBoundingClientRect().top;             // inizio della sezione contatti (sullo schermo)
      const stageY = H * .34;                                       // centro dello spazio della m. (nel canvas)
      mW = Math.min(vw * .62, H * .36 * 248 / 157);
      mY = cTop + sy - glTop + stageY;
      const ep = clamp((vh - (cTop + stageY)) / (vh * .5));
      morphT = 1 - smooth(.1, .95, ep); out = 1 - smooth(.05, .9, ep);
    }
    st.morph = lerp(st.morph, morphT, .12);
    const scale = mW / 248;
    for (let i = 0; i < 4; i++){
      const src = [mX + (SRC[i][0] - 599) * scale, mY + (SRC[i][1] - 223.5) * scale];
      const float = Math.sin(t * .0006 + i * 1.7) * .02;
      const pg = [PAGE[i][0] * vw, (PAGE[i][1] + float) * H];
      drops[i * 3] = lerp(src[0], pg[0], out) * dpr;
      drops[i * 3 + 1] = lerp(src[1], pg[1], out) * dpr;
      drops[i * 3 + 2] = PAGE[i][2] * S * st.morph * lerp(.55, 1, out) * dpr;
    }
    drops[12] = drops[13] = drops[14] = 0;
    const ts = t * .001;
    gl.uniform1f(U.uClear, 1);
    const docTop = canvas.getBoundingClientRect().top + sy;
    gl.uniform1f(U.uYOff, (((docTop % Math.round(vh)) + Math.round(vh)) % Math.round(vh)) * canvas.height / Math.round(vh));
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, ts);
    gl.uniform1f(U.uMorph, st.morph);
    gl.uniform1f(U.uLiquid, .6 + st.morph * .8);
    gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uScale, scale * dpr);
    gl.uniform2f(U.uMPos, mX * dpr, mY * dpr);
    gl.uniform2f(U.uLight, vw * .75 * dpr, H * .15 * dpr);
    gl.uniform4f(U.uRow, 0, 0, 0, 0);
    gl.uniform3fv(U.uD, drops);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function draw(t){
    if (flowOn) return drawFlow(t);
    const S = Math.min(vw, vh);
    const hp = hero ? clamp((sy - heroTop) / heroH) : 1;        // avanzamento della hero (nei casi studio: già sciolta)
    const ep = clamp((sy + vh - contactTop) / (vh * 1.1));       // arrivo ai contatti
    const morphT = reduce ? 0 : smooth(.32, .72, hp) * (1 - smooth(.25, .85, ep));

    // la m.: grande al centro, poi sale e si rimpicciolisce mentre compare il titolo; ai contatti si ricompone in alto
    const baseW = Math.min(vw * (vw < 700 ? .74 : .5), vh * .48 * 248 / 157);
    const shrink = lerp(1, vw < 700 ? .78 : .72, smooth(.04, .3, hp));
    let mW = baseW * shrink, mX = vw / 2, mY = lerp(vh * (vw < 700 ? .4 : .47), vh * (vw < 700 ? .3 : .33), smooth(.04, .3, hp));
    // telefono: mentre compare il titolo la m. si sistema nello spazio libero sopra di esso, senza coprirlo
    if (band){
      const avail = Math.max(40, band.bot - band.top);
      const fitW = Math.min(baseW, avail * .92 * 248 / 157);
      const f = smooth(.0, .1, hp);
      mW = lerp(baseW, fitW, f); mY = lerp(vh * .4, band.top + avail / 2, f);
    }
    // ai contatti la m. si ricompone SOPRA il titolo, senza mai coprirlo
    const h2Top = ctaTitle ? ctaTitle.getBoundingClientRect().top : vh;
    let endW = Math.min(vw * (vw < 700 ? .36 : .26), vh * .26 * 248 / 157);
    endW = Math.max(70, Math.min(endW, (h2Top - 76) * .8 * 248 / 157));
    const endY = h2Top - endW * 157 / 248 / 2 - 28;
    mW = lerp(mW, endW, smooth(.1, .9, ep)); mY = lerp(mY, endY, smooth(.1, .9, ep));
    // il cursore "tira" leggermente il vetro
    mX += (mouse.sx - vw / 2) * .025; mY += (mouse.sy - vh / 2) * .02;
    st.morph = lerp(st.morph, morphT, .12);
    const scale = mW / 248;

    for (let i = 0; i < 4; i++){
      const src = [mX + (SRC[i][0] - 599) * scale, mY + (SRC[i][1] - 223.5) * scale];
      const float = reduce ? 0 : Math.sin(t * .0006 + i * 1.7) * .02;
      const pg = [PAGE[i][0] * vw, (PAGE[i][1] + float) * vh + Math.sin(sy / vh * .7 + i * 2.1) * vh * .05];   // leggero galleggiamento con lo scroll
      const out = smooth(.45, 1, hp) * (1 - smooth(.2, .9, ep));   // dalla m. alla pagina, e ritorno
      drops[i * 3] = lerp(src[0], pg[0], out) * dpr;
      drops[i * 3 + 1] = lerp(src[1], pg[1], out) * dpr;
      drops[i * 3 + 2] = PAGE[i][2] * S * st.morph * lerp(.55, 1, out) * dpr;
    }
    st.cur = lerp(st.cur, mouse.son, .1);
    drops[12] = mouse.sx * dpr; drops[13] = mouse.sy * dpr; drops[14] = (finePointer ? .032 : .05) * S * st.cur * dpr;

    const ts = reduce ? 0 : t * .001;
    gl.uniform1f(U.uClear, 0); gl.uniform1f(U.uYOff, 0);
    const k = sy / (vh * 6);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, ts);
    gl.uniform1f(U.uMorph, st.morph);
    gl.uniform1f(U.uLiquid, reduce ? 0 : .6 + st.morph * .8);
    gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uScale, scale * dpr);
    gl.uniform2f(U.uMPos, mX * dpr, mY * dpr);
    gl.uniform2f(U.uLight, mouse.sx * dpr, mouse.sy * dpr);
    gl.uniform4f(U.uRow, ts * .012 + k, -ts * .009 - k * 1.3, ts * .011 + k * 1.1, -ts * .013 - k);
    gl.uniform3fv(U.uD, drops);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { resize, draw };
}
let scene = null, sceneTried = false;
function ensureScene(){
  if (!sceneTried){ sceneTried = true; scene = makeScene(); if (scene) scene.resize(); }
  return scene;
}

/* =====================================================================
   INTERAZIONI DOM guidate dallo scroll
   ===================================================================== */

// Hero: parole che emergono dalla sfocatura, poi sottotitolo e bottoni
const heroSide = $('.hero-side'), hint = $('#hint');
if (hint && !finePointer) hint.innerHTML = '<span class="hint-dot"></span>Scorri: la <b>m.</b> si scioglie';
function heroUpdate(){
  if (!hero) return;
  if (flowOn){ heroWords.forEach(w => setV(w, '--r', 1)); setV(heroSide, '--s', 1); return; }
  const hp = clamp((sy - heroTop) / heroH);
  heroWords.forEach((w, i) => setV(w, '--r', reduce ? 1 : clamp((hp - .06 - i * .035) / .12)));
  setV(heroSide, '--s', reduce ? 1 : clamp((hp - .36) / .12));
  setV(hint, '--h', clamp(hp / .05));
}

// Titoli che si accendono parola per parola
function litUpdate(){
  litBlocks.forEach(({ el, words }) => {
    const r = el.getBoundingClientRect();
    const p = clamp((vh * .88 - r.top) / (vh * .55));
    words.forEach((w, i) => setV(w, '--a', reduce ? 1 : clamp(p * words.length - i)));
  });
}

// Confronto prima/dopo: lo scroll muove la lente, ma si può anche trascinare
const cmp = (() => {
  const sec = $('#confronto'), box = $('#compare'), handle = $('#handle');
  if (!sec) return null;
  let manual = null, manualAt = 0;
  const set = x => setV(box, '--x', (x * 100).toFixed(2) + '%');
  function update(){
    const r = flowOn ? box.getBoundingClientRect() : sec.getBoundingClientRect();
    const p = flowOn ? clamp((vh * .95 - r.top) / (vh * .95)) : clamp(-r.top / (sec.offsetHeight - vh));
    const auto = reduce ? .5 : lerp(.88, .12, smooth(.1, .85, p));
    if (manual !== null && Math.abs(scrollY - manualAt) > vh * .25) manual = null;   // riprende lo scroll
    set(manual ?? auto);
  }
  let drag = false;
  const move = e => { if (!drag) return; const r = box.getBoundingClientRect(); manual = clamp((e.clientX - r.left) / r.width, .02, .98); manualAt = scrollY; set(manual); };
  handle.addEventListener('pointerdown', e => { drag = true; handle.setPointerCapture(e.pointerId); move(e); });
  handle.addEventListener('pointermove', move);
  handle.addEventListener('pointerup', () => drag = false);
  handle.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const cur = parseFloat(box.style.getPropertyValue('--x')) / 100 || .5;
    manual = clamp(cur + (e.key === 'ArrowRight' ? .05 : -.05), .02, .98); manualAt = scrollY; set(manual); e.preventDefault();
  });
  return { update };
})();

// Servizi: le righe arrivano da lati opposti
const rows = $$('.svc-row');
function svcUpdate(){
  rows.forEach(row => {
    const r = row.getBoundingClientRect();
    const p = reduce ? 1 : flowOn ? (r.top < vh * .92 ? 1 : 0) : smooth(0, 1, (vh - r.top) / (vh * .6));
    setV(row, '--dx', ((1 - p) * vw * .22 * row.dataset.dir).toFixed(1));
    setV(row, '--p', p.toFixed(3));
  });
}

// Lavori: lo scroll verticale fa scorrere le card in orizzontale (si inclinano con la velocità)
const cssHz = sdaOK;
const hz = (() => {
  const sec = $('#lavori.hz'), track = $('#track'), cards = $$('.work');
  if (!sec) return null;
  let dist = 0, stops = [0, 0, 0, 0];
  // percorso a tappe: fermo, scivola, fermo… (stessi punti dell'animazione CSS)
  const STOPS = [[0, 0], [.16, 0], [.30, 1], [.44, 1], [.58, 2], [.72, 2], [.86, 3], [1, 3]];
  const stepped = q => { for (let i = 1; i < STOPS.length; i++){ const [a, ia] = STOPS[i - 1], [b, ib] = STOPS[i]; if (q <= b){ const k = smooth(0, 1, (q - a) / (b - a || 1)); return lerp(stops[ia], stops[ib], k); } } return stops[3]; };
  function measure(){
    dist = Math.max(0, track.scrollWidth - innerWidth);
    // telefono: se Safari supporta le animazioni guidate dallo scroll, la sezione si "ferma" grazie a loro
    // (niente sticky, che su iPhone trema) e ogni card ha la sua tappa; altrimenti scorre senza fermarsi
    sec.style.height = reduce ? '' : flowOn ? (cssHz ? Math.round(vh + dist * 1.8) + 'px' : '') : (vh + dist) + 'px';
    sec.style.setProperty('--hzh', sec.offsetHeight);
    track.style.setProperty('--hzd', dist.toFixed(0));
    // telefono: tappe in cui ogni card si ferma (allineata a sinistra) prima di passare alla successiva
    const step = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : dist;
    stops = [0, 1, 2, 3].map(i => Math.min(i * step, dist));
    stops.forEach((v, i) => track.style.setProperty('--s' + i, v.toFixed(0)));
  }
  function update(){
    const r = sec.getBoundingClientRect();
    // telefono: le card scorrono mentre la sezione attraversa lo schermo (senza agganciarla)
    const tr = flowOn ? track.getBoundingClientRect() : r;
    const p = flowOn ? clamp(((vh - tr.top) / (vh + tr.height) - .14) / .72) : clamp(-r.top / Math.max(1, sec.offsetHeight - vh));
    if (reduce || (flowOn && cssHz)){ track.style.transform = ''; if (track.__v) track.__v.transform = ''; return; }
    setV(track, 'transform', `translate3d(${(-(flowOn ? stepped(p) : p * dist)).toFixed(1)}px,0,0)`);
    const sk = (reduce || !finePointer) ? 0 : clamp(-vel * .08, -7, 7);
    cards.forEach(c => setV(c, '--sk', sk.toFixed(2)));
  }
  return { measure, update };
})();

// Metodo: la perla scende e accende i passaggi
const path = $('#path'), steps = $$('.step');
function pathUpdate(){
  if (!path) return;
  const r = path.getBoundingClientRect();
  const p = clamp((vh * .6 - r.top) / r.height);
  setV(path, '--pp', p.toFixed(4));
  steps.forEach((s, i) => s.classList.toggle('on', reduce || p >= (i + .15) / steps.length - .05));
}

// Header: si nasconde scorrendo verso il basso, ricompare risalendo
const nav = $('#nav');
let navAcc = 0;
function navUpdate(dy){
  if (nav.classList.contains('open')) return;
  navAcc = clamp(navAcc + dy, -120, 120);
  if (sy < vh * .5 || navAcc < -40) nav.classList.remove('hide');
  else if (navAcc > 60) nav.classList.add('hide');
}

// Numeri che contano quando entrano in vista
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; io.unobserve(e.target);
  const b = e.target, to = +b.dataset.count, pre = b.dataset.prefix || '';
  if (reduce) return;
  const t0 = performance.now();
  const tick = now => { const k = clamp((now - t0) / 900); b.textContent = pre + Math.round(to * (1 - Math.pow(1 - k, 3)) || 0) + (b.dataset.suffix || ''); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}), { threshold: .6 });
$$('[data-count]').forEach(b => io.observe(b));
// casi studio: i risultati contano da zero (+68%, 3x, -35%...); i tempi tipo 1:42 restano fissi
$$('.cs-stat b').forEach(b => { const m = b.textContent.match(/^([^\d]*)(\d+)([^\d:]*)$/); if (!m) return; b.dataset.count = m[2]; b.dataset.prefix = m[1]; b.dataset.suffix = m[3]; io.observe(b); });

// Card di vetro che si inclinano verso il cursore
if (finePointer) $$('.tilt').forEach(c => {
  c.addEventListener('pointermove', e => { if (reduce) return; const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    c.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateZ(0)`; });
  c.addEventListener('pointerleave', () => c.style.transform = '');
});

// Bottoni magnetici
if (finePointer) $$('.magnetic').forEach(b => {
  b.addEventListener('pointermove', e => { if (reduce) return; const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px, ${(e.clientY - r.top - r.height / 2) * .35}px)`; });
  b.addEventListener('pointerleave', () => b.style.transform = '');
});

// Menu mobile
(() => {
  const b = $('.burger');
  const set = o => { nav.classList.toggle('open', o); b.setAttribute('aria-expanded', o); b.setAttribute('aria-label', o ? 'Chiudi il menu' : 'Apri il menu'); };
  b.addEventListener('click', () => set(!nav.classList.contains('open')));
  $$('#menu a').forEach(a => a.addEventListener('click', () => set(false)));
})();

// Casi studio: il percorso di conversione si riempie con lo scroll
const flow = $('.flow'), flowSteps = $$('.flow li');
function flowUpdate(){
  if (!flow) return;
  const r = flow.getBoundingClientRect();
  const p = reduce ? 1 : clamp((vh * .85 - r.top) / (vh * .55));
  setV(flow, '--fp', p.toFixed(4));
  flowSteps.forEach((li, i) => li.classList.toggle('on', p >= (i + .5) / flowSteps.length));
}

// Mockup: telefono e desktop scorrono a velocita' diverse (profondita')
const plx = $$('[data-plx]');
function parallaxUpdate(){
  plx.forEach(el => {
    const r = el.parentElement.getBoundingClientRect();
    const c = (r.top + r.height / 2 - vh / 2) / vh;
    setV(el, '--py', (reduce || flowOn) ? 0 : (c * el.dataset.plx).toFixed(1));
  });
}

// Chi sono: una lente segue il cursore e colora di giallo il ritratto (da touch la guida lo scroll)
const portrait = $('#portrait');
let lens = { x: .62, y: .32, on: 0 };
if (portrait){
  const stack = portrait.querySelector('.lens-stack');
  stack.addEventListener('pointermove', e => { const r = stack.getBoundingClientRect(); lens = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, on: 1 }; });
  stack.addEventListener('pointerleave', () => lens.on = 0);
}
function lensUpdate(){
  if (!portrait) return;
  const stack = portrait.querySelector('.lens-stack');
  let { x, y } = lens;
  if (!lens.on){ const r = portrait.getBoundingClientRect(); const p = clamp((vh - r.top) / (vh + r.height)); x = .5 + Math.sin(p * 6.3) * .22; y = .2 + p * .6; }
  setV(stack, '--lx', (x * 100).toFixed(2) + '%');
  setV(stack, '--ly', (y * 100).toFixed(2) + '%');
}

/* ---------- Pallino accessibilità: animazioni on/off, testo più grande ---------- */
(() => {
  const box = document.createElement('div');
  box.className = 'a11y';
  box.innerHTML = `
    <button class="a11y-btn glass" type="button" aria-expanded="false" aria-controls="a11y-panel" aria-label="Opzioni di accessibilità">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.2" r="2.2" fill="currentColor"/><path d="M4 8.2c2.6.8 5.3 1.2 8 1.2s5.4-.4 8-1.2M12 9.4v5m0 0-3.2 7m3.2-7 3.2 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
    <div class="a11y-panel glass" id="a11y-panel" role="dialog" aria-label="Accessibilità" hidden>
      <p class="a11y-t">Accessibilità</p>
      <label class="a11y-row"><span><b>Animazioni</b><small>Spegnile per un sito più leggero e veloce</small></span>
        <input type="checkbox" role="switch" id="a11y-motion"><i aria-hidden="true"></i></label>
      <label class="a11y-row"><span><b>Testo più grande</b><small>Aumenta la dimensione dei testi</small></span>
        <input type="checkbox" role="switch" id="a11y-text"><i aria-hidden="true"></i></label>
    </div>`;
  document.body.append(box);
  const btn = box.querySelector('.a11y-btn'), panel = box.querySelector('.a11y-panel');
  const motion = box.querySelector('#a11y-motion'), text = box.querySelector('#a11y-text');
  motion.checked = !reduce; text.checked = !!prefs.big;
  const open = o => { panel.hidden = !o; btn.setAttribute('aria-expanded', o); if (o) motion.focus(); };
  btn.addEventListener('click', () => open(panel.hidden));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden){ open(false); btn.focus(); } });
  document.addEventListener('pointerdown', e => { if (!box.contains(e.target)) open(false); });
  motion.addEventListener('change', () => {
    reduce = !motion.checked; prefs.calm = reduce; store.set(prefs);
    document.documentElement.classList.toggle('calm', reduce);
    flowOn = !finePointer && !reduce;
    document.documentElement.classList.toggle('mflow', flowOn);
    onResize();
  });
  text.addEventListener('change', () => {
    prefs.big = text.checked; store.set(prefs);
    document.documentElement.classList.toggle('big', text.checked);
    onResize();
  });
})();

/* ---------- Ciclo unico ---------- */
let glLive = true, glTop = 0, flowZone = null;
const heroSticky = $('.hero-sticky');
function frame(t){
  sy = scrollY;
  const dy = sy - lastSy; lastSy = sy;
  vel = lerp(vel, dy, .2);
  mouse.sx = lerp(mouse.sx, mouse.x, .14); mouse.sy = lerp(mouse.sy, mouse.y, .14);
  mouse.son = mouse.on;
  heroUpdate(); litUpdate(); cmp && cmp.update(); svcUpdate(); hz && hz.update(); pathUpdate(); flowUpdate(); parallaxUpdate(); lensUpdate(); navUpdate(dy);
  if (!reduce && ensureScene()){
    // da telefono il vetro liquido lavora solo nella hero e ai contatti: in mezzo si ferma e lo scroll resta leggero
    let live = true;
    if (flowOn){
      const cDoc = contact ? contact.getBoundingClientRect().top + sy : 1e9;
      flowZone = (hero && sy < heroFlowH) ? 'hero' : (contact && sy + vh > cDoc - vh * .15) ? 'contact' : null;
      let top = 0;
      if (flowZone === 'contact'){
        const ft = $('footer'), end = ft ? ft.getBoundingClientRect().bottom + sy : document.documentElement.scrollHeight;
        top = Math.round(Math.max(0, Math.min(cDoc, end - vh)));
      }
      if (top !== glTop){ glTop = top; glEl.style.setProperty('--glt', top + 'px'); }
      const home = (flowZone === 'hero' && heroPinned()) ? heroSticky : document.body;
      if (glEl.parentElement !== home){ if (home === document.body) bgw.after(glEl); else home.prepend(glEl); }
      live = !!flowZone;
    } else if (!finePointer){
      live = (hero && sy < heroTop + heroH + vh * .9) || (sy + vh > contactTop - vh * .3);
    }
    if (live !== glLive){ glLive = live; glEl.classList.toggle('gl-off', !live); }
    if (live) scene.draw(t);
  }
  requestAnimationFrame(frame);
}
function onResize(){ measure(); if (scene) scene.resize(); }
let lastW = innerWidth;
addEventListener('resize', () => {
  if (!finePointer && innerWidth === lastW && Math.abs(stableVh() - vh) < 2) return;
  lastW = innerWidth; onResize();
});
addEventListener('load', onResize);
// se l'altezza della pagina cambia (font caricati, FAQ aperte…) le posizioni si rimisurano da sole
if (window.ResizeObserver){ let rq = 0, lastH = 0; new ResizeObserver(() => { const h = document.body.offsetHeight; if (Math.abs(h - lastH) < 2) return; lastH = h; cancelAnimationFrame(rq); rq = requestAnimationFrame(onResize); }).observe(document.body); }
if (document.fonts) document.fonts.ready.then(onResize);
onResize();
requestAnimationFrame(frame);
