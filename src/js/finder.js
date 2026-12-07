// /find-my-boat/  One question per screen, then one best match + 3 similar boats with what each adds or loses.
(function () {
  const el = document.getElementById('finder');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const HPS = [0, 2.5, 6, 9.9, 15, 20, 25, 30, 40, 50, 60, 70, 90, 115, 150, 200, 250, 350, 450];
  const BUD = [1500, 2000, 3000, 4000, 5000, 7000, 10000, 15000, 20000, 30000, 45000, 60000, 80000, 105000];
  const PLAIN = {
    cadet: ['Rolls up into a bag', 'Pump, oars, seat and dry bag included'],
    stinger: ['Solid aluminium bottom', 'Lifting points and towing eyes', 'Pump, oars, seat and dry bag included'],
    sniper: ['Solid aluminium bottom', 'Flat floor you can stand on', 'Front storage locker and step', 'Pump, oars, seat and dry bag included'],
    assault: ['Solid aluminium bottom', 'Stand-up steering console', 'Comfy stitched seats', 'Ski pole', 'Built-in fuel tank', 'Water drains away by itself'],
    raptor: ['Solid aluminium bottom', 'Steering console', 'Comfy stitched seats', 'Ski pole', 'Built-in fuel tank', 'Water drains away by itself', 'Deck and docking lights', 'Swim platform with ladder'],
  };
  const Q = [
    { key: 'use', type: 'cards', title: 'What will you mostly use your boat for?', help: 'This tells us which kind of boat to look at first.',
      opts: [['yacht', 'Getting ashore from my yacht', 'A small boat that goes with your big one'], ['fishing', 'Fishing', 'Creeks, rivers and calm bays'], ['family', 'Family days out', 'Picnics, swimming, sandbars'], ['sports', 'Skiing and towing', 'Water sports with the crew'], ['camping', 'Camping and caravan trips', 'No trailer, fits in the car'], ['coast', 'Long trips along the coast', 'Bigger water, longer days']] },
    { key: 'crew', type: 'range', title: 'How many people will usually come?', help: "We'll only show boats that can safely carry everyone.", min: 1, max: 15, unit: (v) => v + (v === 1 ? ' person' : ' people') },
    { key: 'water', type: 'cards', title: 'Where will you take it?', help: 'Rougher water needs a bigger, deeper boat.',
      opts: [['calm', 'Calm water', 'Lakes, marinas, canals'], ['rivers', 'Rivers and creeks', 'Sheltered and shallow'], ['bays', 'Open bays', 'Some chop on windy days'], ['open', 'Out past the bar or offshore', 'Open coast and bigger swell']] },
    { key: 'move', type: 'cards', title: 'How will you move and store it?', help: 'This is about weight.',
      opts: [['car', 'In the car boot', 'Rolls into a bag'], ['lift', 'Lift it onto a ute, roof or yacht', 'Needs to be light'], ['trailer', 'On a trailer', 'Most boats'], ['marina', 'In a marina or on a crane', 'Weight doesn’t matter']] },
    { key: 'hp', type: 'hp', title: 'Do you have an engine already?', help: "Every boat has a maximum engine size. We'll only show boats that suit yours." },
    { key: 'budget', type: 'budget', title: "What's your budget for the boat?", help: 'Boat only. Engine, trailer and delivery are extra. Payment plans are available.' },
    { key: 'pri', type: 'multi', title: 'What matters most to you?', help: 'Pick up to two.',
      opts: [['cheap', 'Lowest price', ''], ['light', 'Lightest to carry', ''], ['space', 'Most room', ''], ['sun', 'Lasts longest in the sun', 'Hypalon tubes'], ['lux', 'Most comfort and features', ''], ['stock', 'Ready to ship now', 'In stock']] },
  ];
  const s = { step: -1, crew: 2, hp: 4, noEngine: false, bmin: 0, bmax: BUD.length - 1, pri: [], done: {}, editing: false };
  let D;

  function filters(skip) {
    return (m) => {
      if (!m.price || m.family === 'paddleboard') return false;
      const ppl = m.people ?? 3, hp = m.maxHp ?? 6;
      if (skip !== 'crew' && s.done.crew && ppl < s.crew) return false;
      if (skip !== 'hp' && s.done.hp && !s.noEngine && hp < HPS[s.hp]) return false;
      if (skip !== 'budget' && s.done.budget && (m.price < BUD[s.bmin] || m.price > BUD[s.bmax])) return false;
      if (skip !== 'move' && s.move === 'car' && m.family !== 'cadet') return false;
      if (skip !== 'move' && s.move === 'lift' && !(m.weight && m.weight <= 60)) return false;
      if (skip !== 'move' && s.move === 'trailer' && m.weight && m.weight > 900) return false;
      if (skip !== 'water' && s.water === 'open' && !['assault', 'raptor'].includes(m.family)) return false;
      if (skip !== 'water' && s.water === 'open' && m.family === 'raptor' && m.length < 4.2) return false;
      if (skip !== 'water' && s.water === 'bays' && m.family === 'cadet') return false;
      return true;
    };
  }
  const candidates = (skip) => D.all.filter(filters(skip));
  const USE = { yacht: { cadet: 30, stinger: 30, sniper: 10, raptor: 20 }, fishing: { stinger: 30, sniper: 30, cadet: 10 }, family: { sniper: 30, assault: 30, raptor: 25, stinger: 10 }, sports: { assault: 30, raptor: 30 }, camping: { cadet: 30, stinger: 10 }, coast: { raptor: 30, assault: 25 } };
  function score(m, list) {
    let sc = (USE[s.use] || {})[m.family] || 0;
    if (s.use === 'yacht' && m.family === 'raptor' && m.length > 3.8) sc -= 20;
    if (s.use === 'coast' && m.length < 5) sc -= 15;
    const prices = list.map((x) => x.price), kgs = list.map((x) => x.weight || 999), loads = list.map((x) => x.maxLoad || 0);
    const norm = (v, arr, inv) => { const lo = Math.min(...arr), hi = Math.max(...arr); if (hi === lo) return 1; const r = (v - lo) / (hi - lo); return inv ? 1 - r : r; };
    if (s.pri.includes('cheap')) sc += 15 * norm(m.price, prices, true);
    if (s.pri.includes('light')) sc += 15 * norm(m.weight || 999, kgs, true);
    if (s.pri.includes('space')) sc += 15 * norm(m.maxLoad || 0, loads);
    if (s.pri.includes('sun') && m.variant === 'Hypalon') sc += 15;
    if (s.pri.includes('lux')) sc += m.family === 'raptor' ? 15 : m.family === 'assault' ? 10 : 0;
    if (s.pri.includes('stock') && m.status === 'in_stock') sc += 15;
    if (m.status === 'in_stock') sc += 10;
    sc -= 5 * Math.floor(Math.max(0, (m.people ?? 3) - s.crew) / 2);
    return sc;
  }
  const best = (list) => list.slice().sort((a, b) => score(b, list) - score(a, list) || a.price - b.price)[0];
  const feats = (m) => (PLAIN[m.family] || []).concat(m.variant === 'Hypalon' ? ['Longer-life Hypalon tubes'] : [], m.variant === 'Hypalon' && ['stinger', 'sniper'].includes(m.family) ? ['Boat cover'] : [], m.variant === 'Aluminium floor' ? ['Firm aluminium floor'] : []);

  function diff(a, base) {
    const adds = [], loses = [];
    const num = (v, b, label, unit, lowerBetter) => {
      if (v == null || b == null || v === b) return;
      const better = lowerBetter ? v < b : v > b;
      const d = Math.round(Math.abs(v - b) * 10) / 10;
      (better ? adds : loses).push(`${label}: ${v}${unit} (${v > b ? '+' : '−'}${d}${unit})`);
    };
    num(a.people, base.people, 'Carries', ' people');
    num(a.length, base.length, 'Length', ' m');
    num(a.maxHp, base.maxHp, 'Max engine', ' hp');
    num(a.weight, base.weight, 'Weight', ' kg', true);
    const fa = feats(a), fb = feats(base);
    fa.filter((x) => !fb.includes(x)).forEach((x) => adds.push(x));
    fb.filter((x) => !fa.includes(x)).forEach((x) => loses.push('No ' + x.charAt(0).toLowerCase() + x.slice(1)));
    if (a.status === 'in_stock' && base.status !== 'in_stock') adds.push('In stock now');
    if (a.status !== 'in_stock' && base.status === 'in_stock') loses.push('Made to order (not in stock)');
    const warn = [];
    if ((a.people ?? 3) < s.crew) warn.push(`Carries fewer than your ${s.crew}`);
    if (!s.noEngine && s.done.hp && (a.maxHp ?? 6) < HPS[s.hp]) warn.push(`Won't take your ${HPS[s.hp]} hp engine`);
    if (s.done.budget && a.price > BUD[s.bmax]) warn.push('Over your budget');
    return { adds, loses, warn };
  }
  function similar(b, pool) {
    const out = [];
    const same = D.all.filter((m) => m.price && m.family === b.family && m.size === b.size && m.sku !== b.sku)[0];
    if (same) out.push(same);
    const up = { cadet: 'stinger', stinger: 'sniper', sniper: 'raptor', assault: 'raptor', raptor: 'assault' }[b.family];
    const near = D.all.filter((m) => m.price && m.family === up).sort((x, y) => Math.abs(x.length - b.length) - Math.abs(y.length - b.length) || (x.variant === b.variant ? -1 : 1))[0];
    if (near) out.push(near);
    const fam = D.all.filter((m) => m.price && m.family === b.family && m.variant === b.variant && m.sku !== b.sku).sort((x, y) => x.size - y.size);
    const smaller = fam.filter((m) => m.size < b.size).pop() || fam.find((m) => m.size > b.size);
    if (smaller) out.push(smaller);
    pool.forEach((m) => { if (out.length < 3 && m.sku !== b.sku && !out.includes(m)) out.push(m); });
    return out.filter((m, i, arr) => arr.indexOf(m) === i).slice(0, 3);
  }

  const next = () => { s.step = s.editing ? Q.length : s.step + 1; render(); window.scrollTo(0, 0); };
  function setAns(key, v) { s[key] = v; s.done[key] = true; s.override = null; next(); }
  const pic = (m) => `<div class="media light" style="aspect-ratio:16/10"><span class="slot">Photo: ${esc(m.fullName)}</span>${svg(m)}</div>`;
  function svg(m) {
    const c = { cadet: ['#F5F2EB', '#9AA9B3', 0], stinger: ['#2B3A44', '#9AA9B3', 0], sniper: ['#2B3A44', '#5C7F92', 0], assault: ['#1C262C', '#2F363B', 1], raptor: ['#1C262C', '#23292E', 1] }[m.family];
    const tube = m.variant === 'Hypalon' && !c[2] ? '#2F363B' : c[1];
    return `<svg class="boat-svg" viewBox="0 0 320 120" aria-hidden="true"><path d="M30 78 L296 78 L280 104 Q160 114 52 104 Z" fill="${c[0]}"/><rect x="12" y="52" width="296" height="32" rx="16" fill="${tube}"/>${c[2] ? '<rect x="140" y="20" width="40" height="34" rx="5" fill="#C9D3D8"/>' : ''}</svg>`;
  }
  const labelOf = (key) => { const q = Q.find((x) => x.key === key); const o = q && q.opts && q.opts.find((x) => x[0] === s[key]); return o ? o[1] : ''; };
  function chips() {
    const c = [];
    if (s.done.use) c.push([0, labelOf('use')]);
    if (s.done.crew) c.push([1, s.crew + ' people']);
    if (s.done.water) c.push([2, labelOf('water')]);
    if (s.done.move) c.push([3, labelOf('move')]);
    if (s.done.hp) c.push([4, s.noEngine ? 'No engine yet' : HPS[s.hp] + ' hp engine']);
    if (s.done.budget) c.push([5, `${GC.money(BUD[s.bmin])}–${GC.money(BUD[s.bmax])}`]);
    if (s.done.pri && s.pri.length) c.push([6, s.pri.map((p) => Q[6].opts.find((o) => o[0] === p)[1]).join(', ')]);
    return c;
  }

  function render() {
    if (s.step < 0) {
      el.innerHTML = `<div class="q" style="padding:48px 0;text-align:center"><span class="eyebrow">Help me choose</span><h1 style="margin-top:10px">Find your boat in 60 seconds</h1><p class="helper">7 quick questions. We'll match you to one boat, show you why it fits, and suggest a few alternatives.</p><div class="row" style="justify-content:center;margin-top:24px"><button class="btn btn-primary" id="go">Let's go</button><a class="btn btn-line" href="/boats/">Just browse boats</a></div></div>`;
      el.querySelector('#go').onclick = () => { s.step = 0; render(); };
      return;
    }
    if (s.step >= Q.length) return result();
    const q = Q[s.step];
    const count = candidates().length;
    let body = '';
    if (q.type === 'cards' || q.type === 'multi') {
      const sel = (v) => (q.type === 'multi' ? s.pri.includes(v) : s[q.key] === v);
      body = `<div class="opts">${q.opts.map(([v, t, sub]) => `<button class="opt" type="button" data-v="${v}" aria-pressed="${sel(v)}">${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}</button>`).join('')}</div>`;
    } else if (q.type === 'range') {
      body = `<div class="slider"><output id="out">${q.unit(s.crew)}</output><label class="sr" for="rng">Number of people</label><input id="rng" type="range" min="${q.min}" max="${q.max}" value="${s.crew}"></div>`;
    } else if (q.type === 'hp') {
      body = `<div class="opts" style="max-width:560px;margin-left:auto;margin-right:auto"><button class="opt" type="button" id="noeng" aria-pressed="${s.noEngine}">Not yet: recommend one<small>We'll show each boat's max engine</small></button></div><div class="slider"><output id="out">${HPS[s.hp]} hp</output><label for="rng" class="muted">Or set your engine size</label><input id="rng" type="range" min="0" max="${HPS.length - 1}" value="${s.hp}"></div>`;
    } else if (q.type === 'budget') {
      body = `<div class="slider"><output id="out">${GC.money(BUD[s.bmin])} – ${GC.money(BUD[s.bmax])}</output><label for="bmin" class="muted">Lowest</label><input id="bmin" type="range" min="0" max="${BUD.length - 1}" value="${s.bmin}"><label for="bmax" class="muted">Highest</label><input id="bmax" type="range" min="0" max="${BUD.length - 1}" value="${s.bmax}"><p class="muted small">Prices include GST and exclude delivery.</p></div>`;
    }
    const needsNext = ['range', 'hp', 'budget', 'multi'].includes(q.type);
    el.innerHTML = `<div class="finder-top"><span class="small muted">Question ${s.step + 1} of ${Q.length}</span><div class="bar"><i style="width:${((s.step + 1) / Q.length) * 100}%"></i></div><a class="small" href="/">Exit</a></div>
      <div class="q"><h1>${esc(q.title)}</h1><p class="helper">${esc(q.help)}</p>${body}</div>
      <div class="finder-nav"><div class="wrap"><button class="btn btn-line btn-sm" id="back" type="button">Back</button><span class="small muted" style="flex:1">${count} boats match so far</span><button class="link-btn" id="skip" type="button">Skip</button>${needsNext ? `<button class="btn btn-primary btn-sm" id="next" type="button">${s.editing ? 'Update result' : 'Next'}</button>` : ''}</div></div>`;
    el.querySelector('#back').onclick = () => { s.step = s.editing ? Q.length : s.step - 1; render(); };
    el.querySelector('#skip').onclick = next;
    el.querySelectorAll('.opt[data-v]').forEach((b) => b.onclick = () => {
      const v = b.dataset.v;
      if (q.type === 'multi') { s.pri = s.pri.includes(v) ? s.pri.filter((x) => x !== v) : s.pri.concat(v).slice(-2); s.done.pri = true; render(); }
      else setAns(q.key, v);
    });
    const rng = el.querySelector('#rng'), out = el.querySelector('#out');
    if (rng && q.type === 'range') rng.oninput = () => { s.crew = +rng.value; out.textContent = q.unit(s.crew); };
    if (rng && q.type === 'hp') rng.oninput = () => { s.hp = +rng.value; s.noEngine = false; out.textContent = HPS[s.hp] + ' hp'; el.querySelector('#noeng').setAttribute('aria-pressed', 'false'); };
    const ne = el.querySelector('#noeng');
    if (ne) ne.onclick = () => { s.noEngine = !s.noEngine; ne.setAttribute('aria-pressed', String(s.noEngine)); };
    const bmin = el.querySelector('#bmin'), bmax = el.querySelector('#bmax');
    if (bmin) {
      const upd = () => { if (+bmin.value > +bmax.value) bmin.value = bmax.value; s.bmin = +bmin.value; s.bmax = +bmax.value; out.textContent = `${GC.money(BUD[s.bmin])} – ${GC.money(BUD[s.bmax])}`; };
      bmin.oninput = upd; bmax.oninput = upd;
    }
    const nx = el.querySelector('#next');
    if (nx) nx.onclick = () => { s.done[q.key] = true; s.override = null; next(); };
  }

  function result() {
    s.editing = true;
    let list = candidates(), conflict = '';
    if (!list.length) {
      const names = { crew: 'number of people', hp: 'engine size', budget: 'budget', move: 'how you move it', water: 'where you go' };
      const culprits = Object.keys(names).filter((k) => candidates(k).length);
      conflict = culprits.length ? `Nothing fits every answer. Changing your <strong>${culprits.map((k) => names[k]).join('</strong> or <strong>')}</strong> opens up more boats. Here's the closest match.` : "Nothing fits every answer. Here's the closest match.";
      list = candidates(culprits[0] || 'budget');
      if (!list.length) list = D.all.filter((m) => m.price && m.family !== 'paddleboard');
    }
    const b = (s.override && D.bySku[s.override]) || best(list);
    const why = [];
    why.push(`Carries ${s.done.crew ? `your crew of ${s.crew}` : 'up to ' + (b.people ?? 3) + ' people'} (up to ${b.people ?? 'TBC'})`);
    why.push(s.noEngine || !s.done.hp ? `Takes an engine up to ${b.maxHp ?? 'TBC'} hp` : `Takes your ${HPS[s.hp]} hp engine (max ${b.maxHp} hp)`);
    if (b.weight) why.push(`${b.weight} kg${s.move === 'lift' ? ', light enough to lift' : s.move === 'car' ? ', rolls up for the car' : ''}`);
    if (s.done.budget && b.price <= BUD[s.bmax]) why.push('Inside your budget');
    const sims = similar(b, list);
    const c = b.status === 'coming_soon' ? null : `/book/?sku=${b.sku}`;
    el.innerHTML = `<div class="finder-top"><span class="small muted">Your result</span><div class="bar"><i style="width:100%"></i></div><a class="small" href="/">Exit</a></div>
    ${conflict ? `<p class="info-card" style="background:#FFF3EB;margin-bottom:16px">${conflict}</p>` : ''}
    <div class="card"><div class="grid c2" style="gap:0">${pic(b)}<div class="card-body">
      <span class="eyebrow">Your best match</span><h1 style="font-size:32px">${esc(b.fullName)}</h1><span class="muted">${esc(D.fam[b.family].label)}</span>
      <ul class="ticks-list">${why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
      <div><div class="price">${GC.money(b.price)}</div><div class="price-note">incl. GST · excl. delivery · payment plans available</div></div>
      <div class="row"><a class="btn btn-primary" href="${c}">${b.status === 'in_stock' ? 'Book your ' + esc(b.name) : 'Pre-book your ' + esc(b.name)}</a><a class="btn btn-line" href="/boats/${b.family}/">See the ${esc(D.fam[b.family].name)} range</a></div>
      <div class="row"><button class="link-btn" type="button" data-fav="${b.sku}">♡ Save</button><button class="link-btn" type="button" data-compare="${b.sku}">+ Compare</button><a class="link-btn" style="display:inline-flex;align-items:center" href="/contact/?topic=callback&boat=${encodeURIComponent(b.fullName)}">Talk to an expert about this boat</a></div>
    </div></div></div>
    <div class="stack" style="margin:22px 0;gap:10px"><h2 style="font-size:22px">Your answers</h2><p class="muted small">Tap one to change it. Your result updates straight away.</p><div class="answer-chips">${chips().map(([i, t]) => `<button type="button" data-edit="${i}">${esc(t)} ✎</button>`).join('')}<button type="button" id="restart">Start again</button></div></div>
    <h2 style="font-size:26px;margin:24px 0 14px">Similar boats, and how they differ</h2>
    <div class="grid c3">${sims.map((m) => { const d = diff(m, b); return `<div class="card">${pic(m)}<div class="card-body"><h3>${esc(m.fullName)}</h3><div class="row"><span class="price" style="font-size:20px">${GC.money(m.price)}</span><span class="chip">${m.price > b.price ? '+' : '−'}${GC.money(Math.abs(m.price - b.price))}</span></div>
      ${d.warn.map((w) => `<p class="warn">${esc(w)}</p>`).join('')}
      <strong class="small">Adds</strong><ul class="adds">${(d.adds.length ? d.adds : ['Nothing extra']).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <strong class="small">Loses</strong><ul class="loses">${(d.loses.length ? d.loses : ['Nothing']).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="row" style="margin-top:auto"><button class="btn btn-line btn-sm" type="button" data-pick="${m.sku}">Make this my match</button><button class="link-btn" type="button" data-compare="${m.sku}">+ Compare</button></div></div></div>`; }).join('')}</div>
    <div style="margin:28px 0">${`<div class="expert"><div class="stack"><h2 style="font-size:28px">Want a second opinion?</h2><p>Talk to a boat expert about your result. No pressure, no jargon.</p></div><div class="stack" style="gap:10px"><a class="btn btn-dark" href="tel:0756304770">Call 07 5630 4770</a><a class="btn btn-line" href="/contact/?topic=callback&boat=${encodeURIComponent(b.fullName)}">Request a call back</a></div></div>`}</div>
    <div class="info-card" style="background:#fff;max-width:560px"><h3>Email me my result</h3><form class="f" id="send-result"><label class="fl">Email<input name="email" type="email" required></label><label class="fl">Postcode (for a delivery price)<input name="postcode" inputmode="numeric" maxlength="4"></label><button class="btn btn-primary" type="submit">Send my result</button><p class="form-msg" role="status"></p></form></div>`;
    el.querySelectorAll('[data-edit]').forEach((x) => x.onclick = () => { s.step = +x.dataset.edit; render(); window.scrollTo(0, 0); });
    el.querySelector('#restart').onclick = () => { Object.assign(s, { step: 0, crew: 2, hp: 4, noEngine: false, bmin: 0, bmax: BUD.length - 1, pri: [], done: {}, editing: false, use: null, water: null, move: null }); render(); };
    el.querySelectorAll('[data-pick]').forEach((x) => x.onclick = () => { s.override = x.dataset.pick; result(); window.scrollTo(0, 0); });
    const f = el.querySelector('#send-result');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const msg = f.querySelector('.form-msg');
      const body = Object.fromEntries(new FormData(f).entries());
      if (!body.email) { msg.className = 'form-msg err'; msg.textContent = 'Please add your email.'; return; }
      body.type = 'finder-result'; body.boat = b.fullName; body.message = 'Answers: ' + chips().map((c) => c[1]).join(' | ') + ' | Similar: ' + sims.map((m) => m.fullName).join(', ');
      try { const r = await fetch('/api/enquiry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw 0; msg.className = 'form-msg ok'; msg.textContent = "Sent. We'll email your result and a delivery price."; }
      catch (err) { msg.className = 'form-msg err'; msg.textContent = 'Sorry, that did not send. Please call 07 5630 4770.'; }
    };
    GC.renderFavs(); GC.renderTray();
  }

  GC.boats().then((d) => { D = d; render(); });
})();
