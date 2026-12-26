// Keeps the whole app on the phone or laptop, so that it opens without the internet.
// Also takes in files that other apps share with Busbar (Android).
const VERSION = '419c92b70b';
const PARTS = ["pdf-worker.030d607728.bin","ocr-core.8a0c2cdd59.bin","ocr-worker.2fb6e64833.bin","ocr-english.714aad1678.bin","app.5a2bd88ac1.css","old-browser.568158429c.js","app.28de3ce985.js","icon-192.png","icon-512.png","icon-round-512.png","apple-touch-icon.png","manifest.webmanifest"]; // each name holds a fingerprint of the content, so a part that did not change is never loaded twice
const CACHE = `busbar-${VERSION}`, INBOX = 'busbar-inbox', HOME = './';

self.addEventListener('install', e => e.waitUntil((async () => {
  const fresh = await caches.open(CACHE);
  for (const part of PARTS) {
    const have = await caches.match(part); // from the version before
    const r = have || await fetch(part, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`Could not load ${part}`);
    await fresh.put(part, r);
  }
  // The page has no fingerprint in its name. Right after an update a server can still hand out the old one, so look inside it.
  const page = await fetch(`${HOME}?v=${VERSION}`, { cache: 'reload' }), text = await page.clone().text();
  if (!page.ok || !text.includes(VERSION)) throw new Error('The new page is not there yet');
  await fresh.put(HOME, new Response(text, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('busbar-') && name !== CACHE && name !== INBOX) await caches.delete(name);
  await self.clients.claim();
})()));

// The app asks for this when the person agrees to change to the new version.
self.addEventListener('message', e => { if (e.data === 'change over') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url), here = new URL(HOME, self.location).pathname, name = url.pathname.slice(here.length);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(here)) return;
  if (request.method === 'POST') { if (name === 'share') e.respondWith(takeIn(request)); return; }
  if (request.method !== 'GET') return;
  const page = request.mode === 'navigate';
  if (page && name && name !== 'index.html' && name !== 'share') return; // the licences and other plain files
  if (url.searchParams.has('v')) return;
  e.respondWith((async () => (await (await caches.open(CACHE)).match(page ? HOME : request, { ignoreSearch: true })) || fetch(request))());
});

/** Files shared from another app wait in the inbox until the library has them, also when Busbar is closed in between. */
async function takeIn(request) {
  const now = `${Date.now()}${String(crypto.getRandomValues(new Uint32Array(1))[0]).padStart(10, '0')}`; // names this one share. Nobody else can guess it
  let how = 'yes';
  try {
    const got = await fields(request), box = await caches.open(INBOX), files = got.filter(x => x.file && x.file.size), text = got.filter(x => typeof x.text === 'string' && x.text.trim()).map(x => x.text);
    for (const [i, { file: f }] of files.entries()) await box.put(`./inbox/${now}-${String(i).padStart(3, '0')}`, new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'Shared file') } }));
    if (!files.length && !text.length) how = 'nothing'; // Chrome 153 lost every shared file
    else if (!files.length && /^\s*(\S+\s+){0,12}https?:\/\/\S+\s*$/.test(text[text.length - 1])) how = 'link';
    else if (!files.length) await box.put(`./inbox/${now}-text`, new Response(text[text.length - 1], { headers: { 'content-type': 'text/plain', 'x-kind': 'text' } }));
  } catch (err) { how = 'failed'; }
  return Response.redirect(`./?shared=${how}${how === 'yes' ? `&at=${now}` : ''}`, 303);
}

/** The parts of the shared form: [{name, file}] or [{name, text}]. Samsung Internet cannot take such a form apart itself, so there it is done by hand. */
async function fields(request) {
  const spare = request.clone();
  try { return [...(await request.formData()).entries()].map(([name, v]) => (typeof v === 'string' ? { name, text: v } : { name, file: v })); } catch (e) {
    const edge = /boundary="?([^";]+)"?/i.exec(request.headers.get('content-type') || '');
    if (!edge) throw e;
    return takeApart(new Uint8Array(await spare.arrayBuffer()), edge[1]);
  }
}
function takeApart(all, boundary) {
  const enc = new TextEncoder(), dec = new TextDecoder(), mark = enc.encode(`--${boundary}`), gap = enc.encode('\r\n\r\n'), out = [];
  const find = (what, from) => {
    for (let i = all.indexOf(what[0], from); i >= 0; i = all.indexOf(what[0], i + 1)) { let k = 1; while (k < what.length && all[i + k] === what[k]) k++; if (k === what.length) return i; }
    return -1;
  };
  for (let at = find(mark, 0); at >= 0;) {
    const next = find(mark, at + mark.length), head = find(gap, at);
    if (next < 0 || head < 0 || head > next) break;
    const lines = dec.decode(all.subarray(at + mark.length, head)), name = /[; ]name="([^"]*)"/i.exec(lines), file = /filename="([^"]*)"/i.exec(lines), type = /content-type:\s*([^\r\n]+)/i.exec(lines), body = all.slice(head + 4, next - 2);
    if (name) out.push(file ? { name: name[1], file: new File([body], file[1] || 'Shared file', { type: type ? type[1].trim() : '' }) } : { name: name[1], text: dec.decode(body) });
    at = next;
  }
  return out;
}
