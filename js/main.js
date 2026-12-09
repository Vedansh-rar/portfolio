/* Vedansh Srivastava — portfolio
 * Plain JS, no build step. Each feature boots inside its own error boundary,
 * so one failure never takes the rest of the page down.
 * All scroll-driven work runs in a single requestAnimationFrame loop.
 */
(() => {
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const mq = q => matchMedia(q).matches;
const still = mq('(prefers-reduced-motion: reduce)');
const finePointer = mq('(hover: hover) and (pointer: fine)');
const root = document.documentElement;
const pad2 = n => String(n).padStart(2, '0');
const timecode = p => { const f = Math.round(p * 150 * 25); return `00:${pad2(Math.floor(f / 1500))}:${pad2(Math.floor(f / 25) % 60)}:${pad2(f % 25)}`; };

const boot = (name, fn) => { try { fn(); } catch (err) { console.error(`[portfolio] ${name} failed`, err); } };

/* shared state between features */
const app = { heroReady: false, lenis: null, onScroll: [], onResize: [] };

/* ---------- type specimen: letters shuffle fonts, swap on hover ---------- */
function specimen(el) {
  if (!el) return;
  const letters = $$('span[class^="f"]', el);
  const finals = letters.map(l => l.className);
  const lock = () => {
    letters.forEach(l => { l.style.width = ''; l.style.width = l.getBoundingClientRect().width + 'px'; l.style.textAlign = 'center'; });
    el.style.height = ''; el.style.height = el.getBoundingClientRect().height + 'px'; el.style.overflow = 'visible';
  };
  lock();
  document.fonts?.ready.then(() => { letters.forEach((l, i) => (l.className = finals[i])); lock(); });
  letters.forEach(l => l.addEventListener('mouseenter', () => { l.className = 'f' + ((+l.className.slice(1) + 1 + Math.floor(Math.random() * 3)) % 5); }));
  if (still) return;
  // shorter on touch devices: the shuffle is decoration, the content should settle fast
  const base = finePointer ? 10 : 4, step = finePointer ? 2 : 1;
  let t = 0;
  const id = setInterval(() => {
    letters.forEach((l, i) => { l.className = t < base + i * step ? 'f' + Math.floor(Math.random() * 5) : finals[i]; });
    if (++t > base + letters.length * step) { clearInterval(id); el.style.height = ''; }
  }, 70);
}

// the "Say hi!" specimen sits at the bottom of the page: only animate it when it is actually seen
boot('specimen', () => {
  const hi = $('#hi'); if (!hi) return;
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); specimen(hi); } }, { threshold: .4 });
  io.observe(hi);
});

/* ---------- intro loader ("exporting portfolio") ---------- */
boot('loader', () => {
  const loader = $('#loader');
  const startHero = () => { app.heroReady = true; specimen($('#name')); $$('.hero .rv').forEach(el => el.classList.add('in')); };
  if (root.classList.contains('loading') && document.visibilityState === 'hidden') root.classList.remove('loading');
  if (!loader || !root.classList.contains('loading')) { loader?.classList.add('gone'); startHero(); return; }
  app.introPlayed = true;

  let done = false;
  const finish = () => {
    if (done) return; done = true;
    loader.classList.add('out'); root.classList.remove('loading');
    try { localStorage.setItem('seen', '1'); } catch (_) {}
    setTimeout(startHero, 200); setTimeout(() => loader.classList.add('gone'), 1000);
  };
  setTimeout(finish, 3200); // failsafe: never trap the page behind the loader
  // impatient visitor? any tap or key skips the intro
  addEventListener('pointerdown', finish, { once: true });
  addEventListener('keydown', finish, { once: true });

  const bars = $$('#ldBar i'), weights = bars.map(b => parseFloat(b.style.getPropertyValue('--w')));
  const total = weights.reduce((a, b) => a + b, 0), pct = $('#ldPct'), tcEl = $('#ldTc');
  const mark = $$('#ldMark span').slice(0, 2);
  let loaded = document.readyState === 'complete'; addEventListener('load', () => (loaded = true), { once: true });
  const t0 = performance.now(), MIN = 950, MAX = 2400; let shown = 0;
  (function tick(now) {
    const el = now - t0, target = loaded || el > MAX ? 1 : Math.min(.92, el / MIN);
    shown = Math.min(1, shown + (target - shown) * .12 + (target === 1 ? .006 : 0));
    let acc = 0;
    bars.forEach((b, k) => { const from = acc / total, to = (acc + weights[k]) / total; acc += weights[k]; b.style.setProperty('--f', Math.max(0, Math.min(1, (shown - from) / (to - from)))); });
    pct.textContent = Math.round(shown * 100) + '%';
    tcEl.textContent = timecode(shown);
    if (Math.random() < .18) mark[Math.floor(Math.random() * 2)].className = 'f' + Math.floor(Math.random() * 5);
    if (done) return;
    if (shown < 1 || el < MIN) return requestAnimationFrame(tick);
    mark[0].className = 'f1'; mark[1].className = 'f0'; pct.textContent = '100% · ▶ play';
    setTimeout(finish, 260);
  })(t0);
});

