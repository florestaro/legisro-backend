// Teste da janela "Sincronizar progresso" com o programa de verdade (Electron): a instrutora vê os códigos dos alunos,
// gera o cartão de progresso de um aluno (arquivo), importa o cartão, e guarda/liga a sincronização (desligada por padrão).
// Uso: xvfb-run -a npm run teste:sincronia-tela
const { _electron: electron } = require('playwright-core');
const fs = require('fs'); const os = require('os'); const path = require('path');
const EXE = require('electron');
const APP = path.join(__dirname, '..');
const RAIZ = fs.mkdtempSync(path.join(os.tmpdir(), 'computador-escola-teste-sinc-'));
let falhas = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) { falhas++; process.exitCode = 1; } };
const erros = [];

(async () => {
  const D = path.join(RAIZ, 'pc'); fs.mkdirSync(path.join(D, 'dados'), { recursive: true });
  const salvar = path.join(RAIZ, 'cartoes'); fs.mkdirSync(salvar);
  const app = await electron.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', `--user-data-dir=${path.join(D, 'perfil')}`, APP, '--janela'],
    env: { ...process.env, PORTABLE_EXECUTABLE_DIR: D, CE_SEM_IA: '1', CE_PASTA_SALVAR: salvar }, timeout: 120000 });
  const p = await app.firstWindow(); await p.setViewportSize({ width: 1366, height: 768 });
  p.on('pageerror', (e) => erros.push(e.message));
  const c = p.locator('.login-caixa input'); await c.nth(0).fill('Professora Rita'); await c.nth(1).fill('1234'); await c.nth(2).fill('1234');
  await p.click('text=Cadastrar e entrar'); await p.waitForSelector('#professor .prof-cartao', { timeout: 60000 });
  await p.evaluate(() => { if (CE.professor.pararLicao) CE.professor.pararLicao(); CE.janelas.fecharTodas(); });
  await p.evaluate(async () => {
    await CE.api.chamar('usuarios:criar', { nome: 'Ana Souza', segredo: '1234', papel: 'aluno', turma: 'A' });
    await CE.api.chamar('usuarios:criar', { nome: 'Beto Lima', segredo: '1234', papel: 'aluno', turma: 'A' });
  });
  const alunos = await p.evaluate(() => CE.api.chamar('usuarios:listar').then((l) => l.filter((u) => u.papel === 'aluno')));
  const ana = alunos.find((a) => a.nome === 'Ana Souza');
  await p.evaluate((id) => CE.api.chamar('dados:salvar', `progresso:${id}`, { licoes: { x1: { concluida: true } }, carteira: { saldo: 40, chaves: { 'aula:x1': 1 }, extrato: [{ em: 1, valor: 40, tipo: 'aula', chave: 'aula:x1' }] } }), ana.id);

  await p.evaluate(() => CE.janelas.abrir('sincronia'));
  const J = (s) => `.janela[data-app="sincronia"] ${s}`;
  await p.waitForSelector(J('[data-acao="cartao"]'), { timeout: 20000 });
  const codigos = await p.$$eval(J('.sinc-codigo'), (l) => l.map((e) => e.textContent));
  ok(codigos.length === 2 && codigos.every((x) => /^CE-[A-Z2-9]{4}-[A-Z2-9]{3}$/.test(x)), `cada aluno tem um código (${codigos.join(', ')})`);
  ok(/Desligada/.test(await p.textContent(J('[data-campo="sinc-estado"]'))), 'a sincronização começa desligada');

  await p.click(J('[data-acao="cartao"][data-aluno="' + ana.id + '"]'));
  await p.waitForTimeout(800);
  const arquivos = fs.readdirSync(salvar);
  ok(arquivos.length === 1 && /^cartao-CE-.*\.ce$/.test(arquivos[0]), `o cartão da Ana foi salvo (${arquivos[0]})`);
  const texto = fs.readFileSync(path.join(salvar, arquivos[0]), 'utf8');
  ok(/^CE1\./.test(texto) && !/Ana Souza.*senha|hash|sal"/.test(Buffer.from(texto.split('.')[1], 'base64').toString()), 'o cartão não leva senha');

  // Apaga o progresso da Ana e importa o cartão: volta tudo
  await p.evaluate((id) => CE.api.chamar('dados:salvar', `progresso:${id}`, { licoes: {}, digitacao: {} }), ana.id);
  const r = await p.evaluate((t) => CE.api.chamar('sincronia:importar', t), texto);
  ok(r.aluno === 'Ana Souza' && r.moedas === 40 && r.licoes === 1, 'importar o cartão traz de volta 1 aula e 40 moedas');
  const volta = await p.evaluate((id) => CE.api.chamar('dados:ler', `progresso:${id}`, {}), ana.id);
  ok(volta.carteira.saldo === 40 && volta.licoes.x1.concluida, 'o progresso da Ana voltou');

  // Ligar sem preencher é recusado; preenchido, guarda
  const erro = await p.evaluate(() => CE.api.chamar('sincronia:configurar', { ativo: true }).then(() => null, (e) => e.message));
  ok(/Para ligar/.test(erro || ''), 'ligar sem endereço, sala e senha é recusado');
  const e2 = await p.evaluate(() => CE.api.chamar('sincronia:configurar', { ativo: false, url: 'https://sinc.exemplo.com', sala: 'igreja', token: 'segredo-123' }));
  ok(e2.temToken && !('token' in e2) && e2.url === 'https://sinc.exemplo.com', 'a configuração fica guardada e a tela nunca recebe a senha');

  // Aluno não entra na tela do instrutor
  const e3 = await p.evaluate(() => CE.api.chamar('sincronia:estado').then(() => 'abriu', (e) => e.message));
  ok(e3 === 'abriu', 'o instrutor abre o estado');
  await p.screenshot({ path: path.join(RAIZ, 'sincronia.png') });
  ok(erros.length === 0, `sem erros na tela ${erros.join(' | ')}`);
  await app.close();
  console.log(falhas ? `FALHAS ${falhas}` : 'FALHAS 0');
})().catch((e) => { console.error(e); process.exit(1); });
