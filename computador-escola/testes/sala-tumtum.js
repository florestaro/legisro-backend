// Teste do Tum-Tum (o quiz do coração) na Praça Escola, com o programa de verdade (Electron): 1 computador da
// instrutora (servidor) e 2 de alunos (Ana e Bruno). Confere que:
//  • o prédio do Tum-Tum (💓) aparece entre a Cobrinha e o Escape Room, sem tocar em outro prédio;
//  • a Ana clica no prédio, o boneco vai até a porta e ela abre o jogo na janela;
//  • a Ana cria uma sala em turma, o Bruno entra com o código e os nomes vêm do Computador Escola;
//  • 10 rodadas jogadas pela tela: o pódio ganha moedas (Ana 15, Bruno 10) e os acertos viram reais no Banco dos Jogos;
//  • o Placar dos jogos do professor mostra a partida; sem erros nas telas.
//
//   npm run teste:tumtum
// Precisa da porta 47131 livre (ou outra: PORTA=47199 npm run teste:tumtum).
const { _electron: electron } = require('playwright-core');
const fs = require('fs'); const os = require('os'); const path = require('path');
const CODIGO = '580320', PORTA = Number(process.env.PORTA || 47131), URL = `http://127.0.0.1:${PORTA}`;
const EXE = require('electron');
const APP = path.join(__dirname, '..');
const RAIZ = fs.mkdtempSync(path.join(os.tmpdir(), 'computador-escola-teste-tumtum-'));
const TELAS = path.join(RAIZ, 'telas');
const foto = (nome) => path.join(TELAS, nome);
const ANA = { nome: 'Ana Souza', turma: 'Manhã', senha: 'senha01' }, BRUNO = { nome: 'Bruno Lima', turma: 'Manhã', senha: 'senha02' };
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
  if (!(await portaLivre(PORTA))) { console.error(`A porta ${PORTA} já está em uso (use PORTA=47199 npm run teste:tumtum).`); fs.rmSync(RAIZ, { recursive: true, force: true }); process.exit(1); }
  const I = await abrir(DI, 'instrutora'); const A = I.p;
  const c = A.locator('.login-caixa input'); await c.nth(0).fill('Professora Rita'); await c.nth(1).fill('1234'); await c.nth(2).fill('1234');
  await A.click('text=Cadastrar e entrar'); await A.waitForSelector('#professor .prof-cartao');
  const P = (s) => J('instrutor', s);
  await A.evaluate(() => { CE.janelas.fecharTodas(); CE.janelas.abrir('instrutor'); }); await A.waitForTimeout(800);
  await A.click(P('[data-aba="alunos"]')); await A.waitForSelector(P('.painel-form'));
  for (const al of [ANA, BRUNO]) {
    const campos = A.locator(P('.painel-form input.campo'));
    await campos.nth(0).fill(al.nome); await campos.nth(1).fill(al.turma); await campos.nth(2).fill(al.senha);
    await A.click(P('.painel-form .botao:has-text("Cadastrar")'));
    await A.waitForFunction((nome) => [...document.querySelectorAll('.janela[data-app="instrutor"] .painel-tabela td')].some((td) => td.textContent === nome), al.nome, { timeout: 15000 });
  }
  await A.evaluate(() => CE.janelas.fecharTodas());
  const entrar = async (al, n) => {
    const D = pastaPc('aluno-' + n);
    fs.writeFileSync(path.join(D, 'dados', 'sala.json'), JSON.stringify({ modo: 'aluno', servidor: URL, codigo: CODIGO }));
    const PC = await abrir(D, 'PC de ' + al.nome.split(' ')[0]); const p = PC.p;
    await p.waitForSelector('.login-usuario', { timeout: 60000 });
    await p.click(`.login-usuario:has(.login-nome:text-is("${al.nome}"))`);
    await p.fill('.login-caixa input', al.senha); await p.keyboard.press('Enter');
    await p.waitForSelector('#professor .prof-cartao', { timeout: 60000 }); await p.waitForTimeout(800);
    await p.evaluate(() => { if (CE.professor.pararLicao) CE.professor.pararLicao(); CE.janelas.fecharTodas(); });
    return PC;
  };
  const PA = await entrar(ANA, 1), p = PA.p;
  const PB = await entrar(BRUNO, 2), q = PB.p;

  // ================= O prédio na Praça =================
  await p.evaluate(() => CE.janelas.abrir('praca'));
  await p.waitForSelector(Z('.pr-mapa'), { timeout: 20000 });
  await p.click(Z('.pr-maquete-pular'), { timeout: 8000 }).catch(() => {});
  ok(await ate(async () => (await p.$$(Z('[data-lugar="tumtum"]'))).length > 0, 15000), 'o prédio do Tum-Tum (💓) aparece na Praça');
  const mapa = await p.evaluate(() => {
    const M = CE.pracaMapa, r = (id) => M.porLugar[id].r, choca = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
    return { choca: ['estacao', 'escape', 'cobrinha'].some((id) => choca(r('tumtum'), r(id))), entre: r('tumtum')[0] >= r('cobrinha')[0] + 2 && r('tumtum')[0] + r('tumtum')[2] <= r('escape')[0], tudo: M.tudoAlcancavel(new Set()), porta: M.caminho([18, 16], M.porLugar.tumtum.entradas) !== null };
  });
  ok(!mapa.choca && mapa.entre && mapa.tudo && mapa.porta, 'o Tum-Tum fica entre a Cobrinha e o Escape Room, sem tocar em outro prédio, e todo mundo continua alcançável');
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('.janela[data-app="praca"] .pr-dlg-fechar').forEach((b) => b.click()));
  await p.click(Z('[data-acao="cidade-inteira"]')); await p.waitForTimeout(1200);
  await p.screenshot({ path: foto('tumtum-01-praca.png') });
  const caixas = await p.$$eval(Z('.pr-iso[data-lugar="tumtum"]'), (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.62, a: r.width * r.height }; })
    .filter((x) => x.a > 0).sort((a, b) => b.a - a.a)).catch(() => []);
  let pelaPraca = false;
  for (const cx of caixas.slice(0, 4)) {
    await p.mouse.click(cx.x, cx.y);
    pelaPraca = await p.waitForSelector(Z('[data-opcao="entrar-tumtum"]'), { timeout: 20000 }).then(() => true, () => false);
    if (pelaPraca) break;
  }
  ok(pelaPraca, 'a Ana clica no prédio: o boneco vai até a porta e aparece "Jogar o Tum-Tum"');
  await p.screenshot({ path: foto('tumtum-02-porta.png') });
  if (pelaPraca) await p.click(Z('[data-opcao="entrar-tumtum"]')); else await p.evaluate(() => CE.janelas.abrir('tumtum'));
  await q.evaluate(() => CE.janelas.abrir('tumtum'));

  // ================= Partida em turma =================
  const quadro = async (pg) => {
    await pg.waitForSelector(J('tumtum', 'iframe[data-tumtum="quadro"]'), { timeout: 15000 });
    let F = null;
    await ate(async () => { F = pg.frames().find((f) => /tumtum\/index\.html/.test(f.url())); return !!F && await F.evaluate(() => typeof sala !== 'undefined' && !!document.querySelector('#turma')); }, 15000);
    return F;
  };
  const FA = await quadro(p), FB = await quadro(q);
  ok(!!FA && !!FB, 'a janela abre o jogo nos dois computadores');
  await FA.click('#turma');
  ok(await FA.evaluate(() => getComputedStyle(document.querySelector('#apelido')).display === 'none'), 'no Computador Escola o jogo não pede nome (vem de quem entrou)');
  await FA.click('#criar');
  ok(await ate(async () => /^\d{4}$/.test(await FA.textContent('#codigo')), 10000), 'a Ana cria a sala e recebe o código de 4 números');
  const codigo = await FA.textContent('#codigo');
  await FB.click('#turma'); await FB.fill('#cod', codigo); await FB.click('#entrar');
  ok(await ate(async () => (await FA.$$('#gente li')).length === 2, 10000), 'o Bruno entra com o código: 2 na sala');
  ok(await ate(async () => /Bruno/.test(await FA.textContent('#gente')) && /Ana/.test(await FA.textContent('#gente')), 5000), 'os nomes da sala vêm do Computador Escola (Ana e Bruno)');
  await p.screenshot({ path: foto('tumtum-03-sala.png') });
  await FA.click('#largada');
  // 10 rodadas: a Ana acerta todas; o Bruno, as 5 primeiras
  const responder = async (F, acertar) => F.evaluate((acerta) => {
    if (!sala || sala.fase !== 'pergunta' || sala.escolha !== null) return false;
    const bpm = porNome.get(sala.pergunta.nome).bpm, alvo = acerta ? bpm : sala.pergunta.opcoes.find((v) => v !== bpm);
    responder(alvo); return true;
  }, acertar);
  for (let n = 0; n < 10; n++) {
    const chegou = await ate(async () => FA.evaluate((k) => sala && sala.fase === 'pergunta' && sala.n === k, n), 20000);
    if (!chegou) { ok(false, `a rodada ${n + 1} começa`); break; }
    await ate(() => responder(FA, true), 5000);
    await ate(async () => FB.evaluate((k) => sala && sala.fase === 'pergunta' && sala.n === k, n), 8000);
    await ate(() => responder(FB, n < 5), 5000);
    if (n === 0) await p.screenshot({ path: foto('tumtum-04-rodada.png') });
    await ate(async () => FA.evaluate((k) => sala && (sala.n > k || sala.fase !== 'pergunta'), n), 15000);
  }
  ok(await ate(async () => FA.evaluate(() => sala && sala.fase === 'fim'), 30000), 'as 10 rodadas terminam');
  await ate(async () => /moedas/.test(await FA.textContent('#pontos')) && /moedas/.test(await FB.textContent('#pontos')), 15000);
  const fimA = await FA.textContent('#pontos'), fimB = await FB.textContent('#pontos');
  ok(/1º lugar: \+15 moedas/.test(fimA) && /Fera/.test(fimA), `a Ana vê na tela final: 1º lugar +15 moedas e o Banco dos Jogos (${fimA.replace(/\s+/g, ' ')})`);
  ok(/2º lugar: \+10 moedas/.test(fimB) && /Bom/.test(fimB), `o Bruno vê: 2º lugar +10 moedas (${fimB.replace(/\s+/g, ' ')})`);
  await p.screenshot({ path: foto('tumtum-05-fim.png') });
  const banco = await p.evaluate(() => CE.api.chamar('placar:banco', {}));
  ok(banco && banco.jogos && banco.jogos.tumtum && banco.jogos.tumtum.xp === 15 && banco.saldo === 2000, `Banco dos Jogos da Ana: Tum-Tum com 15 XP e R$ 20 (${banco && banco.saldo})`);
  ok(await ate(async () => p.evaluate(async () => (await CE.carteira.extrato()).extrato.some((x) => /Tum-Tum: 1º lugar/.test(x.motivo) && x.valor === 15)), 30000), 'as 15 moedas do pódio chegam na carteira da Ana');
  // o placar dos jogos mostra a partida
  await A.evaluate(() => CE.janelas.abrir('placar'));
  ok(await ate(async () => /Partida das/.test(await A.textContent(J('placar', '[data-placar="tumtum"]'))), 10000), 'o Placar dos jogos do professor mostra o pódio da partida do Tum-Tum');
  await A.screenshot({ path: foto('tumtum-06-placar.png') });
  await p.evaluate(() => CE.janelas.fechar('tumtum'));
  ok(!(await p.$(J('tumtum', 'iframe'))), 'fechar a janela fecha o jogo');
  const relevantes = erros.filter((e) => !/net::ERR|Failed to load resource|fonts\.googleapis/.test(e));
  ok(!relevantes.length, 'sem erros nas telas' + (relevantes.length ? ': ' + relevantes.slice(0, 5).join(' | ') : ''));
  await Promise.all([I.app, PA.app, PB.app].map((a) => a.close().catch(() => {})));
  console.log(`\nCapturas de tela: ${TELAS}`);
  console.log(falhas ? `FALHAS ${falhas}` : 'FALHAS 0');
  process.exit(falhas ? 1 : 0);
})().catch(async (e) => { console.error(e); console.log('FALHAS 1'); process.exit(1); });