/* ---------- smooth scrolling (desktop pointers only) ---------- */
boot('smooth scroll', () => {
  if (still || !finePointer || typeof window.Lenis !== 'function') return;
  const lenis = new window.Lenis({ lerp: 0.11, wheelMultiplier: 1, smoothWheel: true });
  app.lenis = lenis;
  root.classList.add('lenis-on');
  const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
});

/* in-page links: smooth with Lenis, native otherwise; move focus for keyboard users */
boot('anchors', () => {
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    const id = a.getAttribute('href');
    const target = id === '#top' || id === '#' ? document.body : $(id);
    if (!target) return;
    e.preventDefault();
    const behavior = still ? 'auto' : 'smooth';
    if (app.lenis) app.lenis.scrollTo(target === document.body ? 0 : target, { offset: -88, duration: 1.1 });
    else if (target === document.body) scrollTo({ top: 0, behavior });
    else target.scrollIntoView({ behavior });
    if (target !== document.body) { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
    history.replaceState(null, '', id === '#' ? location.pathname : id);
  });
});

/* ---------- scroll reveals ---------- */
boot('reveal', () => {
  const sel = ['.big-num','.big-cap','.ncard','.formats','.gs-grid figure','.palette','.cbw-head','.cbw .browser-wrap','.cb-sections figure','.cb-extra figure','.step','.ai-proof','.tk-group','.hey','.name','.surname','.lead','.stage','.label','h2','.sub','.quote','.quote-by','.about p.body','.fact','.case > div','.proj-head','.mini','.strip','.trio figure','.nda','.ba','.why li','.bc-grid','.ids-text','.lanyard','.filters','.gallery figure','.vid > *','.reels .reel','.product > div:last-child','.browser-wrap','.tn-text','.tn-pics','.tl','.jobs .job','.skills','#experience .actions','.contact .wrap > *','.marq-wrap'].join(',');
  // without the intro (phones, repeat visits) the hero paints immediately: it is the page's largest content
  const els = $$(sel).filter(e => !e.classList.contains('sr') && (app.introPlayed || !e.closest('.hero')));
  els.forEach(el => {
    el.classList.add('rv');
    const sib = [...el.parentElement.children].filter(c => c.matches(sel));
    el.style.setProperty('--dl', Math.min(sib.indexOf(el), 6) * 0.07 + 's');
  });
  if (still) { els.forEach(e => e.classList.add('in')); return; }
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting && (app.heroReady || !e.target.closest('.hero'))) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -10% 0px', threshold: .06 });
  if (app.heroReady) $$('.hero .rv').forEach(el => el.classList.add('in'));
  els.forEach(e => io.observe(e));
  // anything reached by keyboard before it scrolled in
  document.addEventListener('focusin', e => e.target.closest('.rv')?.classList.add('in'));

  const once = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); once.unobserve(e.target); } }), { threshold: .3 });
  $$('.draw,#tl,#split').forEach(el => once.observe(el));
});

