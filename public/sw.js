// v5: the painted ring replaced the orbit mark (v4: the tab got its own drawing;
// v3: the orbit mark replaced the OT monogram). A new cache name is what makes
// returning visitors fetch the new icons; the old cache is deleted on activate,
// and the new worker takes over at once so the new mark shows on the next load.
const CACHE="origin-trophy-icons-v5";
const ICONS=["/icons/icon-192.png","/icons/icon-512.png","/icons/maskable-192.png","/icons/maskable-512.png","/icons/apple-touch-icon.png","/brand/ot-mark.svg","/brand/ot-mark.webp","/brand/ot-mark-small.webp","/brand/ot-favicon.svg","/favicon.ico"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ICONS)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("origin-trophy-icons-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
// Intentionally no navigation, HTML, API, auth, payment or ranking cache.
self.addEventListener("fetch",event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=="GET"||url.origin!==self.location.origin||!ICONS.includes(url.pathname)||url.search)return;
  event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(event.request))??fetch(event.request)));
});
