// Shared site behaviour: menu, SOS sheet, saved boats, compare tray, enquiry forms.
(function () {
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };
  window.GC = window.GC || {};
  GC.store = store;
  GC.money = (n) => (n == null ? 'Price soon' : '$' + Number(n).toLocaleString('en-AU'));
  let boatsPromise;
  GC.boats = () => (boatsPromise = boatsPromise || fetch('/data/boats.json').then((r) => r.json()).then((d) => {
    d.all = d.families.flatMap((f) => f.models);
    d.bySku = Object.fromEntries(d.all.map((m) => [m.sku, m]));
    d.fam = Object.fromEntries(d.families.map((f) => [f.slug, f]));
    return d;
  }));

  // Mobile menu
  const menuBtn = document.querySelector('.menu-btn');
  const nav = document.getElementById('nav');
  if (menuBtn && nav) menuBtn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });

  // SOS sheet
  document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
    const d = document.getElementById(b.dataset.open);
    if (d && d.showModal) d.showModal(); else location.href = '/help/';
  }));
  document.querySelectorAll('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

  // Saved boats
  function renderFavs() {
    const favs = store.get('gc-saved');
    document.querySelectorAll('[data-fav]').forEach((b) => b.setAttribute('aria-pressed', String(favs.includes(b.dataset.fav))));
    document.querySelectorAll('[data-count="fav"]').forEach((c) => { c.textContent = favs.length; c.dataset.zero = String(favs.length === 0); });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fav]');
    if (!b) return;
    const sku = b.dataset.fav;
    const favs = store.get('gc-saved');
    const adding = !favs.includes(sku);
    store.set('gc-saved', adding ? favs.concat(sku) : favs.filter((s) => s !== sku));
    renderFavs();
    if (adding) maybeAskFollow(sku);
  });

  // After saving a boat, ask once when they plan to buy so we can keep them updated.
  function maybeAskFollow(sku) {
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem('gc-follow')) || {}; } catch (e) { /* ignore */ }
    if (seen.done || (seen.dismissedAt && Date.now() - seen.dismissedAt < 7 * 864e5)) return;
    const d = document.getElementById('follow');
    if (!d || !d.showModal) return;
    GC.boats().then((data) => {
      const m = data.bySku[sku];
      d.querySelector('[data-follow-boat]').textContent = m ? m.fullName : 'boat';
      d.querySelector('[data-follow-field]').value = m ? m.fullName : sku;
      d.showModal();
      d.addEventListener('close', () => {
        if (!seen.done) { seen.dismissedAt = Date.now(); try { localStorage.setItem('gc-follow', JSON.stringify(seen)); } catch (e) { /* ignore */ } }
      }, { once: true });
    });
  }
  GC.followDone = () => { try { localStorage.setItem('gc-follow', JSON.stringify({ done: true })); } catch (e) { /* ignore */ } };
  GC.renderFavs = renderFavs;

  // Compare tray (max 3)
  const tray = document.getElementById('tray');
  function renderTray() {
    const list = store.get('gc-compare');
    document.querySelectorAll('[data-compare]').forEach((b) => { b.textContent = list.includes(b.dataset.compare) ? '✓ Added to compare' : '+ Compare'; });
    if (!tray) return;
    tray.classList.toggle('show', list.length > 0 && !location.pathname.startsWith('/compare'));
    GC.boats().then((d) => {
      const names = list.map((s) => d.bySku[s] && d.bySku[s].fullName).filter(Boolean);
      tray.querySelector('[data-tray-text]').textContent = `Comparing ${names.length}: ${names.join(' · ')}`;
    });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-compare]');
    if (!b) return;
    const sku = b.dataset.compare;
    const list = store.get('gc-compare');
    store.set('gc-compare', list.includes(sku) ? list.filter((s) => s !== sku) : list.concat(sku).slice(-3));
    renderTray();
  });
  const clear = document.querySelector('[data-tray-clear]');
  if (clear) clear.addEventListener('click', () => { store.set('gc-compare', []); renderTray(); });
  GC.renderTray = renderTray;

  // Enquiry forms -> /api/enquiry
  document.querySelectorAll('form[data-enquiry]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = form.querySelector('.form-msg');
      const btn = form.querySelector('button[type=submit]');
      const missing = [...form.querySelectorAll('[required]')].filter((i) => !i.value.trim());
      if (missing.length) { msg.className = 'form-msg err'; msg.textContent = 'Please fill in the highlighted fields.'; missing[0].focus(); return; }
      const body = Object.fromEntries(new FormData(form).entries());
      body.type = form.dataset.enquiry;
      body.page = location.pathname;
      btn.disabled = true; msg.className = 'form-msg'; msg.textContent = 'Sending…';
      try {
        const r = await fetch('/api/enquiry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        if (!r.ok) throw new Error(await r.text());
        if (body.type === 'newsletter') { msg.className = 'form-msg ok'; msg.textContent = "You're subscribed. Thanks!"; form.reset(); }
        else if (body.type === 'saved-boat') { GC.followDone(); msg.className = 'form-msg ok'; msg.textContent = "Thanks! We'll keep you posted."; setTimeout(() => { const d = form.closest('dialog'); if (d) d.close(); }, 1400); }
        else location.href = '/thank-you/?type=' + encodeURIComponent(body.type);
      } catch (err) {
        msg.className = 'form-msg err';
        msg.textContent = 'Sorry, that did not send. Please call us on 07 5630 4770.';
      } finally { btn.disabled = false; }
    });
  });

  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Reveal on scroll, staggered within each group.
  const toReveal = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !reduce) {
    const groups = new Map();
    toReveal.forEach((el) => {
      const n = groups.get(el.parentElement) || 0;
      groups.set(el.parentElement, n + 1);
      el.style.setProperty('--d', Math.min(n, 5) * 0.08 + 's');
    });
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    toReveal.forEach((el) => io.observe(el));
  } else toReveal.forEach((el) => el.classList.add('in'));

  // Little pop when saving a boat.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fav]');
    if (!b) return;
    b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    document.querySelectorAll('[data-count="fav"]').forEach((c) => { c.classList.add('bump'); setTimeout(() => c.classList.remove('bump'), 250); });
  });

  renderFavs();
  renderTray();
})();

