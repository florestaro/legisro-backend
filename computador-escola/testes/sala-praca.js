// Teste da Praça Escola na rede da sala, com o programa de verdade: 1 computador da instrutora (servidor) e
// 2 computadores de aluno. Confere que:
//  • cada aluno vê o boneco do outro andando, a conversa chega para quem está perto e o 🙋 aparece para todos;
//  • a cidade cresce com a turma: o módulo que a Ana conclui acende prédios na tela do Bruno e a casa dela fica pronta;
//  • cada prédio aceso tem a tarefa do dia (conta uma vez por dia para cada aluno) e a novela da cidade funciona entre
//    os computadores: a instrutora abre o capítulo, os dois acham as pistas e o final aparece na tela de todos;
//  • evento urgente: a instrutora dispara o incêndio, quem está fora da praça é chamado para ajudar, os dois apagam o
//    fogo juntos e ganham a medalha e moedas (as moedas de cada um ficam no disco da instrutora);
//  • Hora da Praça: com o horário das aulas, quem está fora da praça é chamado e o Professor Virtual avisa; a vaquinha
//    da turma junta as moedas e o evento especial (conduzido pelo Professor Virtual) aparece para todos;
//  • os dois jogam jogo da velha um contra o outro, cada um no seu computador, e quem ganha leva a medalha;
//  • o mural e a votação ficam guardados no computador da instrutora;
//  • a instrutora fala no megafone, deixa só frases prontas, silencia, fecha e abre a praça e chama todos (quem
//    está fora da praça recebe o convite e vai para perto da fonte);
//  • nada fica guardado nos computadores dos alunos.
//
//   npm run teste:praca
//   Linux sem tela: xvfb-run -a npm run teste:praca
//
// Precisa da porta 47123 livre (ou outra: PORTA=47199 npm run teste:praca). Leva uns 3 minutos.
// As funções da Praça estão desligadas por padrão (app/js/praca-funcoes.js): este teste confere o código delas, então liga todas.
process.env.CE_PRACA_FUNCOES = process.env.CE_PRACA_FUNCOES || 'todas';
const { _electron: electron } = require('playwright-core');
const fs = require('fs'); const os = require('os'); const path = require('path');
const CODIGO = '771204', PORTA = Number(process.env.PORTA || 47123), URL = `http://127.0.0.1:${PORTA}`;
const EXE = require('electron');
const APP = path.join(__dirname, '..');
const RAIZ = fs.mkdtempSync(path.join(os.tmpdir(), 'computador-escola-teste-praca-'));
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
async function entrar(p, aluno) {
  await p.waitForSelector('.login-usuario', { timeout: 60000 });
  await p.click(`.login-usuario:has(.login-nome:text-is("${aluno.nome}"))`);
  await p.fill('.login-caixa input', aluno.senha); await p.keyboard.press('Enter');
  await p.waitForSelector('#professor .prof-cartao', { timeout: 60000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { if (CE.professor.pararLicao) CE.professor.pararLicao(); CE.janelas.fecharTodas(); });
}
const lerDisco = (nome, padrao = null) => { try { return JSON.parse(fs.readFileSync(path.join(DI, 'dados', nome), 'utf8')); } catch { return padrao; } };
// Posição de um boneco na tela de um computador, em quadrinhos do mapa.
const ondeEsta = (p, id) => p.$eval(Z(`.pr-p[data-pessoa="${id}"]`), (e) => { const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(e.style.transform); return m ? { x: Number(m[1]) / 40, y: Number(m[2]) / 40 } : null; }).catch(() => null);
const ate = async (f, ms = 8000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await f().catch(() => false)) return true; await espera(250); } return false; };

