// /book/?sku=...  Booking page: choose pay in full or deposit, then go to Stripe Checkout.
(function () {
  const root = document.getElementById('book-root');
  const pct = Number(root.dataset.depositPercent);
  const minDep = Number(root.dataset.minDeposit);
  const depOnlyAbove = Number(root.dataset.depositOnlyAbove);
  const sku = new URLSearchParams(location.search).get('sku');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  GC.boats().then((d) => {
    const m = d.bySku[sku];
    if (!m) { root.innerHTML = '<h1>Choose a boat first</h1><p class="lead">We could not find that boat.</p><a class="btn btn-primary" href="/boats/">See all boats</a>'; return; }
    if (!m.price) { location.href = '/contact/?topic=interest&boat=' + encodeURIComponent(m.fullName); return; }
    const deposit = Math.max(minDep, Math.round((m.price * pct) / 100));
    const depositOnly = m.price > depOnlyAbove;
    const preBook = m.status !== 'in_stock';
    const title = preBook ? `Pre-book your ${m.name}` : `Book your ${m.name}`;
    document.title = title + ' | GC Inflatables';
    root.innerHTML = `
      <a href="/boats/${m.family}/"><strong>← Back to ${esc(d.fam[m.family].name)}</strong></a>
      <h1>${esc(title)}</h1>
      <div class="card"><div class="card-body">
        <div class="row" style="justify-content:space-between"><div><h2 style="font-size:24px">${esc(m.fullName)}</h2>
        <span class="muted">${[m.length && m.length + ' m long', m.people && 'up to ' + m.people + ' people', m.weight && m.weight + ' kg'].filter(Boolean).join(' · ')}</span></div>
        <div style="text-align:right"><div class="price">${GC.money(m.price)}</div><div class="price-note">incl. GST · excl. delivery</div></div></div>
        <span class="badge ${m.status}" style="align-self:flex-start">${preBook ? 'Made to order' : 'In stock'}</span>
      </div></div>
      <form class="f" id="book-form">
        <fieldset style="border:0;padding:0;margin:0" class="stack"><legend style="font:700 20px var(--head);margin-bottom:10px">How would you like to pay?</legend>
        ${depositOnly ? '' : `<label class="choice"><input type="radio" name="payment" value="full" ${preBook ? '' : 'checked'}><span><strong>Pay in full: ${GC.money(m.price)}</strong><br><span class="muted small">Card, Apple Pay, Google Pay, or a payment plan (Zip, Afterpay or Klarna) if you're approved.</span></span></label>`}
        <label class="choice"><input type="radio" name="payment" value="deposit" ${preBook || depositOnly ? 'checked' : ''}><span><strong>${preBook ? 'Pre-book' : 'Reserve'} with a deposit: ${GC.money(deposit)}</strong><br><span class="muted small">We'll invoice the balance of ${GC.money(m.price - deposit)} before delivery${depositOnly ? ' and call you to finalise your boat' : ''}.</span></span></label>
        </fieldset>
        <label class="fl">Your name<input name="name" autocomplete="name" required></label>
        <label class="fl">Email<input name="email" type="email" autocomplete="email" required></label>
        <label class="fl">Mobile<input name="phone" type="tel" autocomplete="tel" required></label>
        <label class="fl">Delivery postcode<input name="postcode" inputmode="numeric" maxlength="4" autocomplete="postal-code" required></label>
        <p class="muted small">Delivery isn't included in the price. We'll confirm the delivery cost to your postcode before anything is sent. You'll pay securely on Stripe's checkout page.</p>
        <button class="btn btn-primary btn-block" type="submit">Continue to secure payment</button>
        <p class="form-msg" role="status" aria-live="polite"></p>
      </form>
      <div class="info-card"><h3>Questions first?</h3><p class="muted">Call Jason or Bec on <a href="tel:0756304770">07 5630 4770</a>. <a href="/payment-plans/">How payment plans work</a>.</p></div>`;

    const form = document.getElementById('book-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = form.querySelector('.form-msg');
      const missing = [...form.querySelectorAll('[required]')].filter((i) => !i.value.trim());
      if (missing.length) { msg.className = 'form-msg err'; msg.textContent = 'Please fill in your details.'; missing[0].focus(); return; }
      const body = Object.fromEntries(new FormData(form).entries());
      body.sku = m.sku;
      const btn = form.querySelector('button');
      btn.disabled = true; msg.className = 'form-msg'; msg.textContent = 'Taking you to secure checkout…';
      try {
        const r = await fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const out = await r.json();
        if (!r.ok || !out.url) throw new Error(out.error || 'Checkout failed');
        location.href = out.url;
      } catch (err) {
        btn.disabled = false;
        msg.className = 'form-msg err';
        msg.textContent = 'Sorry, checkout is not available right now. Please call 07 5630 4770 and we will book it for you.';
      }
    });
  });
})();
