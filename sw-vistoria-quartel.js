const CACHE_NAME = 'vistoria-quartel-v217';
const PREFIXO = 'vistoria-quartel-';           // só mexe nos caches deste app
const PAGINA = './vistoria-quartel.html';

// Bibliotecas de fora que a página usa (mapa etc.), guardadas junto para funcionar sem internet.
const LIBS = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/pmtiles@4.5.0/dist/pmtiles.js',
  'https://unpkg.com/protomaps-leaflet@5.1.0/dist/protomaps-leaflet.js',
  'https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js'
];
function guardarLibs(){
  return caches.open(CACHE_NAME).then(function(c){
    return Promise.all(LIBS.map(function(u){
      return fetch(u, {mode:'cors'}).then(function(r){ if(r.ok) return c.put(u, r); }).catch(function(){});
    }));
  });
}

// Só troca de versão depois de guardar a página nova; se o sinal cair no meio, a versão antiga continua valendo.
self.addEventListener('install', function(e){
  e.waitUntil(
    fetch(PAGINA, {cache:'no-cache'}).then(function(resp){
      if(!resp || resp.status!==200) throw new Error('página não baixou');
      return caches.open(CACHE_NAME).then(function(c){ return c.put(PAGINA, resp); });
    }).then(guardarLibs).then(function(){ return self.skipWaiting(); })
  );
});

// Traz da versão anterior as bibliotecas e páginas já guardadas, e só então apaga o cache antigo deste app.
function herdar(antigo){
  return Promise.all([caches.open(antigo), caches.open(CACHE_NAME)]).then(function(cs){
    return cs[0].keys().then(function(reqs){
      return Promise.all(reqs.map(function(r){
        var u = new URL(r.url);
        if(u.search || (u.origin!==self.location.origin && u.hostname!=='unpkg.com')) return;
        return cs[1].match(r).then(function(tem){
          if(tem) return;
          return cs[0].match(r).then(function(resp){ if(resp) return cs[1].put(r, resp); });
        });
      }));
    });
  }).then(function(){ return caches.delete(antigo); });
}
self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k.indexOf(PREFIXO)===0 && k!==CACHE_NAME; }).map(herdar));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  if(e.request.method !== 'GET') return;
  if(e.request.url.indexOf('.pmtiles')>-1) return;   // mapa de SC (80 MB) vai direto pro IndexedDB, não pro cache
  e.respondWith(
    caches.open(CACHE_NAME).then(function(cache){
      return cache.match(e.request).then(function(cached){
        var fetchPromise = fetch(e.request, {cache: (new URL(e.request.url).origin===self.location.origin ? "no-cache" : "default")}).then(function(resp){
          if(resp && resp.status===200){ cache.put(e.request, resp.clone()); }
          return resp;
        }).catch(function(){
          if(cached) return cached;
          // sem internet: procura a cópia em qualquer cache (Campo, Quartel e Eventos dividem a mesma pasta)
          return caches.match(e.request, {ignoreSearch: e.request.mode==='navigate'}).then(function(r){ return r || Response.error(); });
        });
        return cached || fetchPromise;
      });
    })
  );
});
