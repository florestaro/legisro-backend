// Testa a sincronização do progresso sem tela: regras de mesclagem, código do aluno, cartão de progresso e o agente
// falando com o servidor de referência (dois "lugares": o PC da igreja e o link público). Roda com: npm run teste:sincronia
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sr = require('../app/js/sincronia-regras');
const { criarSincronia } = require('../src/sincronia');
const { criarServidor } = require('../scripts/servidor-sincronia');

const pasta = (n) => fs.mkdtempSync(path.join(os.tmpdir(), `ce-sinc-${n}-`));
const ok = (t) => console.log('✅', t);

// "Disco" de cada lugar na memória, com a mesma interface do armazenamento.
function criarDados() {
  const m = new Map();
  const d = {
    ler: (k, p = null) => (m.has(k) ? JSON.parse(m.get(k)) : p),
    salvar: (k, v) => { m.set(k, JSON.stringify(v)); return true; },
  };
  const real = require('../src/armazenamento');
  // Reaproveita as regras reais de código/alunos com este "disco".
  d.alunosComCodigo = () => { d.garantir(); return d.ler('usuarios', []).filter((u) => u.papel !== 'instrutor').map((u) => ({ id: u.id, nome: u.nome, turma: u.turma || '', codigo: u.codigo })); };
  d.garantir = () => { const us = d.ler('usuarios', []); us.forEach((u) => { if (u.papel !== 'instrutor' && !u.codigo) u.codigo = sr.novoCodigo(); }); d.salvar('usuarios', us); };
  d.definirCodigo = (id, c) => { const n = sr.normalizarCodigo(c); if (!n) throw new Error('Código inválido.'); const us = d.ler('usuarios', []); us.find((u) => u.id === id).codigo = n; d.salvar('usuarios', us); return n; };
  d._real = real;
  return d;
}
const aluno = (d, id, nome, codigo) => { const us = d.ler('usuarios', []); us.push({ id, nome, papel: 'aluno', codigo }); d.salvar('usuarios', us); };

