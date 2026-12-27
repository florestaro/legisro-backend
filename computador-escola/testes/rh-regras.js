// RH: a seleção da turma (sala de espera, 5 provas sincronizadas, notas e contratação), sem tela e sem rede.
const criar = require('../app/js/rh-regras');
let falhas = 0;
const ok = (c, m) => { console.log(`${c ? '✔' : '✘'} ${m}`); if (!c) falhas++; };

let t = 1000000, esperados = 3, contratou = [];
const rh = criar(() => t, { treino: 0, esperados: () => esperados, pagou: (rank, s) => contratou.push({ rank, vaga: s.vaga }) });
const [ana, bruno, caio] = ['Ana', 'Bruno', 'Caio'].map((n, i) => ({ id: 'a' + (i + 1), nome: n, avatar: '🙂', turma: 'T1', papel: 'aluno' }));
const fora = { id: 'z', nome: 'Zeca', turma: 'T2', papel: 'aluno' };

ok(rh.estado(ana) === null && rh.convite(ana) === null, 'sem seleção aberta não há convite');
let s = rh.criar({ vaga: 'Escrevente do Cartório', turma: 'T1', por: 'Prof' });
ok(s.fase === 'espera' && s.provas.length === 5, 'a seleção abre em "espera" com 5 provas');
ok(rh.convite(ana).entrou === false && rh.convite(fora) === null, 'o convite vai só para a turma da seleção');
let erro = ''; try { rh.entrar(fora); } catch (e) { erro = e.message; }
ok(/turma T1/.test(erro), 'aluno de outra turma não entra');
rh.entrar(ana); s = rh.entrar(bruno);
ok(s.fase === 'espera' && s.participantes.length === 2 && s.esperados === 3, 'com 2 de 3 na sala, continua aguardando a entrada de todos');
erro = ''; try { rh.criar({}); } catch (e) { erro = e.message; }
ok(/em andamento/.test(erro), 'não abre outra seleção com uma em andamento');
s = rh.entrar(caio);
ok(s.fase === 'contagem' && s.participantes.length === 3, 'quando o último entra, a contagem começa sozinha');
const ini = s.inicio;
ok(!s.conteudo, 'na contagem nenhuma prova é revelada');
erro = ''; try { rh.responder(ana, { prova: 0, texto: 'x' }); } catch (e) { erro = e.message; }
ok(/ainda não começou/.test(erro), 'não dá para responder antes da hora');

// ---- prova 1: ditado ----
t = ini + 1000;
s = rh.estado(ana);
ok(s.fase === 'prova' && s.indice === 0 && s.conteudo.ditado.length > 100 && !s.conteudo.certa, 'começa o ditado (o texto vai, sem gabarito)');
const dit = s.conteudo.ditado;
ok(s.narraEm === ini + 16000, 'o ditado tem 16 segundos de preparo: a narração só começa em narraEm (todos no mesmo relógio)');
ok(s.provas[0].duracao === 136, 'o ditado dura 2 min de prova + 16 s de preparo');
rh.responder(ana, { prova: 0, texto: dit });                       // perfeito
rh.responder(bruno, { prova: 0, texto: dit.slice(0, 120) });         // metade
rh.responder(caio, { prova: 0, texto: 'abc' });
t = ini + 135000; rh.responder(ana, { prova: 0, texto: dit });
t = ini + 140000;
erro = ''; try { rh.responder(ana, { prova: 0, texto: dit }); } catch (e) { erro = e.message; }
ok(/acabou/.test(erro), 'depois do tempo (e da tolerância) a resposta é recusada');
s = rh.estado(ana);
ok(s.fase === 'intervalo' && s.proximo === 1, 'entre as provas há um intervalo');

