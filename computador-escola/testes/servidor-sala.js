// Testes do servidor da sala de aula (sem tela, só Node): sessões, limites de senha, e-mail, aulas e gravação segura.
//   npm run teste:servidor
// Usa uma pasta de dados temporária e a porta 47199 (mude com PORTA_TESTE).
// As funções da Praça estão desligadas por padrão (app/js/praca-funcoes.js): este teste confere os pedidos delas, então liga todas.
process.env.CE_PRACA_FUNCOES = process.env.CE_PRACA_FUNCOES || 'todas';
const fs = require('fs'); const os = require('os'); const path = require('path');
const APP = path.join(__dirname, '..');
const PORTA = Number(process.env.PORTA_TESTE || 47199);
const PASTA = fs.mkdtempSync(path.join(os.tmpdir(), 'computador-escola-teste-servidor-'));
fs.writeFileSync(path.join(PASTA, 'sala.json'), JSON.stringify({ modo: 'servidor', codigo: '135790', porta: PORTA }));
const dados = require(APP + '/src/armazenamento'); dados.iniciar(PASTA);
const { criarCanais } = require(APP + '/src/canais');
const { criarSala } = require(APP + '/src/sala');
let falhas = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) falhas++; };
const URL = `http://127.0.0.1:${PORTA}/api`;
function portaLivre(porta) {
  return new Promise((resolver) => {
    const s = require('net').createServer();
    s.once('error', () => resolver(false));
    s.listen(porta, '0.0.0.0', () => s.close(() => resolver(true)));
  });
}
const pedir = async (canal, args = [], token = null, codigo = '135790') => {
  const r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-sala': codigo }, body: JSON.stringify({ canal, args, token }) });
  return { status: r.status, ...(await r.json()) };
};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!(await portaLivre(PORTA))) {
    console.error(`A porta ${PORTA} já está em uso. Rode com outra porta (veja testes/LEIA-ME.md).`);
    fs.rmSync(PASTA, { recursive: true, force: true });
    process.exit(1);
  }
  let sala = criarSala({ pastaDados: PASTA, canais: criarCanais(dados) }); sala.iniciar(); await espera(300);
  const prof = await pedir('usuarios:primeiro-instrutor', [{ nome: 'Prof', segredo: '1234' }]); const tp = prof.token;
  const alunos = [];
  for (const nome of ['Ana', 'Bia', 'Caio', 'Duda']) alunos.push((await pedir('usuarios:criar', [{ nome, segredo: '1111' }], tp)).valor);
  const [ana, bia, caio, duda] = alunos;
  const entrar = async (u, senha = '1111', token = null) => pedir('sessao:entrar', [u.id, senha], token);

  // 1) Reinício do programa do instrutor: as sessões continuam
  const sAna = await entrar(ana); const tAna = sAna.token;
  await pedir('dados:salvar', ['progresso:' + ana.id, { licoes: { a: { concluida: true } } }], tAna);
  sala.parar(); await espera(200);
  sala = criarSala({ pastaDados: PASTA, canais: criarCanais(dados) }); sala.iniciar(); await espera(300);
  const depois = await pedir('dados:ler', ['progresso:' + ana.id, {}], tAna);
  ok(depois.ok && depois.valor.licoes.a.concluida, 'instrutor fechou e abriu o programa: a Ana continua dentro e lê o progresso');
  const gravouDepois = await pedir('dados:salvar', ['progresso:' + ana.id, { licoes: { a: { concluida: true }, b: { concluida: true } } }], tAna);
  ok(gravouDepois.ok, 'e continua gravando');

  // 2) Mesmo aluno em outro computador: o primeiro sai e recebe o motivo
  const sAna2 = await entrar(ana); const tAna2 = sAna2.token;
  const velho = await pedir('dados:ler', ['progresso:' + ana.id, {}], tAna);
  ok(!velho.ok && velho.semSessao && /outro computador/.test(velho.erro), 'Ana entrou em outro computador: o primeiro sai da conta — "' + velho.erro + '"');
  ok((await pedir('dados:ler', ['progresso:' + ana.id, {}], tAna2)).ok, 'o computador novo continua funcionando');
  // instrutor pode estar em dois computadores
  const tp2 = (await pedir('sessao:entrar', [prof.valor.id, '1234'])).token;
  ok((await pedir('usuarios:listar', [], tp)).ok && (await pedir('sala:turma', [], tp)).ok && (await pedir('sala:turma', [], tp2)).ok, 'o instrutor pode estar em dois computadores ao mesmo tempo');

  // 3) Aluno removido
  const tDuda = (await entrar(duda)).token;
  await pedir('usuarios:remover', [duda.id], tp);
  const removido = await pedir('dados:ler', ['progresso:' + duda.id, {}], tDuda);
  ok(!removido.ok && removido.semSessao && /removida/.test(removido.erro), 'aluno removido pelo instrutor sai na hora — "' + removido.erro + '"');

  const tCaio = (await entrar(caio)).token;
  // 4) Limite de senhas erradas com pedidos em paralelo
  const erradas = await Promise.all(Array.from({ length: 20 }, () => entrar(bia, 'errada')));
  const conferidas = erradas.filter((r) => /incorreta/.test(r.erro)).length, barradas = erradas.filter((r) => /Muitas tentativas/.test(r.erro)).length;
  ok(conferidas <= 8 && barradas >= 12, `20 senhas erradas ao mesmo tempo: ${conferidas} conferidas, ${barradas} barradas pelo limite`);
  const certaDepois = await entrar(bia);
  ok(!certaDepois.ok && /Muitas tentativas/.test(certaDepois.erro), 'depois do limite, até a senha certa espera um minuto');
  // Vários computadores saindo pelo mesmo endereço: a turma inteira entrando junta não é barrada.
  const turma = [];
  for (let k = 0; k < 20; k++) turma.push((await pedir('usuarios:criar', [{ nome: 'Turma ' + k, segredo: '1111' }], tp)).valor);
  const juntos = await Promise.all(turma.map((u) => entrar(u)));
  ok(juntos.every((r) => r.ok), `20 alunos entrando ao mesmo tempo pelo mesmo endereço: ${juntos.filter((r) => r.ok).length} entraram`);
  const outraConta = await entrar(caio, 'errada');
  ok(/incorreta/.test(outraConta.erro), 'o limite da Bia não bloqueia a senha do Caio');

  // 5) Pedido grande demais: resposta com explicação
  const grande = await pedir('dados:salvar', ['arquivos:' + ana.id, [{ conteudo: 'x'.repeat(26 * 1024 * 1024) }]], tAna2);
  ok(grande.status === 413 && /grande demais/.test(grande.erro) && /Lixeira/.test(grande.erro), 'mais de 25 MB: resposta 413 explicando o que fazer');

  // 6) E-mail: mesmo endereço ao mesmo tempo
  const [r1, r2] = await Promise.all([
    pedir('dados:salvar', ['email:' + ana.id, { conta: { endereco: 'turma@correio.escola', nome: 'Ana' }, mensagens: [] }], tAna2),
    pedir('dados:salvar', ['email:' + caio.id, { conta: { endereco: 'turma@correio.escola', nome: 'Caio' }, mensagens: [] }], tCaio),
  ]);
  ok([r1, r2].filter((r) => r.ok).length === 1 && /em uso/.test((r1.ok ? r2 : r1).erro), 'duas pessoas pedindo o mesmo endereço ao mesmo tempo: só uma fica com ele');
  const quemFicou = r1.ok ? ana : caio, outro = r1.ok ? caio : ana, tQuem = r1.ok ? tAna2 : tCaio, tOutro = r1.ok ? tCaio : tAna2;
  await pedir('dados:salvar', ['email:' + outro.id, { conta: { endereco: 'outro@correio.escola', nome: outro.nome }, mensagens: [] }], tOutro);
  const contatos = (await pedir('email:contatos', [], tOutro)).valor;
  ok(contatos.length === 1 && contatos[0].endereco === 'turma@correio.escola', 'contatos vêm do índice de endereços: ' + JSON.stringify(contatos));

  // 7) Mensagem chegando enquanto o dono grava a caixa (cópia antiga)
  const antiga = (await pedir('dados:ler', ['email:' + quemFicou.id, {}], tQuem)).valor;
  const ent = await pedir('email:entregar', [{ para: 'turma@correio.escola', assunto: 'Chegou no meio', texto: 'oi' }], tOutro);
  antiga.mensagens.push({ id: 'local1', pasta: 'enviados', assunto: 'minha', em: Date.now() });
  await pedir('dados:salvar', ['email:' + quemFicou.id, antiga], tQuem);
  const final = (await pedir('dados:ler', ['email:' + quemFicou.id, {}], tQuem)).valor;
  ok(ent.ok && ent.valor.entregue && final.mensagens.some((m) => m.assunto === 'Chegou no meio') && final.mensagens.some((m) => m.id === 'local1'), 'mensagem entregue durante a gravação não some (e a gravação também vale)');
  // 8) email:novas devolve só o que falta
  const novas = (await pedir('email:novas', [['local1']], tQuem)).valor;
  ok(novas.length === 1 && novas[0].assunto === 'Chegou no meio', 'email:novas devolve só as mensagens que a tela não tem');
  const forjada = await pedir('email:entregar', [{ para: 'turma@correio.escola', assunto: 'x', anexos: [{ nome: 'a', conteudo: 'y'.repeat(11 * 1024 * 1024) }] }], tOutro);
  ok(!forjada.ok && /10 MB/.test(forjada.erro), 'anexos acima de 10 MB são recusados com explicação');

  // Dois instrutores criando aulas ao mesmo tempo: nenhuma some
  const prof2 = (await pedir('usuarios:criar', [{ nome: 'Prof Dois', segredo: '4321', papel: 'instrutor' }], tp)).valor;
  const tp3 = (await pedir('sessao:entrar', [prof2.id, '4321'])).token;
  await Promise.all([
    pedir('aulas:gravar', [{ id: 'prof-a', titulo: 'Aula A', passos: [{ tipo: 'info', texto: 'a' }] }], tp),
    pedir('aulas:gravar', [{ id: 'prof-b', titulo: 'Aula B', passos: [{ tipo: 'info', texto: 'b' }] }], tp3),
  ]);
  await pedir('aulas:gravar', [{ id: 'prof-a', titulo: 'Aula A (editada)', passos: [{ tipo: 'info', texto: 'a2' }] }], tp);
  await pedir('aulas:apagar', ['prof-b'], tp3);
  await pedir('aulas:gravar', [{ id: 'prof-c', titulo: 'Aula C', passos: [{ tipo: 'info', texto: 'c' }] }], tp3);
  const aulas = (await pedir('aulas:listar', [], tAna2)).valor.map((x) => x.titulo);
  ok(JSON.stringify(aulas) === JSON.stringify(['Aula A (editada)', 'Aula C']), 'dois instrutores criando, editando e apagando aulas: nenhuma some — ' + aulas.join(', '));
  ok(/Apenas o instrutor/.test((await pedir('aulas:gravar', [{ id: 'x', titulo: 'x', passos: [] }], tAna2)).erro), 'aluno não grava aula');
  // 10) Senha trocada: as outras sessões daquela conta saem; quem trocou a própria continua
  const tIntruso = (await pedir('sessao:entrar', [prof2.id, '4321'])).token;
  ok((await pedir('usuarios:listar', [], tIntruso)).ok, 'alguém entrou com a senha do instrutor 2');
  await pedir('usuarios:trocar-senha', [prof2.id, 'nova99'], tp3);
  const intruso = await pedir('usuarios:criar', [{ nome: 'Invasor', segredo: '1111' }], tIntruso);
  ok(!intruso.ok && intruso.semSessao && /senha desta conta foi trocada/.test(intruso.erro), 'senha trocada: a sessão de quem pegou a senha acaba — "' + intruso.erro + '"');
  ok((await pedir('usuarios:listar', [], tp3)).ok, 'quem trocou a própria senha continua dentro');
  sala.parar(); await espera(200); sala = criarSala({ pastaDados: PASTA, canais: criarCanais(dados) }); sala.iniciar(); await espera(300);
  ok(!(await pedir('usuarios:listar', [], tIntruso)).ok || !(await pedir('sala:turma', [], tIntruso)).ok, 'e não volta depois de reabrir o programa');
  ok((await pedir('sala:turma', [], tp3)).ok, 'o instrutor que trocou a senha continua dentro depois de reabrir');
  // 11) Limite por computador com pedidos ao mesmo tempo em várias contas
  const contas30 = turma.slice(0, 10).concat(alunos.filter(Boolean).slice(0, 2));
  const rajada = await Promise.all(contas30.flatMap((u) => Array.from({ length: 8 }, () => pedir('sessao:entrar', [u.id, 'errada']))));
  const conferidasIp = rajada.filter((r) => /incorreta/.test(r.erro)).length;
  ok(conferidasIp <= 40, `${rajada.length} senhas erradas ao mesmo tempo em ${contas30.length} contas: só ${conferidasIp} conferidas (limite de 40 por computador)`);
  // 12) Caixa cheia: a entrega é recusada com explicação; apagar de vez libera espaço
  const tTurma0 = juntos[0].token, tTurma1 = juntos[1].token;
  await pedir('dados:salvar', ['email:' + turma[0].id, { conta: { endereco: 'cheia@correio.escola', nome: 'Turma 0' }, mensagens: [] }], tTurma0);
  await pedir('dados:salvar', ['email:' + turma[1].id, { conta: { endereco: 'manda@correio.escola', nome: 'Turma 1' }, mensagens: [] }], tTurma1);
  const anexo9 = [{ nome: 'grande.png', tipo: 'imagem', conteudo: 'z'.repeat(9 * 1024 * 1024) }];
  const entregas = [];
  for (let k = 0; k < 3; k++) entregas.push(await pedir('email:entregar', [{ para: 'cheia@correio.escola', assunto: 'Grande ' + k, anexos: anexo9 }], tTurma1));
  ok(entregas[0].ok && entregas[1].ok && !entregas[2].ok && /está cheia/.test(entregas[2].erro), 'caixa quase cheia: a terceira entrega de 9 MB é recusada — "' + (entregas[2].erro || '') + '"');
  const cheia = (await pedir('dados:ler', ['email:' + turma[0].id, {}], tTurma0)).valor;
  const leve = { ...cheia, mensagens: [] }; // a tela apagou as duas de vez
  const apagou = await pedir('dados:salvar', ['email:' + turma[0].id, { ...leve, apagadas: cheia.mensagens.map((m) => m.id) }], tTurma0);
  const depoisApagar = (await pedir('dados:ler', ['email:' + turma[0].id, {}], tTurma0)).valor;
  ok(apagou.ok && depoisApagar.mensagens.length === 0 && !('apagadas' in depoisApagar), 'apagar de vez na Lixeira tira as mensagens da caixa no instrutor (e elas não voltam)');
  ok((await pedir('email:entregar', [{ para: 'cheia@correio.escola', assunto: 'Depois', anexos: anexo9 }], tTurma1)).ok, 'depois de apagar, a caixa volta a receber');
  // 13) Mensagem do instrutor nos dois formatos (computador de aluno com a versão anterior)
  await pedir('sala:mensagem', ['Atenção turma'], tp);
  const pres = (await pedir('sala:presenca', [{}], tTurma0)).valor;
  ok(Array.isArray(pres.mensagens) && pres.mensagens.length === 1 && pres.mensagem && pres.mensagem.texto === 'Atenção turma', 'presença devolve "mensagens" e também "mensagem" (versão anterior)');
  // 14) Dados antigos com endereço repetido: os dois continuam mandando e-mail
  fs.writeFileSync(path.join(PASTA, `email-${turma[2].id}.json`), JSON.stringify({ conta: { endereco: 'repetido@correio.escola', nome: 'Turma 2' }, mensagens: [] }));
  fs.writeFileSync(path.join(PASTA, `email-${turma[3].id}.json`), JSON.stringify({ conta: { endereco: 'repetido@correio.escola', nome: 'Turma 3' }, mensagens: [] }));
  sala.parar(); await espera(200); sala = criarSala({ pastaDados: PASTA, canais: criarCanais(dados) }); sala.iniciar(); await espera(300);
  const [e2, e3] = await Promise.all([juntos[2], juntos[3]].map((j) => pedir('email:entregar', [{ para: 'manda@correio.escola', assunto: 'oi' }], j.token)));
  ok(e2.ok && e3.ok && e2.valor.entregue && e3.valor.entregue, 'dois alunos com o mesmo endereço (dados antigos): os dois continuam mandando e-mail');
  // 15) Senha trocada enquanto a senha antiga era conferida: não entra
  const confAntiga = dados.entrar(turma[4].id, '1111');
  dados.trocarSenha(turma[4].id, 'outra1');
  const corrida = await confAntiga.then(() => 'entrou').catch((e) => e.message);
  ok(/incorreta/.test(corrida), 'senha trocada no meio da conferência: a senha antiga não entra — ' + corrida);
  // 16) Sessão guardada sem a versão da senha (versão anterior) também sai quando a senha é trocada
  const tVelha = (await pedir('sessao:entrar', [turma[5].id, '1111'])).token;
  sala.parar(); await espera(200);
  const arqS = path.join(PASTA, 'sala-sessoes.json');
  fs.writeFileSync(arqS, JSON.stringify(JSON.parse(fs.readFileSync(arqS, 'utf8')).map(([t, x]) => [t, t === tVelha ? { ...x, versaoSenha: undefined } : x])));
  sala = criarSala({ pastaDados: PASTA, canais: criarCanais(dados) }); sala.iniciar(); await espera(300);
  ok((await pedir('aulas:listar', [], tVelha)).ok, 'sessão guardada sem a versão da senha continua valendo depois de reabrir');
  await pedir('usuarios:trocar-senha', [turma[5].id, 'nova55'], tp);
  const velha = await pedir('aulas:listar', [], tVelha);
  ok(!velha.ok && /senha desta conta foi trocada/.test(velha.erro), 'e sai quando a senha é trocada');
  // 17) Trocar a própria senha fica guardado: reabrir o programa não põe a pessoa para fora
  await pedir('usuarios:trocar-senha', [prof.valor.id, 'prof99'], tp);
  sala.parar(); await espera(200); sala = criarSala({ pastaDados: PASTA, canais: criarCanais(dados) }); sala.iniciar(); await espera(300);
  ok((await pedir('sala:turma', [], tp)).ok, 'trocou a própria senha e o programa reabriu: continua dentro');
  // 18) Caixa não passa de 20 MB por gravação direta; diminuir sempre passa
  const tT6 = (await pedir('sessao:entrar', [turma[6].id, '1111'])).token;
  const grandeCaixa = { conta: { endereco: 'grande@correio.escola', nome: 'T6' }, mensagens: [{ id: 'g1', pasta: 'enviados', anexos: [{ conteudo: 'q'.repeat(21 * 1024 * 1024) }] }] };
  const recusada = await pedir('dados:salvar', ['email:' + turma[6].id, grandeCaixa], tT6);
  ok(!recusada.ok && /caixa de e-mail está cheia/.test(recusada.erro), 'gravar uma caixa acima de 20 MB é recusado com explicação');
  // 19) Dados da escola e número do certificado
  const tT7 = (await pedir('sessao:entrar', [turma[7].id, '1111'])).token;
  const tT8 = (await pedir('sessao:entrar', [turma[8].id, '1111'])).token;
  const escolaPadrao = (await pedir('escola:ler', [], tT7)).valor;
  ok(escolaPadrao && escolaPadrao.nome === '' && escolaPadrao.cargas.n1 === 40 && escolaPadrao.cargas.digitacao3 === 20, 'dados da escola começam com a carga horária padrão');
  ok(!(await pedir('escola:salvar', [{ nome: 'Aluno mexendo' }], tT7)).ok, 'aluno não muda os dados da escola');
  const salvaEscola = (await pedir('escola:salvar', [{ nome: '  Escola Esperança  ', cidade: 'Porto Velho', cargas: { n1: 60, n2: 5000, digitacao1: 'x' } }], tp)).valor;
  ok(salvaEscola.nome === 'Escola Esperança' && salvaEscola.cargas.n1 === 60 && salvaEscola.cargas.n2 === 40 && salvaEscola.cargas.digitacao1 === 20, 'instrutor salva os dados da escola (carga horária fora do limite volta ao padrão)');
  const c1 = (await pedir('escola:certificado', [turma[7].id, 'n1'], tp)).valor;
  const c1b = (await pedir('escola:certificado', [turma[7].id, 'n1'], tp)).valor;
  const c2 = (await pedir('escola:certificado', [turma[8].id, 'n1'], tp)).valor;
  ok(c1.numero === 1 && c1b.numero === 1 && c2.numero === 2, `número do certificado: reimprimir mantém o número (${c1.numero}, ${c1b.numero}) e o próximo aluno ganha outro (${c2.numero})`);
  ok(!(await pedir('escola:certificado', [turma[7].id, 'n2'], tT7)).ok && !(await pedir('escola:certificado', ['nao-existe', 'n1'], tp)).ok, 'aluno não emite certificado, e aluno que não existe é recusado');
  // 20) Liberar aulas fora da sequência: só o instrutor muda, e a gravação do aluno não desfaz
  ok(!(await pedir('progresso:liberar', [[turma[7].id], { 'nivel:n3': true }], tT7)).ok, 'aluno não libera aulas para si mesmo pelo canal do instrutor');
  await pedir('dados:salvar', ['progresso:' + turma[7].id, { licoes: { x: { concluida: true } }, digitacao: {} }], tT7);
  const liberou = await pedir('progresso:liberar', [[turma[7].id, turma[8].id], { 'nivel:n2': true, 'modulo:abc': 1, 'licao-y': 0 }], tp);
  const lib7 = (await pedir('dados:ler', ['progresso:' + turma[7].id, {}], tT7)).valor;
  const lib8 = (await pedir('dados:ler', ['progresso:' + turma[8].id, {}], tT8)).valor;
  ok(liberou.ok && JSON.stringify(lib7.liberadas) === '{"nivel:n2":true,"modulo:abc":true}' && lib7.licoes.x.concluida && lib8.liberadas['nivel:n2'], 'instrutor libera um nível e um módulo para dois alunos (o progresso deles continua)');
  await pedir('dados:salvar', ['progresso:' + turma[7].id, { licoes: { x: { concluida: true }, z: { concluida: true } }, digitacao: {} }], tT7);
  await pedir('dados:salvar', ['progresso:' + turma[8].id, { licoes: {}, digitacao: {}, liberadas: { 'nivel:n3': true } }], tT8);
  const g7 = (await pedir('dados:ler', ['progresso:' + turma[7].id, {}], tT7)).valor;
  const g8 = (await pedir('dados:ler', ['progresso:' + turma[8].id, {}], tT8)).valor;
  ok(g7.licoes.z && g7.liberadas && g7.liberadas['nivel:n2'] && g8.liberadas['nivel:n2'] && !g8.liberadas['nivel:n3'], 'a gravação do aluno mantém o que o instrutor liberou e não consegue liberar mais nada');
  await pedir('progresso:liberar', [[turma[8].id], {}], tp);
  ok(!('liberadas' in (await pedir('dados:ler', ['progresso:' + turma[8].id, {}], tT8)).valor), 'liberar "nada" devolve o aluno à sequência normal');
  // 21) Onde a turma trava: o instrutor zera a contagem sem mexer no resto
  await pedir('dados:salvar', ['progresso:' + turma[7].id, { ...g7, dificuldades: { 'aula-1': { 0: { naoEntendi: 2 } } } }], tT7);
  await pedir('progresso:zerar-dificuldades', [[turma[7].id]], tp);
  const z7 = (await pedir('dados:ler', ['progresso:' + turma[7].id, {}], tT7)).valor;
  ok(!z7.dificuldades && z7.licoes.z && z7.liberadas['nivel:n2'], 'zerar "onde trava" apaga só a contagem de dificuldades');
  // 21b) Trilha do curso: a escola começa na essencial; só o instrutor troca (a da escola e a de cada aluno)
  ok(escolaPadrao.trilha === 'essencial', 'a escola começa na trilha essencial');
  ok(!(await pedir('escola:trilha', ['completa'], tT7)).ok && !(await pedir('escola:trilha', ['qualquer'], tp)).ok, 'aluno não troca a trilha da escola, e trilha que não existe é recusada');
  const trilhaEscola = (await pedir('escola:trilha', ['completa'], tp)).valor;
  const lidaAluno = (await pedir('escola:ler', [], tT7)).valor;
  ok(trilhaEscola.trilha === 'completa' && lidaAluno.trilha === 'completa' && lidaAluno.nome === 'Escola Esperança', 'instrutor troca a escola para a trilha completa (os outros dados da escola continuam)');
  await pedir('progresso:liberar', [[turma[7].id], { 'nivel:n2': true }, 'essencial'], tp);
  await pedir('dados:salvar', ['progresso:' + turma[7].id, { ...z7, liberadas: undefined, trilha: 'completa' }], tT7);
  await pedir('dados:salvar', ['progresso:' + turma[8].id, { licoes: {}, digitacao: {}, trilha: 'essencial' }], tT8);
  const tr7 = (await pedir('dados:ler', ['progresso:' + turma[7].id, {}], tT7)).valor;
  const tr8 = (await pedir('dados:ler', ['progresso:' + turma[8].id, {}], tT8)).valor;
  ok(tr7.trilha === 'essencial' && tr7.liberadas['nivel:n2'] && !('trilha' in tr8), 'trilha do aluno: só o instrutor escolhe (a gravação do aluno não troca nem cria)');
  await pedir('progresso:liberar', [[turma[7].id], { 'nivel:n2': true }, ''], tp);
  ok(!('trilha' in (await pedir('dados:ler', ['progresso:' + turma[7].id, {}], tT7)).valor), 'trilha vazia: o aluno volta a seguir a trilha da escola');
  await pedir('escola:trilha', ['essencial'], tp);
  // 21d) Modo desafio: só o instrutor fixa ("sempre"/"nunca"); a gravação do aluno não troca
  await pedir('progresso:liberar', [[turma[7].id], { 'nivel:n2': true }, undefined, 'nunca'], tp);
  const md1 = (await pedir('dados:ler', ['progresso:' + turma[7].id, {}], tT7)).valor;
  await pedir('dados:salvar', ['progresso:' + turma[7].id, { ...md1, modoDesafio: 'sempre' }], tT7);
  const md2 = (await pedir('dados:ler', ['progresso:' + turma[7].id, {}], tT7)).valor;
  ok(md1.modoDesafio === 'nunca' && md2.modoDesafio === 'nunca' && md2.liberadas['nivel:n2'], 'modo desafio: o instrutor fixa, e a gravação do aluno não muda');
  await pedir('progresso:liberar', [[turma[7].id], { 'nivel:n2': true }, undefined, ''], tp);
  ok(!('modoDesafio' in (await pedir('dados:ler', ['progresso:' + turma[7].id, {}], tT7)).valor), 'modo desafio vazio: volta ao automático');
  // 21c) Revisão rápida: vem ligada; só o instrutor desliga
  ok(escolaPadrao.revisao === true && !(await pedir('escola:revisao', [false], tT7)).ok, 'revisão rápida vem ligada, e o aluno não desliga');
  const semRevisao = (await pedir('escola:revisao', [false], tp)).valor;
  ok(semRevisao.revisao === false && (await pedir('escola:ler', [], tT7)).valor.revisao === false && semRevisao.trilha === 'essencial', 'instrutor desliga a revisão rápida (a trilha continua)');
  await pedir('escola:revisao', [true], tp);
  // 22) "Não entendi" na Sala ao vivo: a hora do pedido é a do instrutor e não muda a cada aviso
  await pedir('sala:presenca', [{ app: 'Aulas', ajuda: 111 }], tT7);
  const sa1 = (await pedir('sala:turma', [], tp)).valor.alunos.find((a) => a.usuario.id === turma[7].id);
  await espera(1100);
  await pedir('sala:presenca', [{ app: 'Aulas', ajuda: 111 }], tT7);
  const sa2 = (await pedir('sala:turma', [], tp)).valor.alunos.find((a) => a.usuario.id === turma[7].id);
  await pedir('sala:presenca', [{ app: 'Aulas', ajuda: 0 }], tT7);
  const sa3 = (await pedir('sala:turma', [], tp)).valor.alunos.find((a) => a.usuario.id === turma[7].id);
  ok(sa1.ajudaHa === 0 && sa2.ajudaHa >= 1 && sa3.ajudaHa === null, `pedido de ajuda aparece na Sala ao vivo, conta o tempo (${sa1.ajudaHa} s → ${sa2.ajudaHa} s) e some quando o aluno segue (${sa3.ajudaHa})`);
  // 23) Corrida de digitação: o instrutor abre, os alunos recebem o convite, largam juntos e o placar segue as regras
  const tT9 = (await pedir('sessao:entrar', [turma[9].id, '1111'])).token;
  ok(!(await pedir('corrida:criar', [{ texto: 'Um texto qualquer para a corrida da turma.' }], tT7)).ok, 'aluno não abre corrida');
  const textoCorrida = 'Bom dia turma, hoje tem corrida de digitação.';
  const aberta = (await pedir('corrida:criar', [{ texto: textoCorrida, duracao: 60 }], tp)).valor;
  const convite = (await pedir('sala:presenca', [{ app: 'Digitação' }], tT7)).valor.corrida;
  ok(aberta.fase === 'espera' && convite && convite.id === aberta.id && !convite.entrou, 'corrida aberta: o convite chega junto com a presença do aluno');
  await pedir('corrida:entrar', [], tT7); await pedir('corrida:entrar', [], tT8); await pedir('corrida:entrar', [], tT9);
  ok((await pedir('sala:presenca', [{}], tT7)).valor.corrida.entrou && !(await pedir('corrida:progresso', [{ id: aberta.id, pos: 10, erros: 0 }], tT7)).valor.participantes.find((p) => p.pos > 0),
    'quem entrou não recebe o convite de novo; antes da largada o progresso não conta');
  ok(!(await pedir('corrida:largar', [], tT7)).ok, 'aluno não dá a largada');
  const largada = (await pedir('corrida:largar', [], tp)).valor;
  ok(largada.inicio > largada.agora && largada.participantes.length === 3, 'largada com contagem (3, 2, 1) e 3 alunos na corrida');
  await espera(largada.inicio - largada.agora + 300);
  await pedir('corrida:progresso', [{ id: aberta.id, pos: 20, erros: 1 }], tT8);
  await pedir('corrida:progresso', [{ id: aberta.id, pos: 12, erros: 0 }], tT9);
  await pedir('corrida:progresso', [{ id: aberta.id, pos: 5, erros: 0 }], tT9); // não anda para trás
  const chegou = (await pedir('corrida:progresso', [{ id: aberta.id, pos: textoCorrida.length + 50, erros: 2, terminou: true }], tT7)).valor;
  const ordem = chegou.participantes.map((p) => `${p.lugar}:${p.nome}:${p.pos}`);
  ok(chegou.participantes[0].id === turma[7].id && chegou.participantes[0].terminou && chegou.participantes[0].pos === textoCorrida.length
    && chegou.participantes[1].id === turma[8].id && chegou.participantes[2].pos === 12,
    'placar: quem terminou vem primeiro, depois quem foi mais longe; o progresso não passa do texto nem volta — ' + ordem.join(' | '));
  ok(!(await pedir('corrida:progresso', [{ id: aberta.id, pos: 30 }], tOutro)).ok, 'quem não entrou na corrida não manda progresso');
  const fim = (await pedir('corrida:encerrar', [], tp)).valor;
  ok(fim.fase === 'fim' && !(await pedir('sala:presenca', [{}], tT8)).valor.corrida, 'instrutor encerra: acabou o convite');
  // Corrida de uma turma só
  const daTurma = (await pedir('corrida:criar', [{ texto: textoCorrida, turma: 'Z' }], tp)).valor;
  ok(daTurma.turma === 'Z' && !(await pedir('sala:presenca', [{}], tT8)).valor.corrida && !(await pedir('corrida:entrar', [], tT8)).ok, 'corrida de uma turma: quem é de outra turma não é convidado nem entra');
  await pedir('corrida:encerrar', [], tp);
  // 24) Fase 2: Gestão Fácil, gincana ao vivo, missão da semana e jornal da turma
  ok(escolaPadrao.cargas.n5 === 60 && escolaPadrao.cargas.cel === 20 && escolaPadrao.cargas.cri === 30 && escolaPadrao.missao === null, 'carga horária do Assistente Administrativo e dos cursos livres; a missão da semana começa automática');
  ok((await pedir('dados:salvar', ['empresa:' + turma[7].id, { clientes: [{ nome: 'Mercadinho' }] }], tT7)).ok && (await pedir('dados:ler', ['empresa:' + turma[7].id, null], tT7)).valor.clientes[0].nome === 'Mercadinho'
    && !(await pedir('dados:ler', ['empresa:' + turma[7].id, null], tT8)).ok, 'Gestão Fácil: a empresa do aluno fica no instrutor, e o colega não lê');
  ok(!(await pedir('gincana:criar', [{ rodadas: [{ pergunta: 'P?', opcoes: ['a', 'b'], correta: 0 }] }], tT7)).ok, 'aluno não abre gincana');
  const rodadasG = [{ pergunta: 'Quanto é 2 + 2?', opcoes: ['3', '4', '5'], correta: 1, limite: 30 }, { tipo: 'tarefa', tarefa: 'calculadora', texto: 'Abra a Calculadora', limite: 60 }];
  const gin = (await pedir('gincana:criar', [{ titulo: 'Gincana teste', rodadas: rodadasG, equipes: 2 }], tp)).valor;
  const convG = (await pedir('sala:presenca', [{}], tT7)).valor.gincana;
  ok(gin.fase === 'espera' && convG && convG.id === gin.id && !convG.entrou, 'gincana aberta: o convite chega com a presença do aluno');
  const e7 = (await pedir('gincana:entrar', [], tT7)).valor; const e8 = (await pedir('gincana:entrar', [], tT8)).valor;
  ok(e7.eu.equipe && e8.eu.equipe && e7.eu.equipe !== e8.eu.equipe && (await pedir('sala:presenca', [{}], tT7)).valor.gincana.entrou, 'cada aluno cai numa equipe (do mesmo tamanho) e não é convidado de novo');
  ok(!(await pedir('gincana:comecar', [], tT7)).ok, 'aluno não começa a gincana');
  const r1g = (await pedir('gincana:comecar', [], tp)).valor;
  ok(r1g.fase === 'rodada' && r1g.rodada.correta === undefined, 'durante a rodada, a resposta certa fica escondida');
  const v7 = (await pedir('gincana:responder', [{ id: gin.id, rodada: 0, opcao: 1 }], tT7)).valor;
  const v7b = (await pedir('gincana:responder', [{ id: gin.id, rodada: 0, opcao: 0 }], tT7)).valor;
  ok(v7.eu.resposta.pontos >= 100 && v7b.eu.resposta.opcao === 1, `acertou: ${v7.eu.resposta.pontos} pontos (com bônus de rapidez); responder de novo não troca a resposta`);
  ok(!(await pedir('gincana:responder', [{ id: gin.id, rodada: 0, opcao: 1 }], tT9)).ok, 'quem não entrou na gincana não responde');
  const v8 = (await pedir('gincana:responder', [{ id: gin.id, rodada: 0, opcao: 2 }], tT8)).valor;
  ok(v8.fase === 'resultado' && v8.rodada.correta === 1 && v8.eu.resposta.pontos === 0, 'todos responderam: o resultado sai na hora, com a resposta certa');
  await pedir('gincana:proxima', [], tp);
  const t8 = (await pedir('gincana:tarefa', [{ id: gin.id, rodada: 1 }], tT8)).valor;
  const t7 = (await pedir('gincana:tarefa', [{ id: gin.id, rodada: 1 }], tT7)).valor;
  ok(t8.eu.resposta.pontos === 150 && t7.eu.resposta.pontos === 140, `tarefa: quem termina primeiro ganha mais (${t8.eu.resposta.pontos} e ${t7.eu.resposta.pontos})`);
  ok(!(await pedir('gincana:responder', [{ id: gin.id, rodada: 0, opcao: 1 }], tT7)).ok, 'rodada que já passou não aceita resposta');
  const fimG = (await pedir('gincana:proxima', [], tp)).valor;
  ok(fimG.fase === 'fim' && fimG.participantes[0].id === turma[7].id && fimG.equipes.length === 2, 'fim da gincana: placar final e das equipes');
  const ultimaG = (await pedir('gincana:ultima', [], tT8)).valor;
  ok(ultimaG && ultimaG.titulo === 'Gincana teste' && ultimaG.podio[0].nome === 'Turma 7' && ultimaG.participantes === 2 && fs.existsSync(path.join(PASTA, 'gincana-ultima.json')), 'o resultado fica guardado no instrutor (para o jornal)');
  ok(!(await pedir('sala:presenca', [{}], tT8)).valor.gincana, 'gincana acabou: o convite some');
  ok(!(await pedir('escola:missao', [{ id: 'pix', semana: '2026-S46' }], tT7)).ok, 'aluno não troca a missão da semana');
  const comMissao = (await pedir('escola:missao', [{ id: 'pix', semana: '2026-S46' }], tp)).valor;
  ok(comMissao.missao.id === 'pix' && comMissao.missao.semana === '2026-S46' && (await pedir('escola:ler', [], tT7)).valor.missao.id === 'pix' && comMissao.nome === 'Escola Esperança', 'instrutor escolhe a missão da semana (os outros dados da escola continuam)');
  ok((await pedir('escola:missao', [{ id: '' }], tp)).valor.missao === null, 'missão vazia: volta à automática');
  const textoMateria = '<p>Um texto comprido o bastante para o jornal da turma.</p>';
  ok(/muito curta/.test((await pedir('jornal:enviar', [{ titulo: 'Oi', html: 'curto' }], tT7)).erro), 'matéria curta demais é recusada');
  const mat = (await pedir('jornal:enviar', [{ titulo: 'Minha matéria', html: textoMateria }], tT7)).valor;
  ok(mat.status === 'enviada' && mat.edicao === 1, 'aluno manda matéria para o jornal');
  for (let k = 0; k < 4; k++) await pedir('jornal:enviar', [{ titulo: 'Mais ' + k, html: textoMateria }], tT7);
  ok(/5 matérias esperando/.test((await pedir('jornal:enviar', [{ titulo: 'Sexta', html: textoMateria }], tT7)).erro), 'no máximo 5 matérias esperando o professor, por aluno');
  ok(!(await pedir('jornal:listar', [], tT7)).ok && !(await pedir('jornal:status', [mat.id, 'aprovada'], tT7)).ok, 'aluno não lê as matérias dos outros nem aprova');
  ok((await pedir('jornal:minhas', [], tT8)).valor.length === 0 && (await pedir('jornal:minhas', [], tT7)).valor.length === 5, 'cada aluno vê só as matérias dele');
  ok(!(await pedir('jornal:nova-edicao', [], tp)).ok, 'fechar a edição sem matéria aprovada é recusado');
  await pedir('jornal:status', [mat.id, 'aprovada'], tp);
  const recusa = (await pedir('jornal:listar', [], tp)).valor.materias.find((m) => m.titulo === 'Mais 0');
  await pedir('jornal:status', [recusa.id, 'recusada'], tp);
  const ed = (await pedir('jornal:nova-edicao', [], tp)).valor;
  ok(ed.edicao === 2 && ed.publicadas.length === 1 && ed.materias.length === 3 && ed.materias.every((m) => m.status === 'enviada' && m.edicao === 2), 'fechar a edição: a aprovada vira publicada, a recusada sai e as que faltam ler passam para a edição 2');
  ok((await pedir('jornal:minhas', [], tT7)).valor.find((m) => m.titulo === 'Minha matéria').status === 'publicada', 'o aluno vê a matéria dele publicada');
  // 25) Fase 3: monitoria (o monitor vê os pedidos de ajuda, avisa que vai ajudar e marca quando ajudou)
  ok(!(await pedir('monitor:definir', [[turma[8].id], true], tT7)).ok, 'aluno não escolhe monitor');
  ok(/monitores/.test((await pedir('monitor:pedidos', [], tT8)).erro), 'quem não é monitor não vê os pedidos de ajuda');
  ok((await pedir('monitor:definir', [[turma[8].id], true], tp)).ok && (await pedir('dados:ler', ['progresso:' + turma[8].id, {}], tT8)).valor.monitor === true, 'instrutor escolhe a Turma 8 como monitora');
  const pr9 = (await pedir('dados:ler', ['progresso:' + turma[9].id, {}], tT9)).valor;
  await pedir('dados:salvar', ['progresso:' + turma[9].id, { ...pr9, monitor: true, ajudas: 50 }], tT9);
  const pr9b = (await pedir('dados:ler', ['progresso:' + turma[9].id, {}], tT9)).valor;
  ok(!pr9b.monitor && !pr9b.ajudas, 'o aluno não se faz monitor nem inventa ajudas gravando o próprio progresso');
  await pedir('sala:presenca', [{ app: 'Aulas', licao: 'Pastas e organização', passo: '3 de 8', ajuda: 777 }], tT7);
  const pedidos = (await pedir('monitor:pedidos', [], tT8)).valor;
  ok(pedidos.length === 1 && pedidos[0].id === turma[7].id && pedidos[0].licao === 'Pastas e organização' && !pedidos[0].ajudante, 'a monitora vê o pedido de ajuda da Turma 7, com a aula');
  ok(!(await pedir('monitor:ajudei', [turma[7].id], tT8)).ok, '"Já ajudei" sem antes "Vou ajudar" é recusado');
  ok((await pedir('monitor:ajudar', [turma[7].id], tT8)).ok, 'a monitora avisa que vai ajudar');
  const pres7 = (await pedir('sala:presenca', [{ app: 'Aulas', ajuda: 777 }], tT7)).valor;
  ok(pres7.ajudante === 'Turma 8', 'o colega recebe o aviso: "Turma 8 está vindo te ajudar"');
  const naSala = (await pedir('sala:turma', [], tp)).valor.alunos.find((a) => a.usuario.id === turma[7].id);
  ok(naSala.ajudante === 'Turma 8' && !naSala.ajudado, 'na Sala ao vivo, o instrutor vê quem está indo ajudar');
  const aj1 = (await pedir('monitor:ajudei', [turma[7].id], tT8)).valor;
  const aj2 = (await pedir('monitor:ajudei', [turma[7].id], tT8)).valor;
  ok(aj1.ajudas === 1 && aj2.ajudas === 1 && (await pedir('dados:ler', ['progresso:' + turma[8].id, {}], tT8)).valor.ajudas === 1, 'cada ajuda conta uma vez só (fica no progresso da monitora)');
  const pr8 = (await pedir('dados:ler', ['progresso:' + turma[8].id, {}], tT8)).valor;
  await pedir('dados:salvar', ['progresso:' + turma[8].id, { ...pr8, licoes: { y: { concluida: true } } }], tT8);
  const pr8b = (await pedir('dados:ler', ['progresso:' + turma[8].id, {}], tT8)).valor;
  ok(pr8b.monitor && pr8b.ajudas === 1 && pr8b.licoes.y, 'a gravação da monitora mantém o "monitor" e as ajudas');
  await pedir('sala:presenca', [{ app: 'Aulas', ajuda: 0 }], tT7);
  ok(!(await pedir('monitor:pedidos', [], tT8)).valor.length, 'o colega seguiu a aula: o pedido some da lista');
  ok((await pedir('monitor:definir', [[turma[8].id], false], tp)).ok && !(await pedir('monitor:pedidos', [], tT8)).ok, 'instrutor tira a monitoria: a lista deixa de abrir');
  // 26) Praça Escola (regras em app/js/praca-regras.js): só o instrutor comanda; o resto fica no disco do instrutor
  const naPraca = (await pedir('praca:sincronizar', [{}, 0], tT7)).valor;
  ok(naPraca.novo && naPraca.pessoas.some((x) => x.id === turma[7].id), 'praça: o aluno entra e aparece na lista de quem está lá');
  const sohInstrutor = [['praca:megafone', ['oi']], ['praca:configurar', [{ aberta: false }]], ['praca:chamar', []], ['praca:silenciar', [turma[8].id, true]], ['praca:apagar-recado', [1]], ['praca:encerrar-votacao', []], ['praca:nova-votacao', []]];
  const recusados = await Promise.all(sohInstrutor.map(([canal, args]) => pedir(canal, args, tT7)));
  ok(recusados.every((r) => !r.ok && /instrutor/.test(r.erro)), 'praça: aluno não usa megafone, não fecha, não chama todos, não silencia, não apaga recado nem mexe na votação');
  await pedir('praca:configurar', [{ soFrases: true }], tp);
  ok(/frases prontas/.test((await pedir('praca:falar', ['texto livre'], tT7)).erro) && (await pedir('praca:falar', ['Bom dia!'], tT7)).ok, 'praça: com "só frases prontas", texto livre é recusado e frase pronta passa');
  await pedir('praca:configurar', [{ soFrases: false }], tp);
  await pedir('praca:silenciar', [turma[7].id, true], tp); await espera(1100);
  ok(/ouvindo/.test((await pedir('praca:falar', ['oi'], tT7)).erro), 'praça: aluno silenciado não fala');
  await pedir('praca:silenciar', [turma[7].id, false], tp); await espera(1100);
  ok((await pedir('praca:recado', ['Recado do teste'], tT7)).ok && (dados.ler('praca', {}).recados || []).some((r) => r.texto === 'Recado do teste'), 'praça: o recado do mural fica no disco do instrutor');
  const voto = (await pedir('praca:votar', ['horta'], tT7)).valor;
  ok(voto.meu === 'horta' && voto.cofre && voto.cofre.moedas === voto.cofre.aulas * 4, 'praça: o voto conta e o cofre vem das aulas da turma (4 moedas cada)');
  await pedir('praca:chamar', [], tp);
  const convites = [(await pedir('sala:presenca', [{}], tT7)).valor.praca, (await pedir('sala:presenca', [{}], tT8)).valor.praca];
  ok(!convites[0] && convites[1] && convites[1].id, 'praça: "chamar todos" convida quem está fora (quem já está na praça não recebe)');
  await pedir('praca:sair', [], tT7);
  ok(!(await pedir('praca:sincronizar', [{}, 0], tp)).valor.pessoas.some((x) => x.id === turma[7].id), 'praça: quem fecha a praça sai da lista na hora');
  // A cidade cresce com a turma: os módulos que cada aluno conclui acendem os prédios da turma dele.
  const cid0 = (await pedir('praca:cidade', ['Outra turma'], tT7)).valor;
  ok(cid0.turma === '' && cid0.alunos >= 20 && cid0.precisa === Math.ceil(cid0.alunos / 2) && cid0.lugares.length === 9 && cid0.lugares.every((l) => !l.aberto),
    `praça: a cidade começa pequena (${cid0.alunos} alunos; cada prédio acende com ${cid0.precisa}) e o aluno não espia a cidade de outra turma`);
  const inf7 = (await pedir('praca:modulos', [['n1-computador', 'nao-existe', 'n1-computador']], tT7)).valor;
  ok(JSON.stringify(((dados.ler('praca', {}).modulos || {})[turma[7].id] || {}).lista) === '["n1-computador"]' && inf7.casa && inf7.lugares.find((l) => l.lugar === 'horta').euFiz,
    'praça: o módulo concluído fica no disco do instrutor (só os da cidade, sem repetir) e a casa do aluno fica pronta');
  const desdeCidade = (await pedir('praca:sincronizar', [{}, 0], tp)).valor.ultimo;
  // Outros alunos da turma entram (cada um no seu computador) e informam o mesmo módulo.
  const outrosAlunos = [];
  for (const u of turma.filter((x, k) => k !== 7 && k !== 8)) {
    if (outrosAlunos.length >= cid0.precisa - 1) break;
    const s = await entrar(u);
    if (s.ok) outrosAlunos.push(s.token);
  }
  const informes = [];
  for (const tk of outrosAlunos.slice(0, -1)) informes.push(await pedir('praca:modulos', [['n1-computador']], tk));
  ok(informes.every((r) => r.ok), 'praça: cada aluno informa os módulos dele' + (informes.some((r) => !r.ok) ? ': ' + informes.find((r) => !r.ok).erro : ''));
  ok(!(dados.ler('praca', {}).abertos || {})[''], `praça: com ${cid0.precisa - 1} alunos no módulo, a horta ainda está em obra`);
  await pedir('praca:modulos', [['n1-computador']], outrosAlunos[outrosAlunos.length - 1]);
  const evCidade = (await pedir('praca:sincronizar', [{}, desdeCidade], tp)).valor.eventos.filter((e) => e.tipo === 'cidade');
  ok(((dados.ler('praca', {}).abertos || {})[''] || []).join() === 'horta' && evCidade.length === 1 && /acendeu a Horta comunitária/.test(evCidade[0].texto),
    'praça: metade da turma concluiu o módulo: a horta acende, fica no disco e a praça inteira fica sabendo');
  ok((await pedir('praca:sincronizar', [{}, 0], tT8)).valor.cidade.abertos.includes('horta'), 'praça: o computador do aluno recebe os prédios acesos da turma dele');
  await pedir('praca:sair', [], tT8);
  await pedir('praca:modulos', [[]], tT7);
  ok((await pedir('praca:cidade', [], tT7)).valor.lugares.find((l) => l.lugar === 'horta').aberto, 'praça: prédio aceso continua aceso (mesmo se a lista de um aluno mudar)');
  await pedir('praca:modulos', [['n1-computador']], tp);
  ok(!(dados.ler('praca', {}).modulos || {})[prof.valor.id], 'praça: o instrutor não entra na conta da cidade');
  // O que cada prédio faz (tarefa do dia e desafio da semana) e a novela da cidade.
  const textos = require('../app/js/praca-novela');
  const th = textos.tarefaDoDia('horta', Date.now());
  const certaHorta = th.tipo === 'digitar' ? (th.numero ? String(th.resposta) : th.modelo) : th.certa;
  const tarefaHoje = (await pedir('praca:tarefa', ['horta'], tT7)).valor;
  ok(tarefaHoje.aceso && tarefaHoje.tarefa && tarefaHoje.tarefa.certa === undefined && tarefaHoje.tarefa.resposta === undefined, 'praça: a tarefa do dia da horta acesa vai para a tela sem a resposta');
  ok(/em obra/.test((await pedir('praca:fazer-tarefa', ['banco', 0], tT7)).erro || ''), 'praça: lugar em obra ainda não tem tarefa');
  const f1 = (await pedir('praca:fazer-tarefa', ['horta', certaHorta], tT7)).valor;
  const f2 = (await pedir('praca:fazer-tarefa', ['horta', certaHorta], tT7)).valor;
  ok(f1.certo && f1.contou && !f2.contou && f1.semana.feitas === 1 && ((dados.ler('praca', {}).feitas || {})[turma[7].id] || {}).horta !== undefined, 'praça: a tarefa do dia conta uma vez por dia e fica no disco do instrutor');
  for (const tk of outrosAlunos) await pedir('praca:fazer-tarefa', ['horta', certaHorta], tk);
  const cofreDepois = (await pedir('praca:votacao', [], tT7)).valor.cofre;
  const sincSelo = (await pedir('praca:sincronizar', [{}, 0], tT7)).valor;
  ok(sincSelo.cidade.selos.includes('horta') && cofreDepois.bonus === 40 && cofreDepois.moedas === cofreDepois.aulas * 4 + 40, 'praça: metade da turma fez a tarefa da horta na semana: a horta ganha a ⭐ e o cofre, 40 moedas');
  ok(!(await pedir('praca:abrir-capitulo', ['barco'], tT7)).ok && !(await pedir('praca:revelar-final', [], tT7)).ok, 'praça: aluno não abre capítulo da novela nem revela o final');
  const cap = (await pedir('praca:abrir-capitulo', ['barco', ''], tp)).valor;
  ok(cap.atual && cap.atual.id === 'barco' && cap.atual.pistas.every((x) => x.tarefa && x.tarefa.certa === undefined), 'praça: o instrutor abre o capítulo e as pistas vão para a tela sem a resposta');
  ok(/ainda não juntou/.test((await pedir('praca:revelar-final', [''], tp)).erro || ''), 'praça: o final só sai quando a turma junta as pistas');
  const errou = (await pedir('praca:resolver-pista', ['barco-bilhete', 0], tT7)).valor;
  const acertou = (await pedir('praca:resolver-pista', ['barco-bilhete', 1], tT7)).valor;
  const repetiu = (await pedir('praca:resolver-pista', ['barco-bilhete', 1], tT7)).valor;
  ok(!errou.certo && acertou.certo && acertou.contou && !repetiu.contou && acertou.novela.atual.total === 1 && (dados.ler('praca', {}).novela[''].achados['barco-bilhete'] || []).length === 1,
    'praça: pista errada não conta; a certa conta uma vez só e fica no disco do instrutor');
  // Eventos urgentes (só o instrutor dispara; a ajuda de cada aluno é conferida no computador do instrutor).
  ok(/instrutor/.test((await pedir('praca:emergencia-iniciar', ['incendio'], tT7)).erro || ''), 'praça: aluno não dispara evento urgente');
  const fogo = (await pedir('praca:emergencia-iniciar', ['incendio'], tp)).valor;
  ok(fogo.status === 'ativo' && fogo.perigo === 15 && fogo.focos.length === 1 && fogo.focos[0].id === 'lixeira' && !(await pedir('praca:emergencia-iniciar', ['rio'], tp)).ok,
    'praça: o incêndio começa só na lata de lixo (15%) e não dá para começar outro evento junto');
  ok(/mais perto/.test((await pedir('praca:emergencia-acao', ['pegar', { x: 3, y: 3 }], tT7)).erro || '') && /Primeiro pegue/.test((await pedir('praca:emergencia-acao', ['entregar', { x: 21, y: 15 }], tT7)).erro || ''),
    'praça: longe da fonte não enche o balde, e sem balde não apaga o fogo');
  await pedir('praca:emergencia-acao', ['pegar', { x: 16, y: 13 }], tT7);
  const jogou = (await pedir('praca:emergencia-acao', ['entregar', { x: 21, y: 15, foco: 'lixeira' }], tT7)).valor;
  ok(jogou.emergencia.perigo < 15 && jogou.emergencia.minhasAjudas === 1 && jogou.emergencia.focos[0].forca < 2.7, `praça: o balde na lata de lixo diminui o fogo (${jogou.emergencia.perigo}%)`);
  await pedir('praca:emergencia-acao', ['pegar', { x: 16, y: 13 }], tT7);
  ok(/mais perto do fogo/.test((await pedir('praca:emergencia-acao', ['entregar', { x: 3, y: 3 }], tT7)).erro || ''), 'praça: longe do fogo a água não vai (o computador do instrutor confere onde o boneco está)');
  const ligouErrado = (await pedir('praca:emergencia-acao', ['ligar', { resposta: '190' }], tT7)).valor;
  const ligouCerto = (await pedir('praca:emergencia-acao', ['ligar', { resposta: '193' }], tT7)).valor;
  ok(!ligouErrado.certo && ligouCerto.certo && ligouCerto.emergencia.ligou && ligouCerto.emergencia.bombeiros && !ligouCerto.emergencia.bombeiros.chegou,
    'praça: ligar para o 193 chama os Bombeiros, que vêm de caminhão (o número errado não)');
  const convFogo = (await pedir('sala:presenca', [{}], tT8)).valor.praca;
  ok(convFogo && convFogo.emergencia && convFogo.emergencia.tipo === 'incendio', 'praça: quem está fora da praça recebe o pedido de ajuda pela presença');
  const encerrado = (await pedir('praca:emergencia-encerrar', [], tp)).valor;
  ok(encerrado.status === 'encerrado' && /Não tem nenhum/.test((await pedir('praca:emergencia-acao', ['ligar', { resposta: '193' }], tT7)).erro || ''), 'praça: o instrutor encerra o evento');
  // Enchente: a água já cobriu a praia; a areia vem do monte da obra (Lote da turma) e o saco vai para a barreira.
  const enchente = (await pedir('praca:emergencia-iniciar', ['rio'], tp)).valor;
  ok(enchente.agua === 22.5 && enchente.fontes.join() === 'obra' && enchente.bloqueios.agua === 22.5, 'praça: na enchente a água começa na feira (fileira 22,5) e a areia só está na obra');
  ok(/monte da obra/.test((await pedir('praca:emergencia-acao', ['pegar', { x: 18, y: 26 }], tT7)).erro || ''), 'praça: na praia alagada não tem areia');
  await pedir('praca:emergencia-acao', ['pegar', { x: 32, y: 4 }], tT7);
  const saco = (await pedir('praca:emergencia-acao', ['entregar', { x: 20, y: 21 }], tT7)).valor;
  ok(saco.emergencia.sacos === 1 && saco.emergencia.agua > 22.5, `praça: um saco na barreira e a água desce (fileira ${saco.emergencia.agua})`);
  await pedir('praca:emergencia-encerrar', [], tp);
  // Entrevista de emprego, vagas e o dia da cidade.
  ok(/Responda/.test((await pedir('praca:entrevista', [{ nome: 'Teste' }], tT7)).erro || ''), 'praça: entrevista sem responder não vale');
  const entrevistaFeita = (await pedir('praca:entrevista', [{ nome: 'Aluno Sete', idade: '33', experiencia: 'Vendedor', fortes: ['pontual'], melhorar: ['digitar'] }], tT7)).valor;
  ok(entrevistaFeita.idade === 33 && /instrutor/.test((await pedir('praca:entrevistas', [], tT7)).erro || '') && (await pedir('praca:entrevistas', [], tp)).valor.some((e) => e.nome === 'Aluno Sete'),
    'praça: a entrevista fica no disco do instrutor, e só o instrutor lê as entrevistas');
  ok(/instrutor/.test((await pedir('praca:criar-vaga', [{ titulo: 'X', prova: 'ditado', texto: 'a b c d e' }], tT7)).erro || ''), 'praça: aluno não cria vaga');
  const vg = (await pedir('praca:criar-vaga', [{ titulo: 'Digitador da Câmara', prova: 'ditado', texto: 'A sessão começa às nove horas.', salario: 500 }], tp)).valor;
  ok(vg.padrao.length === 6 && vg.padrao.filter((v) => v.requer).length === 2 && vg.extras.length === 1 && vg.extras[0].salario === 100, 'praça: o instrutor cria uma vaga (salário no máximo 100); a cidade tem 2 vagas de promoção');
  const promo = (await pedir('praca:criar-vaga', [{ titulo: 'Chefe do Cartório', prova: 'contas', requer: 'datilografo' }], tp)).valor.extras.find((v) => v.titulo === 'Chefe do Cartório');
  ok(promo && promo.requer === 'datilografo' && promo.emoji === '⭐' && /não existe/.test((await pedir('praca:criar-vaga', [{ titulo: 'Y', prova: 'contas', requer: 'vaga-inventada' }], tp)).erro || ''),
    'praça: o instrutor cria uma promoção (só para quem já foi datilógrafo); vaga de antes inventada é recusada');
  ok((await pedir('praca:remover-vaga', [vg.extras[0].id], tp)).valor.extras.length === 1 && (await pedir('praca:remover-vaga', [promo.id], tp)).valor.extras.length === 0, 'praça: o instrutor apaga as vagas que criou');
  const sDia = (await pedir('praca:sincronizar', [{ x: 18, y: 15, cracha: '📝' }, 0], tT7)).valor;
  ok(sDia.dia && sDia.dia.duracao === 900000 && sDia.pessoas.find((x) => x.nome && x.cracha === '📝') && sDia.retorno === 0, 'praça: o dia da cidade (15 minutos) e o crachá de quem foi contratado');
  // O retorno do recrutador: o instrutor comenta a entrevista e o aluno fica sabendo pela sincronização.
  ok(/instrutor/.test((await pedir('praca:comentar-entrevista', [{ id: entrevistaFeita.id, texto: 'oi' }], tT7)).erro || ''), 'praça: aluno não escreve retorno de entrevista');
  const com = (await pedir('praca:comentar-entrevista', [{ id: entrevistaFeita.id, texto: 'Gostei da sua pontualidade! Treine a digitação.' }], tp)).valor;
  const sRet = (await pedir('praca:sincronizar', [{ x: 18, y: 15 }, 0], tT7)).valor;
  const minha = (await pedir('praca:minha-entrevista', [], tT7)).valor;
  ok(com.comentario && sRet.retorno === com.comentario.em && minha.comentario.texto === 'Gostei da sua pontualidade! Treine a digitação.' && minha.comentario.por,
    'praça: o instrutor deixa um retorno na entrevista; o aluno fica sabendo e lê o retorno');
  ok(/não existe/.test((await pedir('praca:comentar-entrevista', [{ id: 'ninguem', texto: 'x' }], tp)).erro || ''), 'praça: retorno para entrevista que não existe é recusado');
  // Feira da turma: o Aluno Sete abre a barraca, o Aluno Oito compra com Pix e o Sete recebe na próxima sincronização.
  const fe = (await pedir('praca:feira-abrir', [{ produto: 'Bolo de milho', emoji: '🍰', preco: 7, estoque: 2 }], tT7)).valor;
  ok(fe.minha && fe.minha.preco === 7 && fe.barracas.some((b) => b.produto === 'Bolo de milho') && /1 a 30/.test((await pedir('praca:feira-abrir', [{ produto: 'X', preco: 99, estoque: 1 }], tT7)).erro || ''),
    'praça: o aluno abre uma barraca na feira (preço de 1 a 30)');
  const idSete = fe.minha.id;
  ok(/sua/.test((await pedir('praca:feira-comprar', [{ barraca: idSete, preco: 7 }], tT7)).erro || '') && /preço mudou/.test((await pedir('praca:feira-comprar', [{ barraca: idSete, preco: 5 }], tT8)).erro || ''),
    'praça: ninguém compra da própria barraca, e preço desatualizado é recusado');
  const compra = (await pedir('praca:feira-comprar', [{ barraca: idSete, preco: 7 }], tT8)).valor;
  const sVenda = (await pedir('praca:sincronizar', [{ x: 18, y: 15 }, 0], tT7)).valor;
  ok(compra.venda.valor === 7 && sVenda.vendas.length === 1 && sVenda.vendas[0].produto === 'Bolo de milho', 'praça: o colega compra com Pix e o dono fica sabendo da venda (para receber as moedas)');
  await pedir('praca:feira-recebido', [[compra.venda.id]], tT7);
  ok((await pedir('praca:sincronizar', [{ x: 18, y: 15 }, 0], tT7)).valor.vendas.length === 0 && (await pedir('praca:feira', [], tT8)).valor.barracas.find((b) => b.id === idSete).estoque === 1,
    'praça: a venda recebida sai da lista e o estoque baixa');
  await pedir('praca:feira-desfazer', [{ barraca: idSete, venda: 'nao-existe' }], tT8);
  ok((await pedir('praca:feira', [], tT8)).valor.barracas.find((b) => b.id === idSete).estoque === 1, 'praça: desfazer uma compra que não é sua não muda o estoque');
  // O dinheiro da turma: vai junto na sincronização; só o instrutor vê.
  await pedir('praca:sincronizar', [{ x: 18, y: 15, fin: { conta: 12.5, poupanca: 30, divida: 50, score: 380, sujo: true, atrasadas: 2 } }, 0], tT7);
  const fins = (await pedir('praca:financas', [], tp)).valor;
  ok(/instrutor/.test((await pedir('praca:financas', [], tT7)).erro || '') && fins.some((f) => f.conta === 12.5 && f.divida === 50 && f.sujo && f.atrasadas === 2),
    'praça: o resumo do dinheiro de cada aluno fica no disco do instrutor, e só ele vê');
  // Hora da Praça e eventos especiais (a vaquinha da turma; o Professor Virtual conduz).
  ok(/instrutor/.test((await pedir('praca:configurar-horario', [{ fins: ['17:00'] }], tT7)).erro || '') && /instrutor/.test((await pedir('praca:testar-hora', [], tT7)).erro || ''), 'praça: aluno não muda o horário das aulas nem testa a Hora da Praça');
  const hor = (await pedir('praca:configurar-horario', [{ fins: ['17:00', '99:99'], dias: [1, 2, 3, 4, 5] }], tp)).valor;
  ok(hor.fins.join() === '17:00' && (dados.ler('praca', {}).horario || {}).fins.join() === '17:00', 'praça: o horário das aulas fica no disco do instrutor (sem horário inválido)');
  await pedir('praca:testar-hora', [], tp);
  const convHora = (await pedir('sala:presenca', [{}], tT8)).valor.praca;
  ok(convHora && convHora.hora && convHora.hora.minutos >= 14, 'praça: na Hora da Praça, quem está fora recebe o convite pela presença');
  ok(/de graça/.test((await pedir('praca:doar', ['festa', 10], tp)).erro || '') && /instrutor/.test((await pedir('praca:especial-iniciar', ['festa'], tT7)).erro || ''), 'praça: o instrutor não doa (começa de graça) e o aluno não começa evento sem pagar');
  const doou = (await pedir('praca:doar', ['bingo', 30], tT7)).valor;
  ok(!doou.comprou && doou.eventos.find((e) => e.id === 'bingo').juntado === 30 && doou.eventos.find((e) => e.id === 'bingo').meu === 30, 'praça: a doação entra na vaquinha da turma');
  ok((((dados.ler('praca', {}).loja || {})[''] || {}).bingo || {}).juntado === 30, 'praça: a vaquinha fica no disco do instrutor');
  const bingoJa = (await pedir('praca:especial-iniciar', ['bingo'], tp)).valor;
  ok(bingoJa.especial && bingoJa.especial.tipo === 'bingo' && bingoJa.especial.status === 'contagem', 'praça: o instrutor começa o bingo de graça (contagem de 20 segundos)');
  ok(/Não tem bingo/.test((await pedir('praca:bingo', [], tT7)).erro || ''), 'praça: antes de começar, ninguém grita BINGO');
  await pedir('praca:emergencia-iniciar', ['chuva'], tp);
  const esperaBingo = (await pedir('praca:loja', [], tT7)).valor.especial;
  ok(esperaBingo && esperaBingo.tipo === 'bingo' && esperaBingo.status === 'contagem' && esperaBingo.esperando === true, 'praça: com um evento urgente acontecendo, o evento especial espera ele acabar');
  await pedir('praca:emergencia-encerrar', [], tp);
  await pedir('praca:especial-encerrar', [], tp);
  await pedir('praca:sair', [], tT7);
  // 9) Arquivo de usuários estragado: usa a cópia de reserva
  const antes = dados.listarUsuarios().length;
  fs.writeFileSync(path.join(PASTA, 'usuarios.json'), '{ estragado');
  ok(dados.listarUsuarios().length === antes, `usuarios.json estragado: a cópia de reserva mantém as ${antes} contas`);
  await pedir('usuarios:criar', [{ nome: 'Eva', segredo: '1111' }], tp);
  ok(dados.listarUsuarios().length === antes + 1, 'um cadastro novo depois disso não apaga ninguém');
  const sobra = fs.readdirSync(PASTA).filter((f) => f.endsWith('.tmp'));
  ok(!sobra.length, 'nenhum .tmp esquecido');
  sala.parar();
  console.log('FALHAS', falhas);
  if (!falhas) fs.rmSync(PASTA, { recursive: true, force: true }); else console.log('Dados do teste em', PASTA);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); console.error('Dados do teste em', PASTA); process.exit(1); });
