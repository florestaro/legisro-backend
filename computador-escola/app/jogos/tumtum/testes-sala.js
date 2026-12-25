// node testes-sala.js — confere as regras da sala com um relógio falso.
const assert = require('assert');
const { BANCO, alternativas } = require('./dados.js');
let t = 1000;
const { ANATOMIA } = require('./anatomia.js');
const criarModos = require('./modos.js');
const modos = criarModos({ banco: BANCO, alternativas, anatomia: ANATOMIA });
const salas = require('./sala-regras.js')({ banco: BANCO, modos, MODOS: criarModos.MODOS, relogio: () => t });
const u = (i) => ({ id: 'u' + i, nome: 'Aluno ' + i });
const certa = (e) => BANCO.find((a) => a.nome === e.pergunta.nome).bpm;
const errada = (e) => e.pergunta.opcoes.find((v) => v !== certa(e));

const s = salas.criar(u(1), { total: 3 });
[2, 3].forEach((i) => salas.entrar(u(i), { codigo: s.codigo }));
assert.throws(() => salas.comecar(u(2)), /Só quem criou/);
assert.throws(() => salas.entrar(u(9), { codigo: '0000' }), /Não existe/);
salas.comecar(u(1));
t += 3000;
let e = salas.estado(u(1));
assert.strictEqual(e.fase, 'pergunta');
assert.ok(!('certa' in e.pergunta) && !('ordem' in e.pergunta), 'a resposta não vai junto com a pergunta');

t += 4000; [1, 2, 3].forEach((i) => salas.estado(u(i)));    // as telas pedem o estado o tempo todo
t += 3000; salas.responder(u(1), { n: 0, valor: certa(e) });  // faltando 3 s
t += 2000; salas.responder(u(2), { n: 0, valor: certa(e) });  // faltando 1 s
salas.responder(u(2), { n: 0, valor: errada(e) });            // segunda resposta não vale
e = salas.responder(u(3), { n: 0, valor: errada(e) });
assert.strictEqual(e.fase, 'resposta', 'todos responderam: não espera o relógio');
assert.deepStrictEqual(e.jogadores.map((p) => [p.id, p.pontos]), [['u1', 130], ['u2', 110], ['u3', 0]]);

t += 7000; e = salas.estado(u(1));
assert.strictEqual(e.n, 1);
t += 10500; e = salas.estado(u(1));
assert.strictEqual(e.fase, 'resposta', 'ninguém respondeu: fecha no tempo');
salas.responder(u(1), { n: 1, valor: certa(e) });
assert.strictEqual(salas.estado(u(1)).jogadores[0].pontos, 130, 'resposta atrasada não pontua');

t += 7000; e = salas.estado(u(1));
t += 9000; salas.estado(u(1)); // 2 e 3 sumiram
e = salas.responder(u(1), { n: 2, valor: certa(salas.estado(u(1))) });
assert.strictEqual(e.fase, 'resposta', 'não espera quem saiu');
t += 7000; e = salas.estado(u(2));
assert.strictEqual(e.fase, 'fim');
salas.sair(u(1));
e = salas.estado(u(2));
assert.ok(e.souDono, 'o dono saiu: outro assume');
e = salas.reiniciar(u(2));
assert.strictEqual(e.fase, 'espera');
assert.ok(e.jogadores.every((p) => p.pontos === 0));

// 60 cabem, o 61º não
const grande = salas.criar(u(100), { total: 1 });
for (let i = 101; i < 160; i++) salas.entrar(u(i), { codigo: grande.codigo });
assert.throws(() => salas.entrar(u(200), { codigo: grande.codigo }), /cheia/);

// todos os modos, em todos os temas: sorteiam, aceitam a resposta perfeita com nota 1 e terminam
const de = (n) => BANCO.find((a) => a.nome === n);
const perfeita = (modo, r) => {
  const a = de(r.nome);
  if (modo === 'classico') return a.bpm;
  if (modo === 'som') return a.nome;
  if (modo === 'duelo') return r.opcoes.reduce((x, y) => (de(y).bpm > de(x).bpm ? y : x));
  if (modo === 'fila') return modos.emOrdem(r);
  if (modo === 'ritmo') return a.bpm;
  const [u2, v2] = ANATOMIA[a.desenho === 'crianca' ? 'humano' : a.desenho].h;
  return { u: u2, v: v2 };
};
let rodadas = 0;
for (const modo of Object.keys(criarModos.MODOS)) {
  for (const grupo of ['Tudo', ...new Set(BANCO.map((a) => a.grupo))]) {
    for (let k = 0; k < 20; k++) {
      const fila = modos.fila(modo, grupo, 10);
      assert.ok(fila.length >= 4, `${modo}/${grupo}: só ${fila.length} rodadas`);
      for (const r of fila) {
        assert.strictEqual(modos.nota(r, perfeita(modo, r)), 1, `${modo}: ${r.nome}`);
        assert.strictEqual(modos.nota(r, 'lixo'), null, `${modo}: aceitou lixo`);
        if (r.opcoes && modo !== 'classico') assert.strictEqual(new Set(r.opcoes).size, r.opcoes.length);
        rodadas++;
      }
    }
  }
  // sozinho: sem contagem, a resposta fica na tela até pedir a próxima
  const eu = { id: 'solo-' + modo, nome: 'Eu' };
  salas.criar(eu, { modo, sozinho: true, total: 2 });
  let e = salas.comecar(eu);
  assert.strictEqual(e.fase, 'pergunta');
  if (modo === 'som') assert.strictEqual(e.pergunta.nome, null, 'o nome é segredo');
  t += 60000; e = salas.estado(eu);
  assert.strictEqual(e.fase, 'resposta');
  t += 60000; assert.strictEqual(salas.estado(eu).fase, 'resposta');
  salas.proxima(eu); t += 60000; salas.estado(eu);
  e = salas.proxima(eu);
  assert.strictEqual(e.fase, 'fim');
  assert.strictEqual(e.revisao.length, 2);
}
console.log('regras da sala: tudo certo ·', rodadas, 'rodadas sorteadas nos', Object.keys(criarModos.MODOS).length, 'modos');
