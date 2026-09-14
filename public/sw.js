const CACHE="origin-trophy-icons-v1";
const ICONS=["/icons/icon-192.png","/icons/icon-512.png","/icons/maskable-192.png","/icons/maskable-512.png","/icons/apple-touch-icon.png","/brand/ot-mark.svg"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ICONS))));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("origin-trophy-icons-")&&key!==CACHE).map(key=>caches.delete(key))))));
// Intentionally no navigation, HTML, API, auth, payment or ranking cache.
self.addEventListener("fetch",event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=="GET"||url.origin!==self.location.origin||!ICONS.includes(url.pathname)||url.search)return;
  event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(event.request))??fetch(event.request)));
});
