// /contact/?topic=callback&boat=...  Prefill the contact form from the link.
(function () {
  const q = new URLSearchParams(location.search);
  const topic = document.getElementById('topic');
  if (topic && q.get('topic')) topic.value = q.get('topic');
  const boat = document.querySelector('form[data-enquiry="contact"] [name=boat]');
  const name = q.get('boat');
  if (boat && name) {
    const opt = [...boat.options].find((o) => o.text === name);
    if (opt) boat.value = opt.value || opt.text;
    else { const o = new Option(name, name, true, true); boat.add(o); }
  }
})();