(async () => {
  // ---- Regras ----
  const c1 = sr.novoCodigo();
  assert.ok(sr.normalizarCodigo(c1) === c1, 'código confere');
  assert.strictEqual(sr.normalizarCodigo(c1.slice(0, -1) + (c1.endsWith('2') ? '3' : '2')), null, 'dígito errado é recusado');
  ok('código do aluno com conferência');

  const igreja = { licoes: { a1: { concluida: true, nota: 7, em: 100 }, a2: { concluida: false } }, medalhas: { m1: 5 }, carteira: { saldo: 30, chaves: { 'aula:a1': 1 }, extrato: [{ em: 1, valor: 10, tipo: 'aula', chave: 'aula:a1' }] }, liberadas: { x: true } };
  const link = { licoes: { a1: { concluida: true, nota: 9, em: 50 }, a2: { concluida: true, nota: 6, em: 200 }, a3: { concluida: true } }, medalhas: { m2: 9 }, carteira: { saldo: 25, chaves: { 'aula:a1': 2, 'aula:a2': 3 }, extrato: [{ em: 2, valor: 10, tipo: 'aula', chave: 'aula:a1' }, { em: 3, valor: 10, tipo: 'aula', chave: 'aula:a2' }] } };
  const m = sr.mesclarProgresso(igreja, link, { instrutor: 'a' });
  assert.ok(m.licoes.a2.concluida && m.licoes.a3.concluida && m.licoes.a1.nota === 9, 'lições: união e maior nota');
  assert.deepStrictEqual(Object.keys(m.medalhas).sort(), ['m1', 'm2']);
  assert.strictEqual(m.carteira.saldo, 30 + 25 - 10, 'a aula a1 foi paga nos dois lados: conta uma vez');
  assert.deepStrictEqual(m.liberadas, { x: true }, 'liberações do instrutor vêm do lado do instrutor');
  const m2 = sr.mesclarProgresso(m, m, { base: sr.baseDe(m) });
  assert.strictEqual(m2.carteira.saldo, m.carteira.saldo, 'mesclar de novo não soma de novo');
  ok('mesclagem: lições, medalhas, moedas sem pagar duas vezes, instrutor');

  // ---- Cartão ----
  const cartao = sr.criarCartao({ codigo: c1, nome: 'Zé da Conceição', progresso: igreja });
  assert.strictEqual(sr.lerCartao(cartao).nome, 'Zé da Conceição');
  assert.throws(() => sr.lerCartao(cartao.slice(0, -3) + 'xyz'), /alterado|incompleto/);
  assert.throws(() => sr.lerCartao('oi'), /não parece/);
  ok('cartão de progresso: ida e volta, e recusa cartão estragado');

  // ---- Agente + servidor de referência ----
  const servidor = criarServidor({ pasta: pasta('srv'), token: 'senha-forte-123' });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${servidor.address().port}`;

  const A = criarDados(), B = criarDados(); // A: PC da igreja; B: o outro lugar (outro PC que também fala com o servidor)
  const cod = sr.novoCodigo();
  aluno(A, 'a-ana', 'Ana', cod); aluno(B, 'b-ana', 'Ana (link)', cod);
  A.salvar('progresso-a-ana', { licoes: { l1: { concluida: true } }, carteira: { saldo: 10, chaves: { 'aula:l1': 1 }, extrato: [{ em: 1, valor: 10, tipo: 'aula', chave: 'aula:l1' }] } });
  B.salvar('progresso-b-ana', { licoes: { l2: { concluida: true } }, carteira: { saldo: 10, chaves: { 'aula:l2': 1 }, extrato: [{ em: 2, valor: 10, tipo: 'aula', chave: 'aula:l2' }] } });

  const sa = criarSincronia({ dados: A }), sb = criarSincronia({ dados: B });
  assert.strictEqual(sa.ver().ativo, false, 'desligada por padrão');
  await assert.rejects(sa.sincronizarAgora(), /desligada/);
  assert.throws(() => sa.configurar({ ativo: true }), /Para ligar/);
  assert.throws(() => sa.configurar({ url: 'ftp://x' }), /começar com https/);
  ok('desligada por padrão; ligar exige servidor, sala e senha');

  await assert.rejects(async () => { sa.configurar({ ativo: true, url, sala: 'igreja', token: 'errada-errada' }); const r = await sa.sincronizarAgora(); if (!r.ok) throw new Error(r.erro); }, /não aceitou a senha/);
  ok('senha errada é recusada pelo servidor');

  sa.configurar({ ativo: true, url, sala: 'igreja', token: 'senha-forte-123' });
  sb.configurar({ ativo: true, url, sala: 'igreja', token: 'senha-forte-123' });
  assert.strictEqual(sa.ver().temToken, true); assert.ok(!('token' in sa.ver()), 'a tela nunca recebe o token');
  let r = await sa.sincronizarAgora(); assert.ok(r.ok, r.erro);
  r = await sb.sincronizarAgora(); assert.ok(r.ok, r.erro);
  r = await sa.sincronizarAgora(); assert.ok(r.ok, r.erro);
  const pa = A.ler('progresso-a-ana'), pb = B.ler('progresso-b-ana');
  assert.ok(pa.licoes.l1.concluida && pa.licoes.l2.concluida && pb.licoes.l1.concluida && pb.licoes.l2.concluida, 'as duas aulas nos dois lugares');
  assert.strictEqual(pa.carteira.saldo, 20); assert.strictEqual(pb.carteira.saldo, 20);
  for (let i = 0; i < 3; i++) { await sa.sincronizarAgora(); await sb.sincronizarAgora(); }
  assert.strictEqual(A.ler('progresso-a-ana').carteira.saldo, 20, 'sincronizar de novo e de novo não cria moedas');
  assert.strictEqual(B.ler('progresso-b-ana').carteira.saldo, 20);
  ok('dois lugares convergem (aulas e 20 moedas) e repetir não duplica');

  // O aluno ganha 5 moedas no link enquanto a igreja ganha 10 e libera aula
  B.salvar('progresso-b-ana', { ...B.ler('progresso-b-ana'), carteira: { ...B.ler('progresso-b-ana').carteira, saldo: 25, extrato: [{ em: 9, valor: 5, tipo: 'tarefa', chave: 'tarefa:1' }, ...B.ler('progresso-b-ana').carteira.extrato], chaves: { ...B.ler('progresso-b-ana').carteira.chaves, 'tarefa:1': 9 } } });
  A.salvar('progresso-a-ana', { ...A.ler('progresso-a-ana'), carteira: { ...A.ler('progresso-a-ana').carteira, saldo: 30 }, liberadas: { z: true } });
  await sa.sincronizarAgora(); await sb.sincronizarAgora(); await sa.sincronizarAgora();
  assert.strictEqual(A.ler('progresso-a-ana').carteira.saldo, 35, '20 + 10 (igreja) + 5 (link)');
  assert.strictEqual(B.ler('progresso-b-ana').carteira.saldo, 35);
  assert.deepStrictEqual(A.ler('progresso-a-ana').liberadas, { z: true });
  ok('ganhos feitos nos dois lugares ao mesmo tempo se somam');

  // ---- Sem internet: fica pendente e tenta de novo ----
  servidor.close(); await new Promise((r2) => setTimeout(r2, 50));
  const semNet = criarSincronia({ dados: A, buscar: () => Promise.reject(new TypeError('fetch failed')) });
  r = await semNet.sincronizarAgora(); assert.strictEqual(r.ok, false); assert.match(r.erro, /Sem internet/);
  assert.strictEqual(semNet.ver().pendentes, 1);
  assert.strictEqual(A.ler('progresso-a-ana').carteira.saldo, 35, 'sem internet, nada se perde');
  ok('sem internet: avisa, deixa pendente e não perde nada');

  // ---- Cartão entre dois computadores ----
  const C = criarDados(); aluno(C, 'c-ana', 'Ana', cod);
  C.salvar('progresso-c-ana', { licoes: { l9: { concluida: true } }, carteira: { saldo: 5, chaves: { 'aula:l9': 1 }, extrato: [{ em: 5, valor: 5, tipo: 'aula', chave: 'aula:l9' }] } });
  const sc = criarSincronia({ dados: C });
  const sa2 = criarSincronia({ dados: A });
  const cart = sa2.gerarCartao('a-ana');
  assert.strictEqual(cart.codigo, cod);
  const res = sc.importarCartao(cart.texto);
  assert.ok(res.mudou);
  const pc = C.ler('progresso-c-ana');
  assert.ok(pc.licoes.l1 && pc.licoes.l2 && pc.licoes.l9, 'as aulas dos dois lados');
  assert.strictEqual(pc.carteira.saldo, 40, '35 + 5');
  sc.importarCartao(cart.texto);
  assert.strictEqual(C.ler('progresso-c-ana').carteira.saldo, 40, 'importar o mesmo cartão duas vezes não soma de novo');
  const D = criarDados(); aluno(D, 'd', 'Outro', sr.novoCodigo());
  assert.throws(() => criarSincronia({ dados: D }).importarCartao(cart.texto), /não está cadastrado/);
  ok('cartão de progresso leva o progresso entre computadores sem internet');

  // ---- Armazenamento real: código estável ----
  const arm = require('../src/armazenamento'); arm.iniciar(pasta('arm'));
  const u1 = arm.criarUsuario({ nome: 'Beto', segredo: '1234' });
  const lista = arm.alunosComCodigo();
  assert.ok(sr.normalizarCodigo(lista[0].codigo) && lista[0].id === u1.id);
  assert.strictEqual(arm.alunosComCodigo()[0].codigo, lista[0].codigo, 'o código não muda');
  assert.ok(!('codigo' in arm.listarUsuarios()[0]), 'a lista pública não mostra o código');
  arm.criarUsuario({ nome: 'Carla', segredo: '1234' });
  assert.throws(() => arm.definirCodigo(arm.alunosComCodigo()[1].id, lista[0].codigo), /já é de/);
  ok('código do aluno é guardado, estável e só o instrutor o vê');

  console.log('\nSincronização: tudo certo.');
  process.exit(0);
})().catch((e) => { console.error('❌', e); process.exit(1); });
