// Banco dos Jogos: níveis, recompensa por proficiência no fim de cada sessão, extrato e saque (sem tela).
const criar = require('../app/js/placar-regras');
let falhas = 0;
const ok = (c, m) => { console.log(`${c ? '✔' : '✘'} ${m}`); if (!c) falhas++; };

let t = new Date(2026, 5, 10, 10, 0).getTime(), doc = null;
const p = criar({ ler: () => doc, salvar: (v) => { doc = JSON.parse(JSON.stringify(v)); }, relogio: () => t });
const ana = { id: 'a1', nome: 'Ana Souza', avatar: '🙂', turma: 'T1', papel: 'aluno' }, bruno = { id: 'a2', nome: 'Bruno', avatar: '🧑', turma: 'T1', papel: 'aluno' };
const prof = { id: 'p', nome: 'Prof', papel: 'instrutor' };

let b = p.banco(ana);
ok(b.saldo === 0 && b.jogos.agar.nome === 'Novato' && b.jogos.agar.proximo === 'Aprendiz' && b.jogos.agar.faltam === 40, 'conta nova: Novato, saldo R$ 0, faltam 40 XP');

// todos recebem pela proficiência, não só o pódio (3 jogaram: 2 acima, 1 abaixo de 2x)
let r = p.proficienciaRodada('agar', 'T1', 'agar:T1:1', [{ id: 'a1', nome: 'Ana', pontos: 100 }, { id: 'a2', nome: 'Bruno', pontos: 50 }, { id: 'a3', nome: 'Caio', pontos: 21 }]);
ok(r.length === 3, 'todos os 3 participantes recebem (não só o pódio)');
ok(r[0].faixa === 'Ótimo' && r[0].centavos === 500 && r[0].xp === 6, 'Ana (5× o tamanho): Ótimo, R$ 5, 6 XP');
ok(r[1].faixa === 'Bom' && r[1].centavos === 200, 'Bruno (2,5×): Bom, R$ 2');
ok(r[2].faixa === 'Participou' && r[2].centavos === 50 && r[2].xp === 1, 'Caio (1×): participou, R$ 0,50 pelo esforço, 1 XP');
ok(p.proficienciaRodada('agar', 'T1', 'agar:T1:1', [{ id: 'a1', nome: 'Ana', pontos: 100 }]).length === 0, 'a mesma rodada não paga duas vezes');
b = p.banco(ana);
ok(b.saldo === 500 && b.jogos.agar.xp === 6 && b.extrato.length === 1, 'a conta guarda R$ 5 e 6 XP, com 1 linha no extrato');

// subir de nível: prêmio único + bônus nas próximas sessões
for (let i = 2; i <= 8; i++) p.proficienciaRodada('agar', 'T1', `agar:T1:${i}`, [{ id: 'a1', nome: 'Ana', pontos: 100 }]);
b = p.banco(ana);
ok(b.jogos.agar.nivel >= 1 && b.jogos.agar.nome !== 'Novato', `depois de várias rodadas a Ana sobe de nível (${b.jogos.agar.nome}, ${b.jogos.agar.xp} XP)`);
ok(b.extrato.some((e) => e.subiu === 'Aprendiz' && e.centavos === 1000), 'subir para Aprendiz dá um prêmio único de R$ 10 (no extrato)');
ok(b.extrato.filter((e) => e.subiu === 'Aprendiz').length === 1, 'o prêmio de nível é pago uma vez só');
t += 86400000; // outro dia: o limite diário zera
const antes = p.banco(ana).saldo;
r = p.proficienciaRodada('agar', 'T1', 'agar:T1:99', [{ id: 'a1', nome: 'Ana', pontos: 100 }]);
ok(r[0].bonus === 50 && r[0].centavos === 550 && p.banco(ana).saldo === antes + 550, 'no nível Aprendiz o bônus (R$ 0,50) entra: Ótimo R$ 5 + R$ 0,50 = R$ 5,50');

