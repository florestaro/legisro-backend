// Teste das regras do placar dos jogos (sem tela e sem rede): moedas para quem vence.
//  • rodada do Agar e da Cobrinha: o pódio (maior tamanho na rodada) ganha 15, 10 e 5; robôs e o professor não entram;
//    com 1 aluno só, não tem pódio; fechar a arena termina a rodada; o limite de 45 moedas por dia por jogo;
//  • Restaurante do Digão: cada ano fechado com lucro vale 5 (até 3 por dia); o pódio do dia (20, 10, 5) uma vez por
//    turma; no dia seguinte, o pódio que ninguém premiou sai sozinho;
//  • os prêmios ficam pendentes até o computador do aluno receber; ficam guardados no disco do instrutor.
// Uso: npm run teste:placar-regras
const criarPlacar = require('../app/js/placar-regras');
const criarAgar = require('../app/js/agar-regras');
const criarCobrinha = require('../app/js/cobrinha-regras');

let falhas = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) falhas++; };
const erro = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
let agora = new Date(2026, 10, 30, 9, 0, 0).getTime();
const relogio = () => agora;
let disco = null;
const novoPlacar = () => criarPlacar({ ler: () => (disco ? JSON.parse(disco) : null), salvar: (v) => { disco = JSON.stringify(v); }, relogio });
let placar = novoPlacar();
const prof = { id: 'p', nome: 'Professora Rita', papel: 'instrutor' };
const aluno = (id, nome, turma = 'Manhã') => ({ id, nome, turma, papel: 'aluno', avatar: '🙂' });
const ana = aluno('a', 'Ana Souza'), bruno = aluno('b', 'Bruno Lima'), caio = aluno('c', 'Caio Reis'), duda = aluno('d', 'Duda Melo'), eva = aluno('e', 'Eva Paz', 'Tarde');
const soma = (u) => placar.pendentes(u).reduce((t, p) => t + p.valor, 0);

// ---------- rodada direto no placar ----------
const pod = [{ id: 'a', nome: 'Ana', avatar: '🙂', pontos: 300 }, { id: 'b', nome: 'Bruno', avatar: '🙂', pontos: 200 }, { id: 'c', nome: 'Caio', avatar: '🙂', pontos: 100 }];
ok(JSON.stringify(placar.premiarRodada('agar', 'Manhã', 'agar:Manhã:1', pod)) === '[15,10,5]', 'pódio da rodada do Agar: 15, 10 e 5 moedas');
ok(soma(ana) === 15 && soma(bruno) === 10 && soma(caio) === 5, 'os prêmios ficam pendentes para cada aluno');
ok(/1º lugar na rodada/.test(placar.pendentes(ana)[0].motivo) && placar.pendentes(ana)[0].chave === 'jogo:agar:Manhã:1:a', 'cada prêmio tem motivo e uma chave única (para não pagar duas vezes)');
placar.premiarRodada('agar', 'Manhã', 'agar:Manhã:2', pod);
const terceira = placar.premiarRodada('agar', 'Manhã', 'agar:Manhã:3', pod);
const quarta = placar.premiarRodada('agar', 'Manhã', 'agar:Manhã:4', pod);
ok(terceira[0] === 15 && quarta[0] === 0 && soma(ana) === 45, 'limite do dia: o Agar paga até 45 moedas por aluno (o 4º ouro não paga)');
ok(placar.premiarRodada('cobrinha', 'Manhã', 'cobrinha:Manhã:1', pod)[0] === 15, 'a Cobrinha tem o limite dela, separado do Agar');
const ids = placar.pendentes(ana).map((p) => p.id);
ok(placar.recebi(ana, ids) === ids.length && placar.pendentes(ana).length === 0, 'o computador do aluno avisa que recebeu: sai da lista');
ok(placar.pendentes(prof).length === 0 && placar.recebi(prof, ['x']) === 0, 'o professor não ganha moedas');
placar = novoPlacar();
ok(soma(bruno) > 0, 'os prêmios pendentes ficam guardados no disco do instrutor (sobrevivem a fechar o programa)');

