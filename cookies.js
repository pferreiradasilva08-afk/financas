/* Evolumo: aviso de cookies e anúncios (plano Free).
   Fica parado até o app chamar EvolumoCookies.pedir(). Nada aparece sozinho e nenhum anúncio é carregado aqui.
     EvolumoCookies.pedir()    mostra o aviso se ainda não houver resposta; devolve uma Promise com "aceito" ou "recusado"
     EvolumoCookies.escolha()  "aceito", "recusado" ou null (sem resposta, ou resposta vencida)
     EvolumoCookies.abrir()    abre a tela "Escolher"; também abre em qualquer elemento com data-cookies
     evento "evolumo:cookies"  no document, a cada resposta: e.detail = { aceito: true | false } */
(function () {
  "use strict";
  var CHAVE = "fin_cookies", VERSAO = 1, VALIDADE = 365 * 864e5, POLITICA = "privacidade.html";
  var caixa = null, espera = [], foco = null;

  function escolha() {
    try {
      var d = JSON.parse(localStorage.getItem(CHAVE) || "null");
      if (!d || d.v !== VERSAO || typeof d.anuncios !== "boolean" || !(Date.now() - d.em < VALIDADE)) return null;
      return d.anuncios ? "aceito" : "recusado";
    } catch (e) { return null; }
  }
  function responde(aceito) {
    try { localStorage.setItem(CHAVE, JSON.stringify({ v: VERSAO, anuncios: aceito, em: Date.now() })); } catch (e) { }
    fecha();
    var r = aceito ? "aceito" : "recusado", fila = espera; espera = [];
    fila.forEach(function (ok) { ok(r); });
    document.dispatchEvent(new CustomEvent("evolumo:cookies", { detail: { aceito: aceito } }));
  }

  var CSS = "#evCk{position:fixed;z-index:95;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));max-width:520px;margin:0 auto;max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;padding:18px;border-radius:22px;background:var(--card,#fff);color:var(--ink,#14232b);border:1px solid var(--line,#e4e9ed);box-shadow:0 18px 50px -12px rgba(15,23,42,.45);font:15px/1.5 Inter,system-ui,-apple-system,'Segoe UI',sans-serif}"
    + "#evCk *{box-sizing:border-box}#evCk h2{margin:0 0 6px;font-size:18px;line-height:1.25;outline:none}#evCk p{margin:0 0 14px;font-size:15px;color:inherit}"
    + "#evCk .ckB{display:grid;grid-template-columns:1fr 1fr;gap:10px}#evCk .ckB button,#evCk .ckS{min-height:48px;width:100%;margin:0;padding:0 14px;border:0;border-radius:14px;background:#e0206b;color:#fff;font:inherit;font-weight:700;cursor:pointer}"
    + "#evCk .ckL{display:flex;flex-wrap:wrap;justify-content:center;gap:0 22px;margin-top:8px}#evCk .ckL a,#evCk .ckL button{display:inline-flex;align-items:center;min-height:44px;padding:0;border:0;background:none;color:inherit;font:inherit;font-size:14px;text-decoration:underline;cursor:pointer}"
    + "#evCk .ckI{display:flex;gap:14px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line,#e4e9ed)}#evCk .ckI>span{flex:1}#evCk .ckI b{display:block}#evCk .ckI small{display:block;font-size:13.5px;line-height:1.45;color:var(--mute,#5f7079)}#evCk .ckF{flex:none!important;font-size:13.5px;font-weight:700;color:var(--mute,#5f7079);padding-top:2px}"
    + "#evCk input{appearance:none;-webkit-appearance:none;flex:none;position:relative;width:50px;height:30px;min-height:0;margin:0;padding:0;border:0;border-radius:999px;background:#7b8b96;cursor:pointer}#evCk input::after{content:'';position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .18s}#evCk input:checked{background:#0b7d55}#evCk input:checked::after{transform:translateX(20px)}"
    + "#evCk :focus-visible{outline:3px solid #ff2e7e;outline-offset:2px}#evCk .ckS{margin-top:6px}@media (prefers-reduced-motion:reduce){#evCk input::after{transition:none}}";

  function monta(html) {
    if (!caixa) {
      foco = document.activeElement;
      var st = document.createElement("style"); st.id = "evCkCss"; st.textContent = CSS; document.head.appendChild(st);
      caixa = document.createElement("section");
      caixa.id = "evCk"; caixa.setAttribute("role", "dialog"); caixa.setAttribute("aria-labelledby", "evCkT");
      caixa.addEventListener("click", clique);
      document.body.appendChild(caixa);
    }
    caixa.innerHTML = html;
  }
  function fecha() {
    if (!caixa) return;
    caixa.remove(); caixa = null;
    var st = document.getElementById("evCkCss"); if (st) st.remove();
    try { if (foco && foco.isConnected) foco.focus({ preventScroll: true }); } catch (e) { }
  }
  function links(extra) {
    return '<div class="ckL">' + extra + '<a href="' + POLITICA + '#cookies">Política de cookies</a><a href="' + POLITICA + '#direitos">Seus direitos</a></div>';
  }
  function aviso() {
    monta('<h2 id="evCkT">Você escolhe os anúncios</h2>'
      + "<p>Os anúncios mantêm o plano Free gratuito. A empresa de anúncios pode usar cookies para mostrar anúncios do seu interesse? Se você recusar, os anúncios continuam sem personalização, com cookies só para contar exibições e evitar fraude. <b>O que você registra no app nunca vai para os anúncios.</b></p>"
      + '<div class="ckB"><button type="button" data-ck="nao">Recusar</button><button type="button" data-ck="sim">Aceitar</button></div>'
      + links('<button type="button" data-ck="mais">Escolher</button>'));
  }
  function detalhes() {
    var ligado = escolha() === "aceito";
    monta('<h2 id="evCkT" tabindex="-1">Cookies e anúncios</h2>'
      + '<div class="ckI"><span><b>Necessários</b><small>Guardam seus registros e sua conta neste aparelho e protegem o acesso ao servidor. Sem eles o app não funciona.</small></span><span class="ckF">Sempre ligados</span></div>'
      + '<label class="ckI"><span><b>Anúncios personalizados</b><small>A empresa de anúncios usa cookies para mostrar anúncios do seu interesse. Desligado, os anúncios continuam sem personalização e usam cookies só para não repetir demais, contar exibições e evitar fraude.</small></span><input type="checkbox" role="switch" id="evCkA"' + (ligado ? " checked" : "") + "></label>"
      + '<button type="button" class="ckS" data-ck="salva">Salvar escolha</button>' + links(""));
    try { document.getElementById("evCkT").focus({ preventScroll: true }); } catch (e) { }
  }
  function clique(e) {
    var b = e.target.closest("[data-ck]"); if (!b) return;
    e.stopPropagation();
    var k = b.getAttribute("data-ck");
    if (k === "sim") responde(true);
    else if (k === "nao") responde(false);
    else if (k === "mais") detalhes();
    else responde(document.getElementById("evCkA").checked);
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-cookies]")) { e.preventDefault(); detalhes(); }
  });

  window.EvolumoCookies = {
    escolha: escolha,
    abrir: detalhes,
    pedir: function () {
      var r = escolha();
      if (r) return Promise.resolve(r);
      return new Promise(function (ok) { espera.push(ok); if (!caixa) aviso(); });
    }
  };
})();
