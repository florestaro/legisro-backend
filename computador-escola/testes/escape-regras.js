// Teste rápido das regras do Escape Room do Prof. Lúmen (app/js/escape-regras.js), sem abrir o programa.
//   node testes/escape-regras.js   (ou npm run teste:escape-regras)
const fs = require('fs'); const path = require('path');
const R = require('../app/js/escape-regras');
const criarPlacar = require('../app/js/placar-regras');
let falhas = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) { falhas++; process.exitCode = 1; } };

ok(R.conferir('cadeado', '5816') && !R.conferir('cadeado', '5861'), 'cadeado: 5816');
ok(R.conferir('analisador', ['verde', 'roxo', 'laranja']) && !R.conferir('analisador', ['roxo', 'verde', 'laranja']), 'analisador: verde, roxo, laranja, nessa ordem');
ok(R.conferir('contas', '16 + 2 + 1') && !R.conferir('contas', '16+4+2'), 'servidor: 16+2+1');
ok(R.conferir('senha', ' pixel ') && !R.conferir('senha', 'gato'), 'senha: PIXEL (sem diferença de maiúscula)');
ok(R.conferir('relogio', '3:45') && !R.conferir('relogio', '3:15'), 'relógio: 3:45');
ok(!R.conferir('inexistente', 'x'), 'etapa que não existe nunca confere');
ok(R.misturar('vermelho', 'azul') === 'roxo' && R.misturar('azul', 'amarelo') === 'verde' && R.misturar('amarelo', 'vermelho') === 'laranja' && R.misturar('azul', 'azul') === null, 'misturas de cores');
ok(R.estrelas(900, 1500, 0) === 3 && R.estrelas(300, 1500, 0) === 2 && R.estrelas(30, 1500, 0) === 1 && R.estrelas(900, 1500, 5) === 2, 'estrelas pelo tempo que sobrou (e 5 dicas = no máximo 2)');
ok(R.formatarTempo(225) === '3:45' && R.formatarTempo(-5) === '0:00', 'tempo em minutos:segundos');
ok(R.CUSTO_DICA === 30 && R.MODOS.explorador.minutos === 25 && R.MODOS.detetive.minutos === 18 && R.MODOS.relampago.minutos === 12, 'dica custa 30 s; modos de 25, 18 e 12 minutos');
const v = R.resumo({ tipo: 'escape:fim', venceu: true, usado: 600, estrelas: 3, novoRecorde: true });
ok(v && v.venceu && v.estrelas === 3 && /10:00/.test(v.texto) && /recorde/.test(v.texto), 'resumo de quem escapou');
const d = R.resumo({ tipo: 'escape:fim', venceu: false, missao: 3 });
ok(d && !d.venceu && /missão 3 de 6/.test(d.texto), 'resumo de quem ficou preso');
ok(R.resumo({ tipo: 'outra' }) === null && R.resumo(null) === null && R.resumo({ tipo: 'escape:fim', venceu: true, estrelas: 'x' }).estrelas === 1, 'mensagem estranha é ignorada ou corrigida');
// O pagamento: o tempo que sobra vira reais no Banco dos Jogos.
ok(R.valor(1500, 1500) === 1000 && R.valor(750, 1500) === 500 && R.valor(1, 1500) === 100, 'R$ 10 sem gastar tempo, R$ 5 com metade sobrando, mínimo R$ 1');
let guardado = null;
const placar = criarPlacar({ ler: () => guardado, salvar: (v) => { guardado = JSON.parse(JSON.stringify(v)); } });
const jogo = R(undefined, { pagou: (q, c, m, ch, lim) => placar.bancoPagarJogo(q, c, m, ch, lim, 'escape') });
const ana = { id: 'a1', nome: 'Ana', papel: 'aluno', turma: 'Manhã', avatar: '👧' };
const r1 = jogo.venceu(ana, { id: 'p1', restante: 750, total: 1500 });
ok(r1.centavos === 500 && /R\$\s*5,00/.test(r1.texto), 'escapar com metade do relógio paga R$ 5,00');
ok(placar.banco(ana).saldo === 500, 'o dinheiro aparece no Banco dos Jogos');
ok(jogo.venceu(ana, { id: 'p1', restante: 750, total: 1500 }).ignorado, 'a mesma partida não paga duas vezes');
ok(jogo.venceu({ ...ana, papel: 'instrutor' }, { id: 'p2', restante: 750, total: 1500 }).ignorado, 'o instrutor não ganha');
ok(jogo.venceu(ana, { id: 'p3', restante: 2000, total: 1500 }).ignorado && jogo.venceu(ana, { id: 'p4', restante: 5, total: 999 }).ignorado && jogo.venceu(ana, { restante: 5, total: 720 }).ignorado, 'dados inventados (tempo maior que o total, total estranho, sem id) não pagam');
for (let i = 0; i < 4; i++) jogo.venceu(ana, { id: 'x' + i, restante: 1500, total: 1500 });
ok(placar.banco(ana).saldo === 2000 && jogo.venceu(ana, { id: 'x9', restante: 1500, total: 1500 }).limite, 'no máximo R$ 20,00 por dia');
// O gabarito tem de bater com o jogo de verdade (a página).
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'escape-room', 'index.html'), 'utf8');
ok(html.includes('"5816"') && html.includes('FORMULA = ["verde","roxo","laranja"]') && html.includes('PIXEL') && html.includes('S.tempo-30'), 'o jogo usa as mesmas respostas e o custo de 30 s por dica');
ok(html.includes("window.LumenEscape") && html.includes("escape:fim"), 'o jogo tem o gancho LumenEscape e avisa a janela quando acaba');
// Fase 2 (A Torre, 8 quartos): respostas do jogo, totais pagos e resumo.
const f2 = fs.readFileSync(path.join(__dirname, '..', 'app', 'escape-room', 'fase2.html'), 'utf8');
ok(['"7421"', '"391"', '"62"', 'ARQUIVO', 'DUTXLYR', 'soma()===19', 'window.LumenEscape', "fase: 2"].every((t) => f2.includes(t)), 'fase 2: respostas dos 8 quartos, gancho LumenEscape e aviso com fase: 2');
ok(/de 8/.test(R.resumo({ tipo: 'escape:fim', venceu: false, missao: 5, fase: 2 }).texto), 'fase 2: "missão X de 8" ao perder');
const pf2 = jogo.venceu({ ...ana, id: 'b2' }, { id: 'f2a', restante: 1200, total: 2400, fase: 2 });
ok(pf2.centavos === 500, 'fase 2 (40 min) paga pelo tempo que sobrou: metade = R$ 5');
ok(!jogo.venceu({ ...ana, id: 'b3' }, { id: 'f2b', restante: 100, total: 2000, fase: 2 }).centavos, 'tempo total que não existe em nenhuma fase é ignorado');
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.');