/* ---------- one rAF loop for every scroll effect ---------- */
boot('scroll loop', () => {
  const heroL = $('.hero')?.firstElementChild, stage = $('#stage');
  const panels = $$('.paper,#contact');
  const head = $('#head'), tc = $('#tc'), track = head?.parentElement;
  let trackW = 0, docH = 0, vh = innerHeight, queued = false;
  const measure = () => {
    vh = innerHeight;
    docH = root.scrollHeight - vh;
    if (track) { const cs = getComputedStyle(track); trackW = track.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); }
  };
  const frame = () => {
    queued = false;
    const y = scrollY;
    if (!still && heroL && y < vh * 1.2) {
      heroL.style.setProperty('--py', (y * .28).toFixed(1) + 'px');
      heroL.style.setProperty('--po', Math.max(0, 1 - y / (vh * .9)).toFixed(3));
      stage?.style.setProperty('--sy', (y * .12).toFixed(1) + 'px');
    }
    if (!still) panels.forEach(p => {
      const top = p.getBoundingClientRect().top;
      if (top > vh * 1.1 || top < -vh * 0.5) return;
      const k = Math.max(0, Math.min(1, (vh - top) / (vh * .6)));
      p.style.setProperty('--sc', (0.94 + 0.06 * k).toFixed(4));
      p.style.setProperty('--rad', (40 * (1 - k)).toFixed(1) + 'px');
    });
    const p = docH > 0 ? Math.min(1, y / docH) : 0;
    head?.style.setProperty('--x', (p * trackW).toFixed(1) + 'px');
    if (tc) tc.textContent = timecode(p);
  };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', () => { measure(); request(); }, { passive: true });
  new ResizeObserver(() => { measure(); request(); }).observe(document.body);
  measure(); frame();
});

/* ---------- active section → nav link + timeline clip ---------- */
boot('active section', () => {
  const links = $$('.menu a[href^="#"]'), clips = $$('.clip');
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const id = e.target.id;
    links.forEach(a => { const on = a.getAttribute('href') === '#' + id; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
    clips.forEach(c => c.classList.toggle('on', c.dataset.s === id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  ['top','numbers','about','work','uiux','toolkit','video','experience','contact'].forEach(id => { const el = document.getElementById(id); el && io.observe(el); });
});

/* ---------- mobile menu ---------- */
boot('menu', () => {
  const burger = $('#burger'), menu = $('#menu');
  const set = open => { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
  burger.addEventListener('click', () => set(!menu.classList.contains('open')));
  menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('click', e => { if (menu.classList.contains('open') && !e.target.closest('#menu,#burger')) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { set(false); burger.focus(); } });
});

/* ---------- theme switch, with a circular reveal where supported ---------- */
boot('theme', () => {
  const btn = $('#theme'), meta = $('#themeColor');
  const sync = () => {
    const light = root.dataset.theme === 'light';
    btn.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    btn.setAttribute('aria-pressed', String(light));
    meta?.setAttribute('content', light ? '#f7f3ec' : '#121110');
  };
  const apply = next => { root.dataset.theme = next; try { localStorage.setItem('theme', next); } catch (_) {} sync(); };
  sync();
  btn.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    if (!document.startViewTransition || still) {
      root.classList.add('theming'); apply(next); setTimeout(() => root.classList.remove('theming'), 500); return;
    }
    const r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => apply(next));
    vt.ready.then(() => root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(.7,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
    )).catch(() => {});
  });
  try {
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => {
      let saved = null; try { saved = localStorage.getItem('theme'); } catch (_) {}
      if (!saved) { root.dataset.theme = e.matches ? 'light' : 'dark'; sync(); }
    });
  } catch (_) {}
});

/* ---------- draggable stickers ---------- */
boot('stickers', () => {
  $$('.sticker').forEach(s => {
    let sx = 0, sy = 0, ox = 0, oy = 0;
    s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); sx = e.clientX - ox; sy = e.clientY - oy; s.style.zIndex = 5; s.classList.add('dragged'); });
    s.addEventListener('pointermove', e => { if (!s.hasPointerCapture(e.pointerId)) return; ox = e.clientX - sx; oy = e.clientY - sy; s.style.transform = `translate(${ox}px,${oy}px) rotate(var(--r)) scale(1.08)`; });
    s.addEventListener('pointerup', () => { s.style.transform = `translate(${ox}px,${oy}px) rotate(var(--r))`; });
  });
});

