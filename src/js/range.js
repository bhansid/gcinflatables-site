// /boats/: filter family cards by use, and the "in stock only" table toggle.
(function () {
  const btns = document.querySelectorAll('[data-filter]');
  const cards = document.querySelectorAll('#families [data-uses]');
  function apply(v) {
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === v)));
    cards.forEach((c) => { c.hidden = v && !c.dataset.uses.split(' ').includes(v); });
  }
  btns.forEach((b) => b.addEventListener('click', () => apply(b.dataset.filter)));
  const only = document.getElementById('only-stock');
  const rows = document.querySelectorAll('#all-table tbody tr');
  function stock() { rows.forEach((r) => { r.hidden = only.checked && r.dataset.status !== 'in_stock'; }); }
  if (only) {
    only.addEventListener('change', stock);
    if (new URLSearchParams(location.search).get('show') === 'in_stock') { only.checked = true; stock(); document.getElementById('all').scrollIntoView(); }
  }
})();
