// Banco dos Jogos com o programa de verdade (Electron): o prédio existe na Praça (sempre ligado, mesmo com as funções
// desligadas), clicando nele o boneco vai até a porta e abre a janela; a instrutora vê o nível dos alunos por jogo.
// Uso: xvfb-run -a npm run teste:banco-jogos-tela
const { _electron: electron } = require('playwright-core');
const fs = require('fs'); const os = require('os'); const path = require('path');
const EXE = require('electron');
const APP = path.join(__dirname, '..');
const RAIZ = fs.mkdtempSync(path.join(os.tmpdir(), 'computador-escola-teste-bancojogos-'));
let falhas = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) { falhas++; process.exitCode = 1; } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const erros = [];
const Z = (s) => `.janela[data-app="praca"] ${s}`;
const B = (s) => `.janela[data-app="bancojogos"] ${s}`;

(async () => {
  const D = path.join(RAIZ, 'pc'); fs.mkdirSync(path.join(D, 'dados'), { recursive: true });
  const app = await electron.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', `--user-data-dir=${path.join(D, 'perfil')}`, APP, '--janela'], env: { ...process.env, PORTABLE_EXECUTABLE_DIR: D, CE_SEM_IA: '1' }, timeout: 120000 });
  const p = await app.firstWindow(); await p.setViewportSize({ width: 1366, height: 768 });
  p.on('pageerror', (e) => erros.push(e.message));
  const c = p.locator('.login-caixa input'); await c.nth(0).fill('Professora Rita'); await c.nth(1).fill('1234'); await c.nth(2).fill('1234');
  await p.click('text=Cadastrar e entrar'); await p.waitForSelector('#professor .prof-cartao', { timeout: 60000 });
  await p.evaluate(() => { if (CE.professor.pararLicao) CE.professor.pararLicao(); CE.janelas.fecharTodas(); });

  await p.evaluate(() => CE.janelas.abrir('praca'));
  await p.waitForSelector(Z('.pr-mapa'), { timeout: 20000, state: 'attached' });
  await p.click(Z('.pr-maquete-pular'), { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('.janela[data-app="praca"] .pr-dlg-fechar').forEach((b) => b.click()));
  await p.click(Z('[data-acao="cidade-inteira"]')); await p.waitForTimeout(1500);
  const rotulos = await p.evaluate(() => [...document.querySelectorAll('.janela[data-app="praca"] .pr-rotulo')].map((r) => r.textContent).join('|'));
  ok(/Banco dos Jogos/.test(rotulos), 'na Praça existe o prédio "Banco dos Jogos" (e não está em obras: 🚧)');
  ok(!/🚧 ?Banco dos Jogos|Banco dos Jogos ?🚧/.test(rotulos), 'o Banco dos Jogos não é de nenhuma função desligada');

  const caixas = await p.$$eval(Z('.pr-iso[data-lugar="bancojogos"]'), (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.62, a: r.width * r.height }; }).filter((x) => x.a > 0).sort((a, b) => b.a - a.a)).catch(() => []);
  let porta = false;
  for (const cx of caixas.slice(0, 4)) {
    await p.mouse.click(cx.x, cx.y);
    porta = await p.waitForSelector(Z('[data-opcao="entrar-banco-jogos"]'), { timeout: 20000 }).then(() => true, () => false);
    if (porta) break;
  }
  ok(porta, 'clicando no prédio, o boneco vai até a porta e aparece "Abrir o banco"');
  if (porta) await p.click(Z('[data-opcao="entrar-banco-jogos"]')); else await p.evaluate(() => CE.janelas.abrir('bancojogos'));
  await p.waitForSelector(B('.pl-bloco'), { timeout: 15000 });
  const texto = await p.textContent(B('.banco-jogos-app'));
  ok(/Banco dos Jogos/.test(texto) && /Novato|Aprendiz|Craque|Mestre|Lenda/.test(texto), 'a janela abre e explica os níveis');
  ok(await p.$(B('[data-banco="faixas"]')) !== null, 'a instrutora vê a tabela de faixas (desempenho → XP e moedas)');
  ok(/Ninguém jogou/.test(texto), 'sem partidas ainda: "Ninguém jogou uma rodada ou fechou um ano ainda"');

  // o placar guarda a rodada de alunos; a instrutora vê os níveis
  const antes = await p.evaluate(() => CE.api.chamar('placar:banco', {}).then((b) => b.alunos.length));
  ok(antes === 0, 'o painel da instrutora começa vazio');
  ok(erros.length === 0, `nenhum erro de JavaScript na tela${erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''}`);
  await app.close();
  console.log(`\nFALHAS ${falhas}`);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
