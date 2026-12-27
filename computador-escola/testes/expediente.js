// Expediente dos contratados do RH (o comunicado urgente e o horário de trabalho), sem tela e sem rede.
//   npm run teste:expediente
const criar = require('../app/js/expediente-regras');
let falhas = 0;
const ok = (c, m) => { console.log(`${c ? '✔' : '✘'} ${m}`); if (!c) falhas++; };
const erroDe = (f) => { try { f(); return ''; } catch (e) { return e.message; } };

let t = new Date(2026, 11, 20, 19, 0).getTime(); // domingo, 19h: a aula do RH
let disco = null; const pagos = [];
const novo = () => criar({ relogio: () => t, ler: () => disco, salvar: (v) => { disco = JSON.parse(JSON.stringify(v)); }, pagar: (c, centavos, motivo, chave) => pagos.push({ id: c.id, centavos, motivo, chave }) });
let E = novo();
const [ana, bia, caio, davi] = ['Ana', 'Bia', 'Caio', 'Davi'].map((n, i) => ({ id: 'u' + i, nome: n, avatar: '🙂', turma: 'T', papel: 'aluno' }));
const prof = { id: 'p', nome: 'Prof', papel: 'instrutor' };

ok(E.areaDaVaga('Escrevente do Cartório') === 'cartorio' && E.areaDaVaga('Operador de Caixa') === 'caixa' && E.areaDaVaga('Recepcionista do Posto de Saúde') === 'recepcao' && E.areaDaVaga('Auxiliar Administrativo') === 'escritorio' && E.areaDaVaga('qualquer coisa') === 'escritorio', 'cada vaga cai numa área (cartório, caixa, recepção do posto, escritório)');
ok(Object.values(E.AREAS).every((a) => a.ordens.length >= 6 && a.ordens.every(([, x]) => x.length > 120)), 'cada área tem pelo menos 6 ordens de serviço para digitar');
E.contratar([{ id: ana.id, nome: 'Ana', lugar: 1, media: 90 }, { id: bia.id, nome: 'Bia', lugar: 2, media: 80 }, { id: caio.id, nome: 'Caio', lugar: 3, media: 70 }, { id: 'demo-x', nome: 'Robô' }], { id: 7, vaga: 'Escrevente do Cartório' });
ok(E.painel().contratados.length === 3, 'no fim da seleção, os 3 contratados ficam guardados (os colegas de demonstração não)');
ok(E.chamado(davi, { app: '✍️ Digitação' }) === null, 'quem não foi contratado nunca é chamado');
t += 30 * 60000;
ok(E.chamado(ana, { app: '✍️ Digitação' }) === null, 'no mesmo dia da contratação ninguém é chamado sozinho (a aula já terminou)');

// ---- uma semana depois ----
E = novo(); // o programa do instrutor foi fechado e aberto de novo: os contratados continuam guardados
t = new Date(2026, 11, 27, 18, 30).getTime();
ok(E.painel().contratados.length === 3, 'fechar e abrir o programa não perde os contratados');
ok(E.chamado(ana, { app: '✍️ Digitação' }) === null, 'logo que entra na aula, ainda não é chamada (espera uns minutos de aula)');
t += 10 * 60000;
ok(E.chamado(ana, { app: '🏙️ Praça Escola' }) === null, 'dentro da Praça Escola o chamado automático não aparece');
const ch = E.chamado(ana, { app: '✍️ Digitação' });
ok(ch && ch.motivo === 'automatico' && ch.area === 'cartorio' && /Cartório/.test(ch.local), 'depois de 10 minutos de aula, fazendo os exercícios fora da Praça, chega o chamado urgente para o Cartório');
const e1 = E.comecar(ana);
ok(e1.status === 'trabalhando' && e1.ordens.length === 3 && e1.fim - e1.inicio === 6 * 60000, 'o expediente abre com 3 ordens de serviço e 6 minutos');
ok(E.chamado(ana, { app: '💼 Expediente' }).trabalhando, 'enquanto trabalha, o chamado diz que já está trabalhando (não repete o aviso)');
ok(JSON.stringify(E.comecar(ana).ordens) === JSON.stringify(e1.ordens), 'abrir de novo devolve as mesmas ordens (não dá para trocar de texto)');
E.salvar(ana, { textos: [e1.ordens[0].texto] });
t += 60000;
const r1 = E.entregar(ana, { textos: e1.ordens.map((o) => o.texto) });
ok(r1.status === 'entregue' && r1.nota === 100 && r1.pagamento === 3000, `tudo certinho: nota 100 e R$ 30 de salário (${r1.texto})`);
ok(pagos.length === 1 && pagos[0].id === ana.id && pagos[0].centavos === 3000 && /Expediente no Cartório/.test(pagos[0].motivo), 'o salário do expediente cai no Banco dos Jogos da Ana');
ok(E.chamado(ana, { app: '✍️ Digitação' }) === null && /já cumpriu/.test(erroDe(() => E.comecar(ana))), 'depois de entregar, não é chamada de novo no mesmo dia');
E.entregar(ana, {}); ok(pagos.length === 1, 'entregar de novo não paga duas vezes');

