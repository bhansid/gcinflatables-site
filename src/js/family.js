// Family pages: PVC / Hypalon (or floor) switch, and the size slider that grows the boat.
(function () {
  const btns = document.querySelectorAll('[data-variant]');
  const items = document.querySelectorAll('#model-grid [data-v]');
  const sizer = document.getElementById('sizer');
  let variant = btns.length ? btns[0].dataset.variant : null;
  let models = [], idx = 0, fam;

  function showVariant(v) {
    variant = v;
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.variant === v)));
    items.forEach((i) => { i.hidden = i.dataset.v !== v; });
    if (fam) setupSizer();
  }
  btns.forEach((b) => b.addEventListener('click', () => showVariant(b.dataset.variant)));

  function setupSizer() {
    models = fam.models.filter((m) => m.price && (!variant || m.variant === variant));
    if (!models.length) { sizer.hidden = true; return; }
    sizer.hidden = false;
    const range = document.getElementById('sizer-range');
    range.max = models.length - 1;
    idx = Math.min(idx, models.length - 1);
    range.value = idx;
    document.getElementById('sizer-ticks').innerHTML = models.map((m, i) => `<button type="button" data-i="${i}">${m.size}</button>`).join('');
    document.querySelectorAll('#sizer-ticks button').forEach((b) => b.onclick = () => { idx = +b.dataset.i; range.value = idx; draw(); });
    range.oninput = () => { idx = +range.value; draw(); };
    const box = document.getElementById('sizer-boat');
    box.innerHTML = fam.image ? `<img src="${fam.image}" alt="" style="width:100%;height:auto;display:block">` : GCArt(fam.slug, { hypalon: variant === 'Hypalon' });
    draw();
  }
  function draw() {
    const m = models[idx];
    const lens = models.map((x) => x.length);
    const lo = Math.min(...lens), hi = Math.max(...lens);
    const pct = hi === lo ? 80 : 52 + ((m.length - lo) / (hi - lo)) * 46;
    document.getElementById('sizer-boat').style.width = pct + '%';
    document.querySelectorAll('#sizer-ticks button').forEach((b, i) => b.setAttribute('aria-current', String(i === idx)));
    const cell = (label, val) => `<div>${label}<b>${val}</b></div>`;
    document.getElementById('sizer-spec').innerHTML =
      cell('Length', m.length + ' m') + cell('Carries', m.people ? 'Up to ' + m.people + ' people' : 'Ask us') +
      cell('Max engine', m.maxHp ? m.maxHp + ' hp' : 'Ask us') + cell('Weight', m.weight ? m.weight + ' kg' : 'TBC');
    document.getElementById('sizer-price').textContent = GC.money(m.price);
    const cta = document.getElementById('sizer-cta');
    cta.href = '/book/?sku=' + m.sku;
    cta.textContent = (m.status === 'in_stock' ? 'Book your ' : 'Pre-book your ') + m.name;
    const save = document.getElementById('sizer-save');
    save.dataset.fav = m.sku;
    GC.renderFavs();
    save.textContent = save.getAttribute('aria-pressed') === 'true' ? '♥ Saved' : '♡ Save';
  }
  if (sizer) {
    document.getElementById('sizer-save').addEventListener('click', () => setTimeout(draw, 0));
    GC.boats().then((d) => { fam = d.fam[sizer.dataset.family]; setupSizer(); });
  }
  if (btns.length) showVariant(variant);
})();
