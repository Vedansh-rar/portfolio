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

/* ---------- intro loader: "exporting" the portfolio like a video, then the frame splits open ----------
 * Plays once per visit (session), on every device; any tap or key skips it; never shown with reduced motion.
 */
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
    try { sessionStorage.setItem('seen', '1'); } catch (_) {}
    setTimeout(startHero, 280);
    setTimeout(() => loader.classList.add('gone'), 1000);
  };
  setTimeout(finish, 3000); // failsafe: never trap the page behind the loader
  addEventListener('pointerdown', finish, { once: true });
  addEventListener('keydown', finish, { once: true });

  const bars = $$('#ldBar i'), weights = bars.map(b => parseFloat(b.style.getPropertyValue('--w')));
  const total = weights.reduce((a, b) => a + b, 0);
  const bar = $('#ldBar'), pct = $('#ldPct'), tcEl = $('#ldTc'), step = $('#ldStep'), frameEl = $('#ldFrame');
  const mark = $$('#ldMark span').slice(0, 2);
  const STEPS = [[0, 'loading fonts'], [.18, 'importing 350+ designs'], [.38, 'rendering Gully Slam'], [.56, 'colour grading'], [.74, 'syncing the timeline'], [.9, 'final export'], [1, 'ready ▶ play']];
  let loaded = document.readyState === 'complete'; addEventListener('load', () => (loaded = true), { once: true });
  const t0 = performance.now(), MIN = 1100, MAX = 2200; let shown = 0, lastStep = '';
  (function tick(now) {
    // the first frame's timestamp can be slightly earlier than t0: clamp so nothing shows negative
    // progress is paced by time so every stage gets its moment, and only completes once the page has loaded
    const el = Math.max(0, now - t0), paced = Math.min(1, el / MIN);
    const target = el > MAX ? 1 : loaded ? paced : Math.min(.92, paced);
    shown = Math.max(0, Math.min(1, shown + (target - shown) * .3 + (target === 1 ? .002 : 0)));
    let acc = 0;
    bars.forEach((b, k) => { const from = acc / total, to = (acc + weights[k]) / total; acc += weights[k]; b.style.setProperty('--f', Math.max(0, Math.min(1, (shown - from) / (to - from)))); });
    bar.style.setProperty('--p', shown.toFixed(4));
    pct.textContent = Math.round(shown * 100) + '%';
    tcEl.textContent = timecode(shown);
    frameEl.textContent = String(Math.round(shown * 3750)).padStart(4, '0');
    const label = STEPS.filter(([at]) => shown >= at).pop()[1];
    if (label !== lastStep) { step.textContent = label; lastStep = label; }
    if (Math.random() < .2) mark[Math.floor(Math.random() * 2)].className = 'f' + Math.floor(Math.random() * 5);
    if (done) return;
    if (shown < 1 || el < MIN) return requestAnimationFrame(tick);
    mark[0].className = 'f1'; mark[1].className = 'f0';
    step.textContent = 'ready ▶ play'; pct.textContent = '100%';
    setTimeout(finish, 160);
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
    if (app.lenis) app.lenis.scrollTo(target === document.body ? 0 : target.getBoundingClientRect().top + scrollY - 88, { duration: 1.1 });
    else if (target === document.body) scrollTo({ top: 0, behavior });
    else target.scrollIntoView({ behavior });
    if (target !== document.body) { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
    history.replaceState(null, '', id === '#' ? location.pathname : id);
  });
});

/* ---------- scroll reveals ---------- */
boot('reveal', () => {
  const sel = ['.big-num','.big-cap','.ncard','.index','.gs-grid figure','.palette','.cbw-head','.cbw .browser','.chap-h','.pages','.step','.tk-group','.hey','.name','.surname','.lead','.stage','.label','h2','.sub','.quote','.about p.body','.case > div','.proj-head','.strip','.nda','.ba','.why li','.bc-grid','.ids-text','.lanyard','.filters','.gallery figure','.vid > *','.reels .reel','.product > div:last-child','.browser-wrap','.tn-text','.tn-pics','.cvl li','.reasons','#experience .actions','.contact .wrap > *','.marq-wrap'].join(',');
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
  $$('.draw,#split').forEach(el => once.observe(el));
});

