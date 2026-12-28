/* sw.js — Ranking Euskal Herria: copia para abrir la app sin cobertura o con poca (DIARIO §56 y §165).
   Siempre pregunta primero a GitHub (red primero): con internet se ve lo último, como sin este archivo.
   Cada archivo de la app que llega bien se guarda en el móvil. Se sirve la copia, con la cabecera X-Reh-Guardado
   (cuándo se guardó) y X-Reh-Motivo, si no hay red («sin»), si tarda más de 2,5 s («lento») o si GitHub da error.
   Con «lento» la descarga sigue por detrás y la copia queda al día para la próxima vez.
   Las letras de Google se sirven de la copia y se renuevan por detrás: hasta que llegaban no se pintaba nada.
   Nada más de fuera (Cloudflare, no). */
const CACHE = "reh-copia-v1";
const LETRAS = "reh-letras-v1";
const ESPERA = 2500;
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
async function copia(k, motivo) {
  try {
    const c = await caches.open(CACHE), r = await c.match(k);
    if (!r) return undefined;
    const h = new Headers(r.headers);
    h.set("X-Reh-Motivo", motivo);
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
  } catch (e) { return undefined; }
}
/* Letras: la copia al momento, si la hay, y se renueva por detrás. */
async function letras(e) {
  const url = e.request.url;
  const red = fetch(url, { mode: "cors", credentials: "omit" }).then(async res => {
    if (res && res.ok) { try { const c = await caches.open(LETRAS); await c.put(url, res.clone()); } catch (x) {} }
    return res;
  });
  let c;
  try { c = await (await caches.open(LETRAS)).match(url); } catch (x) {}
  if (c) { e.waitUntil(red.catch(() => {})); return c; }
  return red.catch(() => fetch(e.request));
}
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") { e.respondWith(letras(e)); return; }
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
      if (gana !== "lento") {
        clearTimeout(t);
        return gana.ok ? gana : (await copia(k, "sin") || gana);
      }
      const c = await copia(k, "lento");
      if (c) { e.waitUntil(red.catch(() => {})); return c; }
      return await red;
    } catch (err) {
      clearTimeout(t);
      const c = await copia(k, "sin");
      if (c) return c;
      throw err;
    }
  })());
});
