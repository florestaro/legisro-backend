// A trava das funções numeradas da Praça Escola (app/js/praca-funcoes.js), sem tela e sem rede:
//  • o catálogo está certo (números únicos, sem lugar ou pedido sem dono, todos os pedidos da Praça classificados);
//  • as ligadas por padrão são as da lista LIGADAS (convivência e eventos urgentes); com CE_PRACA_FUNCOES=nenhuma, só o
//    ambiente e os jogos ficam ligados: cada pedido de função desligada é recusado com o número dela;
//  • o estado que a Praça devolve sai sem a parte das funções desligadas;
//  • ligar uma função (CE_PRACA_FUNCOES) liberta só ela.
// Uso: node testes/praca-funcoes.js   (ou npm run teste:praca-funcoes)
delete process.env.CE_PRACA_FUNCOES;
const PADRAO = ['F01', 'F02', 'F03', 'F04', 'F11', 'F12', 'F13'];
const path = require('path');
const fs = require('fs');
const APP = path.join(__dirname, '..', 'app', 'js');
const PF = require(path.join(APP, 'praca-funcoes'));
const M = require(path.join(APP, 'praca-mapa'));
const criarPraca = require(path.join(APP, 'praca-regras'));
let falhas = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) falhas++; };
const recusa = (f) => { try { f(); return null; } catch (e) { return e.funcaoDesligada || (/Apenas|inválid|desconhec/i.test(e.message) ? 'outro:' + e.message : e.message); } };