/* ---------- one rAF loop for every scroll effect + the header timeline ----------
 * The header track is a video timeline of the page: each clip is as wide as its section is tall,
 * and the playhead, the highlighted clip, the nav link and the timecode all come from one
 * "reading position", so they can never disagree. Click a clip to jump, drag to scrub.
 */
boot('scroll loop', () => {
  const heroL = $('.hero')?.firstElementChild, stage = $('#stage');
  const panels = $$('.paper,#contact');
  const head = $('#head'), tc = $('#tc'), track = head?.parentElement;
  const clips = track ? $$('.clip', track) : [];
  const links = $$('.menu a[href^="#"]');
  const secs = clips.map(c => (c.dataset.s === 'top' ? document.body : document.getElementById(c.dataset.s)));
  let starts = [], total = 1, maxScroll = 1, vh = innerHeight, active = -1, queued = false;
  const docTop = el => (!el || el === document.body ? 0 : el.getBoundingClientRect().top + scrollY);

  let stageRoom = 0, textRoom = 0;
  // layout position in the document, ignoring transforms (reveal animations, tilt, parallax)
  const layoutY = el => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
  const measure = () => {
    vh = innerHeight;
    // room between the hero (text column, sticker stage + drag hint) and the tilted marquee band below it
    const band = $('.marq'), hint = $('.drag-hint');
    if (band) {
      const bandTop = layoutY(band) - Math.ceil(band.offsetWidth * Math.sin(2 * Math.PI / 180) / 2) - 18;
      if (stage) stageRoom = Math.max(0, bandTop - Math.max(layoutY(stage) + stage.offsetHeight, hint ? layoutY(hint) + hint.offsetHeight : 0));
      if (heroL) textRoom = Math.max(0, bandTop - (layoutY(heroL) + heroL.offsetHeight));
    }
    if (innerWidth <= 1000) { heroL?.style.removeProperty('--py'); heroL?.style.removeProperty('--po'); stage?.style.removeProperty('--sy'); }
    total = root.scrollHeight;
    maxScroll = Math.max(1, total - vh);
    starts = secs.map(docTop);
    // clip widths follow real section heights
    clips.forEach((c, i) => {
      const end = i < starts.length - 1 ? starts[i + 1] : total;
      c.style.setProperty('--w', Math.max(1, end - starts[i]).toFixed(0));
    });
    // labels that no longer fit their clip are hidden instead of being cut off
    requestAnimationFrame(() => clips.forEach(c => { c.classList.remove('tight'); c.classList.toggle('tight', c.scrollWidth > c.clientWidth + 1); }));
  };
  // where the reader "is": the top of the viewport at the start of the page, its bottom at the end
  const readingY = y => y + vh * (y / maxScroll);
  const scrollForReading = r => r / (1 + vh / maxScroll);

  const setActive = i => {
    if (i === active) return; active = i;
    clips.forEach((c, k) => c.classList.toggle('on', k === i));
    const id = clips[i]?.dataset.s;
    links.forEach(a => {
      const on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('on', on);
      on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    });
  };

  const frame = () => {
    queued = false;
    const y = scrollY;
    // hero parallax only where text and photo sit side by side; stacked (phones/tablets) it would push
    // the photo and stickers into the marquee band. The shift is also capped to the gap above the band.
    if (!still && heroL && innerWidth > 1000 && y < vh * 1.2) {
      heroL.style.setProperty('--py', Math.min(y * .28, textRoom).toFixed(1) + 'px');
      heroL.style.setProperty('--po', Math.max(0, 1 - y / (vh * .9)).toFixed(3));
      stage?.style.setProperty('--sy', Math.min(y * .12, stageRoom).toFixed(1) + 'px');
    }
    if (!still) panels.forEach(p => {
      const top = p.getBoundingClientRect().top;
      if (top > vh * 1.1 || top < -vh * 0.5) return;
      const k = Math.max(0, Math.min(1, (vh - top) / (vh * .6)));
      p.style.setProperty('--sc', (0.94 + 0.06 * k).toFixed(4));
      p.style.setProperty('--rad', (40 * (1 - k)).toFixed(1) + 'px');
    });
    if (!clips.length) return;
    const r = Math.min(total - 1, readingY(y));
    let i = starts.length - 1; while (i > 0 && r < starts[i]) i--;
    const end = i < starts.length - 1 ? starts[i + 1] : total;
    const frac = Math.max(0, Math.min(1, (r - starts[i]) / Math.max(1, end - starts[i])));
    const c = clips[i];
    head.style.setProperty('--x', (c.offsetLeft - clips[0].offsetLeft + frac * c.offsetWidth).toFixed(1) + 'px');
    if (tc) tc.textContent = timecode(r / total);
    setActive(i);
  };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', request, { passive: true });
  const remeasure = () => { measure(); active = -1; request(); };
  addEventListener('resize', remeasure, { passive: true });
  new ResizeObserver(remeasure).observe(document.body);
  document.fonts?.ready.then(remeasure);
  measure(); frame();

  // click a clip to jump; drag along the track to scrub through the page
  if (!track || !clips.length) return;
  const toReading = clientX => {
    const first = clips[0].getBoundingClientRect(), last = clips[clips.length - 1].getBoundingClientRect();
    const x = Math.max(first.left, Math.min(last.right, clientX));
    const hit = clips.find(c => { const b = c.getBoundingClientRect(); return x >= b.left && x <= b.right + 3; }) || clips[clips.length - 1];
    const k = clips.indexOf(hit), b = hit.getBoundingClientRect();
    const end = k < starts.length - 1 ? starts[k + 1] : total;
    return { k, r: starts[k] + Math.max(0, Math.min(1, (x - b.left) / b.width)) * (end - starts[k]) };
  };
  const go = (yTarget, smooth) => {
    yTarget = Math.max(0, Math.min(maxScroll, yTarget));
    if (app.lenis) app.lenis.scrollTo(yTarget, smooth ? { duration: 1 } : { immediate: true });
    else scrollTo({ top: yTarget, behavior: smooth && !still ? 'smooth' : 'auto' });
  };
  let down = null;
  track.addEventListener('pointerdown', e => { down = { x: e.clientX, moved: false }; track.setPointerCapture(e.pointerId); track.classList.add('scrubbing'); });
  track.addEventListener('pointermove', e => {
    if (!down) return;
    if (Math.abs(e.clientX - down.x) > 4) down.moved = true;
    if (down.moved) go(scrollForReading(toReading(e.clientX).r), false);
  });
  const up = e => {
    if (!down) return;
    if (!down.moved) { const { k } = toReading(e.clientX); go(k === 0 ? 0 : starts[k] - 80, true); }
    down = null; track.classList.remove('scrubbing');
  };
  track.addEventListener('pointerup', up);
  track.addEventListener('pointercancel', up);
});

