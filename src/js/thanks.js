// /thank-you/?type=order|breakdown|...  Tailor the thank-you message.
(function () {
  const t = new URLSearchParams(location.search).get('type');
  const el = document.getElementById('thanks');
  if (!el) return;
  const h = el.querySelector('h1'), p = el.querySelector('.lead');
  if (t === 'order') { h.textContent = 'Thank you, your boat is booked.'; p.textContent = "We've emailed your receipt. Jason or Bec will call within one business day to confirm delivery to your postcode."; try { localStorage.removeItem('gc-compare'); } catch (e) { /* ignore */ } }
  else if (t === 'deposit') { h.textContent = 'Thank you, your boat is pre-booked.'; p.textContent = "Your deposit is paid and your build is secured. We'll call within one business day to confirm the details and delivery."; }
  else if (t === 'breakdown') { h.textContent = "We've got your breakdown report."; p.textContent = 'We will call you as soon as we can. If anyone is at risk, call 000 or VHF Channel 16 now.'; }
  else if (t === 'service') { h.textContent = 'Booking request received.'; p.textContent = "We'll call you to confirm a time."; }
})();
