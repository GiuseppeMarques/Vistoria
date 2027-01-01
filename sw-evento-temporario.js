// Guarda a página e o gerador de PDF do Evento Temporário para abrir sem internet. Não toca nos outros apps.
const CACHE = 'evento-temporario-v2', PAGINA = './evento-temporario.html', LIB = './html2pdf-0.10.1.min.js';
self.addEventListener('install', e => e.waitUntil(
  fetch(PAGINA, {cache:'no-cache'}).then(r => { if (!r.ok) throw new Error('não baixou'); return caches.open(CACHE).then(c => c.put(PAGINA, r)); })
    .then(() => caches.open(CACHE)).then(c => c.match(LIB).then(tem => tem || c.add(LIB))).catch(e => caches.open(CACHE).then(c => c.match(PAGINA)).then(p => { if (!p) throw e; }))
    .then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('evento-temporario-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
// Busca a versão nova; sem internet, ou com sinal ruim (4 s), abre a cópia guardada.
self.addEventListener('fetch', e => {
  if (e.request.url === new URL(LIB, self.location).href) {
    e.respondWith(caches.open(CACHE).then(c => c.match(LIB).then(r => r || fetch(LIB).then(n => { if (n.ok) c.put(LIB, n.clone()); return n; }))));
    return;
  }
  if (e.request.mode !== 'navigate') return;
  const rede = fetch(e.request.url, {cache:'no-cache'}).then(r => {
    if (!r.ok) return r;
    const copia = r.clone();
    return caches.open(CACHE).then(c => c.put(PAGINA, copia)).then(() => r, () => r);
  });
  e.waitUntil(rede.catch(() => {}));
  const guardada = () => caches.open(CACHE).then(c => c.match(PAGINA));
  e.respondWith(Promise.race([rede, new Promise((_, no) => setTimeout(() => no(new Error('lento')), 4000))])
    .catch(() => guardada().then(r => r || rede)));
});
