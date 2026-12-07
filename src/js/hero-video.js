// Home hero video: pause for people who prefer less motion, and when the hero is off screen.
(function () {
  const v = document.querySelector('.hero-bg');
  if (!v) return;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) { v.removeAttribute('autoplay'); v.pause(); return; }
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => { e[0].isIntersecting ? v.play().catch(() => {}) : v.pause(); }).observe(v);
})();
