/* Sinapse: guarda a página no aparelho para abrir sem internet.
   Ao mudar a página, troque o número da versão: o aparelho baixa tudo de novo. */
const VERSAO = 'sinapse-11';
const BASE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const FONTES = ['fonts.googleapis.com', 'fonts.gstatic.com'];
/* As letras ficam em uma caixa separada, que não é apagada quando a versão muda. */
const CAIXA_FONTES = 'sinapse-fontes';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(nomes => Promise.all(nomes.filter(n => n !== VERSAO && n !== CAIXA_FONTES).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function guardar(req, resp, caixa) {
  if (resp && (resp.ok || resp.type === 'opaque')) {
    const c = await caches.open(caixa || VERSAO);
    await c.put(req, resp.clone());
  }
  return resp;
}

/* Página: tenta a internet primeiro (pega a versão nova); sem internet, usa a guardada. */
async function redePrimeiro(req) {
  try { return await guardar(req, await fetch(req)); }
  catch (err) {
    const c = await caches.open(VERSAO);
    return (await c.match(req, {ignoreSearch: true})) || (await c.match('index.html')) || Response.error();
  }
}

/* Fontes e ícones: usa o guardado e só busca se ainda não tiver. */
async function guardadoPrimeiro(req, caixa) {
  const c = await caches.open(caixa || VERSAO);
  const tem = await c.match(req);
  if (tem) return tem;
  try { return await guardar(req, await fetch(req), caixa); } catch (err) { return Response.error(); }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (FONTES.includes(url.hostname)) { e.respondWith(guardadoPrimeiro(req, CAIXA_FONTES)); return; }
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate' || /\.(html|js|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/')) e.respondWith(redePrimeiro(req));
  else e.respondWith(guardadoPrimeiro(req));
});
