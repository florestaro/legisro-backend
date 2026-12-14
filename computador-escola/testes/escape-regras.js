// Escape Room (Fuga da Sala de Informática): as regras, sem tela e sem rede.
const criar = require('../app/js/escape-regras');
const criarPlacar = require('../app/js/placar-regras');
let falhas = 0;
const ok = (c, m) => { if (c) console.log('✔ ' + m); else { falhas++; console.log('✘ ' + m); } };

const ID = ['atalhos', 'arquivos', 'golpe', 'planilha', 'cifra'];
let t = 1000000;
const pagos = [];
const e = criar(() => t, { pagou: (quem, c, motivo, chave, lim) => { pagos.push({ quem, c, motivo, chave, lim }); return { centavos: c }; } });
const ana = { id: 'a1', nome: 'Ana', avatar: '👩', turma: 'A' };

// ---- os 5 cadeados ----
for (let sem = 1; sem <= 200; sem++) {
  const c = e.montar(sem);
  if (c.length !== 5 || c.some((x) => !x.resposta || !x.enunciado || !x.dica)) { ok(false, `semente ${sem}: 5 cadeados completos`); break; }
  if (sem === 200) ok(true, 'em 200 sorteios, sempre 5 cadeados completos, com enunciado, dica e resposta');
}
const c = e.montar(7);
ok(c[0].resposta.length === 3 && /^[A-Z]{3}$/.test(c[0].resposta), 'cadeado 1: senha de 3 letras de atalhos');
ok(Number(c[1].resposta) >= 1 && c[1].itens.length === 9, 'cadeado 2: conta os arquivos do tipo pedido (pelo menos 1)');
ok(['A', 'B', 'C'].includes(c[2].resposta) && c[2].itens.length === 3, 'cadeado 3: uma das 3 mensagens é o golpe');
ok(c[3].tabela.length === 3 && Number(c[3].resposta) === c[3].tabela.reduce((s, l) => s + Number(l[1].split(' ')[0]) * Number(l[2].replace('R$ ', '')), 0), 'cadeado 4: o total da planilha confere com a tabela');
const n = c[4].enunciado.match(/(\d) casa/)[1] | 0;
ok(e.cifra(c[4].resposta, n) === c[4].itens[0], 'cadeado 5: a palavra cifrada volta à palavra certa');
ok(JSON.stringify(e.montar(7)) === JSON.stringify(e.montar(7)) && JSON.stringify(e.montar(7)) !== JSON.stringify(e.montar(8)), 'a mesma semente dá os mesmos cadeados; outra semente, cadeados diferentes');

// ---- uma fuga perfeita (os cadeados abrem em qualquer ordem) ----
let s = e.iniciar(ana);
ok(s.sessao && s.etapa === 0 && s.total === 5 && s.resta === e.DURACAO && s.cadeados.length === 5 && !JSON.stringify(s).includes('resposta'), 'começa com 10 minutos, a sala mostra os 5 cadeados e o gabarito não vai na tela');
ok(s.cadeados.every((x) => ID.includes(x.id) && !x.aberto && x.dica === null), 'nenhum cadeado começa aberto e nenhuma dica aparece de graça');
const outra = e.iniciar(ana);
ok(outra.sessao === s.sessao, 'entrar de novo com a fuga valendo continua a mesma');
const gab = e.gabarito(ana); // na mesma ordem de ID
const resp = Object.fromEntries(ID.map((id, i) => [id, gab[i]]));
t += 20000;
let r = e.tentar(ana, { id: 'atalhos', resposta: 'xxx' });
ok(r.certo === false && r.estado.erros === 1 && r.estado.perdido === -15000 && r.estado.resta === e.DURACAO - 20000 - 15000, 'resposta errada tira 15 segundos');
r = e.tentar(ana, { id: 'cifra', resposta: resp.cifra.toLowerCase() });
ok(r.certo && r.estado.etapa === 1 && r.estado.cadeados.find((x) => x.id === 'cifra').aberto, 'dá para abrir a porta primeiro: a ordem é livre (minúscula não importa)');
r = e.dica(ana, { id: 'planilha' });
ok(r.cadeados.find((x) => x.id === 'planilha').dica && r.dicas === 1 && r.perdido === -45000, 'a dica de um cadeado aparece e tira 30 segundos');
r = e.dica(ana, { id: 'planilha' });
ok(r.dicas === 1, 'pedir a dica do mesmo cadeado outra vez não cobra de novo');
r = e.tentar(ana, { id: 'cifra', resposta: resp.cifra });
ok(r.ok === false, 'um cadeado já aberto não abre de novo');
r = e.tentar(ana, { id: 'nada', resposta: 'x' });
ok(r.ok === false, 'um cadeado que não existe é ignorado');
t += 10000; r = e.tentar(ana, { id: 'planilha', resposta: ' ' + resp.planilha + ' ' }); ok(r.certo, 'abre o cofre (espaços não atrapalham)');
t += 10000; r = e.tentar(ana, { id: 'atalhos', resposta: resp.atalhos }); ok(r.certo, 'abre o computador');
t += 10000; r = e.tentar(ana, { id: 'golpe', resposta: resp.golpe }); ok(r.certo && !r.estado.fim, 'abre o celular: faltam só o arquivo');
t += 10000; r = e.tentar(ana, { id: 'arquivos', resposta: resp.arquivos });
ok(r.certo && r.estado.fim && r.estado.resultado.motivo === 'escapou', 'abre o último cadeado e escapa');
const R = r.estado.resultado;
ok(R.sobrou > 0 && R.centavos === 1000 && R.pago === 1000 && R.faixa === 'Mestre da fuga', `sobrou ${Math.round(R.sobrou / 1000)} s (mais de 60%): Mestre da fuga, R$ 10 pagos`);
ok(pagos.length === 1 && pagos[0].lim === 2000 && /^escape:/.test(pagos[0].chave) && pagos[0].quem.id === 'a1', 'o pagamento vai uma vez, com chave da sessão e limite diário de R$ 20');
r = e.tentar(ana, { id: 'arquivos', resposta: resp.arquivos });
ok(r.fim && pagos.length === 1, 'depois do fim não paga de novo');
ok(e.estado(ana).resultado.pago === 1000, 'consultar o estado depois mostra o mesmo resultado');

