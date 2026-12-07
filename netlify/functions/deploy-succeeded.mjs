// Runs automatically after every successful Netlify deploy (the file name is the trigger).
// Tells IndexNow search engines (Bing, Yandex, Seznam, Naver) that the site's pages have changed.
// Bing's index also powers ChatGPT search and Copilot, so new pages get picked up faster.
import site from '../../data/site.json' with { type: 'json' };

export const handler = async () => {
  const base = (process.env.SITE_URL || process.env.URL || site.url).replace(/\/$/, '');
  const host = new URL(base).host;
  if (host.endsWith('netlify.app') && !process.env.INDEXNOW_ON_NETLIFY_DOMAIN) {
    return { statusCode: 200, body: 'Skipped: still on the netlify.app address' };
  }
  try {
    const xml = await (await fetch(`${base}/sitemap.xml`)).text();
    const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).slice(0, 10000);
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key: site.indexNowKey, keyLocation: `${base}/${site.indexNowKey}.txt`, urlList }),
    });
    console.log('IndexNow', r.status, urlList.length, 'urls');
    return { statusCode: 200, body: `IndexNow ${r.status}` };
  } catch (e) {
    console.error('IndexNow failed', e.message);
    return { statusCode: 200, body: 'IndexNow failed' };
  }
};
