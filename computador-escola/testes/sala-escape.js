// Teste do Escape Room do Prof. Lúmen na Praça Escola, com o programa de verdade (Electron): 1 computador da instrutora
// (servidor) e 1 de aluno (Ana). Confere que:
//  • o prédio do Escape Room (🔐) aparece na Praça e a Estação continua lá (ficou menor);
//  • a Ana clica no prédio, o boneco vai até a porta e ela abre o jogo na janela;
//  • no modo Detetive, a dica custa 30 segundos do relógio;
//  • dá para jogar do início ao fim, de verdade, pela tela: cadeado 5816, mistura verde/roxo/laranja, cartão,
//    senha PIXEL, relógio 3:45, cristal no painel e porta da cúpula;
//  • a tela de vitória aparece e a janela da Praça mostra o resultado (aviso do jogo para a janela);
//  • sem erros nas telas.
//
//   npm run teste:escape
// Precisa da porta 47128 livre (ou outra: PORTA=47199 npm run teste:escape).
const { _electron: electron } = require('playwright-core');
const fs = require('fs'); const os = require('os'); const path = require('path');
const CODIGO = '580320', PORTA = Number(process.env.PORTA || 47128), URL = `http://127.0.0.1:${PORTA}`;
const EXE = require('electron');
const APP = path.join(__dirname, '..');
const RAIZ = fs.mkdtempSync(path.join(os.tmpdir(), 'computador-escola-teste-escape-'));
const TELAS = path.join(RAIZ, 'telas');
const foto = (nome) => path.join(TELAS, nome);
const ANA = { nome: 'Ana Souza', turma: 'Manhã', senha: 'senha01' };
let falhas = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) { falhas++; process.exitCode = 1; } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const erros = [];
fs.mkdirSync(TELAS, { recursive: true });
const pastaPc = (nome) => { const d = path.join(RAIZ, nome); fs.mkdirSync(path.join(d, 'dados'), { recursive: true }); return d; };
const DI = pastaPc('instrutor');
fs.writeFileSync(path.join(DI, 'dados', 'sala.json'), JSON.stringify({ modo: 'servidor', codigo: CODIGO, porta: PORTA }));
const abrir = async (D, rotulo) => {
  const app = await electron.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', `--user-data-dir=${path.join(D, 'perfil')}`, APP, '--janela'], env: { ...process.env, PORTABLE_EXECUTABLE_DIR: D, CE_SEM_IA: '1' }, timeout: 120000 });
  const p = await app.firstWindow(); await p.setViewportSize({ width: 1366, height: 768 });
  p.on('pageerror', (e) => erros.push(`${rotulo}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') erros.push(`${rotulo} (console): ${m.text().slice(0, 200)}`); });
  return { app, p };
};
function portaLivre(porta) {
  return new Promise((resolver) => { const s = require('net').createServer(); s.once('error', () => resolver(false)); s.listen(porta, '0.0.0.0', () => s.close(() => resolver(true))); });
}
const J = (app, s) => `.janela[data-app="${app}"] ${s}`;
const Z = (s) => J('praca', s);
const ate = async (f, ms = 8000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await f().catch(() => false)) return true; await espera(250); } return false; };

(async () => {
  if (!(await portaLivre(PORTA))) { console.error(`A porta ${PORTA} já está em uso (use PORTA=47199 npm run teste:escape).`); fs.rmSync(RAIZ, { recursive: true, force: true }); process.exit(1); }
  const I = await abrir(DI, 'instrutora'); const A = I.p;
  const c = A.locator('.login-caixa input'); await c.nth(0).fill('Professora Rita'); await c.nth(1).fill('1234'); await c.nth(2).fill('1234');
  await A.click('text=Cadastrar e entrar'); await A.waitForSelector('#professor .prof-cartao');
  const P = (s) => J('instrutor', s);
  await A.evaluate(() => { CE.janelas.fecharTodas(); CE.janelas.abrir('instrutor'); }); await A.waitForTimeout(800);
  await A.click(P('[data-aba="alunos"]')); await A.waitForSelector(P('.painel-form'));
  const campos = A.locator(P('.painel-form input.campo'));
  await campos.nth(0).fill(ANA.nome); await campos.nth(1).fill(ANA.turma); await campos.nth(2).fill(ANA.senha);
  await A.click(P('.painel-form .botao:has-text("Cadastrar")'));
  await A.waitForFunction((nome) => [...document.querySelectorAll('.janela[data-app="instrutor"] .painel-tabela td')].some((td) => td.textContent === nome), ANA.nome, { timeout: 15000 });
  await A.evaluate(() => CE.janelas.fecharTodas());
  const D1 = pastaPc('aluno-1');
  fs.writeFileSync(path.join(D1, 'dados', 'sala.json'), JSON.stringify({ modo: 'aluno', servidor: URL, codigo: CODIGO }));
  const PC = await abrir(D1, 'PC da Ana'); const p = PC.p;
  await p.waitForSelector('.login-usuario', { timeout: 60000 });
  await p.click(`.login-usuario:has(.login-nome:text-is("${ANA.nome}"))`);
  await p.fill('.login-caixa input', ANA.senha); await p.keyboard.press('Enter');
  await p.waitForSelector('#professor .prof-cartao', { timeout: 60000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { if (CE.professor.pararLicao) CE.professor.pararLicao(); CE.janelas.fecharTodas(); });

  // ================= O prédio na Praça =================
  await p.evaluate(() => CE.janelas.abrir('praca'));
  await p.waitForSelector(Z('.pr-mapa'), { timeout: 20000 });
  await p.click(Z('.pr-maquete-pular'), { timeout: 8000 }).catch(() => {});
  ok(await ate(async () => (await p.$$(Z('[data-lugar="escape"]'))).length > 0, 15000), 'o prédio do Escape Room (🔐) aparece na Praça');
  ok((await p.$$(Z('[data-lugar="estacao"]'))).length > 0, 'a Estação continua na Praça (ficou menor, ao lado do Escape Room)');
  const mapa = await p.evaluate(() => { const M = CE.pracaMapa; const e = M.porLugar.escape, s = M.porLugar.estacao; const choca = e.r[0] < s.r[0] + s.r[2] && s.r[0] < e.r[0] + e.r[2]; return { choca, tudo: M.tudoAlcancavel(new Set()), porta: M.caminho([18, 16], e.entradas) !== null }; });
  ok(!mapa.choca && mapa.tudo && mapa.porta, 'o Escape Room e a Estação não se sobrepõem e todos os lugares continuam alcançáveis');
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('.janela[data-app="praca"] .pr-dlg-fechar').forEach((b) => b.click()));
  await p.click(Z('[data-acao="cidade-inteira"]')); await p.waitForTimeout(1200);
  const caixas = await p.$$eval(Z('.pr-iso[data-lugar="escape"]'), (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.62, a: r.width * r.height }; })
    .filter((x) => x.a > 0).sort((a, b) => b.a - a.a)).catch(() => []);
  let pelaPraca = false;
  for (const cx of caixas.slice(0, 4)) {
    await p.mouse.click(cx.x, cx.y);
    pelaPraca = await p.waitForSelector(Z('[data-opcao="entrar-escape"]'), { timeout: 20000 }).then(() => true, () => false);
    if (pelaPraca) break;
  }
  ok(pelaPraca, 'a Ana clica no prédio: o boneco vai até a porta e aparece "Entrar no laboratório"');
  await p.screenshot({ path: foto('escape-01-porta.png') });
  if (pelaPraca) await p.click(Z('[data-opcao="entrar-escape"]')); else await p.evaluate(() => CE.janelas.abrir('escape'));

  // ================= O jogo, do início ao fim =================
  await p.waitForSelector(J('escape', 'iframe[data-escape="quadro"]'), { timeout: 15000 });
  let F = null;
  ok(await ate(async () => { F = p.frames().find((f) => /escape-room\/index\.html/.test(f.url())); return !!F && await F.evaluate(() => !!window.LumenEscape); }, 15000), 'a janela abre o jogo (gancho LumenEscape presente)');
  await F.waitForSelector('#bStart', { timeout: 10000 });
  await F.click('.diff[data-min="18"]'); await F.click('#bStart');
  ok(await ate(async () => F.evaluate(() => !!(LumenEscape.estado && LumenEscape.estado.rodando)), 8000), 'modo Detetive (18 min): a partida começa');
  const S = (f) => F.evaluate(f);
  const tempo0 = await S(() => LumenEscape.estado.tempo);
  let fechar;
  // Vai até uma parede da sala em que o objeto existe e clica nele (de verdade).
  const ir = async (sala, id) => {
    await fechar();
    for (let w = 0; w < 4; w++) {
      await F.evaluate(([s, ww]) => { LumenEscape.estado.room = s; LumenEscape.estado.wall = ww; LumenEscape.render(); }, [sala, w]);
      if (await F.$(`.hot[data-id="${id}"]`)) { await F.click(`.hot[data-id="${id}"]`); return true; }
    }
    return false;
  };
  fechar = async () => { await espera(450); await F.evaluate(() => document.querySelector('#modal.open .close') && document.querySelector('#modal.open .close').click()); const it = await F.$('#itOk'); if (it && await it.isVisible()) await it.click(); };
  // Dica: custa 30 s no Detetive
  await F.click('#bHint'); await F.waitForSelector('#maisDica'); await F.click('#maisDica');
  const tempo1 = await S(() => LumenEscape.estado.tempo);
  ok(tempo0 - tempo1 >= 30 && tempo0 - tempo1 <= 40, `uma dica custa 30 segundos (relógio ${tempo0} → ${tempo1})`);
  await fechar();
  // 1) Biblioteca: carta, globo, gaveta com a chave, estante com a lanterna UV, cadeado 5816
  ok(await ir('bib', 'mesa'), 'Biblioteca: a escrivaninha tem a carta do professor'); await fechar();
  await ir('bib', 'globo'); await fechar();
  await ir('bib', 'mesa'); await F.click('#abrirGav'); await fechar();
  ok(await S(() => LumenEscape.estado.inv.includes('lanterna')), 'a chave abre a gaveta e dá a lanterna UV'); await fechar();
  await ir('bib', 'estante'); await fechar();
  await ir('bib', 'retrato'); await fechar();
  await ir('bib', 'cadeado');
  for (const [i, n] of [5, 8, 1, 6].entries()) for (let k = 0; k < n; k++) await F.click(`[data-i="${i}"][data-d="1"]`);
  await F.click('#plOk'); await fechar();
  ok(await S(() => LumenEscape.estado.f.porta1 && LumenEscape.estado.unlocked.lab), 'cadeado 5816: a porta do Laboratório abre');
  // 2) Laboratório: quadro, bancada (verde, roxo, laranja), cartão, leitor
  await ir('lab', 'quadro'); await fechar();
  await ir('lab', 'bancada');
  for (const par of [['amarelo', 'azul'], ['azul', 'vermelho'], ['amarelo', 'vermelho']]) {
    for (const cor of par) await F.click(`[data-c="${cor}"]`);
    await F.click('#desp');
  }
  ok(await S(() => LumenEscape.estado.analisador === 3), 'bancada: verde, roxo e laranja, nessa ordem, completam o analisador');
  await F.click('#pegCart'); await fechar();
  await ir('lab', 'leitor'); await fechar();
  ok(await S(() => LumenEscape.estado.f.porta2 && LumenEscape.estado.unlocked.inf), 'o cartão abre a Sala de Informática');
  // 3) Informática: senha PIXEL e o diário
  await ir('inf', 'pc'); await F.fill('#pw', 'pixel'); await F.click('#ent'); await fechar();
  ok(await S(() => LumenEscape.estado.f.login && LumenEscape.estado.unlocked.obs), 'senha PIXEL: o computador abre e destrava o Observatório');
  // 4) Observatório: relógio 3:45 (hora e minutos do relógio de ponteiros), cristal, painel, cúpula
  await ir('obs', 'relogio');
  await F.evaluate(() => { LumenEscape.estado.hora = 12; LumenEscape.estado.minuto = 0; });
  for (let k = 0; k < 3; k++) await F.click('#hMais');
  for (let k = 0; k < 9; k++) await F.click('#mMais');
  await F.click('#conf'); await fechar();
  ok(await S(() => LumenEscape.estado.f.relogio), 'relógio em 3:45: a portinha abre');
  await ir('obs', 'relogio'); await fechar();
  ok(await S(() => LumenEscape.estado.inv.includes('cristal')), 'o cristal de energia vai para a mochila'); await fechar();
  await ir('obs', 'painel'); await fechar();
  ok(await S(() => LumenEscape.estado.f.fim), 'o cristal no painel religa a energia');
  await p.screenshot({ path: foto('escape-02-jogo.png') });
  await ir('obs', 'cupula');
  ok(await ate(async () => F.evaluate(() => !document.querySelector('#endscreen').classList.contains('hidden') && /escaparam/.test(document.querySelector('#endscreen').textContent)), 8000), 'a porta da cúpula abre: "Vocês escaparam!"');
  ok(await ate(async () => /Escaparam em/.test(await p.textContent(J('escape', '[data-escape="resultado"]'))), 5000), 'a janela da Praça mostra o resultado da partida');
  ok(await ate(async () => /Banco dos Jogos/.test(await p.textContent(J('escape', '[data-escape="resultado"]'))), 8000), 'a janela avisa o dinheiro ganho no Banco dos Jogos');
  const banco = await p.evaluate(() => CE.api.chamar('placar:banco', {}));
  ok(banco && banco.saldo >= 100 && banco.saldo <= 1000, `o dinheiro do tempo que sobrou está na conta do aluno (R$ ${((banco && banco.saldo) / 100).toFixed(2)})`);
  await p.screenshot({ path: foto('escape-03-vitoria.png') });
  await p.evaluate(() => CE.janelas.fechar('escape'));
  ok(!(await p.$(J('escape', 'iframe'))), 'fechar a janela fecha o jogo');
  const locais = fs.readdirSync(path.join(D1, 'dados')).filter((f) => f !== 'sala.json');
  ok(!locais.length, `nada ficou guardado no computador do aluno${locais.length ? ': ' + locais.join(', ') : ''}`);
  const relevantes = erros.filter((e) => !/net::ERR|Failed to load resource/.test(e));
  ok(!relevantes.length, 'sem erros nas telas' + (relevantes.length ? ': ' + relevantes.slice(0, 5).join(' | ') : ''));
  await Promise.all([I.app, PC.app].map((a) => a.close().catch(() => {})));
  console.log(`\nCapturas de tela: ${TELAS}`);
  console.log(falhas ? `FALHAS ${falhas}` : 'FALHAS 0');
  process.exit(falhas ? 1 : 0);
})().catch(async (e) => { console.error(e); console.log('FALHAS 1'); process.exit(1); });