/* links to sections that now have their own page still work */
boot('moved sections', () => {
  if (document.body.classList.contains('sub-page')) return;
  const moved = { '#cb-website': 'coding-blocks-website', '#cb-web': 'coding-blocks-website', '#uiux': '#work', '#numbers': '#work', '#gully-slam': 'gully-slam', '#coding-blocks': 'coding-blocks-campaigns', '#cb-sales': 'coding-blocks-campaigns', '#cb-print': 'coding-blocks-campaigns', '#cb-social': 'coding-blocks-campaigns', '#billcut': 'billcut', '#technovation': 'technovation', '#truegrad': '#projects' };
  const to = moved[location.hash]; if (to) location.replace(to);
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
    s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); if (!s.classList.contains('dragged')) { const t = (s.style.translate || '0px 0px').split(' ').map(parseFloat); ox += t[0] || 0; oy += t[1] || 0; s.style.translate = ''; } sx = e.clientX - ox; sy = e.clientY - oy; s.style.zIndex = 5; s.classList.add('dragged'); });
    s.addEventListener('pointermove', e => { if (!s.hasPointerCapture(e.pointerId)) return; ox = e.clientX - sx; oy = e.clientY - sy; s.style.transform = `translate(${ox}px,${oy}px) rotate(var(--r)) scale(1.08)`; });
    s.addEventListener('pointerup', () => { s.style.transform = `translate(${ox}px,${oy}px) rotate(var(--r))`; });
  });
});

