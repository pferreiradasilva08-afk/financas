/* Evolumo: service worker.
   1) Abre sem internet: guarda o app no aparelho. Sempre tenta a versão nova primeiro (rede), e só usa a cópia guardada se estiver sem internet ou a rede demorar.
   2) Lembretes: recebe as notificações (do servidor do Evolumo ou do FAL). Lembrete sem texto vira "Faltam N hábitos hoje", lendo o resumo que o próprio app deixou no aparelho. */
const CACHE = "evolumo-app-v2";
const BASE = ["./", "index.html", "manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];
const RESUMO = "__resumo-lembrete";

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE.map(u => new Request(u, { cache: "reload" })))).catch(() => {}));
});
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("evolumo-app-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const mesmoSite = u => u.origin === self.location.origin;
async function redePrimeiro(req, chave, espera) {
  const c = await caches.open(CACHE);
  try {
    const r = await Promise.race([
      fetch(req, { cache: "no-store" }),
      new Promise((_, n) => setTimeout(() => n(new Error("lento")), espera))
    ]);
    if (r && r.ok) c.put(chave, r.clone());
    return r;
  } catch (x) {
    const g = await c.match(chave);
    if (g) return g;
    throw x;
  }
}
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (!mesmoSite(u)) return; // servidor, pagamentos, fontes: sempre direto na rede
  if (req.mode === "navigate" || u.pathname.endsWith("/index.html") || u.pathname === new URL("./", self.registration.scope).pathname) {
    // página do app: rede primeiro (até 4 s); sem internet, a cópia guardada
    e.respondWith(redePrimeiro(req, "index.html", 4000));
    return;
  }
  const nome = u.pathname.split("/").pop();
  if (BASE.includes(nome)) {
    // ícones e manifesto: cópia guardada na hora, atualiza por trás
    e.respondWith(caches.open(CACHE).then(async c => {
      const g = await c.match(nome);
      const rede = fetch(req).then(r => { if (r.ok) c.put(nome, r.clone()); return r; }).catch(() => g);
      return g || rede;
    }));
  }
});

async function textoLembrete() {
  try {
    const c = await caches.open(CACHE), r = await c.match(RESUMO);
    if (!r) return null;
    const d = await r.json(), t = new Date(), hoje = new Date(t - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (d.dia !== hoje) return { body: "Hora de cuidar dos seus hábitos de hoje. Bora evoluir?" };
    if (!d.faltam) return { title: "Dia completo! 🎉", body: "Você fechou todos os hábitos de hoje. Amanhã tem mais." };
    const nomes = (d.nomes || []).slice(0, 3).join(", ");
    return { body: `Faltam ${d.faltam} ${d.faltam === 1 ? "hábito" : "hábitos"} hoje${nomes ? ": " + nomes : ""}.${d.seq ? " Não perca sua sequência de " + d.seq + " dias!" : ""}` };
  } catch (x) { return null; }
}
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    if (!d.body) { const t = await textoLembrete(); d = { ...d, ...(t || { body: "Hora de cuidar dos seus hábitos de hoje. Bora evoluir?" }), tag: "lembrete" }; }
    await self.registration.showNotification(d.title || "Evolumo", { body: d.body || "", tag: d.tag || "evolumo", icon: "apple-touch-icon.png", badge: "icon-192.png", data: { url: d.url || "./" } });
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(L => {
    for (const c of L) if (c.url.startsWith(self.registration.scope) && "focus" in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
