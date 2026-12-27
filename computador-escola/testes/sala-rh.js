// Teste do RH (seleção da turma) na rede da sala, com o programa de verdade: 1 computador da instrutora (servidor) e 2 de
// aluno (Ana e Bruno). As provas rodam 7x mais rápido (CE_RH_ESCALA=0.15). Confere que:
//  • o prédio vira "RH" na Praça; clicando nele, o Professor Escola explica e aparece "Entrar na seleção";
//  • a instrutora abre a seleção; a Ana entra e vê "Aguardando a entrada de todos para iniciar a prova";
//  • quando o Bruno entra, a contagem começa; as 5 provas aparecem na mesma ordem nos dois computadores;
//  • a Ana faz tudo certo e o Bruno só uma parte: com 3 vagas e 2 candidatos, os dois são contratados (a Ana com destaque);
//  • a contratada recebe R$ 50 no Banco dos Jogos; sem erros nas telas.
//   xvfb-run -a npm run teste:sala-rh      (porta 47127)
const { _electron: electron } = require('playwright-core');
const fs = require('fs'); const os = require('os'); const path = require('path');
const CODIGO = '640217', PORTA = Number(process.env.PORTA || 47127), URL = `http://127.0.0.1:${PORTA}`;
const EXE = require('electron');
const APP = path.join(__dirname, '..');
const RAIZ = fs.mkdtempSync(path.join(os.tmpdir(), 'computador-escola-teste-rh-'));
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
  const app = await electron.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', `--user-data-dir=${path.join(D, 'perfil')}`, APP, '--janela'], env: { ...process.env, CE_RH_ESCALA: '0.15', CE_RH_TREINO: '9000', CE_RH_CONTAGEM: '6000', PORTABLE_EXECUTABLE_DIR: D, CE_SEM_IA: '1' }, timeout: 120000 });
  const p = await app.firstWindow(); await p.setViewportSize({ width: 1366, height: 768 });
  p.on('pageerror', (e) => erros.push(`${rotulo}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') erros.push(`${rotulo} (console): ${m.text().slice(0, 200)}`); });
  return { app, p };
};
function portaLivre(porta) {
  return new Promise((resolver) => { const s = require('net').createServer(); s.once('error', () => resolver(false)); s.listen(porta, '0.0.0.0', () => s.close(() => resolver(true))); });
}
const J = (app, s) => `.janela[data-app="${app}"] ${s}`;
const G = (s) => J('agar', s);
const Z = (s) => J('praca', s);
async function entrar(p, aluno) {
  await p.waitForSelector('.login-usuario', { timeout: 60000 });
  await p.click(`.login-usuario:has(.login-nome:text-is("${aluno.nome}"))`);
  await p.fill('.login-caixa input', aluno.senha); await p.keyboard.press('Enter');
  await p.waitForSelector('#professor .prof-cartao', { timeout: 60000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { if (CE.professor.pararLicao) CE.professor.pararLicao(); CE.janelas.fecharTodas(); });
}
const ate = async (f, ms = 8000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await f().catch(() => false)) return true; await espera(250); } return false; };
// "agar:jogar" sem mouse: só lê a arena (não muda para onde a bolinha vai).
const arenaDe = (p) => p.evaluate(() => CE.api.chamar('agar:jogar', {}));
const estadoDe = (p) => p.evaluate(() => CE.api.chamar('agar:estado'));

(async () => {
  if (!(await portaLivre(PORTA))) { console.error(`A porta ${PORTA} já está em uso (use PORTA=47199 npm run teste:sala-rh).`); fs.rmSync(RAIZ, { recursive: true, force: true }); process.exit(1); }
  // ---------------- Instrutora: cadastra Ana e Bruno ----------------
  const I = await abrir(DI, 'instrutora'); const A = I.p;
  const c = A.locator('.login-caixa input'); await c.nth(0).fill('Professora Rita'); await c.nth(1).fill('1234'); await c.nth(2).fill('1234');
  await A.click('text=Cadastrar e entrar'); await A.waitForSelector('#professor .prof-cartao');
  const P = (s) => J('instrutor', s);
  await A.evaluate(() => { CE.janelas.fecharTodas(); CE.janelas.abrir('instrutor'); }); await A.waitForTimeout(800);
  await A.click(P('[data-aba="alunos"]')); await A.waitForSelector(P('.painel-form'));
  for (const a of [ANA, BRUNO]) {
    const campos = A.locator(P('.painel-form input.campo'));
    await campos.nth(0).fill(a.nome); await campos.nth(1).fill(a.turma); await campos.nth(2).fill(a.senha);
    await A.click(P('.painel-form .botao:has-text("Cadastrar")'));
    await A.waitForFunction((nome) => [...document.querySelectorAll('.janela[data-app="instrutor"] .painel-tabela td')].some((td) => td.textContent === nome), a.nome, { timeout: 15000 });
  }
  await A.evaluate(() => CE.janelas.fecharTodas());
  const pcs = await Promise.all([1, 2].map(async (n) => {
    const D = pastaPc(`aluno-${n}`);
    fs.writeFileSync(path.join(D, 'dados', 'sala.json'), JSON.stringify({ modo: 'aluno', servidor: URL, codigo: CODIGO }));
    return { ...(await abrir(D, `PC ${n}`)), D, n };
  }));
  const [p1, p2] = pcs.map((x) => x.p);
  await entrar(p1, ANA); await entrar(p2, BRUNO);
  const R = (x) => J('rh', x);
  // ---- o prédio e o Professor Escola ----
  await p1.evaluate(() => CE.janelas.abrir('praca'));
  await p1.waitForSelector(Z('.pr-mapa'), { timeout: 20000 });
  await p1.click(Z('.pr-maquete-pular'), { timeout: 8000 }).catch(() => {});
  await p1.waitForTimeout(1500);
  await p1.evaluate(() => document.querySelectorAll('.janela[data-app="praca"] .pr-dlg-fechar').forEach((b) => b.click()));
  await p1.click(Z('[data-acao="cidade-inteira"]')); await p1.waitForTimeout(1200);
  ok(/RH/.test(await p1.evaluate(() => [...document.querySelectorAll('.janela[data-app="praca"] .pr-rotulo')].map((r) => r.textContent).join('|'))), 'na Praça existe o prédio "RH"');
  const caixas = await p1.$$eval(Z('.pr-iso[data-lugar="empregos"]'), (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.62, a: r.width * r.height }; }).filter((x) => x.a > 0).sort((a, b) => b.a - a.a)).catch(() => []);
  let porta = false;
  for (const cx of caixas.slice(0, 4)) { await p1.mouse.click(cx.x, cx.y); porta = await p1.waitForSelector(Z('[data-opcao="entrar-rh"]'), { timeout: 20000 }).then(() => true, () => false); if (porta) break; }
  ok(porta, 'a Ana clica no RH: o boneco vai até a porta e aparece "Entrar na seleção"');
  ok(porta && /local onde acontecem as contratações/.test(await p1.textContent(Z('.pr-dialogo')).catch(() => '')), 'o Professor Escola explica: "o RH é o local onde acontecem as contratações"');
  await p1.screenshot({ path: foto('rh-01-porta.png') });
  await p1.evaluate(() => document.querySelectorAll('.janela[data-app="praca"] .pr-dlg-fechar').forEach((b) => b.click()));

  // ---- a instrutora abre a seleção ----
  await A.evaluate(() => CE.janelas.abrir('rh'));
  await A.waitForSelector(R('[data-acao="rh-abrir"]'), { timeout: 15000 });
  await A.fill(R('[data-campo="rh-turma"]'), 'Manhã');
  await A.click(R('[data-acao="rh-abrir"]'));
  ok(await ate(async () => /Escrevente do Cartório/.test(await A.textContent(R('[data-rh="vaga"]'))), 8000), 'a instrutora abre a seleção "Escrevente do Cartório"');

  // ---- sala de espera ----
  await p1.evaluate(() => CE.janelas.abrir('rh'));
  await p1.waitForSelector(R('[data-acao="rh-entrar"]'), { timeout: 15000 });
  await p1.click(R('[data-acao="rh-entrar"]'));
  ok(await ate(async () => /Aguardando a entrada de todos para iniciar a prova/.test(await p1.textContent(R('[data-rh="espera"]'))), 8000), 'a Ana entra e vê "Aguardando a entrada de todos para iniciar a prova"');
  await espera(2500);
  ok(await p1.isVisible(R('[data-rh="espera"]')), 'a prova não começa enquanto o Bruno não entra');
  await p1.screenshot({ path: foto('rh-02-espera.png') });
  await p2.evaluate(() => CE.janelas.abrir('rh'));
  await p2.waitForSelector(R('[data-acao="rh-entrar"]'), { timeout: 15000 });
  await p2.click(R('[data-acao="rh-entrar"]'));
  ok(await ate(async () => (await A.evaluate(() => CE.api.chamar('rh:estado'))).participantes.length === 2, 8000), 'a instrutora vê os 2 alunos na sala');
  // todos os alunos conectados entraram: a contagem começa sozinha (sem a instrutora clicar)
  ok(await ate(async () => (await p1.isVisible(R('[data-rh="contagem"]'))) && (await p2.isVisible(R('[data-rh="contagem"]'))), 8000), 'os dois veem a contagem da largada');

  // ---- as 5 provas, nos dois computadores; a Ana vai certo, o Bruno só em parte ----
  const estado = (p) => p.evaluate(() => CE.api.chamar('rh:estado'));
  const provaAte = async (n) => ate(async () => { const e = await estado(A); return e.fase === 'prova' && e.indice === n; }, 20000);
  ok(await ate(async () => (await p1.isVisible(R('[data-rh="treino"]'))) && (await p2.isVisible(R('[data-rh="treino"]'))), 12000), 'antes das provas, os dois veem o tutorial animado (certidão, taxas, troco, desconto...)');
  ok(!(await p1.isVisible(R('[data-campo="rh-texto"]'))) && /certidão|taxas|Troco|Desconto|Conferir|Atendimento/i.test(await p1.textContent(R('.rh-slide-titulo'))), 'durante o tutorial ainda não há nenhuma pergunta');
  await p1.screenshot({ path: foto('rh-02a-tutorial.png') });
  ok(await provaAte(0), 'prova 1 (ditado) começa nos dois computadores');
  ok(await ate(async () => (await p1.isVisible(R('[data-rh="preparo"]'))) && (await p2.isVisible(R('[data-rh="preparo"]'))), 8000), 'antes de ditar: "Todos na sala, preparem-se" com a contagem de 10 até 1 nos dois computadores');
  ok(await p1.isDisabled(R('[data-campo="rh-texto"]')), 'durante o preparo a digitação fica travada');
  await p1.screenshot({ path: foto('rh-02b-preparo.png') });
  await p1.waitForSelector(R('[data-campo="rh-texto"]:not([disabled])'), { timeout: 30000 }); await p2.waitForSelector(R('[data-campo="rh-texto"]:not([disabled])'), { timeout: 30000 });
  ok(true, 'no "agora" a digitação é liberada e o Professor Escola começa a ditar');
  const e0 = await estado(p1);
  const ditado = e0.conteudo.ditado;
  await p1.fill(R('[data-campo="rh-texto"]'), ''); await p1.type(R('[data-campo="rh-texto"]'), ditado.slice(0, 400), { delay: 0 });
  await p2.type(R('[data-campo="rh-texto"]'), ditado.slice(0, 60), { delay: 0 });
  await p1.screenshot({ path: foto('rh-03-ditado.png') });
  ok(await provaAte(1), 'prova 2 (digitação) começa');
  const e1 = await estado(p1); const copia = e1.conteudo.copia;
  await ate(async () => (await p1.inputValue(R('[data-campo="rh-texto"]'))) === '', 4000);
  await p1.type(R('[data-campo="rh-texto"]'), copia.slice(0, 120), { delay: 0 });
  await p2.type(R('[data-campo="rh-texto"]'), copia.slice(0, 20), { delay: 0 });
  ok(await provaAte(2), 'prova 3 (conferência) começa');
  const e2 = await estado(p1); const dif = e2.conteudo.a.map((l, i) => (l !== e2.conteudo.b[i] ? i : -1)).filter((i) => i >= 0);
  for (const k of dif) await p1.check(R(`[data-linha="${k}"]`));
  ok(await provaAte(3), 'prova 4 (contas) começa');
  const e3 = await estado(p1);
  ok(e3.conteudo.questoes.length === 5 && e3.conteudo.questoes.every((q) => q.certa === undefined), 'as 5 contas chegam sem gabarito');
  await p1.screenshot({ path: foto('rh-04-contas.png') });
  ok(await provaAte(4), 'prova 5 (atendimento) começa');
  await p2.check(R('[data-questao="0-0"]'));

  // ---- resultado ----
  ok(await ate(async () => (await estado(A)).fase === 'fim', 40000), 'a seleção termina e o RH confere as provas');
  ok(await ate(async () => await p1.isVisible(R('[data-rh="contratado"]')), 10000), 'a Ana vê "Parabéns! Você foi contratado!"');
  ok(await ate(async () => await p2.isVisible(R('[data-rh="contratado"]')), 10000), 'o Bruno também é contratado e vê o pagamento');
  ok(/Banco dos Jogos/.test(await p2.textContent(R('[data-rh="contratado"]'))), 'a tela indica onde fica o Banco dos Jogos');
  await p1.screenshot({ path: foto('rh-05-contratada.png') });
  await p2.screenshot({ path: foto('rh-06-nao-contratado.png') });
  const rank = (await estado(A)).resultado.ranking;
  ok(rank[0].nome === 'Ana Souza' && rank[0].destaque && !rank[1].destaque && rank[1].pagamento > 0, `ranking: ${rank.map((x) => x.nome + ' ' + x.media).join(', ')}`);
  const conta = await p1.evaluate(() => CE.api.chamar('placar:banco'));
  ok(conta.saldo >= 2000 + rank[0].pagamento && conta.extrato.some((e) => /RH: contratado como/.test(e.motivo)), `a Ana recebe o salário por produtividade e o destaque: R$ ${conta.saldo / 100} no Banco dos Jogos`);
  const conta2 = await p2.evaluate(() => CE.api.chamar('placar:banco'));
  ok(conta2.saldo === rank[1].pagamento, `o Bruno recebe só o salário por produtividade (R$ ${conta2.saldo / 100})`);
  ok(erros.length === 0, `nenhum erro de JavaScript nas telas${erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''}`);
  for (const x of [...pcs, I]) await x.app.close().catch(() => {});
  console.log(`\nFALHAS ${falhas}`);
  fs.rmSync(RAIZ, { recursive: true, force: true });
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
