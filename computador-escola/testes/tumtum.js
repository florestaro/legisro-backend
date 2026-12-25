// Tum-Tum no Computador Escola: as regras do jogo (app/jogos/tumtum) ligadas ao placar dos jogos (sem tela).
// Pódio da partida em turma (moedas), proficiência no Banco dos Jogos (reais), partidas curtas não pagam,
// o professor não ganha e a mesma partida não paga duas vezes.
const criarPlacar = require('../app/js/placar-regras');
const criarModos = require('../app/jogos/tumtum/modos');
const criarSalas = require('../app/jogos/tumtum/sala-regras');
const { BANCO, alternativas } = require('../app/jogos/tumtum/dados');
const { ANATOMIA } = require('../app/jogos/tumtum/anatomia');
let falhas = 0;
const ok = (c, m) => { console.log(`${c ? '✔' : '✘'} ${m}`); if (!c) falhas++; };

let t = new Date(2026, 11, 20, 10, 0).getTime(), doc = null;
const placar = criarPlacar({ ler: () => doc, salvar: (v) => { doc = JSON.parse(JSON.stringify(v)); }, relogio: () => t });
const salas = criarSalas({
  banco: BANCO, MODOS: criarModos.MODOS, relogio: () => t,
  modos: criarModos({ banco: BANCO, alternativas, anatomia: ANATOMIA }),
  aoTerminar: (p) => placar.premiarTumtum(p),
});
const porNome = new Map(BANCO.map((a) => [a.nome, a]));
const ana = { id: 'a1', nome: 'Ana Souza', avatar: '🙂', turma: 'T1', papel: 'aluno' };
const bruno = { id: 'a2', nome: 'Bruno', avatar: '🧑', turma: 'T1', papel: 'aluno' };
const caio = { id: 'a3', nome: 'Caio', avatar: '😎', turma: 'T1', papel: 'aluno' };
const prof = { id: 'p', nome: 'Prof', avatar: '👨‍🏫', turma: '', papel: 'instrutor' };
const certa = (e) => porNome.get(e.pergunta.nome).bpm;
const errada = (e) => e.pergunta.opcoes.find((v) => v !== certa(e));

// Uma partida em turma no "Quantos BPM?": quem acerta mais vai para o topo.
function partidaEmTurma(gente, total, acerta) {
  let e = salas.criar(gente[0], { total, modo: 'classico' });
  for (const u of gente.slice(1)) salas.entrar(u, { codigo: e.codigo });
  salas.comecar(gente[0]);
  t += 3000;
  for (let n = 0; n < total; n++) {
    e = salas.estado(gente[0]);
    gente.forEach((u, i) => { t += 200; salas.responder(u, { n, valor: acerta(i, n) ? certa(e) : errada(e) }); });
    t += 7100; // a resposta aparece por 7 s e vem a próxima
  }
  return gente.map((u) => salas.estado(u));
}

// 10 rodadas: Ana acerta todas, Bruno 6, Caio 3
let fim = partidaEmTurma([ana, bruno, caio], 10, (i, n) => (i === 0 ? true : i === 1 ? n < 6 : n < 3));
ok(fim.every((e) => e.fase === 'fim'), 'a partida de 10 rodadas chega ao fim para os três');
ok(/1º lugar: \+15 moedas/.test(fim[0].premio || ''), `Ana (1º lugar) ganha 15 moedas (${fim[0].premio})`);
ok(/2º lugar: \+10 moedas/.test(fim[1].premio || '') && /3º lugar: \+5 moedas/.test(fim[2].premio || ''), 'Bruno (2º) ganha 10 e Caio (3º) ganha 5');
ok(/Fera/.test(fim[0].premio) && /Ótimo/.test(fim[1].premio) && /Participou/.test(fim[2].premio), 'Banco dos Jogos: Ana 100% Fera, Bruno 60% Ótimo, Caio 30% Participou');
let b = placar.banco(ana);
ok(b.jogos.tumtum && b.jogos.tumtum.xp === 15 && b.saldo === 2000, `a conta da Ana tem o Tum-Tum: 15 XP e R$ 20 (${b.saldo})`);
ok(b.extrato[0].motivo.startsWith('Tum-Tum: partida com 10 de 10 certas'), 'o extrato conta a partida');

// a mesma partida não paga de novo (pedir o estado várias vezes)
salas.estado(ana); salas.estado(ana);
ok(placar.banco(ana).saldo === 2000, 'pedir o estado de novo não paga outra vez');

// jogar de novo na mesma sala é outra partida (paga de novo, até o limite do dia)
salas.reiniciar(ana);
fim = (() => {
  salas.comecar(ana); t += 3000;
  let e;
  for (let n = 0; n < 10; n++) { e = salas.estado(ana); [ana, bruno, caio].forEach((u, i) => { t += 200; salas.responder(u, { n, valor: i === 1 || (i === 2 && n < 2) ? certa(e) : errada(e) }); }); t += 7100; }
  return [ana, bruno, caio].map((u) => salas.estado(u));
})();
ok(/1º lugar/.test(fim[1].premio || ''), 'na segunda partida o Bruno venceu e ganhou o 1º lugar');
ok(!/lugar/.test(fim[0].premio || ''), 'quem não fez ponto não entra no pódio (a Ana errou tudo)');

// partida curta não vale
fim = partidaEmTurma([ana, bruno], 5, () => true);
ok(fim.every((e) => /10 rodadas ou mais/.test(e.premio || '')), 'partida de 5 rodadas: avisa que só 10 ou mais valem moedas');

// sozinho: só o Banco dos Jogos (sem pódio)
let e = salas.criar(caio, { total: 10, modo: 'duelo', sozinho: true });
salas.comecar(caio);
for (let n = 0; n < 10; n++) {
  e = salas.estado(caio);
  const rapido = e.pergunta.opcoes.reduce((x, y) => (porNome.get(y).bpm > porNome.get(x).bpm ? y : x));
  salas.responder(caio, { n, valor: rapido }); t += 500; salas.proxima(caio);
}
e = salas.estado(caio);
ok(e.fase === 'fim' && /Fera/.test(e.premio || '') && !/lugar/.test(e.premio), `sozinho, 10 de 10 no Duelo: Banco dos Jogos (Fera), sem pódio (${e.premio})`);

// professor joga, mas não ganha
fim = partidaEmTurma([prof, ana], 10, () => true);
ok(!fim[0].premio, 'o professor joga, mas não ganha moedas nem reais');
ok(!/lugar/.test(fim[1].premio || ''), 'com só 1 aluno que pontuou, não tem pódio (precisa de 2)');

// o limite de moedas do dia (45) vale também no Tum-Tum
for (let i = 0; i < 4; i++) partidaEmTurma([ana, bruno], 10, (j, n) => j === 0 || n < 2);
const ganhosAna = doc.ganhos[placar.hoje()][ana.id].tumtum;
ok(ganhosAna === 45, `as moedas do pódio param no limite do dia (${ganhosAna} de 45)`);
ok(placar.banco(ana).jogos.tumtum.hoje <= 3000, 'os reais do Banco dos Jogos param no limite do dia (R$ 30)');

// "Mestre dos três jogos" continua sendo Agar, Cobrinha e Digão
ok(placar.BONUS_TRES_JOGOS.jogos.join() === 'agar,cobrinha,digao', 'o prêmio "Mestre dos três jogos" não passou a exigir o Tum-Tum');

console.log(`\nFALHAS ${falhas}`);
process.exit(falhas ? 1 : 0);
