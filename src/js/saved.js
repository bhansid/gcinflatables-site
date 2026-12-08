// /saved/  Boats saved with the heart button (stored on this device).
(function () {
  const root = document.getElementById('saved-root');
  const actions = document.getElementById('saved-actions');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  GC.boats().then((d) => {
    function draw() {
      const list = GC.store.get('gc-saved').map((s) => d.bySku[s]).filter(Boolean);
      const field = document.querySelector('[data-saved-field]');
      if (field) field.value = list.map((m) => m.fullName).join(', ');
      if (!list.length) { root.innerHTML = '<p class="lead">No boats saved yet. Tap the heart on any boat to save it here.</p>'; actions.innerHTML = '<a class="btn btn-primary" href="/find-my-boat/">Help me choose a boat</a><a class="btn btn-line" href="/boats/">Browse boats</a>'; return; }
      root.innerHTML = list.map((m) => `<div class="card"><div class="card-body"><h3><a class="card-link" href="${m.url}">${esc(m.fullName)}</a></h3><span class="muted">${esc(d.fam[m.family].label)}</span><div class="price">${GC.money(m.price)}</div><div class="row"><a class="btn btn-primary btn-sm" href="${m.status === 'coming_soon' ? '/contact/' : '/book/?sku=' + m.sku}">${m.status === 'in_stock' ? 'Book' : m.status === 'coming_soon' ? 'Register interest' : 'Pre-book'}</a><button class="link-btn" data-unsave="${m.sku}">Remove</button></div></div></div>`).join('');
      actions.innerHTML = '<button class="btn btn-line" id="cmp">Compare these</button><button class="btn btn-line" id="share">Share list</button>';
      root.querySelectorAll('[data-unsave]').forEach((b) => b.onclick = () => { GC.store.set('gc-saved', GC.store.get('gc-saved').filter((s) => s !== b.dataset.unsave)); GC.renderFavs(); draw(); });
      actions.querySelector('#cmp').onclick = () => { GC.store.set('gc-compare', list.slice(0, 3).map((m) => m.sku)); location.href = '/compare/'; };
      actions.querySelector('#share').onclick = async () => {
        const text = 'My GC Inflatables shortlist: ' + list.map((m) => `${m.fullName} (${GC.money(m.price)})`).join(', ') + ' — https://gcinflatables.com.au/boats/';
        try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); actions.querySelector('#share').textContent = 'Copied'; } } catch (e) { /* cancelled */ }
      };
    }
    draw();
  });
})();
