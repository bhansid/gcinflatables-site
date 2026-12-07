// /help/  Share GPS location into the breakdown form; warn when taking on water.
(function () {
  const btn = document.getElementById('share-loc');
  const field = document.getElementById('loc-field');
  if (btn && field) btn.addEventListener('click', () => {
    if (!navigator.geolocation) { btn.textContent = 'Location not available: type it below'; return; }
    btn.textContent = 'Finding you…';
    navigator.geolocation.getCurrentPosition(
      (p) => { const { latitude: la, longitude: lo } = p.coords; field.value = `${la.toFixed(5)}, ${lo.toFixed(5)} (https://maps.google.com/?q=${la},${lo})`; btn.textContent = '✓ Location added'; },
      () => { btn.textContent = "Couldn't get location: type it below"; },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
  const issue = document.getElementById('issue');
  const warn = document.getElementById('water-warn');
  if (issue && warn) issue.addEventListener('change', () => { warn.hidden = issue.value !== 'Taking on water'; });
})();