// limite diário por jogo (só as sessões; os prêmios de nível ficam fora)
t += 86400000;
let tot = 0;
for (let i = 0; i < 20; i++) tot += (p.proficienciaRodada('cobrinha', 'T1', `cob:${i}`, [{ id: 'a2', nome: 'Bruno', pontos: 400 }])[0] || { centavos: 0 }).centavos;
const hojeBruno = p.banco(bruno).jogos.cobrinha;
ok(tot === 3000, `o limite diário das sessões é de R$ 30 por jogo (deu ${tot / 100})`);
ok(hojeBruno.hoje === 3000 && hojeBruno.limite === 3000, 'a conta mostra R$ 30 de R$ 30 hoje');

// Digão: ano fechado com lucro vale por faixa; ano no prejuízo só dá XP e o esforço de R$ 0,50
t += 86400000;
let d = p.digao(ana, { saldo: 50000, ano: 0, mes: 0 });
d = p.digao(ana, { saldo: 90000, ano: 0, mes: 12 });
ok(d.fechou && d.proficiencia && d.proficiencia.faixa === 'Excelente' && d.proficiencia.centavos === 1000, 'Digão: lucro de R$ 40.000 no ano é "Excelente" (R$ 10)');
ok(d.premio === 5, 'o prêmio em moedas da Praça por ano com lucro continua valendo (+5 direto)');
d = p.digao(ana, { saldo: 80000, ano: 1, mes: 12 });
ok(!d.fechou && d.proficiencia && d.proficiencia.centavos === 50 && d.proficiencia.xp === 1, 'ano no prejuízo: R$ 0,50 pelo esforço e +1 XP');
d = p.digao(ana, { saldo: 80000, ano: 1, mes: 12 });
ok(p.banco(ana).extrato.filter((e) => /ano/.test(e.motivo)).length === 2, 'o mesmo ano não conta duas vezes');

// Mestre nos três jogos: R$ 200 uma vez
const dani = { id: 'a4', nome: 'Dani', avatar: '🙂', turma: 'T1', papel: 'aluno' };
for (const j of ['agar', 'cobrinha']) for (let i = 0; i < 25; i++) p.proficienciaRodada(j, 'T1', `${j}:dani:${i}`, [{ id: 'a4', nome: 'Dani', pontos: 400 }]);
for (let i = 0; i < 25; i++) { t += 86400000; p.digao(dani, { saldo: 50000 * (i + 2), ano: i, mes: 12 }); }
const bd = p.banco(dani);
ok(['agar', 'cobrinha', 'digao'].every((j) => bd.jogos[j].nivel >= 3), `a Dani chega a Mestre nos três jogos (${['agar', 'cobrinha', 'digao'].map((j) => bd.jogos[j].nome).join(', ')})`);
ok(bd.extrato.filter((e) => e.subiu === 'Mestre dos três jogos').length === 1 && bd.marcos.includes('tres'), 'o prêmio "Mestre dos três jogos" (R$ 200) sai uma vez só');
ok(bd.extrato.some((e) => e.centavos === 20000), 'a nota de R$ 200 aparece no extrato');

// cédulas e moedas
const cd = (c) => p.cedulas(c).map((x) => `${x.qtd}x${x.valor}`).join('+');
ok(cd(5550) === '1x5000+1x500+1x50', `R$ 55,50 = nota de 50 + nota de 5 + moeda de 50 centavos (${cd(5550)})`);
ok(cd(37000) === '1x20000+1x10000+1x5000+1x2000', 'R$ 370 = 200 + 100 + 50 + 20');
ok(p.reais(50) === 'R$ 0,50' && p.reais(2000) === 'R$ 20' && p.reais(550) === 'R$ 5,50', 'os valores aparecem em reais: R$ 0,50, R$ 20, R$ 5,50');

// retirada
const saldo = p.banco(ana).saldo;
let s = p.bancoSacar(ana);
ok(s.sacou === saldo && s.saldo === 0 && s.comprovante === 'BJ-0001', `retirar zera o banco e dá o comprovante BJ-0001 (R$ ${saldo / 100})`);
ok(s.sacado === saldo && p.banco(ana).sacado === saldo, 'o total já retirado fica registrado');
ok(p.pendentes(ana).every((x) => x.jogo !== 'banco'), 'o banco não mexe mais nas moedas da carteira');
let erro = ''; try { p.bancoSacar(ana); } catch (e) { erro = e.message; }
ok(/ainda não tem dinheiro/.test(erro), 'retirar de novo, sem saldo, é recusado');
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
