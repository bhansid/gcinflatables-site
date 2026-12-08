// /compare/  Side-by-side table of up to 3 boats from the compare list, with a picker.
(function () {
  const root = document.getElementById('compare-root');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  GC.boats().then((d) => {
    function draw() {
      const list = GC.store.get('gc-compare').map((s) => d.bySku[s]).filter(Boolean);
      const picker = `<label class="fl" style="max-width:420px">Add a boat<select id="add"><option value="">Choose a boat…</option>${d.families.map((f) => `<optgroup label="${esc(f.name)}">${f.models.filter((m) => m.price).map((m) => `<option value="${m.sku}">${esc(m.fullName)} · ${GC.money(m.price)}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
      if (!list.length) {
        root.innerHTML = `<p class="lead" style="margin-bottom:16px">Nothing to compare yet. Tap "+ Compare" on any boat, or add one here.</p>${picker}
        <p style="margin-top:16px" class="muted">Popular comparisons:</p><div class="row"><button class="btn btn-line btn-sm" data-preset="GCSTIN290PVC,GCSNIP290PVC">Stinger 290 vs Sniper 290</button><button class="btn btn-line btn-sm" data-preset="GCSTIN290PVC,GCSTIN290HYP">PVC vs Hypalon</button><button class="btn btn-line btn-sm" data-preset="GCASS460HYP,GCRAP480HYP">Assault 460 vs Raptor 480</button></div>`;
      } else {
        const rows = [
          ['Price', (m) => GC.money(m.price)], ['Availability', (m) => ({ in_stock: 'In stock', made_to_order: 'Made to order', coming_soon: 'Coming soon' })[m.status]],
          ['Best for', (m) => d.fam[m.family].best], ['Tubes / floor', (m) => m.variant], ['Length', (m) => (m.length ?? '–') + ' m'], ['Width', (m) => (m.width ? m.width + ' m' : '–')],
          ['Weight', (m) => (m.weight ? m.weight + ' kg' : 'TBC')], ['Carries', (m) => (m.people ? m.people + ' people' : 'Ask us')], ['Max load', (m) => (m.maxLoad ? m.maxLoad + ' kg' : 'TBC')],
          ['Max engine', (m) => (m.maxHp ? m.maxHp + ' hp' : 'TBC')], ["What's included", (m) => d.fam[m.family].included.join(', ')],
        ];
        root.innerHTML = `<div class="row" style="margin-bottom:12px"><label class="row small"><input type="checkbox" id="diffonly"> Show differences only</label></div>
        <div class="table-wrap"><table class="t"><thead><tr><th></th>${list.map((m) => `<th><a href="${m.url}">${esc(m.fullName)}</a><br><button class="link-btn" data-remove="${m.sku}">Remove</button></th>`).join('')}</tr></thead><tbody>
        ${rows.map(([l, fn]) => { const vals = list.map(fn); const same = vals.every((v) => v === vals[0]); return `<tr class="${same ? 'same' : 'diff'}"><th>${l}</th>${vals.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`; }).join('')}
        <tr><th></th>${list.map((m) => `<td><a class="btn btn-primary btn-sm" href="${m.status === 'coming_soon' ? '/contact/' : '/book/?sku=' + m.sku}">${m.status === 'in_stock' ? 'Book' : m.status === 'coming_soon' ? 'Register interest' : 'Pre-book'}</a></td>`).join('')}</tr>
        </tbody></table></div><div style="margin-top:16px">${list.length < 3 ? picker : ''}</div>`;
        const diffonly = root.querySelector('#diffonly');
        diffonly.onchange = () => root.querySelectorAll('tr.same').forEach((r) => { r.hidden = diffonly.checked; });
      }
      const add = root.querySelector('#add');
      if (add) add.onchange = () => { if (add.value) { GC.store.set('gc-compare', GC.store.get('gc-compare').concat(add.value).slice(-3)); draw(); } };
      root.querySelectorAll('[data-remove]').forEach((b) => b.onclick = () => { GC.store.set('gc-compare', GC.store.get('gc-compare').filter((s) => s !== b.dataset.remove)); draw(); });
      root.querySelectorAll('[data-preset]').forEach((b) => b.onclick = () => { GC.store.set('gc-compare', b.dataset.preset.split(',')); draw(); });
    }
    draw();
  });
})();