/* ---------- gallery filters ---------- */
boot('filters', () => {
  const btns = $$('.filters button');
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b));
    $$('#gallery figure').forEach(f => (f.hidden = !(b.dataset.f === 'all' || f.dataset.cat === b.dataset.f)));
  }));
});

/* ---------- artwork viewer: keys, swipe, preloading, scroll lock ---------- */
boot('viewer', () => {
  const viewer = $('#viewer'), vImg = $('#vImg'), vTitle = $('#vTitle');
  let list = [], i = 0;
  const srcOf = s => { const im = $('img', s); return im.currentSrc || im.src; };
  const show = n => {
    i = (n + list.length) % list.length;
    const s = list[i], im = $('img', s);
    viewer.classList.add('loading');
    vImg.onload = () => viewer.classList.remove('loading');
    vImg.src = srcOf(s); vImg.alt = im.alt;
    vTitle.textContent = `${s.dataset.title} — ${i + 1}/${list.length}`;
    [i + 1, i - 1].forEach(k => { const nb = list[(k + list.length) % list.length]; if (nb) new Image().src = srcOf(nb); });
  };
  const open = s => {
    const g = s.closest('.gallery,.pics,.gs-grid,.cb-sections,.hero-swap,.cb-extra,.trio,.strip,.bc-grid,.lanyard') || s.parentElement;
    list = $$('.shot', g).filter(x => !x.closest('[hidden]'));
    show(list.indexOf(s));
    app.lenis?.stop();
    viewer.showModal();
  };
  $$('.shot').forEach(s => {
    s.type = 'button';
    s.setAttribute('aria-label', 'View larger: ' + s.dataset.title);
    s.addEventListener('click', () => open(s));
  });
  $('#prev').onclick = () => show(i - 1);
  $('#next').onclick = () => show(i + 1);
  $('#close').onclick = () => viewer.close();
  viewer.addEventListener('close', () => app.lenis?.start());
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); });
  let x0 = null;
  viewer.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  viewer.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1));
  });
});

/* ---------- reel covers + hover playback ---------- */
boot('reels', () => {
  // After uploading clips to /reels, list their numbers here, e.g. [2,3,4,5]. clip-NN.mp4 = hover preview, clip-NN.jpg = cover (optional).
  const READY_CLIPS = [], READY_COVERS = [];
  $$('.reel').forEach((reel, idx) => {
    const m = $('.media', reel); if (!m) return;
    const base = m.dataset.clip, num = idx + 1;
    if ($('img', m)) reel.classList.add('has-cover');
    else if (READY_COVERS.includes(num)) { const im = new Image(); im.className = 'cover'; im.alt = ''; im.loading = 'lazy'; im.onload = () => { m.appendChild(im); reel.classList.add('has-cover'); }; im.src = base + '.jpg'; }
    let v = null, dead = !READY_CLIPS.includes(num);
    const start = () => {
      if (dead || still) return;
      if (!v) {
        v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
        v.onerror = () => { dead = true; v.remove(); reel.classList.remove('playing'); };
        v.src = base + '.mp4'; m.appendChild(v);
        v.addEventListener('playing', () => reel.classList.add('playing', 'has-cover'));
      }
      v.play()?.catch(() => {});
    };
    const stop = () => { v?.pause(); reel.classList.remove('playing'); };
    reel.addEventListener('mouseenter', start); reel.addEventListener('focus', start);
    reel.addEventListener('mouseleave', stop); reel.addEventListener('blur', stop);
  });
  if (mq('(hover:none)') && !still) {
    const ro = new IntersectionObserver(es => es.forEach(e => e.target.dispatchEvent(new Event(e.isIntersecting ? 'mouseenter' : 'mouseleave'))), { threshold: .85 });
    $$('.reel').forEach(r => ro.observe(r));
  }
});