// ---------- Restaurante do Digão ----------
const mes = (u, ano, m, saldo, fim) => placar.digao(u, { ano, mes: m, saldo, fim });
for (let m = 1; m <= 11; m++) mes(ana, 0, m, 40000 + m * 1000);
let r = mes(ana, 0, 12, 61000);
ok(r.fechou && r.premio === 5 && r.anos === 1 && r.melhor === 61000, 'Digão: fechou o 1º ano com lucro: +5 moedas e o melhor saldo do ano');
r = mes(ana, 0, 12, 61000);
ok(!r.fechou && r.premio === 0, 'o mesmo fechamento repetido não paga de novo');
for (let ano = 1; ano <= 3; ano++) { for (let m = 1; m <= 11; m++) mes(ana, ano, m, 50000); r = mes(ana, ano, 12, 61000 + ano * 1000); }
ok(r.fechou && r.premio === 0 && r.anos === 4, 'até 3 anos pagos por dia (o 4º ano conta no placar, mas não paga)');
mes(ana, 0, 1, 50000); // começou outro jogo
r = mes(ana, 0, 12, 90000);
ok(r.fechou && r.melhor === 90000 && r.premio === 0, 'jogo novo: o placar percebe e guarda o melhor ano do dia');
r = mes(bruno, 0, 12, -31000);
ok(!r.fechou && r.premio === 0, 'ano que acaba falido (abaixo de -30.000) não conta');
r = mes(duda, 0, 12, 50000);
ok(!r.fechou && r.semLucro && r.premio === 0, 'deixar o jogo correr sem fazer nada (o ano fecha com os mesmos 50.000) não conta');
r = mes(duda, 1, 12, 49000);
ok(!r.fechou && r.semLucro, 'ano que termina com menos dinheiro do que começou não conta');
ok(mes(prof, 0, 12, 99999).ignorado, 'o jogo do professor não entra no placar');
ok(/inválido/.test(erro(() => mes(caio, 0, 13, 1))), 'resultado esquisito é recusado');
ok(/pelo menos 2 alunos/.test(erro(() => placar.premiarDigao(prof, { turma: 'Manhã' }))), 'pódio do dia precisa de 2 alunos com um ano fechado');
mes(bruno, 0, 12, 70000); mes(caio, 0, 12, 55000); mes(duda, 0, 5, 80000); mes(eva, 0, 12, 99000);
let e = placar.estado(ana)
ok(e.turma === 'Manhã' && e.digao.ranking.map((x) => x.nome).join(',') === 'Ana,Bruno,Caio,Duda' && e.digao.ranking[0].eu, 'o aluno vê o placar da turma dele (quem ainda não fechou um ano fica no fim)');
ok(!e.digao.ranking.some((x) => x.nome === 'Eva'), 'cada turma tem o seu placar');
ok(/já foi premiado/.test(erro(() => { placar.premiarDigao(prof, { turma: 'Manhã' }); placar.premiarDigao(prof, { turma: 'Manhã' }); })), 'o professor premia o pódio de hoje uma vez por turma');
const pana = placar.pendentes(ana).find((p) => /pódio do dia/.test(p.motivo));
const pbr = placar.pendentes(bruno).find((p) => /pódio do dia/.test(p.motivo));
const pca = placar.pendentes(caio).find((p) => /pódio do dia/.test(p.motivo));
ok(pana && pbr && pca && pana.valor === 20 && pbr.valor === 10 && pca.valor === 5, 'pódio do Digão: 20, 10 e 5 moedas (melhor saldo ao fechar um ano)');
ok(soma(ana) === 35, 'limite do dia do Digão: 35 moedas (15 dos anos + 20 do pódio)');
e = placar.estado(prof, { turma: 'Manhã' });
ok(e.digao.premiado && e.podios.some((p) => p.jogo === 'digao' && p.podio[0].nome === 'Ana') && e.turmas.includes('Tarde'), 'o professor vê o pódio guardado e escolhe a turma');
// no dia seguinte, a Tarde (que ninguém premiou) ganha o pódio sozinha
mes(aluno('f', 'Fábio Rosa', 'Tarde'), 0, 12, 51000);
agora += 24 * 3600 * 1000;
ok(placar.pendentes(eva).some((p) => /pódio do dia/.test(p.motivo) && p.valor === 20), 'no dia seguinte, o pódio que o professor não premiou sai sozinho');
ok(placar.estado(prof, { turma: 'Manhã' }).podios.length === 0, 'o placar de hoje começa vazio no dia seguinte');