// Photo sliders: swipe on phones, arrows on desktop, dots show position.
document.querySelectorAll('[data-gallery]').forEach((g) => {
  const track = g.querySelector('.g-track'), dots = [...g.querySelectorAll('.g-dots i')];
  const prev = g.querySelector('.g-prev'), next = g.querySelector('.g-next'), n = dots.length;
  if (!prev || !next || n < 2) return;
  const at = () => Math.round(track.scrollLeft / track.clientWidth);
  const paint = () => { const i = at(); dots.forEach((d, k) => d.classList.toggle('on', k === i)); prev.disabled = i === 0; next.disabled = i === n - 1; };
  const go = (i) => track.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * track.clientWidth, behavior: 'smooth' });
  prev.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); go(at() - 1); });
  next.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); go(at() + 1); });
  track.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') go(at() - 1); if (e.key === 'ArrowRight') go(at() + 1); });
  let t; track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(paint, 60); }, { passive: true });
  paint();
});

// Home hero: rotate the range boats every 4.5 s; dots jump straight to one; pauses while hovered or off screen.
document.querySelectorAll('[data-rotor]').forEach((r) => {
  const slides = r.querySelectorAll('.r-slide'), caps = r.querySelectorAll('.r-cap'), dots = r.querySelectorAll('.r-dots button');
  let i = 0, hold = false, visible = true, t;
  const show = (n) => { i = (n + slides.length) % slides.length; [slides, caps, dots].forEach((set) => set.forEach((el, k) => el.classList.toggle('on', k === i))); };
  const tick = () => { if (!hold && visible && !document.hidden) show(i + 1); };
  const start = () => { clearInterval(t); t = setInterval(tick, 4500); };
  dots.forEach((d, k) => d.addEventListener('click', () => { show(k); start(); }));
  r.addEventListener('mouseenter', () => (hold = true)); r.addEventListener('mouseleave', () => (hold = false));
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(r);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) start();
});

// Boat page gallery: thumbnails jump to a photo; tapping a photo opens it full screen (swipe/arrows/Esc).
document.querySelectorAll('[data-pg]').forEach((pg) => {
  const track = pg.querySelector('.g-track'), thumbs = [...pg.querySelectorAll('[data-go]')];
  const zooms = [...pg.querySelectorAll('[data-zoom]')].map((b) => b.dataset.zoom);
  const at = () => Math.round(track.scrollLeft / track.clientWidth);
  thumbs.forEach((t) => t.addEventListener('click', () => track.scrollTo({ left: +t.dataset.go * track.clientWidth, behavior: 'smooth' })));
  track.addEventListener('scroll', () => { const i = at(); thumbs.forEach((t, k) => t.classList.toggle('on', k === i)); }, { passive: true });
  let lb;
  const open = (i) => {
    if (!lb) {
      lb = document.createElement('dialog'); lb.className = 'lightbox';
      lb.innerHTML = '<img alt=""><button class="lb-x" type="button" aria-label="Close">×</button><button class="lb-p" type="button" aria-label="Previous">‹</button><button class="lb-n" type="button" aria-label="Next">›</button><div class="lb-c"></div>';
      document.body.append(lb);
      lb.querySelector('.lb-x').onclick = () => lb.close();
      lb.querySelector('.lb-p').onclick = () => show(lb.i - 1); lb.querySelector('.lb-n').onclick = () => show(lb.i + 1);
      lb.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(lb.i - 1); if (e.key === 'ArrowRight') show(lb.i + 1); });
      let x0; lb.addEventListener('touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true });
      lb.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(lb.i + (dx < 0 ? 1 : -1)); });
      lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    }
    const show = (n) => { lb.i = (n + zooms.length) % zooms.length; lb.querySelector('img').src = zooms[lb.i]; lb.querySelector('.lb-c').textContent = `${lb.i + 1} / ${zooms.length}`; };
    lb.show = show; show(i); lb.showModal();
  };
  const show = (n) => lb && lb.show(n);
  pg.querySelectorAll('[data-zoom]').forEach((b, i) => b.addEventListener('click', () => open(i)));
});