/* ---------- keep the hero stickers off the face, at every screen size ---------- */
boot('sticker guard', () => {
  const stage = $('#stage'), me = stage && $('.me', stage);
  if (!me) return;
  // face + hair inside the cut-out photo, as fractions of the image box (with margin)
  const FACE = { l: .32, r: .80, t: 0, b: .5 };
  const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const guard = () => {
    const m = me.getBoundingClientRect(), st = stage.getBoundingClientRect();
    if (!m.width) return;
    const face = { left: m.left + m.width * FACE.l, right: m.left + m.width * FACE.r, top: m.top - 12, bottom: m.top + m.height * FACE.b };
    $$('.sticker', stage).forEach(s => {
      if (s.classList.contains('dragged') || !s.offsetParent) return;
      s.style.translate = '';
      const r = s.getBoundingClientRect();
      if (!hit(r, face)) return;
      const gap = 10, moves = [
        { dx: face.left - gap - r.right, dy: 0, ok: r.left + (face.left - gap - r.right) >= st.left - 8 },
        { dx: face.right + gap - r.left, dy: 0, ok: r.right + (face.right + gap - r.left) <= st.right + 8 },
        { dx: 0, dy: face.top - gap - r.bottom, ok: r.top + (face.top - gap - r.bottom) >= st.top - 24 },
        { dx: 0, dy: face.bottom + gap - r.top, ok: r.bottom + (face.bottom + gap - r.top) <= st.bottom },
      ].filter(v => v.ok).sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy));
      if (moves[0]) s.style.translate = `${Math.round(moves[0].dx)}px ${Math.round(moves[0].dy)}px`;
    });
  };
  new ResizeObserver(guard).observe(stage);
  me.complete ? guard() : me.addEventListener('load', guard, { once: true });
  document.fonts?.ready.then(guard);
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
  const srcOf = s => { const im = $('img', s); return s.dataset.full || im.currentSrc || im.src; };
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
    const g = s.closest('.gallery,.pics,.gs-grid,.cbw,.grid,.strip,.bc-grid,.lanyard') || s.parentElement;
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
  const READY_CLIPS = [1, 2, 3, 4], READY_COVERS = [];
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

/* ---------- sale campaign tabs: without JS every panel is simply shown ---------- */
boot('sale tabs', () => {
  const bar = $('.tabs'); if (!bar) return;
  const tabs = $$('[role=tab]', bar);
  const pick = (t, focus) => {
    tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !on; });
    if (focus) t.focus();
    app.lenis?.resize(); dispatchEvent(new Event('resize'));
  };
  bar.hidden = false; bar.closest('.chap').classList.add('tabbed');
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', e => {
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n !== undefined) { e.preventDefault(); pick(tabs[(n + tabs.length) % tabs.length], true); }
    });
  });
  pick(tabs[0]);
});

