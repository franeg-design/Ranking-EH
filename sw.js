/* sw.js — Ranking Euskal Herria: copia para abrir la app sin cobertura (repaso, DIARIO §56).
   Siempre pregunta primero a GitHub (red primero): con internet se ve lo último, como sin este archivo.
   Cada archivo de la app que llega bien se guarda en el móvil; si no hay red (o tarda más de 10 s y hay
   copia), se sirve la copia con la cabecera X-Reh-Guardado (cuándo se guardó), y la app avisa «Sin conexión».
   Solo archivos de la propia web (no fuentes de Google ni Cloudflare). */
const CACHE = "reh-copia-v1";
const ESPERA = 10000;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
function clave(req) {
  const u = new URL(req.url);
  let p = u.pathname;
  if (p.endsWith("/")) p += "index.html";
  return u.origin + p;
}
async function guarda(k, res) {
  try {
    const h = new Headers(res.headers);
    h.set("X-Reh-Guardado", String(Date.now()));
    const cuerpo = await res.blob();
    const c = await caches.open(CACHE);
    await c.put(k, new Response(cuerpo, { status: res.status, statusText: res.statusText, headers: h }));
  } catch (e) {}
}
async function copia(k) {
  try { const c = await caches.open(CACHE); return await c.match(k); } catch (e) { return undefined; }
}
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;
  const k = clave(req);
  e.respondWith((async () => {
    const red = fetch(req).then(res => {
      if (res && res.ok && res.type === "basic") e.waitUntil(guarda(k, res.clone()));
      return res;
    });
    let t;
    const lento = new Promise(r => { t = setTimeout(r, ESPERA, "lento"); });
    try {
      const gana = await Promise.race([red, lento]);
      if (gana !== "lento") { clearTimeout(t); return gana; }
      const c = await copia(k);
      return c || await red;
    } catch (err) {
      clearTimeout(t);
      const c = await copia(k);
      if (c) return c;
      throw err;
    }
  })());
});
