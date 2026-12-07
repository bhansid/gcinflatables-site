// Family pages: switch between PVC / Hypalon (or floor type) size cards.
(function () {
  const btns = document.querySelectorAll('[data-variant]');
  if (!btns.length) return;
  const items = document.querySelectorAll('#model-grid [data-v]');
  function show(v) {
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.variant === v)));
    items.forEach((i) => { i.hidden = i.dataset.v !== v; });
  }
  btns.forEach((b) => b.addEventListener('click', () => show(b.dataset.variant)));
  show(btns[0].dataset.variant);
})();
