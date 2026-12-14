// Teste rápido das regras do Escape Room do Prof. Lúmen (app/js/escape-regras.js), sem abrir o programa.
//   node testes/escape-regras.js   (ou npm run teste:escape-regras)
const fs = require('fs'); const path = require('path');
const R = require('../app/js/escape-regras');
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
// O gabarito tem de bater com o jogo de verdade (a página).
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'escape-room', 'index.html'), 'utf8');
ok(html.includes('"5816"') && html.includes('FORMULA = ["verde","roxo","laranja"]') && html.includes('PIXEL') && html.includes('S.tempo-30'), 'o jogo usa as mesmas respostas e o custo de 30 s por dica');
ok(html.includes("window.LumenEscape") && html.includes("escape:fim"), 'o jogo tem o gancho LumenEscape e avisa a janela quando acaba');
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.');