// ---- catálogo ----
const ids = PF.CATALOGO.map((f) => f.id);
ok(new Set(ids).size === ids.length && ids.every((i) => /^F\d\d$/.test(i)), `${ids.length} funções com números únicos (F01 a F${ids.length})`);
ok(ids.map((i) => Number(i.slice(1))).sort((a, b) => a - b).every((n, k) => n === k + 1), 'a numeração não tem buracos');
ok(PF.CATALOGO.every((f) => f.nome && f.descricao && f.grupo), 'toda função tem grupo, nome e descrição');
ok(PF.lista().join() === PADRAO.join(), `por padrão ficam ligadas a convivência e os eventos urgentes (${PF.lista().join(', ')})`);
process.env.CE_PRACA_FUNCOES = 'nenhuma';
ok(PF.lista().length === 0, 'com CE_PRACA_FUNCOES=nenhuma, nenhuma função está ligada (só o ambiente e os jogos)');
const SEMPRE = ['fonte', 'lanchonete', 'arena', 'cobrinha', 'bancojogos', 'empregos', 'escape', 'tumtum', 'lixeira']; // 'lixeira' é a lata de lixo (só o cenário do incêndio)
const lugaresSemDono = M.LUGARES.concat(M.OBJETOS).filter((l) => (l.portas || l.entradas) && !PF.doLugar(l.id) && !SEMPRE.includes(l.id) && !l.coleta).map((l) => l.id);
ok(lugaresSemDono.length === 0, `todo prédio, mesa e objeto com porta tem dono (sem dono: ${lugaresSemDono.join(', ') || 'nenhum'})`);
ok(SEMPRE.every((l) => !PF.doLugar(l)), 'a fonte, o Restaurante do Digão, o Agar, a Cobrinha, o Banco dos Jogos e o RH não pertencem a nenhuma função');
// todos os pedidos da Praça (src/canais.js) são do ambiente ou de uma função
const canais = fs.readFileSync(path.join(__dirname, '..', 'src', 'canais.js'), 'utf8');
const usados = [...canais.matchAll(/praca\.([a-zA-Z]+)\(/g)].map((m) => m[1]);
const BASE = ['sincronizar', 'sair', 'configurar', 'bonus', 'convite'];
const soltos = [...new Set(usados)].filter((m) => !BASE.includes(m) && !PF.doMetodo(m) && !['iniciarEmergencia', 'encerrarEmergencia', 'acaoEmergencia', 'iniciarEspecial'].includes(m));
ok(soltos.length === 0, `todo pedido da Praça é do ambiente ou de uma função (soltos: ${soltos.join(', ') || 'nenhum'})`);

// ---- servidor com tudo desligado ----
const aluno = { id: 'a1', nome: 'Ana', papel: 'aluno', turma: 'A' };
const prof = { id: 'p1', nome: 'Prof', papel: 'instrutor', turma: '' };
const praca = criarPraca({});
const r = praca.sincronizar(aluno, { x: 18, y: 12 }, 0, {});
ok(Array.isArray(r.pessoas) && r.pessoas.some((p) => p.id === 'a1'), 'o ambiente funciona: o aluno está na praça e é visto');
ok(r.novela === null && r.emergencia === null && r.especial === null && r.hora === null && r.dia === null, 'novela, evento, evento especial, hora e dia da cidade saem vazios');
ok(r.cidade.abertos.length === 0 && r.coleta.itens.length === 0, 'nenhum prédio aceso e nenhum lixo no chão');
ok(Array.isArray(r.funcoes) && r.funcoes.length === 0, 'o estado diz à tela quais funções estão ligadas (nenhuma)');
const tentativas = [
  ['F01', () => praca.falar(aluno, 'oi')], ['F02', () => praca.gesto(aluno, 'acenar')], ['F03', () => praca.megafone(prof, 'oi')],
  ['F04', () => praca.chamar(prof)], ['F05', () => praca.horario(aluno)], ['F06', () => praca.informarModulos(aluno, ['a'])],
  ['F09', () => praca.tarefa(aluno, 'horta')], ['F10', () => praca.novela(aluno, 'A')], ['F11', () => praca.iniciarEmergencia(prof, 'incendio')],
  ['F12', () => praca.iniciarEmergencia(prof, 'rio')], ['F13', () => praca.iniciarEmergencia(prof, 'chuva')], ['F14', () => praca.loja(aluno)],
  ['F15', () => praca.iniciarEspecial(prof, 'festa')], ['F16', () => praca.iniciarEspecial(prof, 'tesouro')], ['F17', () => praca.iniciarEspecial(prof, 'bingo')],
  ['F18', () => praca.iniciarEspecial(prof, 'brigada')], ['F19', () => praca.minhaEntrevista(aluno)], ['F20', () => praca.vagas(aluno)],
  ['F28', () => praca.feira(aluno)], ['F29', () => praca.financas(prof)], ['F31', () => praca.coletar(aluno, 'pegar', {})], ['F34', () => praca.mesa(aluno, 'sentar')],
  ['F35', () => praca.mural()], ['F36', () => praca.votacao(aluno)],
];
for (const [f, tentar] of tentativas) ok(recusa(tentar) === f, `${f} desligada: o pedido é recusado com o número dela`);
ok(recusa(() => praca.configurar(prof, { aberta: false })) === null, 'fechar e abrir a praça (ambiente) continua funcionando');

// ---- ligar uma função liberta só ela ----
process.env.CE_PRACA_FUNCOES = 'F01';
const p2 = criarPraca({});
p2.sincronizar(aluno, { x: 18, y: 12 }, 0, {});
ok(recusa(() => p2.falar(aluno, 'Bom dia!')) === null, 'ligando a F01, a conversa funciona');
ok(recusa(() => p2.gesto(aluno, 'acenar')) === 'F02', '...e a F02 continua desligada');
const r2 = p2.sincronizar(aluno, {}, 0, {});
ok(r2.eventos.some((e) => e.tipo === 'fala') && r2.funcoes.join() === 'F01', 'a fala aparece nos eventos e o estado diz que só a F01 está ligada');
process.env.CE_PRACA_FUNCOES = 'todas';
ok(PF.lista().length === ids.length && (() => { const p3 = criarPraca({}); p3.sincronizar(aluno, { x: 18, y: 12 }, 0, {}); return recusa(() => p3.gesto(aluno, 'acenar')); })() === null, 'CE_PRACA_FUNCOES=todas liga tudo (para os testes das funções)');

console.log(falhas ? `\nFALHAS ${falhas}` : '\nFALHAS 0');
process.exit(falhas ? 1 : 0);