// ---- o instrutor chama na hora ----
ok(E.chamado(bia, { app: '🏙️ Praça Escola' }) === null, 'a Bia está na Praça: o automático não chama');
E.chamar({ ids: [bia.id] });
const cb = E.chamado(bia, { app: '🏙️ Praça Escola' });
ok(cb && cb.motivo === 'instrutor', 'o instrutor chama a Bia na hora: o comunicado chega até dentro da Praça');
const eb = E.comecar(bia);
E.salvar(bia, { textos: [eb.ordens[0].texto.slice(0, 60), eb.ordens[1].texto.replace(/a/g, 'o')] });
t += 7 * 60000; // passou o tempo: o turno fecha sozinho com o que foi salvo
const rb = E.meu(bia);
ok(rb.status === 'entregue' && rb.nota > 0 && rb.nota < 60 && rb.pagamento === rb.nota * 30, `o tempo acabou: vale o que ela digitou (nota ${rb.nota}, R$ ${rb.pagamento / 100})`);
ok(/não está aberto|cumpriu/.test(erroDe(() => E.salvar(bia, { textos: ['x'] }))), 'depois do tempo não dá mais para mudar');

// ---- painel, configuração e dispensa ----
const p = E.painel();
ok(p.contratados.find((x) => x.id === ana.id).hoje === 'entregue' && p.contratados.find((x) => x.id === caio.id).hoje === 'aguardando', 'o painel do instrutor mostra quem já trabalhou hoje e quem falta');
E.configurar({ auto: false });
ok(E.chamado(caio, { app: '✍️ Digitação' }) === null, 'com o chamado automático desligado, só o instrutor chama');
E.configurar({ auto: true, esperaMin: 0 });
ok(E.chamado(caio, { app: '✍️ Digitação' }) && E.painel().esperaMin === 0, 'o instrutor pode mudar a espera (0 = chamar logo)');
E.dispensar(caio.id);
ok(E.chamado(caio, { app: '✍️ Digitação' }) === null && E.painel().contratados.length === 2, 'o instrutor pode dispensar um funcionário');
ok(/não está contratado/.test(erroDe(() => E.comecar(davi))), 'quem não foi contratado não abre o expediente');
ok(E.chamado(prof, {}) === null, 'o instrutor nunca recebe chamado');
// Nova seleção na outra área: o emprego troca
E.contratar([{ id: bia.id, nome: 'Bia', lugar: 1 }], { id: 8, vaga: 'Operador de Caixa' });
t = new Date(2026, 11, 28, 19, 0).getTime(); E.configurar({ esperaMin: 0 });
ok(E.chamado(bia, {}).area === 'caixa', 'contratada numa nova seleção (Caixa), a Bia passa a trabalhar no Caixa');
ok(E.notaOrdem('Abc def', '') === 0 && E.notaOrdem('Abc def', 'Abc  def') === 100, 'a nota ignora espaços a mais; texto vazio vale 0');

console.log(`\nFALHAS ${falhas}`);
process.exit(falhas ? 1 : 0);