// ---- faixas pelo tempo que sobra ----
const f = (p) => e.faixaDe(p * e.DURACAO);
ok(f(0.7).valor === 1000 && f(0.5).valor === 600 && f(0.3).valor === 400 && f(0.05).valor === 200 && f(0) === null, 'faixas: 60%+ R$ 10, 40%+ R$ 6, 20%+ R$ 4, qualquer sobra R$ 2');

// ---- o tempo acaba ----
const bia = { id: 'b1', nome: 'Bia', avatar: '👧', turma: 'A' };
pagos.length = 0;
e.iniciar(bia); const gb = e.gabarito(bia);
t += 1000; e.tentar(bia, { id: ID[0], resposta: gb[0] });
t += 1000; e.tentar(bia, { id: ID[1], resposta: gb[1] });
t += e.DURACAO;
let ee = e.estado(bia);
ok(ee.fim && ee.resultado.motivo === 'tempo' && ee.resultado.cadeados === 2 && ee.resultado.centavos === 50, 'o tempo acabou com 2 cadeados abertos: participação de R$ 0,50');
ok(e.tentar(bia, { id: ID[2], resposta: gb[2] }).fim, 'depois que o tempo acabou, não dá mais para responder');
const caio = { id: 'c1', nome: 'Caio', avatar: '👦', turma: 'A' };
e.iniciar(caio); t += 1000; e.tentar(caio, { id: ID[0], resposta: e.gabarito(caio)[0] });
ee = e.desistir(caio);
ok(ee.fim && ee.resultado.motivo === 'desistiu' && ee.resultado.centavos === 0, 'desistir com 1 cadeado não paga nada');
// refazer depois do fim: sessão nova com cadeados novos
t += 5; const s2 = e.iniciar(bia);
ok(s2.sessao && s2.sessao !== ee.sessao && s2.etapa === 0 && !s2.fim, 'depois do fim dá para jogar de novo (sessão nova)');
// erros acumulados podem esgotar o tempo
const dani = { id: 'd1', nome: 'Dani', avatar: '🧒', turma: 'A' };
e.iniciar(dani); t += e.DURACAO - 20000;
let x = e.tentar(dani, { id: ID[0], resposta: 'zzz' }); ok(!x.estado.fim && x.estado.resta === 5000, 'errar perto do fim tira o tempo, mas ainda sobra um pouco');
x = e.tentar(dani, { id: ID[0], resposta: 'yyy' }); ok(x.estado.fim && x.estado.resultado.motivo === 'tempo', 'o segundo erro esgota o relógio');

// ---- no banco: limite de R$ 20 por dia e uma vez por sessão ----
let doc = null;
const p = criarPlacar({ ler: () => doc, salvar: (v) => { doc = JSON.parse(JSON.stringify(v)); } }, () => t);
const pa = (c, chave) => p.bancoPagarJogo(ana, c, 'Escape Room: teste', chave, 2000, 'escape');
ok(pa(1000, 'k1').centavos === 1000 && pa(1000, 'k2').centavos === 1000, 'o banco recebe R$ 10 + R$ 10 do Escape Room');
ok(pa(1000, 'k3').centavos === 0, 'o 3º prêmio do dia passa do limite de R$ 20 e não paga');
ok(pa(1000, 'k1') === null, 'a mesma sessão não é paga duas vezes');
const conta = p.banco(ana);
ok(conta.saldo === 2000 && conta.extrato.some((l) => l.jogo === 'escape'), 'o saldo do banco é R$ 20 e o extrato mostra o Escape Room');
console.log(`\nFALHAS ${falhas}`);
process.exit(falhas ? 1 : 0);