// ---- prova 2: digitação ----
t = ini + 147000;
s = rh.estado(bruno); const copia = s.conteudo.copia;
ok(s.indice === 1 && copia.length > 150, 'prova 2: digitação de documento');
rh.responder(ana, { prova: 1, texto: copia.slice(0, 150) });
rh.responder(bruno, { prova: 1, texto: copia.slice(0, 150).replace(/a/g, 'o') });
// ---- prova 3: conferência ----
t = ini + 217000;
s = rh.estado(ana);
ok(s.indice === 2 && s.conteudo.a.length === 8 && s.conteudo.b.length === 8, 'prova 3: conferência de registros');
const dif = s.conteudo.a.map((l, i) => (l !== s.conteudo.b[i] ? i : -1)).filter((i) => i >= 0);
ok(dif.length === 4, `a cópia tem 4 linhas com erro (${dif})`);
rh.responder(ana, { prova: 2, linhas: dif });
rh.responder(bruno, { prova: 2, linhas: [dif[0], dif[1], (dif[0] + 1) % 8 === dif[1] ? 7 : (dif[0] + 1) % 8] });
// ---- prova 4: contas ----
t += 100000;
s = rh.estado(ana);
ok(s.indice === 3 && s.conteudo.questoes.length === 5 && s.conteudo.questoes.every((q) => q.opcoes.length >= 3 && q.certa === undefined), 'prova 4: 5 contas de múltipla escolha, sem gabarito');
// ---- prova 5: atendimento ----
t = ini + 447000;
s = rh.estado(ana);
ok(s.indice === 4 && s.conteudo.questoes.length === 5, 'prova 5: atendimento ao público');
// ---- fim ----
t = ini + 537000;
s = rh.estado(ana);
ok(s.fase === 'apurando', 'logo após a última prova, apura (espera as respostas pela rede)');
t += 4000;
s = rh.estado(ana);
ok(s.fase === 'fim' && s.resultado.ranking.length === 3, 'a seleção termina com o ranking');
ok(s.resultado.ranking[0].nome === 'Ana' && s.resultado.ranking[0].destaque && s.resultado.ranking[0].bonus === 2000, 'a melhor média (Ana) é a funcionária destaque, com bônus de R$ 20');
ok(s.resultado.ranking.slice(1).every((x) => !x.destaque && x.bonus === 0), 'os demais não ganham o bônus');
ok(s.vagas === 3 && s.resultado.vagas === 3, 'sem dizer nada, a seleção tem 3 vagas');
ok(s.resultado.ranking.every((x) => x.contratado === x.media > 0 && x.pagamento === (x.contratado ? x.media * 50 : 0)), `com 3 candidatos e 3 vagas, quem fez pontos é contratado e pago por produtividade, R$ 0,50 por ponto da média (${s.resultado.ranking.map((x) => x.nome + ' ' + x.media).join(', ')})`);
ok(s.resultado.ranking[0].notas[0] === 100 && s.resultado.ranking[0].notas[2] === 100, 'a Ana tirou 100 no ditado e na conferência');
ok(s.resultado.ranking[1].notas[0] < 100 && s.resultado.ranking[1].notas[0] > 30, 'o Bruno, com metade do ditado, tem nota parcial');
ok(s.meu && s.meu.id === 'a1' && s.meu.lugar === 1, 'cada aluno vê a própria nota');
ok(contratou.length === 1 && contratou[0].rank.length === 3 && contratou[0].rank[0].id === 'a1', 'quem paga os salários é chamado uma vez só, com todos');
rh.estado(bruno); rh.estado(ana);
ok(contratou.length === 1, 'consultar de novo não paga duas vezes');
ok(rh.convite(ana) === null, 'depois do fim não há mais convite');

// ---- nota mínima ----
t += 1000;
const r2 = criar(() => t, { treino: 0, pagou: (r) => contratou.push(r) });
r2.criar({ turma: '' }); r2.entrar(ana); r2.iniciar();
t += 7000; t += 200000; t += 200000; t += 400000; t += 4000;
const f2 = r2.estado(ana);
ok(f2.fase === 'fim' && f2.resultado.destaque === null && f2.resultado.ranking[0].bonus === 0, 'quem não faz nem 50 pontos não ganha o bônus de destaque');
ok(!f2.resultado.ranking[0].contratado && f2.resultado.ranking[0].pagamento === 0 && f2.resultado.contratados.length === 0, 'quem não fez nenhum ponto não é contratado, mesmo sobrando vaga');

