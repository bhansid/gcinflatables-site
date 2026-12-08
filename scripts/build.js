// GC Inflatables static site builder. No dependencies: `node scripts/build.js`
// Reads data/*.json + src/, writes dist/. Netlify runs this on every deploy.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/boats.json'), 'utf8'));
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/site.json'), 'utf8'));
// Netlify sets URL to the site's primary domain at build time. SITE_URL overrides it.
site.url = (process.env.SITE_URL || process.env.URL || site.url).replace(/\/$/, '');
const LOC = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/locations.json'), 'utf8'));
const GUIDES = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/guides.json'), 'utf8'));
const FAM = Object.fromEntries(data.families.map((f) => [f.slug, f]));
const ALL = data.families.flatMap((f) => f.models);
const BY_SKU = Object.fromEntries(ALL.map((m) => [m.sku, m]));
const BOATS = data.families.filter((f) => f.slug !== 'paddleboard');

/* ---------- helpers ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n == null ? 'Price soon' : '$' + Number(n).toLocaleString('en-AU'));
const fromPrice = (f) => Math.min(...f.models.filter((m) => m.price).map((m) => m.price));
const sizeCount = (f) => new Set(f.models.map((m) => m.size)).size;
const imgExists = (rel) => fs.existsSync(path.join(ROOT, 'src/images', rel));
const boatArt = require('../src/js/art.js');
const boatSvg = (slug, hyp) => boatArt(slug, { hypalon: hyp });
// Real images from src/images/boats/: <slug>.webp is the studio shot on a plain background (always first),
// then <slug>-2.webp, <slug>-3.webp ... for real photos. Each can have a -sm version for phones.
// More than one image = a swipeable slider. No images yet = a drawn boat with a "Photo:" label.
const findImg = (base) => ['webp', 'jpg', 'png'].map((x) => `boats/${base}.${x}`).find(imgExists);
const slugOf = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const modelSlug = (m) => slugOf(m.fullName);
const modelUrl = (m) => `/boats/${m.family}/${modelSlug(m)}/`;
const extras = (slug) => { const out = []; for (let i = 2; i <= 40; i++) { const f = findImg(`${slug}-${i}`); if (f) out.push(f); } return out; };
// A model's photos: its own render (or the range render), then its own real photos (or, if none, the range's real photos).
const modelPhotos = (m) => { const own = findImg(modelSlug(m)); const fam = findImg(m.family); const lead = own || fam; const real = extras(modelSlug(m)); return [lead, ...(real.length ? real : extras(m.family))].filter(Boolean); };
const modelThumb = (m) => { const f = findImg(modelSlug(m)) || findImg(m.family); if (!f) return null; const sm = f.replace(/\.(\w+)$/, '-sm.$1'); return '/images/' + (imgExists(sm) ? sm : f); };
const gallery = (slug) => { const first = findImg(slug); if (!first) return []; const out = [first]; for (let i = 2; i <= 20; i++) { const f = findImg(`${slug}-${i}`); if (f) out.push(f); } return out; };
function imgTag(file, alt, sizes, eager) {
  const sm = file.replace(/\.(\w+)$/, '-sm.$1');
  const srcset = imgExists(sm) ? ` srcset="/images/${sm} 800w, /images/${file} 1600w" sizes="${sizes}"` : '';
  return `<img src="/images/${file}"${srcset} alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async" draggable="false">`;
}
const ARROW = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="${d === 'prev' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function media(slug, alt, light = false, hyp = false, eager = false) {
  const imgs = light ? gallery(slug) : gallery(slug).slice(0, 1); // banners: the clean render only; cards: render + real photos
  const sizes = light ? '(min-width:1024px) 400px, 100vw' : '(min-width:1024px) 600px, 100vw';
  if (imgs.length === 1) return `<div class="media light photo">${imgTag(imgs[0], alt, sizes, eager)}</div>`;
  if (imgs.length > 1) return `<div class="media light photo gallery" data-gallery>
    <div class="g-track" tabindex="0" aria-label="${esc(alt)} photos">${imgs.map((f, i) => `<div class="g-slide${i ? ' real' : ''}">${imgTag(f, i ? `${alt}, photo ${i + 1}` : alt, sizes, eager && !i)}</div>`).join('')}</div>
    <button class="g-btn g-prev" type="button" aria-label="Previous photo">${ARROW('prev')}</button><button class="g-btn g-next" type="button" aria-label="Next photo">${ARROW('next')}</button>
    <div class="g-dots" aria-hidden="true">${imgs.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div></div>`;
  return `<div class="media${light ? ' light' : ''}">${boatSvg(slug, hyp)}<div class="water"></div></div>`;
}
const familyImage = (slug) => { const f = findImg(slug); return f ? `/images/${f.replace(/\.(\w+)$/, imgExists(f.replace(/\.(\w+)$/, '-sm.$1')) ? '-sm.$1' : '.$1')}` : null; };
// Real water video behind the home hero, with a dark gradient so text stays readable.
function heroVideo() {
  const local = fs.existsSync(path.join(ROOT, 'src/videos/hero.mp4'));
  const src = local ? '/videos/hero.mp4' : site.heroVideo.src;
  const poster = local && fs.existsSync(path.join(ROOT, 'src/videos/hero.jpg')) ? '/videos/hero.jpg' : site.heroVideo.poster;
  return `<video class="hero-bg" autoplay muted loop playsinline preload="metadata" poster="${poster}" aria-hidden="true"><source src="${src}" type="video/mp4"></video><div class="hero-shade" aria-hidden="true"></div>`;
}
const LOGO = `<svg viewBox="0 0 80 56" aria-hidden="true"><path d="M63 15.1 A30 20 0 1 0 63 40.9" fill="none" stroke="#0E2F44" stroke-width="11" stroke-linecap="round"/><path d="M45 28 H66" stroke="#FF7A2F" stroke-width="8" stroke-linecap="round"/></svg>`;
const HEART = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-4.4-9.3-9C1 8.4 3.2 4.5 7 4.5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.8 0 6 3.9 4.3 7.5C19 16.6 12 21 12 21z"/></svg>`;

// Activity and area cards: a real on-the-water photo from the first suitable range that has one, else its render.
const withImg = (slugs) => slugs.find((k) => findImg(k)) || slugs[0];
function sceneMedia(slugs, alt, eager = false) {
  const k = withImg(slugs); const real = extras(k)[0];
  if (!real) return media(k, alt, true, false, eager);
  return `<div class="media photo scene">${imgTag(real, alt, '(min-width:1024px) 400px, 100vw', eager)}</div>`;
}
// Home hero: the range cut-outs take turns floating on the water, each with a link to its range.
function heroRotor() {
  const order = ['stinger', 'sniper', 'raptor', 'assault', 'cadet', 'paddleboard'].filter((k) => FAM[k] && findImg(k));
  if (order.length < 2) return media('stinger', 'GC Stinger aluminium RIB inflatable boat', false, false, true);
  return `<div class="rotor" data-rotor>
    <div class="media light photo">${order.map((k, i) => `<div class="r-slide${i ? '' : ' on'}">${imgTag(findImg(k), `GC ${FAM[k].name} ${SEO[k].type.toLowerCase()}`, '(min-width:1024px) 640px, 100vw', !i)}</div>`).join('')}</div>
    <div class="r-caps">${order.map((k, i) => `<a class="r-cap${i ? '' : ' on'}" href="/boats/${k}/"><b>${esc(FAM[k].name)}</b><span>${esc(SEO[k].type)} · from ${money(fromPrice(FAM[k]))}</span><em>See range →</em></a>`).join('')}</div>
    <div class="r-dots">${order.map((k, i) => `<button type="button" aria-label="Show ${esc(FAM[k].name)}"${i ? '' : ' class="on"'}></button>`).join('')}</div>
  </div>`;
}

function ctaFor(m) {
  if (m.status === 'coming_soon') return { label: 'Register interest', href: `/contact/?boat=${encodeURIComponent(m.fullName)}`, note: 'Coming soon' };
  if (m.status === 'in_stock') return { label: `Book your ${m.name}`, href: `/book/?sku=${m.sku}`, note: 'In stock' };
  return { label: `Pre-book your ${m.name}`, href: `/book/?sku=${m.sku}`, note: 'Made to order' };
}
// What each range IS, in the words people search for (Google Ads Keyword Planner, AU, Dec 2026).
const SEO = {
  cadet: { type: 'Roll-up inflatable dinghy', h1: 'Cadet roll-up inflatable dinghy', title: 'Cadet Roll-Up Inflatable Dinghy for Sale | from $1,765', kw: 'inflatable dinghy' },
  stinger: { type: 'Aluminium RIB and inflatable tender', h1: 'Stinger aluminium RIB and inflatable tender', title: 'Stinger Aluminium RIB & Inflatable Tender for Sale', kw: 'RIB tender' },
  sniper: { type: 'Inflatable fishing boat with flat floor', h1: 'Sniper inflatable fishing boat', title: 'Sniper Inflatable Fishing Boat (Flat-Floor RIB) for Sale', kw: 'inflatable fishing boat' },
  assault: { type: 'Stand-up console RIB', h1: 'Assault stand-up console RIB', title: 'Assault Console RIB Boat for Sale | 4.2–6.2 m', kw: 'RIB boat' },
  raptor: { type: 'Premium sports-console RIB', h1: 'Raptor premium console RIB', title: 'Raptor Premium RIB Boat for Sale | 3.3–8.6 m', kw: 'premium RIB' },
  paddleboard: { type: 'Inflatable stand-up paddleboard', h1: 'Inflatable stand-up paddleboard', title: 'Inflatable Stand-Up Paddleboard 11ft | $890', kw: 'inflatable paddleboard' },
};
const STATUS = { in_stock: 'In stock', made_to_order: 'Made to order', coming_soon: 'Coming soon' };

function modelCard(m) {
  const c = ctaFor(m);
  const chips = [m.length && `${m.length} m long`, m.people && `Up to ${m.people} people`, m.weight && `${m.weight} kg`].filter(Boolean);
  return `<article class="card">
  <div style="position:relative"><a href="${modelUrl(m)}" aria-label="${esc(m.fullName)} details" tabindex="-1">${media(findImg(slugOf(m.fullName)) ? slugOf(m.fullName) : m.family, m.fullName, true, m.variant === 'Hypalon')}</a>
    <span class="badge ${m.status}" style="position:absolute;left:10px;bottom:10px;z-index:3">${STATUS[m.status]}</span>
    <button class="fav" type="button" data-fav="${m.sku}" aria-pressed="false" aria-label="Save ${esc(m.fullName)}">${HEART}</button></div>
  <div class="card-body">
    <h3><a class="card-link" href="${modelUrl(m)}">${esc(m.name)} <span class="muted small" style="font-family:var(--body);font-weight:500">${esc(m.variant)}</span></a></h3>
    <div class="row">${chips.map((x) => `<span class="chip">${x}</span>`).join('')}</div>
    <div style="margin-top:auto"><div class="price">${money(m.price)}</div>${m.price ? '<div class="price-note">incl. GST · delivery quoted to your postcode</div>' : ''}</div>
    <a class="btn btn-primary btn-block" href="${c.href}">${esc(c.label)}</a>
    <div class="row" style="justify-content:center;gap:18px"><a class="link-btn" href="${modelUrl(m)}">Details &amp; photos</a><button class="link-btn" type="button" data-compare="${m.sku}">+ Compare</button></div>
  </div></article>`;
}

function familyCard(f) {
  return `<article class="card family" data-uses="${f.uses.join(' ')}">
  ${media(f.slug, f.name, true)}
  <div class="card-body">
    <span class="eyebrow">${esc(SEO[f.slug].type)}</span>
    <h3 style="font-size:28px">${esc(f.name)} <span class="muted" style="font:500 16px var(--body)">· ${esc(f.label.replace(/^The /, ''))}</span></h3>
    <p><strong>Best for:</strong> ${esc(f.best)}.</p>
    <ul class="ticks-list">${f.whys.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
    <div class="row" style="margin-top:6px"><span class="chip">${sizeCount(f)} size${sizeCount(f) > 1 ? 's' : ''}</span><span class="muted small">From <strong style="color:var(--ink)">${money(fromPrice(f))}</strong></span></div>
    <div class="row"><a class="btn btn-primary" href="/boats/${f.slug}/">See ${esc(f.name)} boats</a></div>
  </div></article>`;
}

const expertBand = (title = 'Still unsure which boat is right for you?') => `<div class="expert">
  <div class="stack"><h2 style="font-size:30px">${esc(title)}</h2>
  <p>Talk to a boat expert. Jason or Bec will ask a few simple questions about where you'll go and who's coming, then point you to the right boat. No pressure, no jargon.</p></div>
  <div class="stack" style="gap:10px"><a class="btn btn-dark" href="${site.phoneHref}">Call ${site.phone}</a>
  <a class="btn btn-line" href="/contact/?topic=callback">Request a call back</a>
  <a class="btn btn-line" href="/find-my-boat/">Take the 60-second quiz</a></div></div>`;

function form(type, fields, submit, extra = '') {
  return `<form class="f" data-enquiry="${type}" novalidate>
  <input class="hp" type="text" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">
  ${fields}
  ${extra}
  <button class="btn btn-primary btn-block" type="submit">${esc(submit)}</button>
  <p class="form-msg" role="status" aria-live="polite"></p></form>`;
}
const F = {
  name: '<label class="fl">Your name<input name="name" autocomplete="name" required></label>',
  phone: '<label class="fl">Mobile<input name="phone" type="tel" autocomplete="tel" required></label>',
  email: '<label class="fl">Email<input name="email" type="email" autocomplete="email" required></label>',
  emailOpt: '<label class="fl">Email (optional)<input name="email" type="email" autocomplete="email"></label>',
  postcode: '<label class="fl">Postcode<input name="postcode" inputmode="numeric" autocomplete="postal-code" maxlength="4"></label>',
  boat: `<label class="fl">Boat<select name="boat"><option value="">Not sure yet</option>${BOATS.map((f) => `<optgroup label="${esc(f.name)}">${f.models.map((m) => `<option>${esc(m.fullName)}</option>`).join('')}</optgroup>`).join('')}<option>GC Stand-up Paddleboard</option></select></label>`,
  message: (l = 'Message') => `<label class="fl">${l}<textarea name="message"></textarea></label>`,
};

/* ---------- layout ---------- */
const NAV = [['/boats/', 'Our boats'], ['/uses/', 'By activity'], ['/find-my-boat/', 'Help me choose'], ['/payment-plans/', 'Payment plans'], ['/service/', 'Service'], ['/about/', 'About us']];
function layout({ title, desc, path: p, body, scripts = [], schema = [], noindex = false }) {
  body = body.replace(/<(article|div|li|a) class="(card|info-card|step|head|review|expert)([ "])/g, (m, t, c, e) => `<${t} data-reveal class="${c}${e}`);
  const full = title.includes('|') || title.length > 44 ? title : `${title} | ${site.name}`;
  return `<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${site.url}${p}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${site.url}/images/og.jpg">
<meta name="theme-color" content="#0E2F44">
${noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
${process.env.GOOGLE_SITE_VERIFICATION ? `<meta name="google-site-verification" content="${esc(process.env.GOOGLE_SITE_VERIFICATION)}">` : ''}
${process.env.BING_SITE_VERIFICATION ? `<meta name="msvalidate.01" content="${esc(process.env.BING_SITE_VERIFICATION)}">` : ''}
<meta property="og:type" content="website">
<meta property="og:url" content="${site.url}${p}">
<meta property="og:locale" content="en_AU">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/images/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/site.css">
${schema.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n')}
<script>document.documentElement.classList.add('js')</script>
</head>
<body>
<a class="sr" href="#main">Skip to content</a>
<div class="topbar">Family business on the Gold Coast · Delivered Australia-wide · <a href="${site.phoneHref}">${site.phone}</a></div>
<header class="site-header"><div class="wrap">
  <a class="logo" href="/" aria-label="${site.name} home">${LOGO}<span><b>GC INFLATABLES</b><small>GOLD COAST · AUSTRALIA</small></span></a>
  <nav class="main-nav" id="nav" aria-label="Main">${NAV.map(([h, l]) => `<a href="${h}"${p.startsWith(h) && h !== '/' ? ' aria-current="page"' : ''}>${l}</a>`).join('')}<a class="btn btn-primary" href="/contact/?topic=callback">Talk to a boat expert</a></nav>
  <a class="icon-btn" href="/saved/" aria-label="Saved boats">${HEART.replace('<svg', '<svg fill="none" stroke="currentColor" stroke-width="2"')}<span class="count" data-count="fav" data-zero="true">0</span></a>
  <a class="btn btn-primary btn-sm header-cta" href="/contact/?topic=callback">Talk to a boat expert</a>
  <button class="icon-btn menu-btn" type="button" aria-controls="nav" aria-expanded="false" aria-label="Menu"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
</div></header>
<main id="main">
${body}
</main>
<footer class="site-footer"><div class="wrap">
  <div class="foot-top">
    <div class="stack" style="gap:8px"><b style="font:700 22px var(--head);color:#fff">GC INFLATABLES</b><span>Premium inflatable boats and RIBs, ${site.address.join(', ')}</span><span><a href="${site.phoneHref}">${site.phone}</a> · <a href="mailto:${site.email}">${site.email}</a></span></div>
    <div class="foot-news"><h4>Boating tips and new boats, once a month</h4><form class="f news-form" data-enquiry="newsletter" novalidate><input class="hp" type="text" name="company" tabindex="-1" autocomplete="off" aria-hidden="true"><label class="sr" for="news-email">Email address</label><div class="news-row"><input id="news-email" name="email" type="email" autocomplete="email" placeholder="Your email address" required><button class="btn btn-primary" type="submit">Subscribe</button></div><p class="form-msg" role="status" aria-live="polite"></p></form></div>
  </div>
  <div class="foot-grid">
    <div><h4>Our boats</h4><ul>${data.families.map((f) => `<li><a href="/boats/${f.slug}/">${esc(f.name)}</a></li>`).join('')}</ul></div>
    <div><h4>Inflatable boats near you</h4><ul>${LOC.places.slice(0, 8).map((l) => `<li><a href="/inflatable-boats/${l.slug}/">${esc(l.city)}</a></li>`).join('')}<li><a href="/inflatable-boats/">All areas</a></li></ul></div>
    <div><h4>Guides</h4><ul>${GUIDES.map((g) => `<li><a href="/guides/${g.slug}/">${esc(g.h1.split(':')[0].split('?')[0])}</a></li>`).join('')}<li><a href="/guides/">All guides</a></li></ul></div>
    <div><h4>Help</h4><ul><li><a href="/find-my-boat/">Help me choose</a></li><li><a href="/beginners-guide/">Beginner's guide</a></li><li><a href="/compare/">Compare boats</a></li><li><a href="/payment-plans/">Payment plans</a></li><li><a href="/delivery/">Delivery</a></li><li><a href="/faq/">FAQs</a></li><li><a href="/help/">Breakdown help</a></li></ul></div>
    <div><h4>Company</h4><ul><li><a href="/about/">About us</a></li><li><a href="/service/">Service &amp; repairs</a></li><li><a href="/dealers/">Dealers</a></li><li><a href="/warranty/">Warranty</a></li><li><a href="/contact/">Contact</a></li><li><a href="/privacy/">Privacy</a></li></ul></div>
  </div>
  <p class="legal">Prices include GST and exclude delivery. Specifications may change; please confirm before you buy. © ${new Date().getFullYear()} ${site.name}.</p>
</div></footer>
<button class="sos-fab" type="button" data-open="sos" aria-haspopup="dialog" aria-label="SOS: emergency and breakdown help">SOS<span>HELP</span></button>
<dialog class="sheet" id="sos" aria-labelledby="sos-title"><div class="sheet-inner">
  <div class="row" style="justify-content:space-between"><h2 id="sos-title" style="font-size:24px">Need help on the water?</h2><button class="icon-btn" type="button" data-close aria-label="Close">✕</button></div>
  <div class="danger"><h3>Is anyone in danger, injured or in the water?</h3><a class="btn btn-red btn-block" href="tel:000">Call 000</a><p class="small"><strong>Marine radio:</strong> VHF Channel 16 for distress. Wear lifejackets, stay with the boat and turn on your EPIRB if you carry one.</p></div>
  <h3>Broken down, but everyone's safe?</h3>
  <p class="muted">Call us, or send your location and what's wrong and we'll call you back.</p>
  <a class="btn btn-dark btn-block" href="${site.phoneHref}">Call GC: ${site.phone}</a>
  <a class="btn btn-line btn-block" href="/help/">Report a breakdown</a>
</div></dialog>
<dialog class="sheet" id="follow" aria-labelledby="follow-title"><div class="sheet-inner">
  <div class="row" style="justify-content:space-between;align-items:flex-start"><div><span class="eyebrow">Saved</span><h2 id="follow-title" style="font-size:24px;margin-top:4px">Want updates on the <span data-follow-boat>boat</span>?</h2></div><button class="icon-btn" type="button" data-close aria-label="Close">✕</button></div>
  <p class="muted">We'll let you know about stock, price drops and new photos. No spam, unsubscribe any time.</p>
  <form class="f" data-enquiry="saved-boat" novalidate>
    <input class="hp" type="text" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">
    <input type="hidden" name="boat" data-follow-field>
    <fieldset style="border:0;padding:0;margin:0" class="stack"><legend style="font-weight:600;font-size:15px;margin-bottom:8px">When are you planning to buy?</legend>
      <div class="opts" style="margin-top:0;grid-template-columns:1fr 1fr">${['In the next month', 'In 1 to 3 months', 'In 3 to 6 months', 'Just looking for now'].map((t, i) => `<label class="choice" style="padding:12px"><input type="radio" name="timeframe" value="${t}"${i === 1 ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
    </fieldset>
    <label class="fl">Email<input name="email" type="email" autocomplete="email" required></label>
    <label class="fl">Mobile (optional, for a quick call)<input name="phone" type="tel" autocomplete="tel"></label>
    <label class="row small" style="gap:8px;align-items:flex-start"><input type="checkbox" name="consent" value="yes" style="width:20px;height:20px;margin-top:2px"> Also send me the monthly GC newsletter.</label>
    <button class="btn btn-primary btn-block" type="submit">Keep me updated</button>
    <p class="form-msg" role="status" aria-live="polite"></p>
  </form>
  <button class="link-btn" type="button" data-close>No thanks, just save it</button>
</div></dialog>
<div class="tray" id="tray" role="region" aria-label="Compare boats"><span data-tray-text>Compare</span><a class="btn btn-primary btn-sm" href="/compare/">Compare</a><button class="link-btn" type="button" data-tray-clear style="color:#C2CDD3">Clear</button></div>
<script src="/js/art.js" defer></script>
<script src="/js/site.js" defer></script>
${scripts.map((s) => `<script src="${s}" defer></script>`).join('\n')}
</body>
</html>`;
}

/* ---------- structured data ---------- */
const BUSINESS = {
  '@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': `${site.url}/#business`,
  name: site.name, url: site.url, telephone: '+61 7 5630 4770', email: site.email,
  description: 'Premium inflatable boats, RIBs, dinghies and tenders, built for Australian water and delivered Australia-wide.',
  address: { '@type': 'PostalAddress', streetAddress: '5/247 Bayview Street', addressLocality: 'Runaway Bay', addressRegion: 'QLD', postalCode: '4216', addressCountry: 'AU' },
  areaServed: 'AU', image: `${site.url}/images/og.jpg`, logo: `${site.url}/images/favicon.svg`,
};
const productSchema = (f) => {
  const priced = f.models.filter((m) => m.price);
  return {
    '@context': 'https://schema.org', '@type': 'Product', name: `${f.name} ${SEO[f.slug].type}`,
    description: f.intro, brand: { '@type': 'Brand', name: site.name }, category: SEO[f.slug].type,
    url: `${site.url}/boats/${f.slug}/`, image: `${site.url}/images/og.jpg`,
    offers: { '@type': 'AggregateOffer', priceCurrency: 'AUD', lowPrice: Math.min(...priced.map((m) => m.price)), highPrice: Math.max(...priced.map((m) => m.price)), offerCount: priced.length, availability: priced.some((m) => m.status === 'in_stock') ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder', seller: { '@id': `${site.url}/#business` } },
  };
};
const faqSchema = (list) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: list.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

/* ---------- pages ---------- */
const pages = {};
const page = (p, opts) => { pages[p] = layout({ path: p, ...opts }); };

const WANTS = [['Go fishing', '/uses/fishing/', 'fishing'], ['Take the family out', '/uses/family-days/', 'family-days'], ['Get ashore from my yacht', '/uses/yacht-tenders/', 'yacht-tenders'], ['Take a boat camping', '/uses/camping/', 'camping'], ['Ski, dive and explore', '/uses/water-sports/', 'water-sports']];
const STEPS = [['Find your boat', "Use our quick quiz, browse by what you'll use it for, or give us a call."], ['Get a delivery price', "Tell us your postcode. We'll confirm the delivery cost within one business day."], ['Book, pre-book or pay over time', 'Pay in full, secure your boat with a deposit, or use a payment plan at checkout.'], ['Get on the water', 'Delivered to your door, or picked up from Runaway Bay.']];
const stepsHtml = `<ol class="grid c4" style="list-style:none;margin:0;padding:0">${STEPS.map(([t, d], i) => `<li class="step"><i>${i + 1}</i><h3>${t}</h3><p class="muted">${d}</p></li>`).join('')}</ol>`;
const FAQS = [
  ['Do I need a boat licence?', "It depends on your state and the size of engine you fit. Tell us where you live and we'll point you to your state's rules before you buy."],
  ['Are inflatable boats safe?', "They're very stable thanks to the air tubes around the edge. As with any boat, wear a lifejacket and carry the safety gear your state requires."],
  ['How do I get it to the water?', 'Our fold-away boats go in the car boot. Small everyday boats fit on a ute or roof rack. Bigger boats go on a trailer, and we can help you get one.'],
  ['What engine do I need?', "Each boat has a maximum engine size, shown on its page. Not sure? We'll recommend one, or supply the boat and engine together."],
  ['Do prices include delivery?', "Prices include GST but not delivery. Pop your postcode in when you book and we'll confirm the delivery cost before anything is sent."],
  ['Can I pay it off?', 'Yes. At checkout you can choose a payment plan such as Zip, Afterpay or Klarna (if approved). You can also pre-book with a deposit and pay the rest before delivery.'],
  ['Is there a warranty?', 'Yes. Every GC boat is covered by our warranty and the Australian Consumer Law. See our warranty page for details.'],
  ["What's the difference between PVC and Hypalon?", "They're the two materials we make the air tubes from. PVC is great value if your boat is stored under cover. Hypalon costs more but lasts longer in full sun, so it suits boats that live outside."],
];
const faqHtml = (list) => list.map(([q, a]) => `<details class="faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
const reviewsHtml = `<div class="row" style="justify-content:space-between;margin-bottom:20px"><div class="head" style="margin:0"><h2>What our owners say</h2><p class="lead">★ [rating] from [X] Google reviews</p></div><a class="btn btn-line" href="https://www.google.com/search?q=GC+Inflatables+Runaway+Bay+reviews" rel="noopener">Read all reviews</a></div>
<div class="grid c3">${['Stinger 290 · Fishing', 'Sniper 340 · Family days', 'Cadet 250 · Camping'].map((b) => `<div class="review"><b>★ [rating]</b><p>[Real owner review, collected before launch, in their own words.]</p><span class="muted small">[First name, suburb STATE] · ${b}</span></div>`).join('')}</div>`;

// Home
page('/', {
  title: 'Inflatable Boats & RIBs for Sale Australia | GC Inflatables',
  schema: [BUSINESS],
  scripts: ['/js/hero-video.js'],
  desc: 'Premium inflatable boats, RIBs, dinghies and tenders for sale. Built for Australian water, from $1,765, delivered Australia-wide. Payment plans available.',
  body: `<section class="hero hero-video">${heroVideo()}<div class="wrap">
  <div class="stack" style="gap:20px"><span class="eyebrow">Gold Coast family business · Delivered Australia-wide</span>
  <h1>Premium Inflatable Boats &amp; RIBs for Sale</h1>
  <p class="lead">Inflatable dinghies, yacht tenders, fishing boats and rigid inflatable boats (RIBs) from 2 to 8.6 metres. Pick the right boat for your crew, engine and budget, and we'll deliver it anywhere in Australia.</p>
  <div class="row"><a class="btn btn-primary" href="/find-my-boat/">Help me choose a boat</a><a class="btn btn-ghost" href="/contact/?topic=callback">Talk to a boat expert</a></div>
  <div class="ticks"><span>✓ Family-owned, Gold Coast</span><span>✓ Help before and after you buy</span><span>✓ Boat and motor packages</span><span>✓ Payment plans available</span><span>✓ Delivered Australia-wide</span></div></div>
  <div>${heroRotor()}</div>
</div>
<div class="wrap" style="padding-bottom:32px;position:relative;z-index:2"><div class="want"><b>I want to…</b><div class="row">${WANTS.map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}</div></div></div></section>

<section class="section"><div class="wrap">
  <div class="head"><span class="eyebrow">New to inflatable boats?</span><h2>The 30-second version</h2><p class="lead">You don't need to know boats to own one of ours. Here's what makes an inflatable different.</p></div>
  <div class="grid c3">
    <div class="info-card"><span class="num">1</span><h3>Very stable</h3><p class="muted">The air-filled tubes around the edge keep the boat steady, even when people move around or climb in from the water.</p></div>
    <div class="info-card"><span class="num">2</span><h3>Easy to move and store</h3><p class="muted">Our smallest boats roll up into a bag for the car boot. Others are light enough to lift onto a ute or roof rack.</p></div>
    <div class="info-card"><span class="num">3</span><h3>Two main types</h3><p class="muted"><strong>Roll-up:</strong> soft floor, packs away small. <strong>Solid-bottom:</strong> a metal hull with air tubes around it, often called a RIB. Smoother and drier in choppy water.</p></div>
  </div>
  <p style="margin-top:18px"><a href="/beginners-guide/"><strong>Read our beginner's guide →</strong></a></p>
</div></section>

<section class="section sand" id="uses"><div class="wrap">
  <div class="head"><h2>Shop inflatable boats by activity</h2><p class="lead">Pick what sounds like you. We'll show you the boats that suit it best, and why.</p></div>
  <div class="grid c3">${data.uses.map((u) => `<article class="card">${sceneMedia(u.families, u.title)}<div class="card-body"><h3 style="font-size:24px">${esc(u.title)}</h3><p class="muted">${esc(u.d)}</p><ul class="ticks-list">${u.w.map((w) => `<li>${esc(w)}</li>`).join('')}</ul><div class="row" style="margin-top:auto"><span class="muted small">Best boats:</span>${u.families.map((s) => `<span class="chip">${FAM[s].name}</span>`).join('')}</div><a class="btn btn-primary btn-block" href="/uses/${u.slug}/">See boats for ${esc(u.title.toLowerCase())}</a></div></article>`).join('')}
  <div class="card" style="background:var(--deep);color:#fff;border:0"><div class="card-body" style="justify-content:center"><h3 style="font-size:24px">Something else in mind?</h3><p style="color:#D5DEE3">Diving, dog trips, a work boat, a houseboat tender… tell us and we'll suggest the right boat.</p><a class="btn btn-primary" href="/contact/?topic=callback">Talk to a boat expert</a></div></div></div>
</div></section>

<section class="section"><div class="wrap">
  <div class="head"><h2>Our inflatable boat and RIB range</h2><p class="lead">Five ranges, explained simply: from a dinghy that rolls into your car boot to a fully fitted boat for big water. Here's who each one is best for.</p></div>
  <div class="stack" style="gap:16px">${BOATS.map(familyCard).join('')}</div>
  <div style="margin-top:20px">${expertBand()}</div>
</div></section>

<section class="section sand"><div class="wrap">
  <div class="row" style="justify-content:space-between;margin-bottom:20px"><div class="head" style="margin:0"><h2>Inflatable boats in stock now</h2><p class="lead">These boats are in stock. Book today and we'll confirm delivery to your door.</p></div><a href="/boats/?show=in_stock"><strong>See all boats in stock →</strong></a></div>
  <div class="grid c4">${ALL.filter((m) => m.status === 'in_stock').slice(0, 4).map(modelCard).join('')}</div>
</div></section>

<section class="section"><div class="wrap">
  <div class="head"><h2>Pay your way</h2><p class="lead">Pay in full, pre-book with a deposit, or spread the cost with a payment plan at checkout.</p></div>
  <div class="grid c3">
    <div class="info-card"><h3>Pay in full</h3><p class="muted">Card, Apple Pay or Google Pay through our secure checkout.</p></div>
    <div class="info-card"><h3>Pre-book with a deposit</h3><p class="muted">Secure a made-to-order boat with a ${site.booking.depositPercent}% deposit and pay the rest before delivery.</p></div>
    <div class="info-card"><h3>Pay over time</h3><p class="muted">Choose Zip, Afterpay or Klarna at checkout, if you're approved. Limits apply.</p></div>
  </div>
  <p style="margin-top:18px"><a href="/payment-plans/"><strong>How payment plans work →</strong></a></p>
</div></section>

<section class="section sand"><div class="wrap">
  <div class="head"><h2>Inflatable boats delivered across Australia</h2><p class="lead">Based on the Gold Coast, delivering to every state. Find the best boats and waterways near you.</p></div>
  <div class="row">${LOC.places.map((l) => `<a class="btn btn-line btn-sm" href="/inflatable-boats/${l.slug}/">${esc(l.city)}</a>`).join('')}</div>
</div></section>

<section class="section"><div class="wrap">
  <div class="head"><h2>Why buy from GC Inflatables</h2></div>
  <div class="grid c4">${[['A real family business', "You deal with Jason and Bec on the Gold Coast, not a call centre."], ['Made for Australian water', 'Designed for our rivers, bays, coastline and sun.'], ['Help when you need it', 'Repairs, servicing and breakdown help after you buy.'], ['Delivered to your door', 'Anywhere in Australia, with the delivery cost confirmed before you pay.']].map(([t, d]) => `<div class="stack" style="border-top:4px solid var(--deep);padding-top:14px;gap:6px"><h3>${t}</h3><p class="muted">${d}</p></div>`).join('')}</div>
</div></section>

<section class="section sand"><div class="wrap">${reviewsHtml}</div></section>

<section class="section"><div class="wrap"><div class="head"><h2>How buying works</h2><p class="lead">Wherever you live in Australia, it's four simple steps.</p></div>${stepsHtml}</div></section>

<section class="section deep"><div class="wrap">
  <div class="head"><h2 style="color:#fff">We're here after you buy</h2><p class="lead">Repairs, servicing and help when something goes wrong.</p></div>
  <div class="grid c3">${[['Repairs', 'Leaks, patches and valve fixes for any inflatable boat.', '/service/', 'Book a repair'], ['Servicing', 'A check-up before the season so your boat is ready to go.', '/service/', 'Book a service'], ['Breakdown help', 'Stuck on the water? Tap the red SOS button on any page.', '/help/', 'Get help']].map(([t, d, h, c]) => `<div class="info-card" style="background:var(--sea)"><h3>${t}</h3><p style="color:#D5DEE3">${d}</p><a href="${h}" style="color:#FFB07F;font-weight:600">${c} →</a></div>`).join('')}</div>
</div></section>

<section class="section"><div class="wrap grid c2" style="align-items:center;gap:32px">
  <div class="media light" style="aspect-ratio:4/3">${imgExists('jason-bec.jpg') ? '<img src="/images/jason-bec.jpg" alt="Jason and Bec at Runaway Bay">' : '<span class="slot">Photo: Jason and Bec at Runaway Bay</span>'}</div>
  <div class="stack"><span class="eyebrow">About us</span><h2>Built by boaters, for boaters</h2>
  <p class="lead">We're Jason and Bec. We grew up on the water at Runaway Bay, fishing and exploring every weekend, and now we do it with our own kids.</p>
  <p class="lead">Jason used to build race engines, so he's fussy about how things are made. Bec looks after our customers, and she'll always give you an honest answer, even if it means a smaller boat.</p>
  <div class="row"><a class="btn btn-line" href="/about/">Read our story</a><a class="btn btn-primary" href="/contact/?topic=callback">Talk to us</a></div></div>
</div></section>

<section class="section sand"><div class="wrap grid c2" style="gap:32px">
  <div class="stack"><h2>Common questions</h2><p class="lead">Can't see yours? Call ${site.phone} or email <a href="mailto:${site.email}">${site.email}</a>.</p><a href="/faq/"><strong>All FAQs →</strong></a></div>
  <div class="stack" style="gap:10px">${faqHtml(FAQS.slice(0, 6))}</div>
</div></section>

<section class="section"><div class="wrap row" style="justify-content:space-between;gap:20px">
  <div class="stack" style="max-width:600px"><h2>Ready to get on the water?</h2><p class="lead">Answer a few questions or have a quick chat. Either way, we'll find your boat.</p></div>
  <div class="row"><a class="btn btn-primary" href="/find-my-boat/">Help me choose a boat</a><a class="btn btn-line" href="/contact/?topic=callback">Talk to a boat expert</a></div>
</div></section>`,
});

// Range
page('/boats/', {
  title: 'Inflatable Boats for Sale Australia | RIBs & Dinghies',
  desc: 'All GC inflatable boats in one place: fold-away boats, everyday small boats, fishing runabouts, family fun boats and premium boats. Filter by what you will use it for.',
  scripts: ['/js/range.js'],
  body: `<section class="section sand"><div class="wrap">
  <div class="head"><h1>Inflatable boats and RIBs for sale</h1><p class="lead">Dinghies, tenders, fishing boats and console RIBs: five ranges, explained simply. Pick what you'll use it for to narrow it down.</p></div>
  <div class="row" role="group" aria-label="Filter by use" style="margin-bottom:20px">
    <button class="btn btn-line btn-sm" type="button" data-filter="" aria-pressed="true">All boats</button>
    ${[['family', 'Family days'], ['fishing', 'Fishing'], ['yacht', 'Yacht owners'], ['camping', 'Camping'], ['watersports', 'Water sports']].map(([v, l]) => `<button class="btn btn-line btn-sm" type="button" data-filter="${v}" aria-pressed="false">${l}</button>`).join('')}
  </div>
  <div class="stack" style="gap:16px" id="families">${BOATS.map(familyCard).join('')}</div>
  <div style="margin-top:20px">${expertBand()}</div>
</div></section>
<section class="section" id="all"><div class="wrap">
  <div class="head"><h2>Every size and price</h2><p class="lead">Prices include GST and exclude delivery. <label class="row small" style="display:inline-flex;margin-left:8px"><input type="checkbox" id="only-stock"> In stock only</label></p></div>
  <div class="table-wrap"><table class="t" id="all-table"><thead><tr><th>Boat</th><th>Tubes / floor</th><th>Length</th><th>People</th><th>Weight</th><th>Price</th><th>Status</th><th></th></tr></thead><tbody>
  ${ALL.map((m) => { const c = ctaFor(m); return `<tr data-status="${m.status}"><td><a href="${modelUrl(m)}"><strong>${esc(m.name)}</strong></a></td><td>${esc(m.variant)}</td><td>${m.length ?? '–'} m</td><td>${m.people ?? 'Ask us'}</td><td>${m.weight ? m.weight + ' kg' : '–'}</td><td><strong>${money(m.price)}</strong></td><td><span class="badge ${m.status}">${STATUS[m.status]}</span></td><td><a href="${c.href}">${m.status === 'coming_soon' ? 'Register' : m.status === 'in_stock' ? 'Book' : 'Pre-book'}</a></td></tr>`; }).join('')}
  </tbody></table></div>
</div></section>`,
});

// Family pages
for (const f of data.families) {
  const variants = [...new Set(f.models.map((m) => m.variant))];
  const vTabs = variants.length > 1 ? `<div class="row" role="group" aria-label="Choose version" style="margin-bottom:16px">${variants.map((v, i) => `<button class="btn btn-line btn-sm" type="button" data-variant="${esc(v)}" aria-pressed="${i === 0}">${esc(v)}</button>`).join('')}</div>${f.variantNote ? `<p class="muted" style="margin-bottom:16px">${esc(f.variantNote)}</p>` : ''}` : '';
  page(`/boats/${f.slug}/`, {
    title: SEO[f.slug].title,
    schema: [productSchema(f)],
    desc: `${SEO[f.slug].type} from ${money(fromPrice(f))}. Best for ${f.best}. ${f.whys[0]}. Delivered Australia-wide.`,
    scripts: ['/js/family.js'],
    body: `<section class="hero"><div class="wrap">
  <div class="stack" style="gap:18px"><a href="/boats/" style="color:#FFB07F;font-weight:600">← All boats</a><span class="eyebrow">${esc(f.label)}</span><h1>${esc(SEO[f.slug].h1)}</h1>
  <p class="lead">${esc(f.intro)}</p>
  <p style="color:#fff"><strong>Best for:</strong> ${esc(f.best)}.</p>
  <div class="row"><a class="btn btn-primary" href="#sizes">See sizes and prices</a><a class="btn btn-ghost" href="/contact/?topic=callback&boat=${encodeURIComponent(f.name)}">Talk to a boat expert</a></div></div>
  <div>${media(f.slug, `${f.name} ${SEO[f.slug].type}`, false, false, true)}</div></div></section>

<section class="section"><div class="wrap grid c2" style="gap:28px">
  <div class="stack"><h2>Why people choose the ${esc(f.name)}</h2><ul class="ticks-list" style="font-size:17px">${f.whys.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>${f.notFor ? `<p class="muted"><strong>Not the right fit for:</strong> ${esc(f.notFor)}</p>` : ''}</div>
  <div class="info-card"><h3>What's included</h3><ul class="ticks-list">${f.included.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>${f.options.length ? `<h3 style="margin-top:10px">Add-ons</h3><p class="muted">${f.options.map(esc).join(' · ')}</p>` : ''}</div>
</div></section>

<section class="section sand" id="sizes"><div class="wrap">
  <div class="head"><h2>Choose your size</h2><p class="lead">Bigger boats carry more people and take a bigger engine. Prices include GST and exclude delivery.</p></div>
  ${vTabs}
  ${f.models.filter((m) => m.price).length > 1 ? `<div class="sizer card" id="sizer" data-family="${f.slug}"><div class="card-body"><p class="muted small">Slide to compare sizes</p><div class="sizer-stage"><div class="sizer-frame"><div class="sizer-boat" id="sizer-boat">${findImg(f.slug) ? imgTag(findImg(f.slug), '', '400px') : boatSvg(f.slug)}</div></div></div><label class="sr" for="sizer-range">Boat size</label><input type="range" id="sizer-range" min="0" max="1" value="0"><div class="sizer-ticks" id="sizer-ticks"></div><div class="spec" id="sizer-spec"></div><div class="row"><span class="price" id="sizer-price"></span><span class="price-note">incl. GST · excl. delivery</span></div><div class="row"><a class="btn btn-primary" id="sizer-cta" href="#">Book</a><button class="link-btn" type="button" id="sizer-save">♡ Save</button></div></div></div>` : ''}
  <div class="grid c3" id="model-grid">${f.models.map((m) => `<div data-v="${esc(m.variant)}">${modelCard(m)}</div>`).join('')}</div>
</div></section>

${f.guides.length ? `<section class="section"><div class="wrap"><div class="head"><h2>How people use it</h2><p class="lead">Simple guides to help you pick the right size.</p></div><div class="grid c3">${f.guides.map((g) => `<div class="info-card"><h3>${esc(g.title)}</h3><ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px">${g.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>`).join('')}</div></div></section>` : ''}

<section class="section"><div class="wrap">${expertBand(`Not sure which ${f.name} size is right?`)}</div></section>

<section class="section sand"><div class="wrap">
  <div class="head"><h2>Full specifications</h2></div>
  <div class="table-wrap"><table class="t"><thead><tr><th>Model</th><th>Version</th><th>Price</th><th>Length × width</th><th>Weight</th><th>People</th><th>Max load</th><th>Max engine</th><th>Engine shaft</th></tr></thead><tbody>
  ${f.models.map((m) => `<tr><td><a href="${modelUrl(m)}"><strong>${esc(m.name)}</strong></a></td><td>${esc(m.variant)}</td><td>${money(m.price)}</td><td>${m.length ?? '–'}${m.width ? ' × ' + m.width : ''} m</td><td>${m.weight ? m.weight + ' kg' : 'TBC'}</td><td>${m.people ?? 'TBC'}</td><td>${m.maxLoad ? m.maxLoad + ' kg' : 'TBC'}</td><td>${m.maxHp ? m.maxHp + ' hp' : 'TBC'}</td><td>${m.shaft ?? '–'}</td></tr>`).join('')}
  </tbody></table></div>
  <p class="muted small" style="margin-top:10px">Never fit an engine bigger than the max engine size. Specs from our current price list; please confirm before you buy.</p>
</div></section>`,
  });
}

// One page per boat: photos (render + real), specs, price, book, sibling sizes and versions.
const statusText = { in_stock: 'In stock now', made_to_order: 'Made to order', coming_soon: 'Coming soon' };
function bigGallery(m) {
  const imgs = modelPhotos(m);
  if (imgs.length < 2) return '';
  return `<div class="pg" data-pg>
    <div class="media light photo gallery pg-main" data-gallery>
      <div class="g-track" tabindex="0" aria-label="${esc(m.fullName)} photos">${imgs.map((f, i) => `<div class="g-slide${i ? ' real' : ''}"><button type="button" class="pg-zoom" data-zoom="/images/${f}" aria-label="Enlarge photo ${i + 1}">${imgTag(f, i ? `${m.fullName}, real photo ${i}` : m.fullName, '(min-width:1024px) 760px, 100vw', !i)}</button></div>`).join('')}</div>
      ${imgs.length > 1 ? `<button class="g-btn g-prev" type="button" aria-label="Previous photo">${ARROW('prev')}</button><button class="g-btn g-next" type="button" aria-label="Next photo">${ARROW('next')}</button><div class="g-dots" aria-hidden="true">${imgs.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}
    </div>
    ${imgs.length > 1 ? `<div class="pg-thumbs">${imgs.map((f, i) => `<button type="button" data-go="${i}"${i ? '' : ' class="on"'} aria-label="Photo ${i + 1}"><img src="/images/${f.replace(/\.(\w+)$/, imgExists(f.replace(/\.(\w+)$/, '-sm.$1')) ? '-sm.$1' : '.$1')}" alt="" loading="lazy"></button>`).join('')}</div>
    <p class="muted small" style="text-align:center;margin-top:8px">${imgs.length - 1} real photo${imgs.length > 2 ? 's' : ''} · tap any photo to enlarge</p>` : ''}
  </div>`;
}
const modelSchema = (m) => ({
  '@context': 'https://schema.org', '@type': 'Product', name: `GC ${m.fullName}`, sku: m.sku,
  description: `${m.fullName} ${SEO[m.family].type.toLowerCase()}. ${FAM[m.family].intro}`,
  brand: { '@type': 'Brand', name: site.name }, category: SEO[m.family].type, url: `${site.url}${modelUrl(m)}`,
  image: modelPhotos(m).slice(0, 4).map((f) => `${site.url}/images/${f}`),
  ...(m.price ? { offers: { '@type': 'Offer', priceCurrency: 'AUD', price: m.price, url: `${site.url}${modelUrl(m)}`, availability: m.status === 'in_stock' ? 'https://schema.org/InStock' : m.status === 'coming_soon' ? 'https://schema.org/PreOrder' : 'https://schema.org/BackOrder', seller: { '@id': `${site.url}/#business` } } } : {}),
});
for (const f of data.families) {
  for (const m of f.models) {
    const c = ctaFor(m);
    const same = f.models.filter((x) => x.variant === m.variant);
    const twin = f.models.find((x) => x.size === m.size && x.variant !== m.variant);
    const specs = [['Length', m.length && `${m.length} m`], ['Width', m.width && `${m.width} m`], ['Weight', m.weight && `${m.weight} kg`], ['People', m.people && `Up to ${m.people}`], ['Max load', m.maxLoad && `${m.maxLoad} kg`], ['Max engine', m.maxHp && `${m.maxHp} hp`], ['Engine shaft', m.shaft], ['Tubes / floor', m.variant]].filter(([, v]) => v);
    const chips = [m.length && `${m.length} m long`, m.people && `Up to ${m.people} people`, m.weight && `${m.weight} kg`, m.maxHp && `Up to ${m.maxHp} hp`].filter(Boolean);
    page(modelUrl(m), {
      title: `${m.fullName} ${SEO[f.slug].kw.replace(/^\w/, (x) => x.toUpperCase())}${m.price ? ` | ${money(m.price)}` : ''}`,
      desc: `GC ${m.fullName}: ${chips.join(', ')}. ${m.price ? `${money(m.price)} incl. GST, excl. delivery. ` : ''}${statusText[m.status]}. Best for ${f.best}. Payment plans and delivery Australia-wide.`,
      schema: [modelSchema(m)],
      body: `<section class="hero model-hero"><div class="wrap">
  <div class="stack" style="gap:16px">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/boats/">Boats</a> › <a href="/boats/${f.slug}/">${esc(f.name)}</a> › <span>${esc(m.fullName)}</span></nav>
    <span class="eyebrow">${esc(SEO[f.slug].type)}</span>
    <h1>${esc(m.fullName)}</h1>
    <div class="row"><span class="badge ${m.status}">${STATUS[m.status]}</span>${chips.map((x) => `<span class="chip chip-dark">${x}</span>`).join('')}</div>
    <p class="lead">Best for ${esc(f.best)}.</p>
    <div><div class="price" style="color:#fff">${money(m.price)}</div>${m.price ? '<div class="price-note" style="color:#CFE3EC">incl. GST · excl. delivery · <a href="/payment-plans/" style="color:#FFB07F">payment plans available</a></div>' : ''}</div>
    <div class="row"><a class="btn btn-primary" href="${c.href}">${esc(c.label)}</a><a class="btn btn-ghost" href="/contact/?topic=callback&boat=${encodeURIComponent(m.fullName)}">Talk to a boat expert</a></div>
    <div class="row" style="gap:18px"><button class="link-btn link-light" type="button" data-fav="${m.sku}" aria-pressed="false">♡ Save this boat</button><button class="link-btn link-light" type="button" data-compare="${m.sku}">+ Compare</button><a class="link-btn link-light" href="/delivery/">Delivery quote</a></div>
  </div>
  <div>${media(findImg(modelSlug(m)) ? modelSlug(m) : f.slug, m.fullName, false, m.variant === 'Hypalon', true)}</div>
</div></section>

<section class="section"><div class="wrap model-main${modelPhotos(m).length < 2 ? ' no-photos' : ''}">
  ${modelPhotos(m).length > 1 ? `<div><h2 style="margin-bottom:14px">Photos</h2>${bigGallery(m)}</div>` : ''}
  <div class="stack" style="gap:18px">
    <h2>Specifications</h2>
    <dl class="specs">${specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(String(v))}</dd></div>`).join('')}</dl>
    ${m.maxHp ? `<p class="muted small">Never fit an engine bigger than ${m.maxHp} hp on this boat.</p>` : ''}
    ${twin ? `<div class="info-card"><strong>Also available in ${esc(twin.variant)}</strong><p class="muted small" style="margin:4px 0 8px">${esc(f.variantNote || '')}</p><a class="btn btn-line btn-sm" href="${modelUrl(twin)}">See ${esc(twin.fullName)} · ${money(twin.price)}</a></div>` : ''}
  </div>
</div></section>

<section class="section sand"><div class="wrap grid c2" style="gap:28px">
  <div class="stack"><h2>Why people choose the ${esc(f.name)}</h2><p>${esc(f.intro)}</p><ul class="ticks-list">${f.whys.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>${f.notFor ? `<p class="muted"><strong>Not the right fit for:</strong> ${esc(f.notFor)}</p>` : ''}</div>
  <div class="info-card"><h3>What's included</h3><ul class="ticks-list">${f.included.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>${f.options.length ? `<h3 style="margin-top:10px">Add-ons</h3><p class="muted">${f.options.map(esc).join(' · ')}</p>` : ''}</div>
</div></section>

${same.length > 1 ? `<section class="section"><div class="wrap"><div class="head"><h2>Other ${esc(f.name)} sizes</h2><p class="lead">Bigger boats carry more people and take a bigger engine.</p></div>
  <div class="size-row">${same.map((x) => `<a class="size-pill${x.sku === m.sku ? ' on' : ''}" href="${modelUrl(x)}"${x.sku === m.sku ? ' aria-current="page"' : ''}><b>${x.length ? x.length + ' m' : esc(x.name)}</b><span>${esc(x.name)}</span><span>${money(x.price)}</span></a>`).join('')}</div></div></section>` : ''}

<section class="section"><div class="wrap">${expertBand(`Is the ${m.fullName} right for you?`)}</div></section>`,
    });
  }
}

// Use-case pages
page('/uses/', {
  title: 'Inflatable Boats by Activity: Fishing, Family, Tenders, Camping',
  desc: 'Find the right inflatable boat for family days, fishing, getting ashore from your yacht, camping trips or water sports.',
  body: `<section class="section sand"><div class="wrap"><div class="head"><h1>Inflatable boats by activity</h1><p class="lead">Pick what sounds like you.</p></div>
  <div class="grid c3">${data.uses.map((u) => `<a class="card" href="/uses/${u.slug}/" style="text-decoration:none;color:inherit">${sceneMedia(u.families, u.title)}<div class="card-body"><h3>${esc(u.title)}</h3><p class="muted">${esc(u.d)}</p><strong style="color:var(--teal)">See boats →</strong></div></a>`).join('')}</div>
  <div style="margin-top:20px">${expertBand('Something else in mind?')}</div></div></section>`,
});
const USE_SEO = {
  'family-days': ['Inflatable Boats & RIBs for Family Days Out', 'Inflatable boats for family days out'],
  'fishing': ['Inflatable Fishing Boats for Sale | Creeks, Rivers & Bays', 'Inflatable fishing boats'],
  'yacht-tenders': ['Inflatable Tenders & Dinghies for Yachts', 'Inflatable tenders and dinghies for your yacht'],
  'camping': ['Portable Roll-Up Inflatable Boats for Camping', 'Portable inflatable boats for camping and caravans'],
  'water-sports': ['RIB Boats for Water Sports & Coastal Trips', 'RIB boats for water sports and exploring'],
};
data.uses.forEach((u) => { [u.seoTitle, u.h1] = USE_SEO[u.slug]; });
for (const u of data.uses) {
  page(`/uses/${u.slug}/`, {
    title: u.seoTitle,
    desc: `${u.d} The best GC inflatable boats for ${u.title.toLowerCase()}, and why.`,
    body: `<section class="hero"><div class="wrap"><div class="stack" style="gap:18px"><a href="/uses/" style="color:#FFB07F;font-weight:600">← All activities</a><h1>${esc(u.h1)}</h1><p class="lead">${esc(u.d)}</p><ul class="ticks-list" style="color:#fff">${u.w.map((w) => `<li>${esc(w)}</li>`).join('')}</ul><div class="row"><a class="btn btn-primary" href="#picks">See our picks</a><a class="btn btn-ghost" href="/find-my-boat/">Help me choose</a></div></div><div>${sceneMedia(u.families, u.title)}</div></div></section>
<section class="section sand" id="picks"><div class="wrap"><div class="head"><h2>Our top picks</h2><p class="lead">The sizes most people choose for this.</p></div><div class="grid c3">${u.picks.map((s) => BY_SKU[s]).filter(Boolean).map(modelCard).join('')}</div></div></section>
<section class="section"><div class="wrap"><div class="head"><h2>The best ranges for ${esc(u.title.toLowerCase())}</h2></div><div class="stack" style="gap:16px">${u.families.map((s) => familyCard(FAM[s])).join('')}</div><div style="margin-top:20px">${expertBand()}</div></div></section>`,
  });
}

// Booking
page('/book/', {
  noindex: true,
  title: 'Book your boat',
  desc: 'Book or pre-book your GC inflatable boat. Pay in full, pay a deposit, or use a payment plan.',
  scripts: ['/js/book.js'],
  body: `<section class="section sand"><div class="wrap" style="max-width:760px">
  <div id="book-root" class="stack" style="gap:18px" data-deposit-percent="${site.booking.depositPercent}" data-min-deposit="${site.booking.minDeposit}" data-deposit-only-above="${site.booking.depositOnlyAbove}">
    <h1>Book your boat</h1><p class="lead">Loading your boat…</p>
    <noscript><p>Please turn on JavaScript to book online, or call us on ${site.phone}.</p></noscript>
  </div></div></section>`,
});

// Finder, compare, saved
page('/find-my-boat/', { title: 'Which Inflatable Boat Should I Buy? Boat Finder Quiz', desc: 'Answer 7 quick questions and we will match you to the right GC inflatable boat, with the reasons it fits.', scripts: ['/js/finder.js'], body: '<section class="finder"><div id="finder" class="wrap" style="padding-bottom:20px"><p style="padding:40px 0">Loading the boat finder…</p></div></section>' });
page('/compare/', { title: 'Compare Inflatable Boats & RIBs Side by Side', desc: 'Compare up to 3 GC inflatable boats side by side.', scripts: ['/js/compare.js'], body: '<section class="section"><div class="wrap"><div class="head"><h1>Compare boats</h1><p class="lead">Up to 3 side by side. Differences are highlighted.</p></div><div id="compare-root"></div></div></section>' });
page('/saved/', { noindex: true, title: 'Saved boats', desc: 'Your saved GC inflatable boats.', scripts: ['/js/saved.js'], body: `<section class="section"><div class="wrap"><div class="head"><h1>Your saved boats</h1><p class="lead">Saved on this device. Email the list to yourself or share it with your partner.</p></div><div id="saved-root" class="grid c3"></div><div id="saved-actions" class="row" style="margin-top:20px"></div><div style="margin-top:28px;max-width:520px" class="info-card"><h3>Email me my list</h3>${form('saved-list', F.email + F.postcode, 'Send my list', '<input type="hidden" name="boat" data-saved-field>')}</div></div></section>` });

// Payment plans
page('/payment-plans/', {
  title: 'Payment plans and ways to pay',
  desc: 'Pay in full, pre-book with a deposit, or pay over time with Zip, Afterpay or Klarna at checkout.',
  body: `<section class="hero"><div class="wrap"><div class="stack" style="gap:18px"><h1>Pay your way</h1><p class="lead">Get on the water now and spread the cost, or secure your boat with a deposit. All payments go through Stripe's secure checkout.</p><div class="row"><a class="btn btn-primary" href="/boats/">Choose a boat</a><a class="btn btn-ghost" href="/contact/?topic=finance">Ask about finance</a></div></div></div></section>
<section class="section"><div class="wrap"><div class="grid c2">
  <div class="info-card"><span class="num">1</span><h3>Pay in full</h3><p class="muted">Pay by card, Apple Pay or Google Pay. Best for in-stock boats you want delivered straight away.</p></div>
  <div class="info-card"><span class="num">2</span><h3>Pre-book with a deposit</h3><p class="muted">For made-to-order boats, pay a ${site.booking.depositPercent}% deposit (minimum $${site.booking.minDeposit}) to secure your build. We'll invoice the balance before your boat is delivered. Boats over $${site.booking.depositOnlyAbove.toLocaleString('en-AU')} are booked with a deposit, then we'll call you to finalise.</p></div>
  <div class="info-card"><span class="num">3</span><h3>Pay over time</h3><p class="muted">Choose Zip, Afterpay or Klarna at checkout to split the cost into smaller payments. Each provider checks eligibility and has its own spending limits, so the options you see depend on your order and approval.</p></div>
  <div class="info-card"><span class="num">4</span><h3>Boat finance</h3><p class="muted">Buying a bigger boat or a full package with engine and trailer? Ask us about finance through our dealer partners, subject to approval.</p></div>
</div>
<div class="info-card" style="margin-top:16px;background:var(--mist)"><h3>Good to know</h3><ul class="ticks-list"><li>Prices include GST. Delivery is quoted separately before anything is sent.</li><li>Payment plan providers set their own terms, fees and limits. Read them before you agree.</li><li>We never see or store your full card details.</li></ul></div>
<div style="margin-top:20px">${expertBand('Questions about paying?')}</div></div></section>`,
});

// Delivery
page('/delivery/', {
  title: 'Delivery Australia-wide',
  desc: 'We deliver GC inflatable boats anywhere in Australia, with the delivery cost confirmed before we send.',
  body: `<section class="section sand"><div class="wrap"><div class="head"><h1>From Runaway Bay to your driveway</h1><p class="lead">We deliver anywhere in Australia. Prices on the site exclude delivery; we confirm the cost to your postcode before anything is sent.</p></div>
  <div class="grid c3"><div class="info-card"><h3>Delivered to you</h3><p class="muted">Fold-away and small boats ship boxed to your door or nearest depot.</p></div><div class="info-card"><h3>Bigger boats</h3><p class="muted">Console boats go by truck, or can be packaged with an engine and trailer.</p></div><div class="info-card"><h3>Pick up</h3><p class="muted">Collect from our Runaway Bay showroom or one of our dealers.</p></div></div>
  <div class="info-card" style="margin-top:16px;background:#fff"><h3>How long does it take?</h3><p class="muted">In-stock boats: dispatched within [X] business days. Made-to-order boats: about [X] weeks. We confirm your date when you book.</p></div>
  <div class="info-card" style="margin-top:16px;background:#fff;max-width:620px"><h3>Get a delivery price</h3>${form('delivery-quote', F.name + F.email + F.postcode + F.boat, 'Get my delivery price')}</div>
</div></section>`,
});

// Service
page('/service/', {
  title: 'Service, repairs and add-ons',
  desc: 'Inflatable boat repairs, servicing, fit-out and add-ons on the Gold Coast, plus help for owners across Australia.',
  body: `<section class="section sand"><div class="wrap"><div class="head"><h1>We're here after you buy</h1><p class="lead">Repairs, servicing and add-ons for GC boats and other inflatables. Bring it to Runaway Bay, or talk to us about a dealer near you.</p></div>
  <div class="grid c2" style="gap:28px"><div class="stack">${[['Repairs', 'Leaks, patches, seams and valves on PVC and Hypalon tubes.'], ['Servicing', 'A pre-season check of tubes, valves, hull and electrics.'], ['Add-ons and fit-out', 'Steering consoles, shade tops, lights, sounders, stereo and more.'], ['Packages', 'Boat, engine, trailer and safety gear, ready to launch.']].map(([t, d]) => `<div class="info-card" style="background:#fff"><h3>${t}</h3><p class="muted">${d}</p></div>`).join('')}</div>
  <div class="info-card" style="background:#fff"><h2 style="font-size:26px">Book a service or repair</h2>${form('service', F.name + F.phone + F.emailOpt + '<label class="fl">Your boat (make and model)<input name="boat"></label><label class="fl">What do you need?<select name="service"><option>Repair</option><option>Service</option><option>Add-on or fit-out</option><option>Package</option></select></label>' + F.message('Tell us a bit more'), 'Send booking request')}</div></div>
</div></section>`,
});

// Breakdown help
page('/help/', {
  title: 'Breakdown help',
  desc: 'Broken down on the water? Emergency numbers first, then report a breakdown to GC Inflatables.',
  scripts: ['/js/help.js'],
  body: `<section class="section"><div class="wrap" style="max-width:720px"><div class="stack" style="gap:18px">
  <div class="danger"><h2 style="font-size:24px;color:var(--red)">Is anyone in danger, injured or in the water?</h2><a class="btn btn-red btn-block" href="tel:000">Call 000</a><p><strong>Marine radio:</strong> VHF Channel 16 for distress. Wear lifejackets, stay with the boat and turn on your EPIRB if you carry one.</p></div>
  <h1 style="font-size:34px">Report a breakdown</h1><p class="lead">Everyone safe? Send us your location and what's wrong and we'll call you back. Or call now: <a href="${site.phoneHref}"><strong>${site.phone}</strong></a></p>
  ${form('breakdown', F.name + F.phone + '<div class="stack" style="gap:8px"><span style="font-weight:600;font-size:14px">Where are you?</span><button class="btn btn-line" type="button" id="share-loc">Share my location</button><label class="fl">Or describe where you are<input name="location" id="loc-field" placeholder="e.g. near the Seaway, Southport"></label></div>' + F.boat + '<label class="fl">What\'s wrong?<select name="issue" id="issue"><option>Tube losing air</option><option>Valve problem</option><option>Engine won\'t start</option><option>Taking on water</option><option>Hull damage</option><option>Electrical</option><option>Other</option></select></label><p class="warn" id="water-warn" hidden>Taking on water: if anyone is at risk, call 000 or VHF Channel 16 now.</p>' + F.message('Anything else?'), 'Send to GC')}
  <div class="info-card"><h3>While you wait</h3><ul class="ticks-list"><li><strong>Tube going soft:</strong> top up with the foot pump and check the valve cap is tight.</li><li><strong>Engine won't start:</strong> check the kill cord, fuel tap and fuel bulb. Row to shelter with the oars.</li><li><strong>Taking on water:</strong> switch on the bilge pump if you have one and head for the nearest shore.</li></ul></div>
  <p class="muted small">Phone answered ${esc(site.hours)}. Outside these hours, use the form and we'll reply first thing.</p>
</div></div></section>`,
});

// About
page('/about/', {
  title: 'About us',
  desc: 'GC Inflatables is a family business on the Gold Coast run by Jason and Bec, building inflatable boats for Australian water.',
  body: `<section class="section"><div class="wrap grid c2" style="gap:32px;align-items:center">
  <div class="media light" style="aspect-ratio:4/3">${imgExists('jason-bec.jpg') ? '<img src="/images/jason-bec.jpg" alt="Jason and Bec">' : '<span class="slot">Photo: Jason and Bec</span>'}</div>
  <div class="stack"><span class="eyebrow">Our story</span><h1>Built by boaters, for boaters</h1>
  <p class="lead">We're Jason and Bec, a husband-and-wife team who grew up on the water around Runaway Bay. Weekends meant fishing, exploring the Broadwater and finding new spots, and now we share that with our own family.</p>
  <p class="lead">We started GC Inflatables to make boats that suit Australian conditions: our estuaries, rivers, lakes, coastline and sun.</p></div></div></section>
<section class="section sand"><div class="wrap grid c2">
  <div class="info-card" style="background:#fff"><h2 style="font-size:26px">Jason</h2><p class="muted">Before boats, Jason built high-performance race engines. That engineering mindset is behind every GC boat: the right materials, careful building and checks at every step.</p></div>
  <div class="info-card" style="background:#fff"><h2 style="font-size:26px">Bec</h2><p class="muted">Bec looks after our customers and the day-to-day running of the business. Her rule is simple: honest advice, and help long after the sale.</p></div>
</div></section>
<section class="section"><div class="wrap"><div class="head"><h2>How every GC is made</h2></div><ol class="grid c4" style="list-style:none;margin:0;padding:0">${['Choosing materials from trusted suppliers', 'Precision cutting', 'Building, welding and bonding the seams', 'Checking at every stage'].map((s, i) => `<li class="step"><i>${i + 1}</i><p>${s}</p></li>`).join('')}</ol>
<p class="lead" style="margin-top:24px">We build every boat with pride and stand behind it. We want Australians to enjoy the water with confidence.</p>
<div style="margin-top:20px">${expertBand('Want to talk boats with us?')}</div></div></section>`,
});

// Contact
page('/contact/', {
  title: 'Contact GC Inflatables | Inflatable Boats Gold Coast',
  desc: `Call GC Inflatables on ${site.phone}, email ${site.email}, or visit us at Runaway Bay on the Gold Coast.`,
  scripts: ['/js/contact.js'],
  body: `<section class="section sand"><div class="wrap grid c2" style="gap:28px">
  <div class="stack"><h1>Talk to a boat expert</h1><p class="lead">Ask us anything. We'll help you find the right boat, with no pressure and no jargon.</p>
  <div class="info-card" style="background:#fff"><a class="btn btn-dark btn-block" href="${site.phoneHref}">Call ${site.phone}</a><p><a href="mailto:${site.email}">${site.email}</a></p><p class="muted">${site.address.join(', ')}</p><p class="muted small">${esc(site.hours)}</p></div></div>
  <div class="info-card" style="background:#fff">${form('contact', F.name + F.phone + F.emailOpt + F.postcode + '<label class="fl">I\'d like to<select name="topic" id="topic"><option value="general">Ask a question</option><option value="callback">Get a call back from an expert</option><option value="finance">Ask about finance or payment plans</option><option value="interest">Register interest in a boat</option><option value="package">Get a boat, engine and trailer package</option><option value="dealer">Become a dealer</option></select></label>' + F.boat + F.message(), 'Send message')}</div>
</div></section>`,
});

// FAQ
page('/faq/', { title: 'Inflatable Boat FAQs: Licences, Delivery, Payment Plans', schema: [faqSchema(FAQS)], desc: 'Answers to common questions about inflatable boats, licences, delivery, payment plans and warranty.', body: `<section class="section sand"><div class="wrap" style="max-width:820px"><div class="head"><h1>Common questions</h1><p class="lead">Can't see yours? Call ${site.phone}.</p></div><div class="stack" style="gap:10px">${faqHtml([...FAQS, ['Do you sell accessories?', 'Yes: covers, anchors, pumps, rod holders, shade tops and more. Ask us what suits your boat.'], ['Can I see a boat in person?', 'Yes. Visit us at Runaway Bay or one of our dealers.']])}</div><div style="margin-top:24px">${expertBand('Still have a question?')}</div></div></section>` });

// Beginner's guide
page('/beginners-guide/', {
  title: "Beginner's Guide to Inflatable Boats and RIBs",
  desc: 'New to inflatable boats? What they are, the different types, sizes, engines, licences and how to choose.',
  body: `<section class="section"><div class="wrap" style="max-width:820px"><div class="stack" style="gap:22px">
  <span class="eyebrow">Beginner's guide</span><h1>Inflatable boats, explained simply</h1>
  ${[['What is an inflatable boat?', "A boat with air-filled tubes around the edge. The tubes keep it very stable and make it light for its size."], ['Roll-up or solid-bottom?', "Roll-up boats have a soft or panel floor and pack into a bag (our Cadet). Solid-bottom boats have a metal hull with tubes around it, often called a RIB. They ride smoother and drier in chop (our Stinger, Sniper, Assault and Raptor)."], ['What size do I need?', "Count the people who'll usually come, then add room for gear. Each boat page shows how many people it carries."], ['What engine do I need?', "Every boat has a maximum engine size. Small boats need a small 2.5 to 6 hp outboard; bigger boats take more. Never go over the maximum."], ['PVC or Hypalon tubes?', 'PVC is great value for boats kept under cover. Hypalon costs more but lasts longer in full sun.'], ['Do I need a licence?', 'Rules depend on your state and engine size. Check with your state maritime authority, or ask us.'], ['How do I look after it?', 'Rinse with fresh water after salt water, let it dry before storing, keep it out of the sun when you can, and check the valves each season.']].map(([q, a]) => `<div class="stack" style="gap:6px"><h2 style="font-size:24px">${q}</h2><p class="lead">${a}</p></div>`).join('')}
  <div class="row"><a class="btn btn-primary" href="/find-my-boat/">Help me choose a boat</a><a class="btn btn-line" href="/contact/?topic=callback">Talk to a boat expert</a></div>
</div></div></section>`,
});

// Warranty, privacy, dealers
page('/warranty/', { title: 'Warranty', desc: 'Every GC Inflatables boat is covered by our warranty and the Australian Consumer Law.', body: `<section class="section"><div class="wrap" style="max-width:820px"><div class="stack" style="gap:18px"><h1>Warranty</h1><p class="lead">Every GC boat is covered by our warranty and the Australian Consumer Law.</p>${[['What\'s covered', '[Hull, tubes (PVC and Hypalon), fittings and upholstery: terms from Jason.]'], ['How long', '[Warranty periods from Jason.]'], ["What's not covered", 'Misuse, fitting an engine bigger than the maximum, unapproved repairs and normal wear and tear. [Full list from Jason.]'], ['How to make a claim', `Email ${site.email} with your name, order number, boat model, photos and a short description. We'll reply within [X] business days.`], ['Your rights', 'Our goods come with guarantees that cannot be excluded under the Australian Consumer Law.']].map(([h, t]) => `<div class="info-card"><h3>${h}</h3><p class="muted">${esc(t)}</p></div>`).join('')}<a class="btn btn-primary" href="/contact/">Make a warranty claim</a></div></div></section>` });
page('/privacy/', { title: 'Privacy policy', desc: 'How GC Inflatables collects, uses and protects your personal information.', body: `<section class="section"><div class="wrap" style="max-width:820px"><div class="stack" style="gap:14px"><h1>Privacy policy</h1><p class="muted">[Carry over the full policy text from the current site, last updated 29 July 2026, and add the three items below.]</p>${[['What we collect', 'Details you give us through enquiries, bookings, orders and newsletter sign-ups, plus basic technical data such as IP address and device type.'], ['How we use it', 'To answer enquiries, process orders and deposits, arrange delivery, send marketing you agreed to, and improve the site. We never sell or rent your information.'], ['Payments', 'Payments are processed by Stripe and payment plan providers. We do not store your full card details.'], ['Saved boats and compare lists', 'Stored only in your browser on this device.'], ['Boat Finder answers', 'Used to show your result. Only sent to us if you ask us to email your result.'], ['Reviews', 'After a purchase we may ask you to review your boat. You can say no.'], ['Questions or complaints', `Email ${site.email}. If unresolved, contact the Office of the Australian Information Commissioner (oaic.gov.au).`]].map(([h, t]) => `<h2 style="font-size:22px">${h}</h2><p class="muted">${esc(t)}</p>`).join('')}</div></div></section>` });
page('/dealers/', { title: 'Dealers', desc: 'See GC inflatable boats in person at our Gold Coast showroom or a dealer near you.', body: `<section class="section sand"><div class="wrap"><div class="head"><h1>See one in person</h1><p class="lead">Visit our showroom or a dealer. No dealer near you? We deliver direct to every state.</p></div><div class="grid c2">${site.dealers.map((d) => `<div class="info-card" style="background:#fff"><h3>${esc(d.name)}</h3><p class="muted">${esc(d.address)}</p><a href="tel:${d.phone.replace(/\s/g, '')}">${esc(d.phone)}</a><a href="mailto:${esc(d.email)}">${esc(d.email)}</a></div>`).join('')}</div><div style="margin-top:20px" class="info-card"><h3>Become a dealer</h3><p class="muted">Marine retailer in VIC, SA, WA, TAS, NT or regional QLD and NSW? We'd like to hear from you.</p><a class="btn btn-line" href="/contact/?topic=dealer">Get in touch</a></div></div></section>` });

// Thank you + 404 + admin
page('/thank-you/', { noindex: true, title: 'Thank you', desc: 'Thanks for getting in touch with GC Inflatables.', scripts: ['/js/thanks.js'], body: `<section class="section sand"><div class="wrap" style="max-width:720px"><div class="stack" id="thanks" style="gap:16px"><h1>Thanks, we've got it.</h1><p class="lead">Jason or Bec will be in touch within one business day, usually sooner.</p><div class="row"><a class="btn btn-primary" href="/boats/">Keep browsing</a><a class="btn btn-line" href="/">Home</a></div></div></div></section>` });

/* ---------- area pages ---------- */
page('/inflatable-boats/', {
  title: 'Inflatable Boats Australia | Delivered to Every State',
  desc: 'GC Inflatables delivers inflatable boats, RIBs and dinghies across Australia: Gold Coast, Brisbane, Sydney, Melbourne, Perth, Adelaide, Hobart, Darwin and more.',
  body: `<section class="section sand"><div class="wrap"><div class="head"><h1>Inflatable boats across Australia</h1><p class="lead">We're a family business on the Gold Coast, delivering inflatable boats and RIBs to every state. Pick your area for local waterways, the best boats for them and how to get yours.</p></div>
  <div class="grid c3">${['QLD', 'NSW', 'VIC', 'SA', 'WA', 'TAS', 'NT'].map((st) => { const ps = LOC.places.filter((l) => l.state === st); return ps.length ? `<div class="info-card" style="background:#fff"><h2 style="font-size:22px">${st}</h2><ul class="ticks-list">${ps.map((l) => `<li><a href="/inflatable-boats/${l.slug}/">Inflatable boats ${esc(l.city)}</a></li>`).join('')}</ul></div>` : ''; }).join('')}</div>
  <div style="margin-top:20px">${expertBand("Don't see your area?")}</div></div></section>`,
});
for (const l of LOC.places) {
  const auth = LOC.authorities[l.state];
  const faqs = [...l.faqs, [`Do you deliver inflatable boats to ${l.city}?`, l.getting], [`Do I need a boat licence in ${l.state}?`, `Licence and registration rules are set by ${auth} and depend on your boat and engine size. Check their website before you head out, or ask us.`]];
  const schema = [faqSchema(faqs)];
  if (l.home) schema.push(BUSINESS);
  page(`/inflatable-boats/${l.slug}/`, {
    title: `Inflatable Boats ${l.city} | RIBs & Dinghies for Sale`,
    desc: `Inflatable boats, RIBs and dinghies for ${l.city}. ${l.home ? 'Showroom at Runaway Bay.' : 'Delivered to your door.'} Best boats for ${l.waters.slice(0, 2).map((w) => w[0]).join(' and ')}. From $1,765.`,
    schema,
    body: `<section class="hero"><div class="wrap"><div class="stack" style="gap:18px"><a href="/inflatable-boats/" style="color:#FFB07F;font-weight:600">← All areas</a><span class="eyebrow">${esc(l.city)}, ${l.state}</span><h1>Inflatable boats ${esc(l.city)}</h1><p class="lead">${esc(l.intro)}</p><div class="row"><a class="btn btn-primary" href="#picks">Best boats for ${esc(l.city)}</a><a class="btn btn-ghost" href="/contact/?topic=callback">Talk to a boat expert</a></div></div><div>${media(withImg(l.picks.map((k) => BY_SKU[k].family)), `Inflatable boat for ${l.city}`, false, false, true)}</div></div></section>
<section class="section"><div class="wrap grid c2" style="gap:28px">
  <div class="stack"><h2>Where to take your inflatable boat around ${esc(l.city)}</h2><ul class="ticks-list" style="font-size:17px">${l.waters.map(([n, d]) => `<li><strong>${esc(n)}:</strong> ${esc(d)}</li>`).join('')}</ul></div>
  <div class="info-card"><h3>Local tip</h3><p class="muted">${esc(l.tip)}</p><h3 style="margin-top:10px">Getting your boat</h3><p class="muted">${esc(l.getting)}</p><h3 style="margin-top:10px">Rules in ${l.state}</h3><p class="muted">Boat licence and registration rules are set by ${esc(auth)}. Check before you head out.</p></div>
</div></section>
<section class="section sand" id="picks"><div class="wrap"><div class="head"><h2>Best inflatable boats for ${esc(l.city)}</h2><p class="lead">The sizes we recommend most for local water. Prices include GST and exclude delivery.</p></div><div class="grid c3">${l.picks.map((s) => BY_SKU[s]).filter(Boolean).map(modelCard).join('')}</div></div></section>
<section class="section"><div class="wrap grid c2" style="gap:28px"><div class="stack"><h2>${esc(l.city)} questions</h2></div><div class="stack" style="gap:10px">${faqHtml(faqs)}</div></div></section>
<section class="section"><div class="wrap">${expertBand(`Buying an inflatable boat in ${l.city}?`)}</div></section>`,
  });
}

/* ---------- guides ---------- */
page('/guides/', {
  title: 'Inflatable Boat & RIB Buying Guides',
  desc: 'Plain-English guides to buying an inflatable boat: RIB vs dinghy, choosing a tender, outboard sizes, fishing boats and PVC vs Hypalon.',
  body: `<section class="section sand"><div class="wrap"><div class="head"><h1>Inflatable boat guides</h1><p class="lead">Plain-English answers to the questions we hear most.</p></div><div class="grid c3">${GUIDES.map((g) => `<a class="card" href="/guides/${g.slug}/" style="text-decoration:none;color:inherit"><div class="card-body"><h2 style="font-size:22px">${esc(g.h1)}</h2><p class="muted">${esc(g.desc)}</p><strong style="color:var(--teal)">Read guide →</strong></div></a>`).join('')}</div></div></section>`,
});
for (const g of GUIDES) {
  page(`/guides/${g.slug}/`, {
    title: g.title,
    desc: g.desc,
    schema: [{ '@context': 'https://schema.org', '@type': 'Article', headline: g.h1, description: g.desc, author: { '@type': 'Organization', name: site.name }, publisher: { '@id': `${site.url}/#business` }, mainEntityOfPage: `${site.url}/guides/${g.slug}/`, inLanguage: 'en-AU' }],
    body: `<article class="section"><div class="wrap" style="max-width:780px"><div class="stack" style="gap:22px">
  <a href="/guides/"><strong>← All guides</strong></a><h1 style="font-size:clamp(30px,5vw,46px)">${esc(g.h1)}</h1><p class="lead" style="font-size:19px">${esc(g.lead)}</p>
  ${g.sections.map(([h, t]) => `<section class="stack" style="gap:8px"><h2 style="font-size:24px">${esc(h)}</h2><p class="lead">${esc(t)}</p></section>`).join('')}
  <div class="info-card"><h3>Boats mentioned in this guide</h3><div class="row">${g.related.map((s) => `<a class="btn btn-line btn-sm" href="/boats/${s}/">${esc(FAM[s].name)}: ${esc(SEO[s].type)}</a>`).join('')}</div></div>
  <div class="row"><a class="btn btn-primary" href="/find-my-boat/">Help me choose a boat</a><a class="btn btn-line" href="/contact/?topic=callback">Talk to a boat expert</a></div>
</div></div></article>`,
  });
}

/* ---------- write ---------- */
function write(rel, html) {
  const out = rel.endsWith('.html') ? path.join(DIST, rel) : path.join(DIST, rel, 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
}
function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dest, e.name);
    e.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d);
  }
}
fs.rmSync(DIST, { recursive: true, force: true });
for (const [p, html] of Object.entries(pages)) write(p, html);
write('404.html', layout({ path: '/404.html', title: 'Page not found', desc: 'Page not found', body: `<section class="section sand"><div class="wrap" style="max-width:720px"><div class="stack"><h1>This page has drifted off.</h1><p class="lead">The boat or page you're after may have moved.</p><div class="row"><a class="btn btn-primary" href="/boats/">See all boats</a><a class="btn btn-line" href="/find-my-boat/">Help me choose</a><a class="btn btn-line" href="/contact/">Contact us</a></div></div></div></section>` }));
copyDir(path.join(ROOT, 'src/css'), path.join(DIST, 'css'));
copyDir(path.join(ROOT, 'src/js'), path.join(DIST, 'js'));
copyDir(path.join(ROOT, 'src/images'), path.join(DIST, 'images'));
copyDir(path.join(ROOT, 'src/admin'), path.join(DIST, 'admin'));
copyDir(path.join(ROOT, 'src/videos'), path.join(DIST, 'videos'));
fs.mkdirSync(path.join(DIST, 'data'), { recursive: true });
fs.writeFileSync(path.join(DIST, 'data/boats.json'), JSON.stringify({ ...data, families: data.families.map((f) => ({ ...f, image: familyImage(f.slug), models: f.models.map((m) => ({ ...m, url: modelUrl(m), image: modelThumb(m) })) })) }));
const AI_BOTS = ['Googlebot', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'Claude-SearchBot', 'Google-Extended', 'Applebot', 'Applebot-Extended', 'DuckDuckBot'];
fs.writeFileSync(path.join(DIST, 'robots.txt'), `# GC Inflatables: search engines and AI assistants are welcome.\n${AI_BOTS.map((b) => `User-agent: ${b}\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n`).join('\n')}\nUser-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /thank-you/\n\nSitemap: ${site.url}/sitemap.xml\n`);
fs.writeFileSync(path.join(DIST, `${site.indexNowKey}.txt`), site.indexNowKey);
fs.writeFileSync(path.join(DIST, 'llms.txt'), `# ${site.name}

> Australian family business on the Gold Coast (Runaway Bay, QLD) selling premium inflatable boats, rigid inflatable boats (RIBs), inflatable dinghies and yacht tenders, delivered Australia-wide. Phone ${site.phone}. Email ${site.email}.

## Boat ranges
${BOATS.map((f) => `- [${f.name}: ${SEO[f.slug].type}](${site.url}/boats/${f.slug}/): best for ${f.best}. From ${money(fromPrice(f))} RRP incl. GST, excl. delivery.`).join('\n')}

## Buying
- [All boats and prices](${site.url}/boats/)
- [Boat Finder quiz](${site.url}/find-my-boat/)
- [Payment plans (Zip, Afterpay, Klarna at checkout; deposits to pre-book)](${site.url}/payment-plans/)
- [Delivery Australia-wide](${site.url}/delivery/)
- [Service and repairs](${site.url}/service/)

## Inflatable boats by area
${LOC.places.map((l) => `- [Inflatable boats ${l.city}](${site.url}/inflatable-boats/${l.slug}/)`).join('\n')}

## Guides
${GUIDES.map((g) => `- [${g.h1}](${site.url}/guides/${g.slug}/)`).join('\n')}
`);
const today = new Date().toISOString().slice(0, 10);
const prio = (p) => (p === '/' ? '1.0' : p.startsWith('/boats/') || p.startsWith('/inflatable-boats/') ? '0.9' : p.startsWith('/guides/') || p.startsWith('/uses/') ? '0.7' : '0.5');
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(pages).filter((p) => !['/thank-you/', '/book/', '/saved/'].includes(p)).map((p) => `<url><loc>${site.url}${p}</loc><lastmod>${today}</lastmod><priority>${prio(p)}</priority></url>`).join('\n')}\n</urlset>\n`);
console.log(`Built ${Object.keys(pages).length + 1} pages into dist/`);