/* ---------- count-up numbers ---------- */
boot('counters', () => {
  const els = $$('.count');
  if (still) return;
  els.forEach(el => (el.textContent = '0'));
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    const el = e.target, to = +el.dataset.to, t0 = performance.now(), D = 1600;
    (function tick(now) { const k = Math.min(1, (now - t0) / D); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(tick); })(t0);
  }), { threshold: .6 });
  els.forEach(el => io.observe(el));
});

/* ---------- website hero banners rotate ---------- */
boot('hero banners', () => {
  const box = $('#heroSwap'); if (!box) return;
  const shots = $$('.shot', box), dots = $$('.dots button', box);
  let k = 0, timer = null;
  const go = n => {
    k = (n + shots.length) % shots.length;
    shots.forEach((s, i) => { s.classList.toggle('on', i === k); s.tabIndex = i === k ? 0 : -1; s.setAttribute('aria-hidden', i !== k); });
    dots.forEach((d, i) => d.setAttribute('aria-pressed', i === k));
  };
  const restart = () => { clearInterval(timer); if (!still) timer = setInterval(() => go(k + 1), 4200); };
  dots.forEach((d, i) => d.addEventListener('click', e => { e.stopPropagation(); go(i); restart(); }));
  box.addEventListener('mouseenter', () => clearInterval(timer));
  box.addEventListener('mouseleave', restart);
  box.addEventListener('focusin', () => clearInterval(timer));
  go(0); restart();
});

/* ---------- pointer details: "view" cursor on work, magnetic buttons ---------- */
boot('pointer', () => {
  if (!finePointer || still) return;
  const badge = document.createElement('div');
  badge.className = 'cursor-badge'; badge.setAttribute('aria-hidden', 'true'); badge.textContent = 'view';
  document.body.appendChild(badge);
  let x = -100, y = -100, cx = x, cy = y, raf = 0;
  const loop = () => {
    cx += (x - cx) * .22; cy += (y - cy) * .22;
    badge.style.transform = `translate3d(${cx}px,${cy}px,0)`;
    raf = Math.abs(x - cx) + Math.abs(y - cy) > .3 ? requestAnimationFrame(loop) : 0;
  };
  addEventListener('pointermove', e => {
    x = e.clientX; y = e.clientY;
    const shot = e.target.closest?.('.shot');
    badge.classList.toggle('on', !!shot);
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: true });
  document.addEventListener('pointerleave', () => badge.classList.remove('on'));

  $$('.btn').forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width, dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      b.style.translate = `${(dx * 10).toFixed(1)}px ${(dy * 8).toFixed(1)}px`;
    });
    b.addEventListener('pointerleave', () => { b.style.translate = ''; });
  });
});

/* ---------- contact: copy email + optional form backed by /api/contact ---------- */
boot('copy email', () => {
  $('#copy')?.addEventListener('click', async () => {
    const st = $('#status');
    try { await navigator.clipboard.writeText('vedanshsri007@gmail.com'); st.textContent = 'Copied! Talk soon.'; }
    catch (_) { st.textContent = 'Copy failed. Select the address above instead.'; }
  });
});

boot('contact form', () => {
  const form = $('#cform'); if (!form) return;
  const status = $('#cstatus'), submit = $('button[type=submit]', form);
  const rendered = Date.now();
  if (!/(^|\.)ved-designs\.tech$|\.vercel\.app$/.test(location.hostname)) return;
  // the form only appears when the API reports it is configured, so the page never shows a dead form
  const probe = () => fetch('/api/contact', { headers: { accept: 'application/json' } })
    .then(r => (r.ok ? r.json() : null))
    .then(d => { if (d && d.enabled) form.hidden = false; })
    .catch(() => {});
  ('requestIdleCallback' in window ? requestIdleCallback : setTimeout)(probe);

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    data.t = Date.now() - rendered;
    submit.disabled = true; form.setAttribute('aria-busy', 'true');
    status.textContent = 'Sending…';
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(data) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || 'Something went wrong.');
      form.reset(); status.textContent = 'Thanks! Your message is in my inbox. I usually reply within a day.';
    } catch (err) {
      status.textContent = `${err.message} You can also email vedanshsri007@gmail.com directly.`;
    } finally {
      submit.disabled = false; form.removeAttribute('aria-busy');
    }
  });
});

})();
