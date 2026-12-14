// Banco dos Jogos: níveis, recompensa por proficiência no fim de cada sessão, extrato e saque (sem tela).
const criar = require('../app/js/placar-regras');
let falhas = 0;
const ok = (c, m) => { console.log(`${c ? '✔' : '✘'} ${m}`); if (!c) falhas++; };

let t = new Date(2026, 5, 10, 10, 0).getTime(), doc = null;
const p = criar({ ler: () => doc, salvar: (v) => { doc = JSON.parse(JSON.stringify(v)); }, relogio: () => t });
const ana = { id: 'a1', nome: 'Ana Souza', avatar: '🙂', turma: 'T1', papel: 'aluno' }, bruno = { id: 'a2', nome: 'Bruno', avatar: '🧑', turma: 'T1', papel: 'aluno' };
const prof = { id: 'p', nome: 'Prof', papel: 'instrutor' };

let b = p.banco(ana);
ok(b.saldo === 0 && b.jogos.agar.nome === 'Novato' && b.jogos.agar.proximo === 'Aprendiz' && b.jogos.agar.faltam === 40, 'conta nova: Novato, saldo 0, faltam 40 XP');

// todos recebem pela proficiência, não só o pódio (3 jogaram: 2 acima, 1 abaixo de 2x)
let r = p.proficienciaRodada('agar', 'T1', 'agar:T1:1', [{ id: 'a1', nome: 'Ana', pontos: 100 }, { id: 'a2', nome: 'Bruno', pontos: 50 }, { id: 'a3', nome: 'Caio', pontos: 21 }]);
ok(r.length === 3, 'todos os 3 participantes recebem (não só o pódio)');
ok(r[0].faixa === 'Ótimo' && r[0].moedas === 4 && r[0].xp === 6, 'Ana (5× o tamanho): Ótimo, 4 moedas, 6 XP');
ok(r[1].faixa === 'Bom' && r[1].moedas === 2, 'Bruno (2,5×): Bom, 2 moedas');
ok(r[2].faixa === 'Participou' && r[2].moedas === 0 && r[2].xp === 1, 'Caio (1×): só participou, 0 moedas, 1 XP');
ok(p.proficienciaRodada('agar', 'T1', 'agar:T1:1', [{ id: 'a1', nome: 'Ana', pontos: 100 }]).length === 0, 'a mesma rodada não paga duas vezes');
b = p.banco(ana);
ok(b.saldo === 4 && b.jogos.agar.xp === 6 && b.extrato.length === 1, 'a conta guarda 4 moedas e 6 XP, com 1 linha no extrato');

// subir de nível dá bônus nas próximas sessões
for (let i = 2; i <= 8; i++) p.proficienciaRodada('agar', 'T1', `agar:T1:${i}`, [{ id: 'a1', nome: 'Ana', pontos: 100 }]);
b = p.banco(ana);
ok(b.jogos.agar.nivel >= 1 && b.jogos.agar.nome !== 'Novato', `depois de várias rodadas a Ana sobe de nível (${b.jogos.agar.nome}, ${b.jogos.agar.xp} XP)`);
ok(b.extrato.some((e) => e.subiu), 'o extrato marca a subida de nível');
t += 86400000; // outro dia: o limite diário zera
const antes = p.banco(ana).saldo;
r = p.proficienciaRodada('agar', 'T1', 'agar:T1:99', [{ id: 'a1', nome: 'Ana', pontos: 100 }]);
ok(r[0].bonus >= 1 && r[0].moedas === 4 + r[0].bonus && p.banco(ana).saldo === antes + r[0].moedas, `no nível novo o bônus (+${r[0].bonus}) entra nas moedas`);

// limite diário por jogo
t += 86400000;
let tot = 0;
for (let i = 0; i < 20; i++) tot += (p.proficienciaRodada('cobrinha', 'T1', `cob:${i}`, [{ id: 'a2', nome: 'Bruno', pontos: 400 }])[0] || { moedas: 0 }).moedas;
const hojeBruno = p.banco(bruno).jogos.cobrinha.hoje;
ok(tot === 30, `o limite diário de proficiência é de 30 moedas por jogo (deu ${tot})`);
ok(hojeBruno === 30 && p.banco(bruno).jogos.cobrinha.limite === 30, 'a conta mostra 30 de 30 hoje');

// Digão: ano fechado com lucro vale por faixa; ano no prejuízo só dá XP
t += 86400000;
let d = p.digao(ana, { saldo: 50000, ano: 0, mes: 0 });
d = p.digao(ana, { saldo: 90000, ano: 0, mes: 12 });
ok(d.fechou && d.proficiencia && d.proficiencia.faixa === 'Excelente' && d.proficiencia.moedas === 7, 'Digão: lucro de 40.000 no ano é "Excelente" (7 moedas)');
ok(d.premio === 5, 'o prêmio por ano fechado com lucro continua valendo (+5 direto)');
d = p.digao(ana, { saldo: 80000, ano: 1, mes: 12 });
ok(!d.fechou && d.proficiencia && d.proficiencia.moedas === 0 && d.proficiencia.xp === 1, 'ano no prejuízo: sem moedas, +1 XP');
d = p.digao(ana, { saldo: 80000, ano: 1, mes: 12 });
ok(p.banco(ana).extrato.filter((e) => /ano/.test(e.motivo)).length === 2, 'o mesmo ano não conta duas vezes');

// saque
const saldo = p.banco(ana).saldo;
let s = p.bancoSacar(ana);
ok(s.sacou === saldo && s.saldo === 0, `sacar zera o banco e devolve ${saldo} moedas`);
const pend = p.pendentes(ana).filter((x) => x.jogo === 'banco');
ok(pend.length === 1 && pend[0].valor === saldo && /^banco-jogos:saque:a1:1$/.test(pend[0].chave), 'o saque vira um prêmio a receber com chave única');
let erro = ''; try { p.bancoSacar(ana); } catch (e) { erro = e.message; }
ok(/ainda não tem moedas/.test(erro), 'sacar de novo, sem saldo, é recusado');
erro = ''; try { p.bancoSacar(prof); } catch (e) { erro = e.message; }
ok(/Só os alunos/.test(erro), 'o instrutor não tem conta');

// instrutor vê a turma
const v = p.banco(prof, { turma: 'T1' });
ok(v.instrutor && v.alunos.length >= 2 && v.alunos[0].nivel && typeof v.alunos[0].nivel.agar === 'number', 'o instrutor vê o nível de cada aluno da turma');

// persistência
const p2 = criar({ ler: () => doc, salvar: () => {}, relogio: () => t });
ok(p2.banco(bruno).jogos.cobrinha.xp === p.banco(bruno).jogos.cobrinha.xp, 'a conta sobrevive a reiniciar o computador do instrutor');

console.log(`\nFALHAS ${falhas}`);
process.exit(falhas ? 1 : 0);