// ---------- rodada de verdade na arena do Agar (relógio de teste) ----------
function arena(criar, jogo) {
  placar = novoPlacar();
  const t0 = agora;
  let semente = 7;
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const a = criar(relogio, acaso, { premiar: placar.premiarRodada, valores: placar.REGRAS[jogo].podio });
  a.configurar(prof, { rodadaSeg: 20, robos: false });
  // cada um num canto da arena, longe dos outros (ninguém come ninguém no teste)
  const canto = { a: [400, 400], b: [2600, 2600], c: [2600, 400], p: [400, 2600] };
  const jogarTodos = (us) => us.forEach((u) => a.jogar(u, { x: canto[u.id][0], y: canto[u.id][1], vw: 900, vh: 600 }));
  const jogador = (u) => a._arena('Manhã').jogadores.get('u:' + u.id);
  const massa = (u, m) => { const p = jogador(u); if (!p) return; if (p.celulas) p.celulas.forEach((c, i) => { c.m = i ? 1 : m; }); else p.massa = m; };
  const levar = (u) => { const p = jogador(u), [x, y] = canto[u.id]; if (p.celulas) p.celulas.forEach((c) => { c.x = x; c.y = y; }); else p.corpo = p.corpo.map(() => [x, y]); };
  return { a, t0, jogarTodos, massa, levar };
}
for (const [criar, jogo, nome] of [[criarAgar, 'agar', 'Agar'], [criarCobrinha, 'cobrinha', 'Cobrinha']]) {
  const { a, jogarTodos, massa, levar } = arena(criar, jogo);
  let v = a.entrar(ana, {}); levar(ana);
  ok(v.rodada && v.rodada.resta > 0 && v.rodada.duracao === 20000, `${nome}: a rodada começa quando o aluno entra (valendo 15, 10 e 5)`);
  a.entrar(bruno, {}); levar(bruno); a.entrar(prof, { turma: 'Manhã' }); levar(prof);
  for (let i = 0; i < 15; i++) {
    agora += 1000;
    massa(ana, 300); massa(bruno, 150); massa(prof, 999);
    jogarTodos([ana, bruno, prof]);
  }
  v = a.jogar(ana, {});
  ok(v.rodada.lideres[0][0] === 'Ana' && v.rodada.lideres[0][3] === 1 && !v.rodada.lideres.some((x) => x[0] === 'Professora'), `${nome}: os líderes da rodada aparecem (o professor e os robôs não contam)`);
  for (let i = 0; i < 8; i++) { agora += 1000; massa(ana, 300); massa(bruno, 150); jogarTodos([ana, bruno]); }
  v = a.jogar(ana, {});
  const pd = v.rodada.podio;
  ok(pd && pd.lista[0][0] === 'Ana' && pd.lista[0][4] === 15 && pd.lista[0][5] === 1 && pd.lista[1][0] === 'Bruno' && pd.lista[1][4] === 10, `${nome}: fim da rodada: 🥇 Ana (+15) e 🥈 Bruno (+10)`);
  ok(placar.pendentes(ana).some((p) => p.jogo === jogo && p.valor === 15) && placar.pendentes(bruno).some((p) => p.valor === 10), `${nome}: o pódio foi anotado no placar para os dois`);
  ok(v.rodada.n === 2 && v.rodada.resta > 0, `${nome}: a próxima rodada começa sozinha`);
  a.sair(bruno);
  for (let i = 0; i < 44; i++) { agora += 1000; massa(ana, 400); a.jogar(ana, {}); }
  v = a.jogar(ana, {});
  ok(v.rodada.podio.n === 3 && v.rodada.podio.gente === 1 && v.rodada.podio.lista.length === 0, `${nome}: rodada com 1 aluno só não tem pódio (precisa de 2)`);
  a.entrar(bruno, {}); levar(bruno);
  for (let i = 0; i < 3; i++) { agora += 1000; massa(ana, 200); massa(bruno, 900); jogarTodos([ana, bruno]); }
  a.configurar(prof, { aberta: false });
  const e2 = a.estado(prof);
  const s2 = e2.salas.find((x) => x.turma === 'Manhã');
  ok(s2 && s2.podio && s2.podio[0].nome === 'Bruno', `${nome}: o professor fecha a arena: a rodada termina e o pódio sai na hora`);
  a.configurar(prof, { aberta: true, rodadas: false });
  v = a.entrar(ana, {});
  ok(v.rodada === null && a.estado(ana).rodadas === false, `${nome}: o professor pode desligar as rodadas valendo moedas`);
}

console.log(falhas ? `FALHAS ${falhas}` : 'FALHAS 0');
process.exit(falhas ? 1 : 0);