(async () => {
  if (!(await portaLivre(PORTA))) {
    console.error(`A porta ${PORTA} já está em uso. Feche o Computador Escola que está como "Computador do INSTRUTOR" ou use outra porta (PORTA=47199 npm run teste:praca).`);
    fs.rmSync(RAIZ, { recursive: true, force: true });
    process.exit(1);
  }
  // ---------------- Instrutora: cadastra Ana e Bruno e escolhe o Bruno como monitor ----------------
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
  const usuarios = lerDisco('usuarios.json', []);
  const idAna = usuarios.find((u) => u.nome === ANA.nome).id, idBruno = usuarios.find((u) => u.nome === BRUNO.nome).id;
  await A.click(P('[data-aba="turma"]')); await A.waitForSelector(P(`[data-monitor="${BRUNO.nome}"]`));
  await A.check(P(`[data-monitor="${BRUNO.nome}"]`)); await A.waitForTimeout(1000);
  await A.evaluate(() => CE.janelas.fecharTodas());

  const pcs = await Promise.all([1, 2].map(async (n) => {
    const D = pastaPc(`aluno-${n}`);
    fs.writeFileSync(path.join(D, 'dados', 'sala.json'), JSON.stringify({ modo: 'aluno', servidor: URL, codigo: CODIGO }));
    return { ...(await abrir(D, `PC ${n}`)), D, n };
  }));
  const [p1, p2] = pcs.map((x) => x.p);
  await entrar(p1, ANA); await entrar(p2, BRUNO);

  // ================= Os dois na praça, cada um no seu computador =================
  ok(await p1.isVisible('#icones .icone[data-icone="praca"]'), 'o ícone da Praça Escola está na área de trabalho do aluno');
  // A abertura da Praça (a maquete da cidade em pontos) passa só na primeira entrada da sessão: a Ana (PC 1) já viu;
  // o Bruno (PC 2) vê e pula.
  const jaViuAbertura = (p) => p.evaluate(() => sessionStorage.setItem('ce-praca-maquete', '1'));
  await jaViuAbertura(p1);
  await p1.evaluate(() => CE.janelas.abrir('praca')); await p2.evaluate(() => CE.janelas.abrir('praca'));
  ok(await p2.waitForSelector(Z('.pr-maquete'), { timeout: 8000 }).then(() => true, () => false), 'PC 2: na primeira entrada, a abertura (a maquete da cidade em pontos) aparece por cima do mapa');
  await p2.click(Z('.pr-maquete-pular'));
  ok(await p2.waitForSelector(Z('.pr-maquete'), { state: 'detached', timeout: 3000 }).then(() => true, () => false), 'PC 2: o botão "Pular" tira a abertura e mostra o mapa');
  ok(!(await p1.$(Z('.pr-maquete'))), 'PC 1: quem já viu a abertura nesta sessão entra direto no mapa');
  const viu1 = await p1.waitForSelector(Z(`.pr-p[data-pessoa="${idBruno}"]`), { timeout: 15000 }).then(() => true).catch(() => false);
  const viu2 = await p2.waitForSelector(Z(`.pr-p[data-pessoa="${idAna}"]`), { timeout: 15000 }).then(() => true).catch(() => false);
  ok(viu1 && viu2, 'PC 1 vê o boneco do Bruno e o PC 2 vê o boneco da Ana');
  ok(/monitor/.test(await p1.textContent(Z(`.pr-p[data-pessoa="${idBruno}"] .nome`)).catch(() => '')), 'PC 1: o Bruno aparece como monitor(a)');
  // Entrevista de emprego no primeiro acesso: a Ana responde; a resposta fica no disco da instrutora.
  ok(await p1.waitForSelector(Z('.pr-dialogo[data-tipo="entrevista"]'), { timeout: 15000 }).then(() => true).catch(() => false), 'PC 1: no primeiro acesso, a entrevista de emprego aparece para a Ana');
  for (const [p, nome] of [[p1, 'Ana Souza'], [p2, 'Bruno Lima']]) {
    await p.evaluate(async (nome) => {
      await CE.api.chamar('praca:entrevista', { nome, experiencia: 'Vendedor(a)', fortes: ['pontual', 'paciente', 'curioso'], melhorar: ['digitar', 'e-mail', 'planilha'] });
      await CE.sessao.atualizarProgresso((x) => { x.praca = x.praca || {}; x.praca.entrevista = Date.now(); });
      document.querySelectorAll('.janela[data-app="praca"] .pr-dlg-fechar').forEach((b) => b.click());
    }, nome);
  }
  ok(await ate(() => Promise.resolve(Object.values(lerDisco('praca.json', {}).entrevistas || {}).filter((e) => /Ana Souza|Bruno Lima/.test(e.nome)).length === 2)), 'disco da instrutora: as entrevistas da Ana e do Bruno ficam guardadas');
  // O retorno do recrutador: a instrutora comenta a entrevista da Ana e ela recebe na praça.
  await A.evaluate((id) => CE.api.chamar('praca:comentar-entrevista', { id, texto: 'Ótima entrevista, Ana! Treine a planilha.' }), idAna);
  const retornoChegou = await p1.waitForSelector(Z('.pr-dialogo[data-tipo="retorno"]:not([hidden])'), { timeout: 15000 }).then(() => true).catch(() => false);
  ok(retornoChegou && /Ótima entrevista, Ana/.test(await p1.textContent(Z('.pr-dialogo')).catch(() => '')), 'PC 1: a instrutora deixa um retorno na entrevista e a Ana recebe na praça');
  await p1.click(Z('.pr-dlg-fechar')).catch(() => {});
  // A Ana anda para a esquerda com as setas; o PC 2 vê o boneco dela sair do lugar.
  const antes = await ondeEsta(p2, idAna);
  await p1.focus(Z('.pr-mapa')); await p1.keyboard.down('ArrowLeft'); await espera(700); await p1.keyboard.up('ArrowLeft');
  const andou = await ate(async () => { const agora = await ondeEsta(p2, idAna); return antes && agora && antes.x - agora.x >= 2; }, 6000);
  ok(andou, `PC 2 vê a Ana andar para a esquerda (${antes && antes.x.toFixed(1)} → ${((await ondeEsta(p2, idAna)) || {}).x?.toFixed(1)})`);
  await p1.screenshot({ path: foto('praca-01-pc1.png') });
  // Conversa por perto (a fala aparece no balão; o histórico e as frases prontas ficam no 💬)
  await p1.click(Z('[data-acao="conversa"]'));
  await p1.click(Z('.pr-chip[data-frase="Bom dia!"]'));
  ok(await ate(async () => /Ana Souza: Bom dia!/.test(await p2.textContent(Z('.pr-log')))), 'PC 2: o "Bom dia!" da Ana chega na conversa do Bruno (estão perto)');
  // Mão levantada
  await p2.click(Z('.pr-gesto[data-gesto="ajuda"]'));
  ok(await ate(async () => !!(await p1.$(Z(`.pr-p[data-pessoa="${idBruno}"] .pr-mao`)))), 'PC 1: aparece o 🙋 em cima do Bruno quando ele pede ajuda');
  ok(/Bruno Lima pediu ajuda/.test(await p1.textContent(Z('.pr-log'))), 'PC 1: a conversa avisa que o Bruno pediu ajuda');
  await p2.click(Z('.pr-gesto[data-gesto="ajuda"]'));
  ok(await ate(async () => !(await p1.$(Z(`.pr-p[data-pessoa="${idBruno}"] .pr-mao`)))), 'o Bruno baixa a mão e o 🙋 some no PC 1');
  await p1.click(Z('[data-acao="conversa"]'));

  // ================= A cidade cresce com a turma =================
  ok(await ate(async () => (await p2.textContent(Z('[data-acao="cidade"]'))).includes('0/9')), 'turma nova: a cidade começa pequena (0 de 9 prédios acesos)');
  ok(!!(await p2.$(Z('.pr-obra[data-obra="horta"]'))) && /Seu terreno/.test(await p1.$$eval(Z('.pr-rotulo'), (l) => l.map((e) => e.textContent).join('|'))), 'PC 2: a horta está em obra; PC 1: a casa da Ana ainda é um terreno');
  // A Ana conclui dois módulos (como se tivesse feito as aulas): na turma de 2, ela sozinha já é a metade.
  const concluir = (p, modulo) => p.evaluate(async (m) => {
    const pr = await CE.sessao.progresso();
    const aulas = CE.curso.aulasDaTrilha(pr, { modulo: m });
    await CE.sessao.atualizarProgresso((x) => { x.licoes = x.licoes || {}; for (const l of aulas) x.licoes[l.id] = { concluida: true, nota: 100, em: Date.now() }; });
    CE.emitir('licao:concluida', { licao: aulas[aulas.length - 1].id, nota: 100 });
  }, modulo);
  await concluir(p1, 'n1-computador'); await concluir(p1, 'n1-teclado');
  ok(await ate(async () => !(await p2.$(Z('.pr-obra[data-obra="horta"]'))) && !(await p2.$(Z('.pr-obra[data-obra="estacao"]'))), 15000), 'a Ana conclui dois módulos: a horta e a estação acendem na tela do Bruno');
  ok(await ate(async () => /acendeu a Horta comunitária/.test(await p2.textContent(Z('.pr-log')))), 'PC 2: o Bruno fica sabendo que a turma acendeu a horta');
  ok(await ate(async () => /Sua casa/.test(await p1.$$eval(Z('.pr-rotulo'), (l) => l.map((e) => e.textContent).join('|')))), 'PC 1: o terreno da Ana vira "Sua casa"');
  const discoCidade = lerDisco('praca.json', {});
  ok(((discoCidade.abertos || {})['Manhã'] || []).includes('horta') && ((discoCidade.modulos || {})[idAna] || {}).lista.includes('n1-teclado'), 'disco da instrutora: os módulos da Ana e os prédios acesos da turma Manhã');
  await p2.click(Z('[data-acao="cidade"]')); await p2.click(Z('[data-aba="rua"]'));
  ok(await ate(async () => /🏠/.test(await p2.textContent(Z(`.pr-morada[data-morada="${idAna}"]`))) && /terreno/.test(await p2.textContent(Z(`.pr-morada[data-morada="${idBruno}"]`)))), 'Rua da Turma no PC 2: a casa da Ana está pronta e a do Bruno ainda é terreno');
  await p2.screenshot({ path: foto('praca-01b-rua-da-turma.png') });
  await p2.click(Z('.pr-dlg-fechar'));

  // ================= O que cada prédio faz: a tarefa do dia =================
  // (o teste lê a resposta de hoje do mesmo arquivo de textos que o programa usa)
  const tarefa = (p, lugar) => p.evaluate((l) => { const t = CE.pracaNovela.tarefaDoDia(l, Date.now()); return CE.api.chamar('praca:fazer-tarefa', l, t.tipo === 'digitar' ? (t.numero ? String(t.resposta) : t.modelo) : t.certa); }, lugar);
  const t1 = await tarefa(p1, 'horta'), t1b = await tarefa(p1, 'horta'), t2 = await tarefa(p2, 'horta');
  ok(t1.certo && t1.contou && !t1b.contou && t2.contou && t2.semana.feitas === 2, 'tarefa do dia na horta: conta uma vez por dia para cada aluno (2 na semana da turma)');
  const emObra = await p1.evaluate(() => CE.api.chamar('praca:fazer-tarefa', 'banco', 0).then(() => 'aceitou', (e) => e.message));
  ok(/em obra/.test(emObra), 'o Banco ainda está em obra: a tarefa dele começa quando a turma acender o prédio');

  // ================= A novela da cidade =================
  const capitulo = await A.evaluate(() => CE.api.chamar('praca:abrir-capitulo', 'barco', 'Manhã'));
  ok(capitulo.atual && capitulo.atual.id === 'barco' && capitulo.atual.meta === 3, 'a instrutora abre o capítulo "O barco do Seu Bené sumiu" para a turma Manhã');
  ok(await ate(async () => /Novo capítulo/.test(await p2.textContent(Z('.pr-log'))) && await p2.isVisible(Z('[data-acao="novela"]'))), 'PC 2: o Bruno fica sabendo do capítulo novo e aparece a pílula 🔎 Novela');
  ok(await ate(async () => (await p1.$$(Z('.pr-marca-pista'))).length === 3), 'PC 1: as 3 pistas aparecem marcadas com 🔎 no mapa da Ana');
  const pista = (p, id) => p.evaluate((i) => { const t = CE.pracaNovela.porPista[i].tarefa; return CE.api.chamar('praca:resolver-pista', i, t.tipo === 'digitar' ? t.modelo : t.certa); }, id);
  const errada = await p1.evaluate(() => CE.api.chamar('praca:resolver-pista', 'barco-bilhete', 0));
  ok(!errada.certo && !errada.contou, 'pista com resposta errada não conta');
  await pista(p1, 'barco-bilhete'); await pista(p1, 'barco-email');
  const ultimaPista = await pista(p2, 'barco-telegrama');
  ok(ultimaPista.contou && ultimaPista.novela.atual.resolvido, 'a Ana acha duas pistas e o Bruno a última: o mistério está resolvido');
  ok(await ate(async () => /juntou todas as pistas/.test(await p1.textContent(Z('.pr-log')))), 'PC 1: a Ana fica sabendo que a turma juntou as pistas');
  ok(await ate(async () => !(await p1.$(Z('.pr-marca-pista[data-marca="rio"]')))), 'PC 1: a 🔎 some dos lugares em que a Ana já achou a pista');

  // ================= Evento urgente: incêndio na lata de lixo =================
  await p2.evaluate(() => CE.janelas.fecharTodas());
  await espera(1500);
  const inicio = await A.evaluate(() => CE.api.chamar('praca:emergencia-iniciar', 'incendio'));
  ok(inicio && inicio.status === 'ativo' && inicio.focos.length === 1 && inicio.focos[0].id === 'lixeira', 'a instrutora dispara o incêndio na lata de lixo');
  ok(await ate(async () => (await p1.isVisible(Z('.pr-emerg'))) && /Incêndio/.test(await p1.textContent(Z('.pr-emerg')))), 'PC 1: o alarme do incêndio aparece na tela da Ana');
  const pedidoDeAjuda = await p2.waitForSelector('.praca-convite.emergencia [data-acao="ir-para-praca"]', { timeout: 20000 }).then(() => true).catch(() => false);
  ok(pedidoDeAjuda && /Incêndio/.test(await p2.textContent('.praca-convite')), 'PC 2: o Bruno, fora da praça, recebe o pedido de ajuda "🚨 Incêndio na lata de lixo!"');
  if (pedidoDeAjuda) await p2.click('.praca-convite [data-acao="ir-para-praca"]');
  ok(await ate(async () => p2.isVisible(Z('.pr-emerg'))), 'PC 2: o Bruno vai para a praça e vê o alarme');
  const ajuda = (p, acao, dado) => p.evaluate(([a, d]) => CE.api.chamar('praca:emergencia-acao', a, d).then((r) => r, (e) => ({ erro: e.message })), [acao, dado]);
  const longeDaFonte = await ajuda(p1, 'pegar', { x: 5, y: 5 });
  ok(/mais perto/.test(longeDaFonte.erro || ''), 'longe da fonte não dá para encher o balde (o computador da instrutora confere onde o boneco está)');
  const errado = await ajuda(p1, 'ligar', { resposta: '190' });
  ok(errado.certo === false, 'ligar para o número errado não ajuda');
  const ligou = await ajuda(p1, 'ligar', { resposta: '193' }); await ajuda(p2, 'pergunta', { resposta: 0 });
  ok(ligou.emergencia && ligou.emergencia.bombeiros, 'a Ana ligou 193: os Bombeiros vêm de caminhão');
  // Cada um enche o balde e joga num foco aceso (o do poste é com os Bombeiros), até o fogo apagar.
  const MAPA = require('../app/js/praca-mapa.js');
  let r = ligou, vez = 0;
  const limite = Date.now() + 70000;
  // O estado do evento no computador da instrutora (sem mexer em ninguém): no fim, o balde de um pode chegar depois que
  // o fogo já apagou, e aí a resposta é "não tem evento acontecendo".
  const estadoDoEvento = async () => ({ emergencia: (await A.evaluate(() => CE.api.chamar('praca:sincronizar', {}, Number.MAX_SAFE_INTEGER))).emergencia });
  while (r && r.emergencia && r.emergencia.status === 'ativo' && Date.now() < limite) {
    const p = vez++ % 2 ? p2 : p1;
    await ajuda(p, 'pegar', { x: 16, y: 13 }); await espera(1300);
    const f = (r.emergencia.focos || []).find((x) => x.forca > 0 && !x.eletrico);
    if (!f) { await espera(1000); r = await ajuda(p, 'pegar', { x: 16, y: 13 }); if (!r.emergencia) r = await estadoDoEvento(); continue; }
    const [x, y] = MAPA.pertoDoPonto(f.x, f.y)[0];
    const novo = await ajuda(p, 'entregar', { x, y, foco: f.id });
    r = novo.emergencia ? novo : await ajuda(p, 'pegar', { x: 16, y: 13 });
    if (!r.emergencia) r = await estadoDoEvento();
  }
  ok(r && r.emergencia && r.emergencia.status === 'salvo', `os dois apagaram foco por foco (e os Bombeiros o poste): ${r && r.emergencia && r.emergencia.status}`);
  ok(await ate(async () => /O fogo apagou!/.test(await p1.textContent(Z('.pr-emerg'))) && /O fogo apagou!/.test(await p2.textContent(Z('.pr-emerg')))), 'a turma apagou o fogo: o resultado aparece na tela dos dois');
  await p1.screenshot({ path: foto('praca-01d-incendio-apagado.png') });
  ok(await ate(() => Promise.resolve(['praca-brigada'].every((m) => ((lerDisco(`progresso-${idAna}.json`, {}).medalhas || {})[m]) && ((lerDisco(`progresso-${idBruno}.json`, {}).medalhas || {})[m]))), 10000), 'disco da instrutora: a Ana e o Bruno ganharam a medalha 🚒 Brigada da praça');

  // ================= Jogo da velha entre os dois computadores =================
  const mesa = (p, ...a) => p.evaluate((a) => CE.api.chamar('praca:mesa', ...a).then((m) => m, (e) => ({ erro: e.message })), a);
  await mesa(p1, 'sentar'); const m2 = await mesa(p2, 'sentar');
  ok(m2.X && m2.X.id === idAna && m2.O && m2.O.id === idBruno, 'Ana senta com ❌ e Bruno com ⭕, cada um no seu computador');
  const foraDaVez = await mesa(p2, 'jogar', 4);
  ok(/vez do outro/.test(foraDaVez.erro || ''), 'o Bruno não joga fora da vez');
  for (const [p, casa] of [[p1, 0], [p2, 3], [p1, 1], [p2, 4], [p1, 2]]) await mesa(p, 'jogar', casa);
  ok(await ate(async () => /Ana Souza ganhou de Bruno Lima no jogo da velha/.test(await p2.textContent(Z('.pr-log')))), 'PC 2: a conversa conta que a Ana ganhou do Bruno');
  ok(await ate(() => Promise.resolve(!!((lerDisco(`progresso-${idAna}.json`, {}).medalhas || {})['praca-velha'])), 10000), 'disco da instrutora: a Ana ganhou a medalha ❌ Bom de jogo');

  // ================= A instrutora entra na praça =================
  await jaViuAbertura(A);
  await A.evaluate(() => CE.janelas.abrir('praca'));
  ok(await ate(async () => !!(await A.$(Z(`.pr-gente [data-gente="${idAna}"]`))) && !!(await A.$(Z(`.pr-gente [data-gente="${idBruno}"]`)))), 'instrutora: "Na praça agora" mostra a Ana e o Bruno');
  ok(await ate(async () => (await A.textContent(Z('[data-acao="cidade"]'))).includes('2/9')), 'instrutora: vê a cidade da turma que está na praça (Manhã, 2 de 9)');
  // O final da novela: a instrutora revela no coreto e ele aparece na tela dos dois alunos.
  await A.click(Z('[data-acao="novela"]'));
  await A.click(Z('[data-opcao="revelar-final"]'));
  ok(await ate(async () => (await p1.isVisible(Z('.pr-final'))) && (await p2.isVisible(Z('.pr-final'))) && /o Zeca levou para consertar o motor/.test(await p2.textContent(Z('.pr-final')))), 'a instrutora revela o final no coreto: ele aparece na tela da Ana e do Bruno');
  await p2.screenshot({ path: foto('praca-01c-final-da-novela.png') });
  ok(await A.isVisible(Z('.pr-final')), 'na tela da instrutora o final também aparece (bom para mostrar no projetor)');
  for (const p of [A, p1, p2]) await p.click(Z('[data-acao="fechar-final"]'));
  ok(await ate(() => Promise.resolve(!!((lerDisco(`progresso-${idAna}.json`, {}).medalhas || {})['praca-detetive'])), 10000), 'disco da instrutora: a Ana ganhou a medalha 🔎 Detetive da novela');
  ok(((lerDisco('praca.json', {}).novela || {})['Manhã'] || {}).revelado === true, 'disco da instrutora: o capítulo revelado fica guardado');
  await A.click(Z('[data-acao="megafone"]'));
  await A.fill(Z('#pr-campo-megafone'), 'Bingo em 5 minutos!'); await A.press(Z('#pr-campo-megafone'), 'Enter');
  ok(await ate(async () => /Bingo em 5 minutos!/.test(await p1.textContent(Z('.pr-megafone'))) && /Bingo em 5 minutos!/.test(await p2.textContent(Z('.pr-megafone')))), 'megafone: o recado da instrutora aparece no mapa dos dois alunos');
  await p2.screenshot({ path: foto('praca-02-megafone.png') });
  // Mural e votação (guardados no computador da instrutora)
  await p1.evaluate(() => CE.api.chamar('praca:recado', 'Quem vai no bingo?'));
  ok((lerDisco('praca.json', {}).recados || []).some((r) => r.texto === 'Quem vai no bingo?' && r.de.id === idAna), 'disco da instrutora: o recado da Ana no mural');
  ok((await p2.evaluate(() => CE.api.chamar('praca:mural'))).recados.some((r) => r.texto === 'Quem vai no bingo?'), 'PC 2: o Bruno lê o recado da Ana no mural');
  for (const p of [p1, p2]) { await p.click(Z('[data-acao="cidade"]')); await p.click(Z('[data-aba="lote"]')); await p.click(Z('.pr-voto[data-voto="biblioteca"]')); }
  await espera(800);
  const votacao = await A.evaluate(() => CE.api.chamar('praca:votacao'));
  ok(votacao.total === 2 && votacao.opcoes.find((o) => o.id === 'biblioteca').votos === 2, 'votação: os dois votos chegam no computador da instrutora');
  await A.click(Z('[data-acao="cidade"]')); await A.click(Z('[data-aba="lote"]')); await A.click(Z('[data-acao="encerrar-votacao"]'));
  ok(await ate(async () => (await p1.$$eval(Z('.pr-rotulo'), (l) => l.map((e) => e.textContent).join('|'))).includes('Obra: Biblioteca nova')), 'encerrada a votação: o Lote da turma vira "Obra: Biblioteca nova" na tela da Ana');
  for (const p of [A, p1, p2]) await p.click(Z('.pr-dlg-fechar'));
  const campoEscondido = (p) => p.$eval(Z('.pr-chat .pr-digitar'), (e) => e.hidden);
  // Só frases prontas
  await A.click(Z('[data-acao="so-frases"]'));
  ok(await ate(async () => campoEscondido(p1)), 'só frases prontas: o campo de escrever some no computador da Ana');
  const livre = await p1.evaluate(() => CE.api.chamar('praca:falar', 'texto livre qualquer').then(() => 'aceitou', (e) => e.message));
  ok(/frases prontas/.test(livre), 'só frases prontas: texto livre é recusado pelo computador da instrutora');
  await A.click(Z('[data-acao="so-frases"]'));
  ok(await ate(async () => !(await campoEscondido(p1))), 'conversa livre de novo: o campo volta');
  // Silenciar (na lista de quem está na praça, que abre no "👥")
  await A.click(Z('[data-acao="gente"]'));
  await A.click(Z(`[data-silenciar="${idAna}"]`));
  ok(await ate(async () => /só ouvindo/.test(await p1.textContent(Z('.pr-nota')))), 'silenciada: a Ana vê que está só ouvindo');
  const calada = await p1.evaluate(() => CE.api.chamar('praca:falar', 'Bom dia!').then(() => 'aceitou', (e) => e.message));
  ok(/ouvindo/.test(calada), 'silenciada: a fala da Ana é recusada');
  await A.click(Z(`[data-silenciar="${idAna}"]`));
  ok(await ate(async () => !(await campoEscondido(p1))), 'a instrutora deixa a Ana falar de novo');
  await A.click(Z('[data-acao="gente"]'));
  // Fechar e abrir
  await A.click(Z('[data-acao="abrir-fechar"]'));
  ok(await ate(async () => (await p1.isVisible(Z('.pr-fechada'))) && (await p2.isVisible(Z('.pr-fechada')))), 'praça fechada: os dois alunos veem o aviso de praça fechada');
  await p1.screenshot({ path: foto('praca-03-fechada.png') });
  await A.click(Z('[data-acao="abrir-fechar"]'));
  ok(await ate(async () => (await p1.isHidden(Z('.pr-fechada'))) && (await p2.isHidden(Z('.pr-fechada')))), 'praça aberta de novo');
  // 3D ou 2D: a instrutora escolhe e a troca chega na hora em todos os computadores
  const em3d = (p) => p.evaluate(() => { const m = document.querySelector('.janela[data-app="praca"] .pr-mapa'); return !!m && m.classList.contains('iso') && !!m.querySelector('.pr-iso[data-lugar]'); });
  ok(await em3d(A) && await em3d(p1) && await em3d(p2), 'a Praça está em 3D (isométrica) nos três computadores: prédios e árvores em pé');
  await A.click(Z('[data-acao="visual"]'));
  ok(await ate(async () => !(await em3d(p1)) && !(await em3d(p2)) && !(await em3d(A))), 'a instrutora põe a Praça em 2D: a Ana e o Bruno passam a ver o mapa de cima');
  ok(lerDisco('praca.json', {}).visual === '2d', 'disco da instrutora: a escolha "2D" fica guardada');
  await A.click(Z('[data-acao="visual"]'));
  ok(await ate(async () => (await em3d(p1)) && (await em3d(p2))), 'e volta para 3D nos dois alunos');

  // ================= Chamar todos: quem saiu recebe o convite e vai para a fonte =================
  await p2.evaluate(() => CE.janelas.fecharTodas());
  ok(await ate(async () => !(await A.$(Z(`.pr-gente [data-gente="${idBruno}"]`)))), 'o Bruno fecha a praça e sai da lista da instrutora');
  await A.click(Z('[data-acao="chamar-todos"]'));
  const convite = await p2.waitForSelector('.praca-convite [data-acao="ir-para-praca"]', { timeout: 20000 }).then(() => true).catch(() => false);
  ok(convite, 'PC 2: o Bruno, fora da praça, recebe o convite "Todo mundo para a praça!"');
  if (convite) await p2.click('.praca-convite [data-acao="ir-para-praca"]');
  const naFonte = await ate(async () => { const e = await ondeEsta(p2, idBruno); return e && Math.hypot(e.x - 17.5, e.y - 13.5) < 3; }, 12000);
  ok(naFonte, 'o Bruno volta para a praça e vai para perto da fonte');
  const anaNaFonte = await ate(async () => { const e = await ondeEsta(p1, idAna); return e && Math.hypot(e.x - 17.5, e.y - 13.5) < 3; }, 12000);
  ok(anaNaFonte, 'a Ana, que estava na praça, também vai para perto da fonte');
  await A.screenshot({ path: foto('praca-04-instrutora.png') });

  // ================= Moedas: cada um começa com zero e ganha com o que faz =================
  const carteiraDe = (id) => (lerDisco(`progresso-${id}.json`, {}).carteira) || { saldo: 0, extrato: [] };
  ok(await ate(() => Promise.resolve(carteiraDe(idAna).extrato.some((x) => x.tipo === 'evento') && carteiraDe(idAna).extrato.some((x) => x.tipo === 'aula') && carteiraDe(idAna).extrato.some((x) => x.tipo === 'final')), 10000),
    `disco da instrutora: as moedas da Ana (${carteiraDe(idAna).saldo}) vieram das aulas, do final da novela e do incêndio`);
  const ruaInstrutora = await A.evaluate(() => CE.api.chamar('praca:cidade', 'Manhã'));
  ok(ruaInstrutora.rua.find((x) => x.id === idAna).moedas === carteiraDe(idAna).saldo && typeof ruaInstrutora.rua.find((x) => x.id === idBruno).moedas === 'number', 'instrutora: a Rua da Turma mostra as moedas de cada aluno');
  const ruaBruno = await p2.evaluate(() => CE.api.chamar('praca:cidade'));
  ok(ruaBruno.rua.find((x) => x.id === idAna).moedas === undefined && ruaBruno.rua.find((x) => x.id === idBruno).moedas === carteiraDe(idBruno).saldo, 'o Bruno vê só as moedas dele');
  ok(await p1.isVisible('#status-moedas') && (await p1.textContent('#status-moedas')).includes(String(carteiraDe(idAna).saldo)), 'PC 1: o saldo da Ana aparece na barra de tarefas (💰)');

  // ================= Hora da Praça e eventos especiais =================
  await p2.evaluate(() => CE.janelas.fecharTodas());
  await espera(1500);
  await A.evaluate(() => CE.api.chamar('praca:configurar-horario', { fins: ['17:00'], dias: [0, 1, 2, 3, 4, 5, 6] }));
  await A.evaluate(() => CE.api.chamar('praca:testar-hora'));
  const conviteHora = await p2.waitForSelector('.praca-convite.hora [data-acao="ir-para-praca"]', { timeout: 20000 }).then(() => true).catch(() => false);
  ok(conviteHora && /Hora da Praça/.test(await p2.textContent('.praca-convite')), 'PC 2: o Bruno, fora da praça, recebe o convite "⏰ Hora da Praça Escola!"');
  ok(await ate(async () => /Hora da Praça Escola/.test(await p2.textContent('#prof-conversa'))), 'PC 2: o Professor Virtual chama o Bruno para a praça (no balão dele)');
  if (conviteHora) await p2.click('.praca-convite [data-acao="ir-para-praca"]');
  ok(await ate(async () => (await p2.isVisible(Z('[data-acao="hora"]'))) && (await p1.isVisible(Z('[data-acao="hora"]')))), 'nos dois computadores, a pílula ⏰ mostra quanto falta para a aula acabar');
  const saldoAntes = carteiraDe(idAna).saldo;
  await p1.evaluate(async () => { await CE.carteira.gastar(10, 'Vaquinha: festa'); return CE.api.chamar('praca:doar', 'festa', 10); });
  ok(await ate(() => Promise.resolve(carteiraDe(idAna).saldo === saldoAntes - 10)), `a Ana deu 10 moedas para a festa (saldo ${saldoAntes} → ${carteiraDe(idAna).saldo}, no disco da instrutora)`);
  const lojaBruno = await p2.evaluate(() => CE.api.chamar('praca:loja'));
  ok(lojaBruno.eventos.find((e) => e.id === 'festa').juntado === 10, 'PC 2: o Bruno vê a vaquinha da festa com as 10 moedas da Ana');
  await A.evaluate(() => CE.api.chamar('praca:especial-iniciar', 'festa'));
  ok(await ate(async () => /Festa com fogos/.test(await p1.textContent(Z('.pr-especial'))) && /Festa com fogos/.test(await p2.textContent(Z('.pr-especial')))), 'a festa (conduzida pelo Professor Virtual) aparece na tela dos dois');
  ok(await ate(async () => !(await p1.$eval(Z('.pr-p[data-pessoa="professor-virtual"]'), (e) => e.classList.contains('fora')))), 'o Professor Virtual aparece no coreto');
  const semNull = (pg) => pg.evaluate(() => {
    const w = document.querySelector('.janela[data-app="praca"]');
    const tw = document.createTreeWalker(w || document.body, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) if (/(^|\s)(null|undefined)(\s|$)/.test(n.nodeValue)) return false;
    return true;
  });
  ok((await semNull(p1)) && (await semNull(p2)), 'nenhum "null" ou "undefined" na tela da praça durante o evento especial');
  await A.evaluate(() => CE.api.chamar('praca:especial-encerrar'));

  // ================= Onde os dados ficaram =================
  const disco = lerDisco('praca.json', {});
  ok(disco.votacao && disco.votacao.encerrada && disco.votacao.vencedor === 'biblioteca', 'disco da instrutora: a votação encerrada com a Biblioteca nova');
  const prAna = lerDisco(`progresso-${idAna}.json`, {});
  ok(prAna.praca && prAna.praca.visitou && prAna.medalhas && prAna.medalhas['praca-visita'], 'disco da instrutora: a medalha ⛲ Passeio na praça da Ana');
  const locais = pcs.flatMap(({ D }) => fs.readdirSync(path.join(D, 'dados')).filter((f) => f !== 'sala.json'));
  ok(!locais.length, `nada ficou guardado nos computadores dos alunos${locais.length ? ': ' + locais.join(', ') : ''}`);
  await p1.evaluate(() => CE.janelas.fecharTodas());
  ok(await ate(async () => !(await A.$(Z(`.pr-gente [data-gente="${idAna}"]`)))), 'a Ana fecha a praça e sai da lista na hora');
  const relevantes = erros.filter((e) => !/net::ERR|Failed to load resource/.test(e));
  ok(!relevantes.length, 'sem erros nas telas' + (relevantes.length ? ': ' + relevantes.slice(0, 5).join(' | ') : ''));
  await Promise.all([I.app, ...pcs.map((x) => x.app)].map((a) => a.close().catch(() => {})));
  console.log(`\nCapturas de tela: ${TELAS}`);
  console.log(falhas ? `FALHAS ${falhas}` : 'FALHAS 0');
  process.exit(falhas ? 1 : 0);
})().catch(async (e) => { console.error(e); console.log('FALHAS 1'); process.exit(1); });
