// As FUNÇÕES NUMERADAS da Praça Escola (F01, F02, ...). A Praça foi reduzida ao ambiente e aos 3 jogos; cada função
// abaixo está DESLIGADA e volta uma por uma: para reintroduzir a F07, por exemplo, ponha 'F07' em LIGADAS (aqui embaixo),
// rode `npm run teste:praca-funcoes` e confira a função na Praça. O código de cada função continua no programa, só
// que travado: o servidor recusa os pedidos dela, a tela esconde os botões e o prédio mostra "em obras".
//
// Para testar a Praça com tudo desligado: CE_PRACA_FUNCOES=nenhuma.
// O que NÃO é função (sempre ligado): o ambiente (mapa 2D/3D, maquete, andar, quem está aqui, nomes, a fonte, fechar/abrir a
// praça e 2D/3D pelo instrutor) e os 3 jogos (Restaurante do Digão, Agar da Turma e Cobrinha da Turma).
// Documentação completa: docs/PRACA-ESCOLA.md.
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else { raiz.CE = raiz.CE || {}; raiz.CE.pracaFuncoes = fabrica(); }
})(typeof self !== 'undefined' ? self : this, function () {
  // >>> AS FUNÇÕES LIGADAS AGORA. Vazio = só o ambiente e os jogos. <<<
  // Religadas em dezembro de 2026 para a turma usar junta: conversa, gestos, megafone, chamar todos para a fonte e os
  // 3 eventos urgentes coletivos (incêndio, enchente do Rio Madeira e temporal), que o instrutor dispara na Praça.
  const LIGADAS = ['F01', 'F02', 'F03', 'F04', 'F11', 'F12', 'F13'];

  // Cada função: número, grupo, nome, o que faz; "metodos" = pedidos ao servidor (praca-regras.js) que ela libera;
  // "lugares" = prédios, mesas e objetos do mapa (praca-mapa.js) que ela libera; "eventos" = tipos de aviso que ela gera.
  const CATALOGO = [
    // ---- Convivência ----
    { id: 'F01', grupo: 'Convivência', nome: 'Conversa', descricao: 'Balões de fala em cima do boneco, frases prontas, texto livre, registro da conversa, palavrões viram asteriscos; o instrutor silencia alunos e escolhe "só frases prontas".', metodos: ['falar', 'silenciar'], eventos: ['fala'] },
    { id: 'F02', grupo: 'Convivência', nome: 'Gestos e mão levantada', descricao: 'Acenar 👋, aplaudir 👏 e pedir ajuda 🙋 (a mão levantada aparece para todos, inclusive instrutor e monitores).', metodos: ['gesto'], eventos: ['gesto'] },
    { id: 'F03', grupo: 'Convivência', nome: 'Megafone do instrutor', descricao: 'O recado do instrutor aparece no mapa de todos e é falado em voz alta.', metodos: ['megafone'], eventos: ['megafone'] },
    { id: 'F04', grupo: 'Convivência', nome: 'Chamar todos para a fonte', descricao: 'O instrutor chama a turma: quem está na praça vai para perto da fonte e quem está fora recebe o convite.', metodos: ['chamar'] },
    { id: 'F05', grupo: 'Convivência', nome: 'Hora da Praça', descricao: 'O instrutor informa a que horas as aulas terminam; 15 minutos antes a praça abre e o Professor Virtual chama todo mundo.', metodos: ['horario', 'configurarHorario', 'testarHora'] },
    // ---- A cidade ----
    { id: 'F06', grupo: 'A cidade', nome: 'A cidade cresce com a turma', descricao: 'Os 9 lugares começam em obra e acendem quando metade da turma conclui o módulo ligado a eles; pílula "🏙️ Cidade", ⭐ do desafio, confete.', metodos: ['informarModulos', 'cidade'], eventos: ['cidade'] },
    { id: 'F07', grupo: 'A cidade', nome: 'Rua da Turma e casas', descricao: 'Cada aluno tem a sua casa (terreno, casa pronta, enfeites por curso concluído); na "Sua casa" ficam as medalhas na parede.', lugares: ['casa-ana', 'sua-casa', 'casa-bruno'] },
    { id: 'F08', grupo: 'A cidade', nome: 'Escola (as Aulas)', descricao: 'O prédio da Escola abre as Aulas do curso.', lugares: ['escola'] },
    { id: 'F09', grupo: 'A cidade', nome: 'Tarefa do dia e desafio da semana', descricao: 'Cada lugar aceso tem uma tarefa rápida por dia (leitura, horta, telegrama, pescaria de palavras...); metade da turma numa tarefa dá ⭐ e 40 moedas ao cofre.', metodos: ['tarefa', 'fazerTarefa'], lugares: ['horta', 'rio'], eventos: ['desafio'] },
    { id: 'F10', grupo: 'A cidade', nome: 'Novela da cidade', descricao: 'No coreto o instrutor abre 1 capítulo por semana; as pistas 🔎 ficam nos lugares; a turma resolve junta e o instrutor revela o final.', metodos: ['novela', 'abrirCapitulo', 'resolverPista', 'revelarFinal'], lugares: ['coreto'], eventos: ['novela', 'final'] },
    { id: 'F30', grupo: 'A cidade', nome: 'Dia da cidade', descricao: 'Em 15 minutos a cidade vai das 8h às 18h (a luz muda: manhã, sol a pino, fim de tarde); relógio 🕗 na tela.', relogio: true },
    { id: 'F31', grupo: 'A cidade', nome: 'Coleta seletiva', descricao: 'Lixo aparece no chão; o aluno leva à lixeira da cor certa (azul papel, vermelha plástico, verde vidro, amarela metal, marrom orgânico); 2 moedas por acerto.', metodos: ['coletar'], eventos: ['coleta'] },
    { id: 'F32', grupo: 'A cidade', nome: 'Agendar consulta no Posto', descricao: 'Treino de agendamento no Posto de Saúde sem cair no golpe; 5 moedas por dia.', lugares: ['posto'] },
    { id: 'F33', grupo: 'A cidade', nome: 'Moradores', descricao: 'Dona Rosa, Dona Lúcia, Seu Raimundo, Enfermeira Cida, Seu Bené e o Moço da Oferta: conversas que ensinam.', moradores: true },
    { id: 'F34', grupo: 'A cidade', nome: 'Jogo da velha e dominó', descricao: 'Mesa do jogo da velha: dois colegas (ou um contra o computador). A mesa de dominó só mostra o aviso "em breve".', metodos: ['mesa'], lugares: ['mesa-velha', 'mesa-domino'] },
    { id: 'F35', grupo: 'A cidade', nome: 'Mural de recados', descricao: 'Os alunos pregam recados; o instrutor tira.', metodos: ['recado', 'apagarRecado', 'mural'], lugares: ['mural'], eventos: ['recado'] },
    { id: 'F36', grupo: 'A cidade', nome: 'Votação e Lote da turma', descricao: 'A turma vota no que construir no Lote (quadra, horta ou biblioteca); o instrutor encerra e abre outra votação.', metodos: ['votacao', 'votar', 'encerrarVotacao', 'novaVotacao'], lugares: ['lote'] },
    { id: 'F37', grupo: 'A cidade', nome: 'Correios (E-mail)', descricao: 'O prédio dos Correios abre o programa de E-mail.', lugares: ['correios'] },
    { id: 'F38', grupo: 'A cidade', nome: 'Prefeitura (Cidadão Digital)', descricao: 'A Prefeitura abre o Cidadão Digital.', lugares: ['prefeitura'] },
    { id: 'F39', grupo: 'A cidade', nome: 'Estação (Digitação)', descricao: 'A Estação Madeira-Mamoré abre os textos da nossa terra na Digitação.', lugares: ['estacao'] },
    // ---- Eventos ----
    { id: 'F11', grupo: 'Eventos urgentes', nome: 'Incêndio na lata de lixo', descricao: 'O fogo se alastra pelo mapa; balde na fonte, poste de luz (água não), Bombeiros 193; vence quem zera o perigo em 3 minutos.', emergencia: 'incendio' },
    { id: 'F12', grupo: 'Eventos urgentes', nome: 'Enchente do Rio Madeira', descricao: 'O rio sobe fileira por fileira; sacos de areia na barreira, Defesa Civil 199.', emergencia: 'rio' },
    { id: 'F13', grupo: 'Eventos urgentes', nome: 'Temporal', descricao: 'Chuva forte com alerta; árvores caem na rua e fios; avisar a Defesa Civil.', emergencia: 'chuva' },
    { id: 'F14', grupo: 'Eventos especiais', nome: 'Cofre, vaquinha e loja de eventos', descricao: 'O cofre da turma soma moedas por aula; a turma junta numa vaquinha para comprar eventos especiais (💰 da praça).', metodos: ['loja', 'doar', 'encerrarEspecial'], eventos: ['professor'] },
    { id: 'F15', grupo: 'Eventos especiais', nome: 'Festa com fogos (100 moedas)', descricao: 'O Professor Virtual conduz a festa no coreto; as palmas animam.', especial: 'festa' },
    { id: 'F16', grupo: 'Eventos especiais', nome: 'Caça ao tesouro (150 moedas)', descricao: '8 baús pela cidade; quem chega primeiro ganha 5 moedas.', especial: 'tesouro', eventos: ['tesouro'] },
    { id: 'F17', grupo: 'Eventos especiais', nome: 'Bingo do coreto (200 moedas)', descricao: 'O professor sorteia e fala os números; cartela de 9 números; cartela cheia ganha 30 moedas.', especial: 'bingo', metodos: ['bingo'], eventos: ['bingo-ganhou'] },
    { id: 'F18', grupo: 'Eventos especiais', nome: 'Treino de brigada (80 moedas)', descricao: 'Um evento urgente surpresa para treinar (precisa de F11, F12 ou F13).', especial: 'brigada' },
    // ---- Trabalho e dinheiro ----
    { id: 'F19', grupo: 'Trabalho e dinheiro', nome: 'Entrevista de emprego', descricao: 'No primeiro acesso o recrutador (Professor Virtual) faz as perguntas; 20 moedas; o professor lê e envia retorno.', metodos: ['entrevista', 'entrevistas', 'comentarEntrevista', 'minhaEntrevista'] },
    { id: 'F20', grupo: 'Trabalho e dinheiro', nome: 'Agência de Empregos e vagas com prova', descricao: 'Vagas com prova rápida (datilógrafo, caixa, recepcionista, auxiliar); nota 60+ contrata (crachá e salário), 90+ supervisor; o professor cria vagas.', metodos: ['vagas', 'criarVaga', 'removerVaga'], lugares: [] },
    { id: 'F21', grupo: 'Trabalho e dinheiro', nome: 'Promoções', descricao: 'Vagas que só abrem para quem já foi contratado (escrevente, fiscal de caixa); pagam mais.', filtraVagasComRequisito: true },
    { id: 'F22', grupo: 'Trabalho e dinheiro', nome: 'Banco das moedas', descricao: 'Conta (cai o salário), saque, depósito, poupança 0,5%/dia, aplicação 1%/dia (3 dias) e empréstimo (até 150, 2%/dia).', clienteBanco: 'conta' },
    { id: 'F23', grupo: 'Trabalho e dinheiro', nome: 'Contas do mês e boleto falso', descricao: 'Chega uma conta por dia (luz, água, aluguel); atraso tem multa de 10%; de 3 em 3 dias, boleto falso pelo WhatsApp.', clienteBanco: 'contas' },
    { id: 'F24', grupo: 'Trabalho e dinheiro', nome: 'Meu nome (score de crédito)', descricao: 'Começa em 500; define limite e juros do empréstimo; nome sujo bloqueia.', clienteBanco: 'score' },
    { id: 'F25', grupo: 'Trabalho e dinheiro', nome: 'Golpes do banco', descricao: 'SMS do "empréstimo aprovado" ou falso gerente; quem não cai ganha 5 moedas.', clienteBanco: 'golpes' },
    { id: 'F26', grupo: 'Trabalho e dinheiro', nome: 'Caixa eletrônico', descricao: 'Treino de caixa eletrônico no Banco (sacar R$ 50 com segurança), 5 moedas por dia.', clienteBanco: 'caixa' },
    { id: 'F27', grupo: 'Trabalho e dinheiro', nome: 'Banco Escola (prédio)', descricao: 'O prédio do Banco abre o app de banco; é a porta para F22 e F26.', lugares: ['banco'] },
    { id: 'F28', grupo: 'Trabalho e dinheiro', nome: 'Feira da turma (Pix)', descricao: 'Cada aluno abre a sua barraca; os colegas compram com Pix e recebem comprovante.', metodos: ['feira', 'abrirBarraca', 'fecharBarraca', 'comprar', 'desfazerCompra', 'vendasRecebidas'], lugares: ['feira'] },
    { id: 'F29', grupo: 'Trabalho e dinheiro', nome: 'Dinheiro da turma (professor)', descricao: 'Painel do professor: conta, guardado, dívida e nome de cada aluno.', metodos: ['financas'] },
  ];

  const porId = Object.fromEntries(CATALOGO.map((f) => [f.id, f]));
  const emergenciaA = {}; const especialA = {}; const lugarA = {}; const metodoA = {};
  CATALOGO.forEach((f) => {
    if (f.emergencia) emergenciaA[f.emergencia] = f.id;
    if (f.especial) especialA[f.especial] = f.id;
    (f.lugares || []).forEach((l) => { lugarA[l] = f.id; });
    (f.metodos || []).forEach((m) => { metodoA[m] = f.id; });
  });

  // Quais estão ligadas: LIGADAS daqui; para testes, "todas" (ou uma lista "F01,F02") em CE_PRACA_FUNCOES (Node) ou
  // window.CE_PRACA_FUNCOES (navegador).
  function lista() {
    let env = null;
    try { env = (typeof process !== 'undefined' && process.env && process.env.CE_PRACA_FUNCOES) || (typeof window !== 'undefined' && window.CE_PRACA_FUNCOES) || null; } catch { env = null; }
    if (env === 'todas') return CATALOGO.map((f) => f.id);
    if (env === 'nenhuma') return [];
    if (env) return String(env).split(',').map((s) => s.trim().toUpperCase()).filter((s) => porId[s]);
    return LIGADAS.slice();
  }
  const ligada = (id) => !id || lista().includes(id);
  const motivo = (id) => `Esta parte da Praça Escola está em obras (${id}: ${porId[id].nome}) e volta em breve.`;

  return {
    LIGADAS, CATALOGO, porId, ligada, lista, motivo,
    doMetodo: (m) => metodoA[m] || null,
    doLugar: (l) => lugarA[l] || null,
    daEmergencia: (tipo) => emergenciaA[tipo] || null,
    doEspecial: (id) => especialA[id] || null,
    // alguma emergência / evento especial ligado?
    algumaEmergencia: () => Object.values(emergenciaA).some(ligada),
    algumEspecial: () => ['F14'].every(ligada) && Object.values(especialA).some(ligada),
    exigir(id) { if (!ligada(id)) throw Object.assign(new Error(motivo(id)), { funcaoDesligada: id }); },
  };
});
