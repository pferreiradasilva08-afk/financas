/* Evolumo: service worker.
   1) Abre sem internet: guarda o app no aparelho. Sempre tenta a versão nova primeiro (rede), e só usa a cópia guardada se estiver sem internet ou a rede demorar.
   2) Lembretes: recebe as notificações (do servidor do Evolumo ou do FAL). Lembrete sem texto vira "Faltam N hábitos hoje", lendo o resumo que o próprio app deixou no aparelho. */
const CACHE = "evolumo-app-v5";
const BASE = ["./", "index.html", "manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];
const AVISOS = "evolumo-avisos", RESUMO = "__resumo-lembrete", COMBINADO = "__combinado";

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
    const c = await caches.open(AVISOS), r = await c.match(RESUMO);
    if (!r) return null;
    const d = await r.json(), t = new Date(), hoje = new Date(t - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (d.dia !== hoje) return { body: "Hora de cuidar dos seus hábitos de hoje. Bora evoluir?" };
    if (!d.faltam) return { title: "Dia completo! 🎉", body: "Você fechou todos os hábitos de hoje. Amanhã tem mais." };
    if (d.parado) return { body: d.parado, url: "./?avisos=1" };
    const nomes = (d.nomes || []).slice(0, 3).join(", ");
    return { body: `Faltam ${d.faltam} ${d.faltam === 1 ? "hábito" : "hábitos"} hoje${nomes ? ": " + nomes : ""}.${d.seq ? " Não perca sua sequência de " + d.seq + " dias!" : ""}` };
  } catch (x) { return null; }
}
/* Combinado com a LUA: escolhe o texto com o que ficou guardado no aparelho (o servidor só manda o toque) */
const TOM = {
  leve: { a: n => `Tá na hora de ${n}. Começar já conta.`, b: n => `${n} ainda tá te esperando. Topa a versão curta?`, c: n => `Última chamada de hoje: ${n}. Cinco minutos já valem.` },
  firme: { a: (n, h) => `Você combinou ${n} às ${h}. Bora?`, b: (n, h) => `Passou das ${h} e falta ${n}. Começa agora, nem que seja por 10 minutos.`, c: n => `Última chamada: ${n}. Ainda dá pra cumprir o combinado.` },
  duro: { a: n => `${n}. Agora. Foi você que marcou.`, b: n => `E aí, ${n} saiu? Levanta e faz.`, c: n => `Última chamada: ${n}. Hoje sem desculpa.` }
};
const minu = t => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; };
async function textoCombinado() {
  try {
    const r = await (await caches.open(AVISOS)).match(COMBINADO); if (!r) return null;
    const d = await r.json(); if (!d.on) return null;
    const t = new Date(), hoje = new Date(t - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10), ag = t.getHours() * 60 + t.getMinutes();
    if (d.lemb && ag >= minu(d.lemb) && ag <= minu(d.lemb) + 21 && !(d.dias[hoje] || []).some(x => !x.ok && ag >= minu(x.h) && ag < minu(x.h) + 21)) return null; // é a hora do lembrete do dia
    const L = (d.dias[hoje] || []).filter(x => !x.ok && ag >= minu(x.h) - 5); if (!L.length) return null;
    const T = TOM[d.tom] || TOM.firme, x = L.sort((a, b) => minu(b.h) - minu(a.h))[0], atr = ag - minu(x.h);
    const f = ag >= 21 * 60 + 25 && atr >= 30 ? "c" : atr < 45 ? "a" : "b", n = f === "a" || L.length === 1 ? x.n : L.map(y => y.n).slice(0, 3).join(", ").replace(/, ([^,]*)$/, " e $1");
    return { title: "Combinado com a LUA", body: T[f](n, x.h), tag: "combinado", url: "./?avisos=1", acoes: L.length === 1 || f === "a" ? [{ action: "fiz:" + x.id, title: "Já fiz" }] : [] };
  } catch (x) { return null; }
}
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    if (!d.body) { const cb = await textoCombinado(), t = cb || await textoLembrete(); d = { ...d, tag: "lembrete", ...(t || { body: "Hora de cuidar dos seus hábitos de hoje. Bora evoluir?" }) }; }
    await self.registration.showNotification(d.title || "Evolumo", { body: d.body || "", tag: d.tag || "evolumo", icon: "apple-touch-icon.png", badge: "icon-192.png", actions: d.acoes || [], data: { url: d.url || "./" } });
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const fiz = (e.action || "").startsWith("fiz:") ? e.action.slice(4) : "";
  const url = new URL(fiz ? "./?fiz=" + encodeURIComponent(fiz) : (e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(L => {
    for (const c of L) if (c.url.startsWith(self.registration.scope) && "focus" in c) return (fiz || url.includes("avisos=")) && c.navigate ? c.navigate(url).then(j => (j || c).focus()) : c.focus();
    return self.clients.openWindow(url);
  }));
});
