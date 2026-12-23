// Offline support. Change VERSION (and APP_VERSION in index.html) whenever a file of the app changes.
const VERSION = 'leitura-v10';
const COVERS = 'capas-v1';   // kept across versions
const FILES = ['./', 'manifest.webmanifest', 'icons/livro-180.png', 'icons/livro-192.png', 'icons/livro-512.png'];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Manrope:wght@600;700;800&display=swap';

async function cacheFonts(cache){
  try{
    const res = await fetch(FONT_CSS);
    if(!res.ok) return;
    const css = await res.clone().text();
    await cache.put(FONT_CSS, res);
    const latin = css.split('/*').filter(b=>/^ latin(-ext)? \*\//.test(b)).join('');
    const urls = [...new Set([...latin.matchAll(/url\((https:[^)]+)\)/g)].map(m=>m[1]))];
    await Promise.all(urls.map(u=>cache.add(u).catch(()=>{})));
  }catch(e){}   // without the fonts the app still works, in the system font
}
self.addEventListener('install', e=>e.waitUntil((async ()=>{
  const cache = await caches.open(VERSION);
  await cache.addAll(FILES.map(f=>new Request(f, {cache:'reload'})));
  await cacheFonts(cache);
  await self.skipWaiting();
})()));
self.addEventListener('activate', e=>e.waitUntil((async ()=>{
  for(const k of await caches.keys()) if(k.startsWith('leitura-') && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e=>{
  if(e.request.method !== 'GET') return;
  if(e.request.url.startsWith('https://covers.openlibrary.org/')){
    e.respondWith((async ()=>{
      const covers = await caches.open(COVERS);
      const hit = await covers.match(e.request.url);
      if(hit) return hit;
      const res = await fetch(e.request);
      if(res.ok) e.waitUntil(covers.put(e.request.url, res.clone()).catch(()=>{}));
      return res;
    })());
    return;
  }
  e.respondWith((async ()=>{
    const cache = await caches.open(VERSION);
    const hit = await cache.match(e.request.mode === 'navigate' ? './' : e.request, {ignoreVary:true});
    return hit || fetch(e.request);
  })());
});
