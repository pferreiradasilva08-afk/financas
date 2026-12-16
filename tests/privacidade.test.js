/* Testes de privacidade, segurança e acessibilidade do Evolumo.
   Como rodar: npm i playwright axe-core  (uma vez)  e depois  node tests/privacidade.test.js
   O app é servido direto desta pasta num endereço de teste (https://evolumo.test); nada vai para a internet. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), ORIG = 'https://evolumo.test', FAL = 'https://fal.test';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let falhas = 0;
const ok = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? 'PASSOU ' : 'FALHOU ') + nome + (extra ? ' | ' + extra : '')); };
const hoje = () => new Date().toISOString();
const ACEITE = () => JSON.stringify({ id: 'teste', hist: [['termos', '1.1'], ['privacidade', '1.1'], ['idade18', '1.0']].map(([doc, versao]) => ({ doc, versao, acao: 'aceite', em: hoje() })) });

async function abre(b, semente, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const externos = [], fal = [], csp = [];
  await ctx.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.origin === FAL) { fal.push(u.pathname); return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); }
    if (u.origin !== ORIG) { externos.push(u.host); return r.abort(); }
    const p = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: TIPOS[path.extname(p)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', e => erros.push(e.message));
  pg.on('console', m => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text().slice(0, 160)); });
  await pg.addInitScript(s => { if (!sessionStorage.getItem('semeado')) { sessionStorage.setItem('semeado', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); } }, semente);
  await pg.goto(ORIG + '/' + (opts.query || ''));
  await pg.waitForTimeout(opts.espera || 2500);
  return { ctx, pg, externos, fal, csp, erros };
}
const BASE = { fin_ok: '1', fin_bv: '2', fin_perfil: 'geral', fin_v1: JSON.stringify({ tx: [{ id: 'a1', type: 'out', cat: 'Alimentação', amount: 50, date: '2026-12-10' }], acts: [], settings: { nome: 'Teste' } }) };

(async () => {
  const b = await chromium.launch();

  // 1. Aceite dos termos, histórico, novo aceite, política, baixar e excluir
  {
    const { ctx, pg, externos, csp, erros } = await abre(b, Object.assign({}, BASE, { fin_v1: JSON.stringify({ tx: [{ id: 'a1', type: 'out', cat: 'Alimentação', amount: 50, date: '2026-12-10' }], acts: [], settings: { nome: 'Teste', falUrl: FAL, falKey: 'k'.repeat(32) } }) }));
    ok('Tela de aceite aparece no primeiro uso', await pg.evaluate(() => !document.getElementById('acPage').hidden));
    ok('Botão desligado sem marcar nada', await pg.isDisabled('#acOk'));
    await pg.check('#acT');
    ok('Botão continua desligado sem a declaração de 18 anos', await pg.isDisabled('#acOk'));
    await pg.check('#acI'); await pg.click('#acOk'); await pg.waitForTimeout(500);
    const ac = await pg.evaluate(() => JSON.parse(localStorage.getItem('fin_aceite')));
    ok('Aceite gravado com documento, versão, data e hora', ac && ac.hist.length === 3 && ac.hist.every(h => h.versao && /T\d\d:\d\d/.test(h.em) && h.app), ac && ac.hist.map(h => h.doc + ' v' + h.versao).join(', '));
    await pg.evaluate(() => { const o = JSON.parse(localStorage.getItem('fin_aceite')); o.hist.forEach(h => { if (h.doc === 'termos') h.versao = '0.9'; }); localStorage.setItem('fin_aceite', JSON.stringify(o)); });
    await pg.reload(); await pg.waitForTimeout(2000);
    ok('Pede novo aceite quando a versão dos termos muda', await pg.evaluate(() => !document.getElementById('acPage').hidden));
    await pg.check('#acT'); await pg.check('#acI'); await pg.click('#acOk'); await pg.waitForTimeout(300);
    await pg.evaluate(() => document.getElementById('cfgReg').click()); await pg.waitForTimeout(300);
    ok('Meus registros de aceite mostra o histórico', /Termos de uso[\s\S]*Aceito/.test(await pg.evaluate(() => document.getElementById('tuBody').innerText)));
    await pg.evaluate(() => document.getElementById('tuClose').click());
    await pg.evaluate(() => document.getElementById('cfgPriv').click()); await pg.waitForTimeout(300);
    ok('Política de privacidade abre pelas Configurações', /controlador/i.test(await pg.evaluate(() => document.getElementById('tuBody').innerText)));
    await pg.evaluate(() => document.getElementById('tuClose').click());
    let dl = null; pg.on('download', d => dl = d);
    await pg.evaluate(() => { navigator.canShare = () => false; document.getElementById('cfgMeus').click(); }); await pg.waitForTimeout(1200);
    const arq = dl ? JSON.parse(fs.readFileSync(await dl.path(), 'utf8')) : null;
    ok('Backup não leva a chave da LUA', !!arq && !('falKey' in arq.settings) && !/kkkkkkkkkkkkkkkkkkkk/.test(JSON.stringify(arq)));
    ok('Baixar meus dados gera arquivo com lançamentos e aceites', !!arq && arq.tx.length === 1 && arq.settings.consent.hist.length >= 3);
    ok('Aviso de que o backup não leva a chave da LUA', /não leva a chave da LUA/.test(await pg.evaluate(() => (document.getElementById('bMsg') || {}).textContent + ' ' + document.getElementById('cfgPage').textContent)));
    await pg.evaluate(() => document.getElementById('cfgExcluir').click()); await pg.waitForTimeout(300);
    ok('Excluir pede confirmação', await pg.isDisabled('#exVai'));
    await pg.fill('#exConf', 'EXCLUIR'); await pg.click('#exVai'); await pg.waitForTimeout(3500);
    const fim = await pg.evaluate(() => ({ k: Object.keys(localStorage), t: document.getElementById('exBody').innerText, c: JSON.parse(localStorage.getItem('fin_exclusao') || 'null') }));
    ok('Excluir apaga os dados do aparelho', !fim.k.includes('fin_v1') && !fim.k.includes('fin_aceite'), 'sobrou: ' + fim.k.join(','));
    ok('Exclusão mostra comprovante com código e data', /Comprovante EXC-\d{8}-[A-Z0-9]{6}/.test(fim.t) && fim.c && fim.c.codigo, fim.c && fim.c.codigo);
    ok('Nenhum pedido a outros sites ao abrir (fontes no próprio app)', externos.length === 0, [...new Set(externos)].join(','));
    ok('Nenhum bloqueio da política de segurança (CSP)', csp.length === 0, csp[0]);
    ok('Nenhum erro de JavaScript', erros.length === 0, erros[0]);
    await ctx.close();
  }

  // 2. LUA conectada, sem autorização de IA: nenhum pedido ao servidor
  {
    const s = Object.assign({}, BASE, { fin_aceite: ACEITE(), fin_v1: JSON.stringify({ tx: [], acts: [], settings: { falUrl: FAL, falKey: 'k'.repeat(32) } }) });
    const { ctx, pg, fal } = await abre(b, s, { espera: 5000 });
    await pg.evaluate(() => { const m = document.getElementById('iaModal'); if (m) m.hidden = true; });
    await pg.waitForTimeout(1500);
    ok('Sem autorização de IA, nada vai para o servidor da LUA', fal.length === 0, fal.join(','));
    await ctx.close();
  }

  // 3. Convite com servidor sem https é recusado
  {
    const f = Buffer.from('http://fal.test').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const { ctx, pg, fal } = await abre(b, {}, { query: '?convite=abc&f=' + f });
    const t = await pg.evaluate(() => (document.getElementById('lockScr') || {}).innerText || '');
    ok('Convite com servidor sem https é recusado', /Convite inválido/.test(t) && fal.length === 0, t.slice(0, 60).replace(/\n/g, ' '));
    await ctx.close();
  }
  {
    const f = Buffer.from(FAL).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const { ctx, pg } = await abre(b, {}, { query: '?ativar=1&f=' + f });
    const t = await pg.evaluate(() => (document.getElementById('lockScr') || {}).innerText || '');
    ok('Ativação mostra qual servidor vai receber o e-mail', /Servidor que vai receber o e-mail: fal\.test/.test(t));
    await ctx.close();
  }

  // 4. Acessibilidade (axe-core, WCAG 2.2 AA) na tela inicial
  let axePath = null; try { axePath = require.resolve('axe-core/axe.min.js'); } catch (e) { }
  if (axePath) {
    const s = Object.assign({}, BASE, { fin_aceite: ACEITE() });
    const { ctx, pg } = await abre(b, s);
    await pg.addScriptTag({ content: fs.readFileSync(axePath, 'utf8') });
    const v = await pg.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map(x => x.id + ' (' + x.nodes.length + ')'));
    ok('Acessibilidade sem falhas WCAG na tela inicial', v.length === 0, v.join('; '));
    await ctx.close();
  } else console.log('PULADO acessibilidade (instale axe-core)');

  await b.close();
  console.log(falhas ? `\n${falhas} teste(s) falharam.` : '\nTodos os testes passaram.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error('ERRO', e); process.exit(1); });