/* ---------- bubble cursor, click bubbles, tilt + magnetic details (mouse only) ---------- */
boot('pointer', () => {
  if (!finePointer || still) return;
  root.classList.add('has-cursor');
  const cur = document.createElement('div');
  cur.className = 'cursor'; cur.setAttribute('aria-hidden', 'true');
  cur.innerHTML = '<span class="c-bubble"><b class="c-label"></b></span><span class="c-dot"></span>';
  document.body.appendChild(cur);
  const bubble = $('.c-bubble', cur), dot = $('.c-dot', cur), label = $('.c-label', cur);

  let x = innerWidth / 2, y = innerHeight / 2, bx = x, by = y, raf = 0, shown = false;
  const STATES = [
    ['input, textarea, select, [contenteditable]', 'text', ''],
    ['.shot', 'view', 'view'],
    ['.sticker', 'drag', 'drag'],
    ['.track', 'jump', 'jump'],
    ['#copy', 'act', 'copy'],
    ['#theme', 'act', 'mode'],
    ['a, button, [role=button], summary, label', 'link', ''],
  ];
  const stateFor = el => { for (const [sel, st, txt] of STATES) if (el?.closest?.(sel)) return [st, txt]; return ['', '']; };

  const loop = () => {
    bx += (x - bx) * .2; by += (y - by) * .2;
    const vx = x - bx, vy = y - by, speed = Math.min(Math.hypot(vx, vy), 120);
    const stretch = 1 + speed / 260, ang = Math.atan2(vy, vx) * 180 / Math.PI;
    bubble.style.transform = `translate3d(${bx}px,${by}px,0) rotate(${ang}deg) scale(${stretch},${1 / stretch})`;
    label.style.transform = `rotate(${-ang}deg)`;
    dot.style.transform = `translate3d(${x}px,${y}px,0)`;
    raf = speed > .2 ? requestAnimationFrame(loop) : 0;
  };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    if (!shown) { shown = true; bx = x; by = y; cur.classList.add('on'); }
    const [st, txt] = stateFor(e.target);
    if (cur.dataset.state !== st) { cur.dataset.state = st; label.textContent = txt; }
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { cur.classList.remove('on'); shown = false; });
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    cur.classList.add('press');
    // bubble burst
    const colors = ['#ff5b2e', '#b7a6ff', '#9be3c2', '#ffd25a', '#d8ff3c'];
    for (let i = 0; i < 9; i++) {
      const b = document.createElement('i');
      b.className = 'pop';
      const a = (Math.PI * 2 * i) / 9 + Math.random() * .5, d = 28 + Math.random() * 34, sz = 5 + Math.random() * 9;
      b.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;width:${sz}px;height:${sz}px;--tx:${Math.cos(a) * d}px;--ty:${Math.sin(a) * d - 14}px;--c:${colors[i % colors.length]}`;
      document.body.appendChild(b);
      b.addEventListener('animationend', () => b.remove(), { once: true });
    }
    const ring = document.createElement('i'); ring.className = 'ripple';
    ring.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`;
    document.body.appendChild(ring); ring.addEventListener('animationend', () => ring.remove(), { once: true });
  });
  addEventListener('pointerup', () => cur.classList.remove('press'));

  // work tiles tilt toward the pointer, with a soft glare
  $$('.gs-grid .shot, .bc-grid .shot, .gallery .shot, .strip .shot, .pics .shot').forEach(el => {
    el.classList.add('tilt');
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--rx', ((.5 - py) * 9).toFixed(2) + 'deg');
      el.style.setProperty('--ry', ((px - .5) * 11).toFixed(2) + 'deg');
      el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
  });

  // magnetic buttons
  $$('.btn').forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width, dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      b.style.translate = `${(dx * 12).toFixed(1)}px ${(dy * 9).toFixed(1)}px`;
    });
    b.addEventListener('pointerleave', () => { b.style.translate = ''; });
  });

  // stickers wobble when the cursor brushes past
  $$('.sticker').forEach(s => s.addEventListener('pointerenter', () => { s.classList.remove('wobble'); void s.offsetWidth; s.classList.add('wobble'); }));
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