// ---- 3 vagas para 6 candidatos: só os 3 melhores são contratados e pagos ----
let t4 = 9000000; const pagos4 = [];
const r4 = criar(() => t4, { treino: 0, esperados: () => 0, pagou: (rank) => pagos4.push(...rank.filter((x) => x.pagamento > 0)) });
const seis = ['Ana', 'Bia', 'Caio', 'Davi', 'Eva', 'Fabi'].map((n, i) => ({ id: 'v' + i, nome: n, avatar: '🙂', turma: '', papel: 'aluno' }));
let e4 = r4.criar({ vaga: 'Operador de Caixa', vagas: 3 });
ok(e4.vagas === 3 && rh.VAGAS_PADRAO === 3, 'o instrutor abre a seleção com 3 vagas');
seis.forEach((u) => r4.entrar(u)); e4 = r4.iniciar();
const i4 = e4.inicio; t4 = i4 + 1000;
const gab = r4.estado(seis[0]).conteudo.ditado;
seis.forEach((u, k) => { if (k < 5) r4.responder(u, { prova: 0, texto: gab.slice(0, Math.round(gab.length * (1 - k * 0.15))) }); }); // a Fabi não faz nada
t4 = i4 + 10 * 60 * 1000;
e4 = r4.estado(seis[0]);
const cont = e4.resultado.ranking.filter((x) => x.contratado);
ok(e4.fase === 'fim' && cont.length === 3 && cont.map((x) => x.nome).join() === 'Ana,Bia,Caio', `só os 3 melhores são contratados (${cont.map((x) => x.nome)})`);
ok(e4.resultado.ranking.filter((x) => !x.contratado).every((x) => x.pagamento === 0 && x.bonus === 0), 'quem ficou fora das vagas não recebe nada');
ok(pagos4.length === 3 && pagos4.every((x) => x.contratado), 'o pagamento cai só para os 3 contratados');
ok(e4.resultado.contratados.length === 3 && e4.resultado.contratados[0].lugar === 1, 'o resultado traz a lista dos contratados');
ok(r4.estado(seis[4]).meu && r4.estado(seis[4]).meu.contratado === false && r4.estado(seis[4]).meu.lugar === 5, 'a Eva (5º lugar) vê que não foi contratada desta vez');
let t5 = 1; const r5 = criar(() => t5, {});
ok(r5.criar({ vagas: 99 }).vagas === 10 && (r5.encerrar(), r5.criar({ vagas: 0 }).vagas === 3), 'as vagas vão de 1 a 10 (fora disso: o padrão, 3)');

// ---- tutorial de 1 minuto antes das provas ----
let t3 = 5000000;
const r3 = criar(() => t3, { esperados: () => 0 });
r3.criar({ turma: '' }); r3.entrar(ana); r3.iniciar();
const i3 = r3.estado(ana).inicio;
t3 = i3 + 1000;
let e3 = r3.estado(ana);
ok(e3.fase === 'treino' && e3.treino === 60000 && !e3.conteudo, 'depois da contagem vem o tutorial de 1 minuto (sem nenhuma pergunta ainda)');
let er = ''; try { r3.responder(ana, { prova: 0, texto: 'x' }); } catch (e) { er = e.message; }
ok(/ainda não começou/.test(er), 'não dá para responder durante o tutorial');
t3 = i3 + 61000;
e3 = r3.estado(ana);
ok(e3.fase === 'prova' && e3.indice === 0 && e3.narraEm === i3 + 60000 + 16000, 'terminado o tutorial, começa a prova 1 (o ditado, com o preparo)');

// ---- correção ----
const c = rh.montar(7);
ok(rh.corrigir(3, c, { respostas: c.contas.map((q) => q.certa) }) === 100 && rh.corrigir(3, c, { respostas: [9, 9, 9, 9, 9] }) === 0, 'as contas valem 20 pontos cada');
ok(rh.corrigir(4, c, { respostas: c.atendimento.map((q) => q.pontos.indexOf(100)) }) === 100 && rh.corrigir(4, c, { respostas: c.atendimento.map((q) => q.pontos.indexOf(0)) }) === 0, 'no atendimento a melhor atitude vale 100 e a pior 0');
ok(c.contas.every((q) => new Set(q.opcoes).size === q.opcoes.length), 'as opções de cada conta são diferentes entre si');
const c1 = rh.montar(7), c2 = rh.montar(7);
ok(JSON.stringify(c1) === JSON.stringify(c2), 'a mesma semente dá as mesmas provas (todos os alunos recebem as mesmas)');

console.log(`\nFALHAS ${falhas}`);
process.exit(falhas ? 1 : 0);
