// A turma inteira usando a Praça Escola ao mesmo tempo, com o programa de verdade (Electron): 1 computador da
// instrutora (servidor da sala) e 12 computadores de aluno, cada um com a sua pasta de dados, entrando pela tela de login.
// É o ensaio geral para a sala da igreja. Confere, com os 12 juntos:
//  1. Praça: os 12 aparecem para todos; cada um cumprimenta e acena; o megafone da instrutora chega em todos.
//  2. Eventos coletivos: incêndio na lata de lixo, enchente do Rio Madeira e temporal. Os 12 ligam para o número certo,
//     respondem a pergunta e carregam balde/areia/mercadoria até salvar a praça.
//  3. Tum-Tum em turma: 12 numa sala só, 10 rodadas; o pódio ganha moedas e todos ganham no Banco dos Jogos.
//  4. RH: a instrutora abre a seleção com 3 vagas; os 12 entram, fazem as 5 provas; só os 3 melhores são contratados e
//     recebem; os outros 9 veem "Não foi desta vez"; todos veem que a aula terminou.
//  5. "Uma semana depois": todos os computadores fecham e abrem de novo; os contratados continuam guardados; enquanto
//     fazem a Digitação (fora da Praça), só os 3 recebem o COMUNICADO URGENTE do RH, batem o ponto, digitam as 3 ordens de
//     serviço da área e recebem o salário. Um deles adia ("daqui a pouco") e a instrutora chama de novo pelo painel.
//
//   xvfb-run -a npm run teste:turma12        (porta 47133; uns 5 GB de memória; leva uns 15 minutos)
const { _electron: electron } = require('playwright-core');
const fs = require('fs'); const os = require('os'); const path = require('path');
const CODIGO = '771204', PORTA = Number(process.env.PORTA || 47133), URL = `http://127.0.0.1:${PORTA}`;
const EXE = require('electron');
const APP = path.join(__dirname, '..');
const MAPA = require('../app/js/praca-mapa.js');
const RAIZ = fs.mkdtempSync(path.join(os.tmpdir(), 'computador-escola-teste-turma12-'));
const TELAS = path.join(RAIZ, 'telas');
const foto = (nome) => path.join(TELAS, nome);
const NOMES = ['Ana Souza', 'Bruno Lima', 'Carla Dias', 'Diego Rocha', 'Elisa Melo', 'Fábio Nunes', 'Gabi Torres', 'Heitor Ramos', 'Iara Castro', 'João Pires', 'Kátia Freitas', 'Lucas Moura'];
const TURMA = 'Igreja';
const ALUNOS = NOMES.map((nome, i) => ({ nome, turma: TURMA, senha: `senha${String(i + 1).padStart(2, '0')}`, k: i }));
let falhas = 0;
const ok = (c, m) => { console.log(`${c ? '✔' : '✘'} [${T()}] ${m}`); if (!c) { falhas++; process.exitCode = 1; } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const inicio = Date.now(); const T = () => `${Math.round((Date.now() - inicio) / 1000)}s`;
const erros = [];
const relatorio = []; // o que aconteceu, para o relatório
fs.mkdirSync(TELAS, { recursive: true });
const pastaPc = (nome) => { const d = path.join(RAIZ, nome); fs.mkdirSync(path.join(d, 'dados'), { recursive: true }); return d; };
const DI = pastaPc('instrutor');
fs.writeFileSync(path.join(DI, 'dados', 'sala.json'), JSON.stringify({ modo: 'servidor', codigo: CODIGO, porta: PORTA }));
const pastas = ALUNOS.map((a, i) => { const D = pastaPc(`aluno-${i + 1}`); fs.writeFileSync(path.join(D, 'dados', 'sala.json'), JSON.stringify({ modo: 'aluno', servidor: URL, codigo: CODIGO })); return D; });
const ENV = { CE_RH_ESCALA: '0.15', CE_RH_TREINO: '9000', CE_RH_CONTAGEM: '6000', CE_SEM_IA: '1' };
const abrir = async (D, rotulo) => {
  const app = await electron.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', `--user-data-dir=${path.join(D, 'perfil')}`, APP, '--janela'], env: { ...process.env, ...ENV, PORTABLE_EXECUTABLE_DIR: D }, timeout: 180000 });
  const p = await app.firstWindow(); await p.setViewportSize({ width: 1366, height: 768 });
  p.on('pageerror', (e) => erros.push(`${rotulo}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/net::ERR|Failed to load resource|fonts\.g/.test(m.text())) erros.push(`${rotulo} (console): ${m.text().slice(0, 200)}`); });
  return { app, p };
};
function portaLivre(porta) {
  return new Promise((resolver) => { const s = require('net').createServer(); s.once('error', () => resolver(false)); s.listen(porta, '0.0.0.0', () => s.close(() => resolver(true))); });
}
const J = (app, s) => `.janela[data-app="${app}"] ${s}`;
const Z = (s) => J('praca', s);
const R = (s) => J('rh', s);
const X = (s) => J('expediente', s);
const ate = async (f, ms = 8000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await f().catch(() => false)) return true; await espera(300); } return false; };
const api = (p, canal, ...a) => p.evaluate(([c, a]) => CE.api.chamar(c, ...a).then((r) => r, (e) => ({ erro: e.message })), [canal, a]);
const primeiro = (n) => n.split(' ')[0];

async function entrar(p, aluno) {
  await p.waitForSelector('.login-usuario', { timeout: 120000 });
  await p.click(`.login-usuario:has(.login-nome:text-is("${aluno.nome}"))`);
  await p.fill('.login-caixa input', aluno.senha); await p.keyboard.press('Enter');
  await p.waitForSelector('#professor .prof-cartao', { timeout: 120000 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { if (CE.professor.pararLicao) CE.professor.pararLicao(); CE.janelas.fecharTodas(); sessionStorage.setItem('ce-praca-maquete', '1'); });
}
async function abrirInstrutora(primeiraVez) {
  const I = await abrir(DI, 'instrutora'); const A = I.p;
  if (primeiraVez) {
    const c = A.locator('.login-caixa input'); await c.nth(0).fill('Professora Rita'); await c.nth(1).fill('1234'); await c.nth(2).fill('1234');
    await A.click('text=Cadastrar e entrar');
  } else {
    await A.waitForSelector('.login-usuario', { timeout: 120000 });
    await A.click('.login-usuario:has(.login-nome:text-is("Professora Rita"))');
    await A.fill('.login-caixa input', '1234'); await A.keyboard.press('Enter');
  }
  await A.waitForSelector('#professor .prof-cartao', { timeout: 120000 });
  await A.evaluate(() => { if (CE.professor.pararLicao) CE.professor.pararLicao(); CE.janelas.fecharTodas(); sessionStorage.setItem('ce-praca-maquete', '1'); });
  return I;
}
// Abre os 12 computadores (de 4 em 4, para não sufocar a máquina do teste) e cada aluno entra pela tela de login.
async function abrirAlunos() {
  const pcs = [];
  for (let i = 0; i < ALUNOS.length; i += 4) {
    pcs.push(...await Promise.all(ALUNOS.slice(i, i + 4).map(async (a) => { const x = await abrir(pastas[a.k], `PC ${a.k + 1} (${primeiro(a.nome)})`); await entrar(x.p, a); return { ...x, a }; })));
  }
  return pcs;
}
const fecharTudo = (lista) => Promise.all(lista.map((x) => x.app.close().catch(() => {})));

(async () => {
  if (!(await portaLivre(PORTA))) { console.error(`A porta ${PORTA} já está em uso (use PORTA=47199 npm run teste:turma12).`); process.exit(1); }
  // ================= A instrutora cadastra a turma =================
  let I = await abrirInstrutora(true); let A = I.p;
  for (const a of ALUNOS) { const r = await api(A, 'usuarios:criar', { nome: a.nome, turma: a.turma, segredo: a.senha }); if (r && r.erro) ok(false, `cadastro de ${a.nome}: ${r.erro}`); }
  ok((await api(A, 'usuarios:listar')).filter((u) => u.papel === 'aluno').length === 12, 'a instrutora cadastra os 12 alunos da turma "Igreja"');
  let pcs = await abrirAlunos();
  ok(pcs.length === 12, 'os 12 computadores de aluno abrem e cada aluno entra com o seu nome e a sua senha');
  const ids = {};
  for (const x of pcs) ids[x.a.nome] = await x.p.evaluate(() => CE.sessao.usuario.id);
  const todos = (f) => Promise.all(pcs.map((x) => f(x.p, x.a)));
  ok(await ate(async () => (await api(A, 'sala:turma')).alunos.filter((x) => x.usuario.papel !== 'instrutor').length === 12, 30000), 'a Sala ao vivo da instrutora mostra os 12 conectados');

  // ================= 1. A Praça com os 12 =================
  await todos((p) => p.evaluate(() => CE.janelas.abrir('praca')));
  await todos((p) => p.waitForSelector(Z('.pr-mapa'), { timeout: 60000 }));
  await todos((p) => p.click(Z('.pr-maquete-pular'), { timeout: 3000 }).catch(() => {}));
  const pessoasVistas = async (p) => ((await api(p, 'praca:sincronizar', {}, 0)).pessoas || []).filter((x) => Object.values(ids).includes(x.id)).length;
  ok(await ate(async () => (await Promise.all(pcs.map((x) => pessoasVistas(x.p)))).every((n) => n === 12), 40000), 'na Praça, cada um dos 12 computadores vê os 12 alunos');
  await pcs[0].p.screenshot({ path: foto('turma12-01-praca.png') });
  // cada um cumprimenta e acena
  await todos(async (p) => { await p.click(Z('[data-acao="conversa"]')).catch(() => {}); await p.click(Z('.pr-chip[data-frase="Bom dia!"]')); });
  await todos((p) => p.click(Z('.pr-gesto[data-gesto="acenar"]')).catch(() => {}));
  const ouviu = await ate(async () => { const log = await pcs[11].p.textContent(Z('.pr-log')); return NOMES.filter((n) => log.includes(`${n}: Bom dia!`)).length >= 11; }, 20000);
  ok(ouviu, 'conversa: o "Bom dia!" de cada colega chega no computador do Lucas (o 12º)');
  // megafone
  await api(A, 'praca:megafone', 'Atenção turma: daqui a pouco tem treino de brigada!');
  ok(await ate(async () => (await Promise.all(pcs.map(async (x) => /treino de brigada/.test(await x.p.textContent(Z('.pr-megafone')).catch(() => ''))))).every(Boolean), 15000), 'megafone: o recado da instrutora aparece nos 12 computadores');
  relatorio.push('Praça: os 12 se viram, conversaram, acenaram e receberam o megafone.');

  // ================= 2. Eventos coletivos =================
  const LIGAR = { incendio: '193', rio: '199', chuva: '76800000' }, CERTA = { incendio: 0, rio: 1, chuva: 1 };
  const zona = (z) => { const t = MAPA.ZONAS[z]; const [x, y] = t[Math.floor(t.length / 2)]; return { x, y }; };
  // Cada aluno no ritmo de uma pessoa: anda até onde pega a ajuda e até onde entrega na velocidade do boneco (5 quadrinhos
  // por segundo, como na tela) e leva quase 1 segundo para clicar.
  const PASSO = 5;
  async function brigadista(p, tipo, ate) {
    const ajuda = (acao, dado) => api(p, 'praca:emergencia-acao', acao, dado);
    let onde = { x: 18, y: 16 };
    const andar = async (para) => { await espera((Math.hypot(para.x - onde.x, para.y - onde.y) / PASSO) * 1000 + 600 + Math.random() * 500); onde = para; };
    await espera(Math.random() * 4000); // cada um lê o alarme no seu tempo
    let r = await ajuda('ligar', { resposta: LIGAR[tipo] }); await espera(1500); await ajuda('pergunta', { resposta: CERTA[tipo] });
    let e = r.emergencia;
    while (Date.now() < ate && e && e.status === 'ativo') {
      const fonte = tipo === 'incendio' ? zona('fonte') : tipo === 'chuva' ? zona('feira') : zona((e.fontes || []).includes('caminhao') ? 'caminhao' : (e.fontes || ['obra'])[0]);
      await andar(fonte);
      r = await ajuda('pegar', fonte);
      if (r.erro) { if (/Não tem nenhum evento/.test(r.erro)) break; await espera(700); continue; }
      e = r.emergencia;
      let destino;
      if (tipo === 'incendio') { const f = (e.focos || []).find((x) => x.forca > 0 && !x.eletrico); if (!f) { await espera(800); continue; } const [x, y] = MAPA.pertoDoPonto(f.x, f.y)[0]; destino = { x, y, foco: f.id }; }
      else destino = zona(tipo === 'rio' ? 'barreira' : 'estacao');
      await andar(destino);
      r = await ajuda('entregar', destino);
      if (r.emergencia) e = r.emergencia;
      if (tipo === 'chuva' && e && e.quedas) for (const q of e.quedas.filter((x) => !x.avisada)) {
        const [vx, vy] = MAPA.pertoDoPonto(q.tiles[0][0], q.tiles[0][1], 2.4)[0];
        const av = await ajuda('avisar', { x: vx, y: vy, queda: q.id }); if (av.emergencia) e = av.emergencia;
      }
      if (r.erro && /Não tem nenhum evento/.test(r.erro)) break;
    }
  }
  const estadoEmerg = async () => (await api(A, 'praca:sincronizar', {}, Number.MAX_SAFE_INTEGER)).emergencia;
  for (const [tipo, titulo, salvo] of [['incendio', 'Incêndio', /fogo apagou/i], ['rio', 'Rio Madeira', /barreira segurou/i], ['chuva', 'chuva forte', /mercadoria ficou seca/i]]) {
    const ini = await api(A, 'praca:emergencia-iniciar', tipo);
    ok(ini && ini.status === 'ativo', `a instrutora dispara o evento: ${titulo}${ini && ini.erro ? ' (' + ini.erro + ')' : ''}`);
    ok(await ate(async () => (await Promise.all(pcs.map(async (x) => new RegExp(titulo, 'i').test(await x.p.textContent(Z('.pr-emerg')).catch(() => ''))))).every(Boolean), 20000), `o alarme "${titulo}" aparece nos 12 computadores`);
    const t0 = Date.now();
    await Promise.all(pcs.map((x) => brigadista(x.p, tipo, Date.now() + 170000)));
    let fim = null; await ate(async () => { fim = await estadoEmerg(); return fim && fim.status !== 'ativo'; }, 15000);
    ok(fim && fim.status === 'salvo', `${titulo}: os 12 trabalharam juntos e salvaram a praça em ${Math.round((Date.now() - t0) / 1000)} s (${fim && fim.status})`);
    ok(await ate(async () => (await Promise.all(pcs.map(async (x) => salvo.test(await x.p.textContent(Z('.pr-emerg')).catch(() => ''))))).filter(Boolean).length >= 11, 12000), `${titulo}: o resultado aparece na tela de todos`);
    relatorio.push(`Evento "${titulo}": ${fim && fim.status === 'salvo' ? 'salvo' : 'NÃO salvo'} pelos 12 em ${Math.round((Date.now() - t0) / 1000)} s (andando no ritmo do boneco).`);
    await pcs[3].p.screenshot({ path: foto(`turma12-02-${tipo}.png`) });
    if (fim && fim.status === 'ativo') await api(A, 'praca:emergencia-encerrar');
    await espera(9000); // o resultado fica um tempo na tela antes do próximo evento
  }

  // ================= 3. Tum-Tum com os 12 numa sala =================
  await todos((p) => p.evaluate(() => { CE.janelas.fecharTodas(); CE.janelas.abrir('tumtum'); }));
  const quadros = await Promise.all(pcs.map(async (x) => {
    await x.p.waitForSelector(J('tumtum', 'iframe[data-tumtum="quadro"]'), { timeout: 30000 });
    let F = null;
    await ate(async () => { F = x.p.frames().find((f) => /tumtum\/index\.html/.test(f.url())); return !!F && await F.evaluate(() => typeof sala !== 'undefined' && !!document.querySelector('#turma')); }, 30000);
    return F;
  }));
  ok(quadros.every(Boolean), 'o Tum-Tum abre nos 12 computadores');
  await quadros[0].click('#turma'); await quadros[0].click('#criar');
  await ate(async () => /^\d{4}$/.test(await quadros[0].textContent('#codigo')), 15000);
  const cod = await quadros[0].textContent('#codigo');
  for (const F of quadros.slice(1)) { await F.click('#turma'); await F.fill('#cod', cod); await F.click('#entrar'); }
  ok(await ate(async () => (await quadros[0].$$('#gente li')).length === 12, 30000), `a Ana cria a sala ${cod} e os outros 11 entram com o código: 12 na sala`);
  await quadros[0].click('#largada');
  for (let n = 0; n < 10; n++) {
    if (!(await ate(async () => quadros[0].evaluate((k) => sala && sala.fase === 'pergunta' && sala.n === k, n), 30000))) { ok(false, `a rodada ${n + 1} começa`); break; }
    await Promise.all(quadros.map(async (F, k) => {
      await ate(async () => F.evaluate((r) => sala && sala.fase === 'pergunta' && sala.n === r, n), 10000);
      await espera(k * 120); // os primeiros respondem mais rápido
      await ate(() => F.evaluate((acerta) => { if (!sala || sala.fase !== 'pergunta' || sala.escolha !== null) return false; const bpm = porNome.get(sala.pergunta.nome).bpm; responder(acerta ? bpm : sala.pergunta.opcoes.find((v) => v !== bpm)); return true; }, k < 8 || n % 2 === 0), 6000);
    }));
    await ate(async () => quadros[0].evaluate((r) => sala && (sala.n > r || sala.fase !== 'pergunta'), n), 30000);
  }
  ok(await ate(async () => quadros[0].evaluate(() => sala && sala.fase === 'fim'), 40000), 'as 10 rodadas com 12 jogadores terminam');
  await ate(async () => (await Promise.all(quadros.map(async (F) => /Banco dos Jogos/.test(await F.textContent('#pontos'))))).every(Boolean), 20000);
  const fins = await Promise.all(quadros.map((F) => F.textContent('#pontos')));
  const podio = fins.filter((t) => /lugar: \+\d+ moedas/.test(t)).length;
  ok(podio === 3 && fins.every((t) => /Banco dos Jogos/.test(t)), `Tum-Tum: 3 no pódio ganham moedas e os 12 ganham no Banco dos Jogos (${podio} no pódio)`);
  relatorio.push(`Tum-Tum: 12 numa sala, 10 rodadas; ${podio} no pódio com moedas, os 12 receberam no Banco dos Jogos.`);
  await pcs[0].p.screenshot({ path: foto('turma12-03-tumtum.png') });
  await todos((p) => p.evaluate(() => CE.janelas.fecharTodas()));

  // ================= 4. RH: 3 vagas para 12 candidatos =================
  await A.evaluate(() => CE.janelas.abrir('rh'));
  await A.waitForSelector(R('[data-acao="rh-abrir"]'), { timeout: 15000 });
  ok(await A.inputValue(R('[data-campo="rh-vagas"]')) === '3', 'na tela do RH, a seleção vem com 3 vagas');
  await A.fill(R('[data-campo="rh-turma"]'), TURMA);
  await A.click(R('[data-acao="rh-abrir"]'));
  ok(await ate(async () => /Escrevente do Cartório/.test(await A.textContent(R('[data-rh="vaga"]'))), 8000), 'a instrutora abre a seleção "Escrevente do Cartório" (3 vagas)');
  await todos((p) => p.evaluate(() => CE.janelas.abrir('rh')));
  await todos(async (p) => { await p.waitForSelector(R('[data-acao="rh-entrar"]'), { timeout: 30000 }); await p.click(R('[data-acao="rh-entrar"]')); });
  ok(await ate(async () => (await api(A, 'rh:estado')).participantes.length === 12, 20000), 'os 12 entram na sala do RH');
  ok(await ate(async () => (await Promise.all(pcs.map((x) => x.p.isVisible(R('[data-rh="contagem"]'))))).filter(Boolean).length >= 10, 15000), 'com todos dentro, a contagem começa sozinha (sem a instrutora clicar)');
  ok(/3 vagas/.test(await pcs[0].p.textContent(R('[data-rh="abertura"]')).catch(() => '')), 'o Professor Escola avisa: "São 3 vagas"');
  const estado = (p) => api(p, 'rh:estado');
  const provaAte = async (n) => ate(async () => { const e = await estado(A); return e.fase === 'prova' && e.indice === n; }, 40000);
  const qualidade = (k) => Math.max(0.05, 1 - k * 0.08); // a Ana é a mais caprichosa; o Lucas, o que menos fez
  for (let i = 0; i < 5; i++) {
    ok(await provaAte(i), `prova ${i + 1} começa nos 12 computadores ao mesmo tempo`);
    if (i === 0) await espera(3000);
    await Promise.all(pcs.map(async (x) => {
      const e = await estado(x.p), q = qualidade(x.a.k), c = e.conteudo || {};
      let d;
      if (i === 0) d = { texto: c.ditado.slice(0, Math.round(c.ditado.length * q)) };
      else if (i === 1) d = { texto: c.copia.slice(0, Math.round(200 * q)) };
      else if (i === 2) d = { linhas: c.a.map((l, j) => (l !== c.b[j] ? j : -1)).filter((j) => j >= 0).slice(0, Math.round(4 * q)) };
      else d = { respostas: [0, 0, 0, 0, 0] };
      const r = await api(x.p, 'rh:responder', { prova: i, ...d });
      if (r && r.erro) ok(false, `${x.a.nome} prova ${i + 1}: ${r.erro}`);
    }));
    if (i === 1) await pcs[0].p.screenshot({ path: foto('turma12-04-rh-prova.png') });
  }
  ok(await ate(async () => (await estado(A)).fase === 'fim', 60000), 'a seleção termina e o RH confere as 12 provas');
  const res = (await estado(A)).resultado;
  const contratados = res.ranking.filter((x) => x.contratado).map((x) => x.nome);
  ok(contratados.length === 3 && contratados.join() === 'Ana Souza,Bruno Lima,Carla Dias', `só os 3 melhores são contratados: ${contratados.join(', ')}`);
  ok(res.ranking.filter((x) => !x.contratado).every((x) => x.pagamento === 0), 'os outros 9 não recebem pagamento');
  const telaFim = await Promise.all(pcs.map(async (x) => {
    await ate(async () => (await x.p.isVisible(R('[data-rh="contratado"]'))) || (await x.p.isVisible(R('[data-rh="nao-contratado"]'))), 15000);
    return { a: x.a, sim: await x.p.isVisible(R('[data-rh="contratado"]')), nao: await x.p.isVisible(R('[data-rh="nao-contratado"]')), fim: await x.p.isVisible(R('[data-rh="aula-encerrada"]')) };
  }));
  ok(telaFim.filter((t) => t.a.k < 3).every((t) => t.sim) && telaFim.filter((t) => t.a.k >= 3).every((t) => t.nao), 'a Ana, o Bruno e a Carla veem "Você foi contratado!"; os outros 9 veem "Não foi desta vez"');
  ok(telaFim.every((t) => t.fim), 'nos 12 computadores aparece "A aula de hoje terminou"');
  ok(await ate(async () => /Contratados \(3 de 3 vagas\)/.test(await A.textContent(R('[data-rh="contratados"]'))), 8000), 'a instrutora vê os 3 contratados');
  await pcs[0].p.screenshot({ path: foto('turma12-05-rh-contratada.png') });
  await pcs[5].p.screenshot({ path: foto('turma12-06-rh-nao-contratado.png') });
  await A.screenshot({ path: foto('turma12-07-rh-instrutora.png') });
  const bancos = await Promise.all(pcs.map((x) => api(x.p, 'placar:banco')));
  const rhPago = bancos.map((b) => (b.extrato || []).filter((e) => /^RH:/.test(e.motivo)).reduce((s, e) => s + e.centavos, 0));
  ok(rhPago.slice(0, 3).every((v) => v > 0) && rhPago.slice(3).every((v) => v === 0), `o pagamento do RH caiu só para os 3 (R$ ${rhPago.slice(0, 3).map((v) => (v / 100).toFixed(2)).join(', R$ ')})`);
  relatorio.push(`RH: 12 candidatos, 3 vagas. Contratados: ${contratados.join(', ')} (pagos R$ ${rhPago.slice(0, 3).map((v) => (v / 100).toFixed(2)).join(', R$ ')}). Os outros 9 viram "Não foi desta vez" e não receberam.`);
  ok(fs.existsSync(path.join(DI, 'dados', 'rh-expediente.json')), 'os contratados ficam guardados no disco da instrutora');

  // ================= 5. Uma semana depois: o expediente =================
  await fecharTudo([...pcs, I]);
  const arq = path.join(DI, 'dados', 'rh-expediente.json');
  const doc = JSON.parse(fs.readFileSync(arq, 'utf8'));
  for (const c of Object.values(doc.contratados)) c.contratadoEm -= 7 * 86400000; // a seleção foi há uma semana
  fs.writeFileSync(arq, JSON.stringify(doc)); fs.copyFileSync(arq, arq + '.bak');
  I = await abrirInstrutora(false); A = I.p;
  pcs = await abrirAlunos();
  ok(pcs.length === 12, 'uma semana depois: os 13 computadores abrem de novo e os 12 alunos entram');
  await A.evaluate(() => CE.janelas.abrir('rh'));
  await A.waitForSelector(R('[data-acao="rh-funcionarios"]'), { timeout: 15000 });
  await A.click(R('[data-acao="rh-funcionarios"]'));
  ok(await ate(async () => (await A.$$(X('[data-funcionario]'))).length === 3, 10000), 'a instrutora abre "Funcionários e expediente": os 3 contratados continuam lá');
  // para o teste não esperar 10 minutos de aula, a instrutora deixa o chamado logo de cara
  await A.fill(X('[data-campo="exp-espera"]'), '0'); await A.dispatchEvent(X('[data-campo="exp-espera"]'), 'change');
  ok(await ate(async () => (await api(A, 'expediente:painel')).esperaMin === 0, 8000), 'a instrutora muda a espera do chamado automático para 0 minuto');
  await A.screenshot({ path: foto('turma12-08-painel.png') });
  // os 12 fazem o exercício normal (Digitação), fora da Praça
  await Promise.all(pcs.map((x) => x.p.evaluate(() => CE.janelas.abrir('digitacao'))));
  for (const x of pcs) await x.p.evaluate(() => CE.sala && CE.sala.avisarAgora && CE.sala.avisarAgora());
  const chamados = await Promise.all(pcs.map((x) => (x.a.k < 3 ? ate(() => x.p.isVisible('.expediente-chamado'), 30000) : Promise.resolve(false))));
  ok(chamados.slice(0, 3).every(Boolean), 'na Digitação, a Ana, o Bruno e a Carla recebem o COMUNICADO URGENTE do RH');
  ok(/Ana, o RH chamou você para prestar o seu horário de trabalho/.test(await pcs[0].p.textContent('.expediente-chamado')), 'o texto: "Ana, o RH chamou você para prestar o seu horário de trabalho!" (Cartório)');
  await pcs[0].p.screenshot({ path: foto('turma12-09-comunicado-urgente.png') });
  await espera(10000);
  const outros = await Promise.all(pcs.slice(3).map((x) => x.p.isVisible('.expediente-chamado')));
  ok(outros.every((v) => !v), 'os outros 9 continuam a Digitação: ninguém mais recebe o chamado');
  // a Carla adia; a Ana e o Bruno vão trabalhar
  await pcs[2].p.click('[data-acao="expediente-depois"]');
  for (const [x, q] of [[pcs[0], 1], [pcs[1], 0.6]]) {
    await x.p.click('[data-acao="ir-trabalhar"]');
    await x.p.waitForSelector(X('[data-acao="exp-comecar"]'), { timeout: 15000 });
    await x.p.click(X('[data-acao="exp-comecar"]'));
    await x.p.waitForSelector(X('textarea[data-ordem="2"]'), { timeout: 15000 });
    const modelos = await x.p.$$eval(X('[data-exp="modelo"]'), (els) => els.map((e) => e.textContent));
    for (let i = 0; i < 3; i++) await x.p.type(X(`textarea[data-ordem="${i}"]`), modelos[i].slice(0, Math.round(modelos[i].length * q)), { delay: 0 });
    if (x === pcs[0]) await x.p.screenshot({ path: foto('turma12-10-expediente.png') });
    await x.p.click(X('[data-acao="exp-entregar"]'));
  }
  ok(await ate(async () => /Expediente cumprido/.test(await pcs[0].p.textContent(X('[data-exp="resultado"]'))), 10000), 'a Ana bate o ponto, digita as 3 ordens de serviço do Cartório e entrega: "Expediente cumprido!"');
  const ea = await api(pcs[0].p, 'expediente:meu'), eb = await api(pcs[1].p, 'expediente:meu');
  ok(ea.nota === 100 && ea.pagamento === 3000, `a Ana copiou tudo certo: nota ${ea.nota}, salário R$ ${(ea.pagamento / 100).toFixed(2)}`);
  ok(eb.nota > 40 && eb.nota < 80 && eb.pagamento === eb.nota * 30, `o Bruno fez uma parte: nota ${eb.nota}, salário R$ ${(eb.pagamento / 100).toFixed(2)}`);
  const bancoAna = await api(pcs[0].p, 'placar:banco');
  ok((bancoAna.extrato || []).some((e) => /Expediente no Cartório/.test(e.motivo) && e.centavos === 3000), 'o salário do expediente aparece no extrato do Banco dos Jogos da Ana');
  await pcs[0].p.screenshot({ path: foto('turma12-11-expediente-fim.png') });
  ok(!(await pcs[2].p.isVisible('.expediente-chamado')), 'a Carla adiou: o comunicado sai da tela dela');
  // a instrutora chama a Carla de novo pelo painel
  await A.click(X(`[data-funcionario="${ids['Carla Dias']}"] [data-acao="exp-chamar-um"]`));
  await pcs[2].p.evaluate(() => CE.sala.avisarAgora());
  ok(await ate(() => pcs[2].p.isVisible('.expediente-chamado'), 20000), 'a instrutora clica em "📣 Chamar" na Carla: o comunicado volta na hora');
  await pcs[2].p.click('[data-acao="ir-trabalhar"]'); await pcs[2].p.click(X('[data-acao="exp-comecar"]'));
  await pcs[2].p.waitForSelector(X('textarea[data-ordem="0"]'));
  const m2 = await pcs[2].p.$$eval(X('[data-exp="modelo"]'), (els) => els.map((e) => e.textContent));
  for (let i = 0; i < 3; i++) await pcs[2].p.type(X(`textarea[data-ordem="${i}"]`), m2[i].slice(0, Math.round(m2[i].length * 0.85)), { delay: 0 });
  await pcs[2].p.click(X('[data-acao="exp-entregar"]'));
  ok(await ate(async () => /Expediente cumprido/.test(await pcs[2].p.textContent(X('[data-exp="resultado"]'))), 10000), 'a Carla cumpre o expediente');
  ok(await ate(async () => (await api(A, 'expediente:painel')).contratados.every((c) => c.hoje === 'entregue'), 10000), 'o painel da instrutora mostra os 3 funcionários com "✅ trabalhou hoje"');
  await espera(4500); await A.screenshot({ path: foto('turma12-12-painel-fim.png') });
  const ec = await api(pcs[2].p, 'expediente:meu');
  relatorio.push(`Expediente uma semana depois: comunicado urgente só para os 3 contratados, na Digitação. Ana nota ${ea.nota} (R$ ${(ea.pagamento / 100).toFixed(2)}), Bruno nota ${eb.nota} (R$ ${(eb.pagamento / 100).toFixed(2)}), Carla adiou, foi chamada de novo pela instrutora e fez nota ${ec.nota} (R$ ${(ec.pagamento / 100).toFixed(2)}). Os outros 9 não foram chamados.`);
  await espera(3000);
  ok(!(await pcs[0].p.isVisible('.expediente-chamado')), 'depois de trabalhar, a Ana não é chamada de novo no mesmo dia');

  ok(erros.length === 0, `sem erros de JavaScript nas 13 telas${erros.length ? ': ' + [...new Set(erros)].slice(0, 5).join(' | ') : ''}`);
  await fecharTudo([...pcs, I]);
  console.log('\nRESUMO\n' + relatorio.map((l) => '• ' + l).join('\n'));
  console.log(`\nCapturas de tela: ${TELAS}`);
  console.log(`FALHAS ${falhas}`);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); console.log('FALHAS 1'); process.exit(1); });
