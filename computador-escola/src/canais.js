// Canais de dados: o que a tela pode pedir (usuários, progresso, arquivos, e-mail e a sala de aula).
// Cada pedido vem com uma "sessão" ({ usuario, pc }): no computador sozinho é a sessão de quem está na frente dele;
// no modo sala de aula, o computador do instrutor guarda uma sessão para cada computador de aluno.
const os = require('os');
const criarCorridas = require('../app/js/corrida-regras');
const criarRH = require('../app/js/rh-regras');
const criarExpediente = require('../app/js/expediente-regras');
const criarEscape = require('../app/js/escape-regras');
const criarGincanas = require('../app/js/gincana-regras');
const jornalRegras = require('../app/js/jornal-regras');
const criarPraca = require('../app/js/praca-regras');
const criarNegocio = require('../app/js/negocio-regras');
const criarAgar = require('../app/js/agar-regras');
const criarCobrinha = require('../app/js/cobrinha-regras');
const criarTumtumSalas = require('../app/jogos/tumtum/sala-regras');
const criarTumtumModos = require('../app/jogos/tumtum/modos');
const { BANCO: BANCO_TUMTUM, alternativas: alternativasTumtum } = require('../app/jogos/tumtum/dados');
const { ANATOMIA: ANATOMIA_TUMTUM } = require('../app/jogos/tumtum/anatomia');
const criarPlacar = require('../app/js/placar-regras');
const { criarSincronia } = require('./sincronia');

// Chaves que a tela pode usar: "progresso:<id>", "arquivos:<id>", "email:<id>" (a caixa de e-mail do aluno) e
// "empresa:<id>" (a empresa de treino do Gestão Fácil).
// Cada aluno só lê e grava os próprios dados; o instrutor pode ler e gravar os de todos.
const TIPOS_DE_DADOS = ['progresso', 'arquivos', 'email', 'empresa'];

function criarCanais(dados, extras = {}) {
  const sincronia = extras.sincronia || criarSincronia({ dados });
  // "semSessao": a tela volta para a entrada (a conta foi aberta em outro computador, foi removida, ou a sessão acabou).
  const erroSemSessao = (texto) => Object.assign(new Error(texto), { semSessao: true });
  function exigirSessao(s) {
    if (!s.usuario) throw erroSemSessao(s.motivo || 'Ninguém entrou no sistema.');
    const versao = dados.versaoSenha(s.usuario.id);
    if (versao && !s.versaoSenha) s.versaoSenha = versao; // sessão guardada por uma versão anterior do programa
    const motivo = !versao ? 'Esta conta foi removida pelo instrutor.'
      : s.versaoSenha && s.versaoSenha !== versao ? 'A senha desta conta foi trocada. Entre de novo com a senha nova.' : null;
    if (motivo) {
      presencas.delete(s.usuario.id);
      s.usuario = null;
      throw erroSemSessao(motivo);
    }
  }
  const exigirInstrutor = (s) => { exigirSessao(s); if (s.usuario.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); };
  function conferirChave(s, chave) {
    const [tipo, dono] = String(chave).split(':');
    exigirSessao(s);
    if (!TIPOS_DE_DADOS.includes(tipo) || !dono) throw new Error('Tipo de dado desconhecido.');
    if (dono !== s.usuario.id && s.usuario.papel !== 'instrutor') throw new Error('Acesso negado.');
    return `${tipo}-${dono}`;
  }
  // Índice dos endereços de e-mail (endereço -> dono): as caixas podem ter anexos grandes, então elas não são
  // abertas todas a cada pedido. É montado uma vez e atualizado sempre que uma caixa é gravada.
  let indice = null; // Map endereço -> { id, nome }
  const contas = new Map(); // id do dono -> { endereco, nome }
  function enderecos() {
    if (!indice) {
      indice = new Map();
      for (const u of dados.listarUsuarios()) {
        const caixa = dados.ler(`email-${u.id}`, null);
        if (caixa && caixa.conta && caixa.conta.endereco) {
          indice.set(caixa.conta.endereco, { id: u.id, nome: caixa.conta.nome || u.nome });
          contas.set(u.id, { endereco: caixa.conta.endereco, nome: caixa.conta.nome || u.nome });
        }
      }
    }
    return indice;
  }
  function anotarEndereco(id, conta) {
    const mapa = enderecos();
    for (const [e, d] of mapa) if (d.id === id) mapa.delete(e);
    contas.delete(id);
    if (conta && conta.endereco) {
      mapa.set(conta.endereco, { id, nome: conta.nome || '' });
      contas.set(id, { endereco: conta.endereco, nome: conta.nome || '' });
    }
  }
  const donoDoEndereco = (endereco) => {
    const d = enderecos().get(String(endereco || '').toLowerCase());
    return d && dados.listarUsuarios().some((u) => u.id === d.id) ? d : null;
  };
  const LIMITE_ANEXOS = 10 * 1024 * 1024;
  // Dados da escola para os certificados (carga horária de cada curso, em horas).
  const ESCOLA_PADRAO = { nome: '', cidade: '', responsavel: '', cargo: 'Instrutor(a)', cargas: { n1: 40, n2: 40, n3: 40, n4: 40, n5: 60, cel: 20, cri: 30, esc: 10, digitacao1: 20, digitacao2: 20, digitacao3: 20, digitacao4: 20 } };
  const dadosDaEscola = () => {
    const e = dados.ler('escola', {});
    return { nome: e.nome || '', cidade: e.cidade || '', responsavel: e.responsavel || '', cargo: e.cargo || ESCOLA_PADRAO.cargo, cargas: { ...ESCOLA_PADRAO.cargas, ...(e.cargas || {}) }, trilha: e.trilha === 'completa' ? 'completa' : 'essencial', revisao: e.revisao !== false, missao: e.missao && e.missao.id ? e.missao : null };
  };
  // A caixa inteira vai pela rede a cada gravação (limite de 25 MB): uma caixa quase cheia não recebe mais nada.
  const LIMITE_CAIXA = 20 * 1024 * 1024;
  const CAIXA_CHEIA = 'Sua caixa de e-mail está cheia (mais de 20 MB). Apague de vez as mensagens com anexos que não usa mais (mova para a Lixeira e clique em Esvaziar a Lixeira).';
  function salvarAulas(lista) {
    if (!Array.isArray(lista) || lista.length > 300) throw new Error('Lista de aulas inválida.');
    if (JSON.stringify(lista).length > 2 * 1024 * 1024) throw new Error('As aulas ficaram grandes demais.');
    return dados.salvar('aulas-professor', lista);
  }

  // A sala de aula ao vivo: quem está em cada computador e o que está fazendo (só na memória).
  const presencas = new Map(); // id do usuário -> { usuario, pc, atividade, em }
  const sala = { pausada: false, mensagens: [] };
  // O RH da Praça (seleção da turma: sala de espera, 5 provas, o melhor é contratado). Só na memória; todos são contratados
  // e recebem o salário por produtividade (e o melhor, o bônus de destaque) no Banco dos Jogos (placar-regras.js).
  const rh = criarRH(undefined, {
    escala: Number(process.env.CE_RH_ESCALA) || 1,
    treino: process.env.CE_RH_TREINO != null && process.env.CE_RH_TREINO !== '' ? Number(process.env.CE_RH_TREINO) : 60000, // o tutorial de 1 minuto (só os testes encurtam)
    esperados: (turma) => [...presencas.values()].filter((p) => Date.now() - p.em < 45000 && p.usuario.papel !== 'instrutor' && (!turma || p.usuario.turma === turma)).length,
    contagem: process.env.CE_RH_CONTAGEM ? Number(process.env.CE_RH_CONTAGEM) : undefined,
    // só os contratados (os melhores, até o número de vagas) recebem; eles passam a ter expediente nas próximas aulas
    pagou: (rank, sel) => {
      rank.filter((v) => v.contratado).forEach((v) => {
        placar.bancoCreditar(v, v.pagamento, `RH: contratado como ${sel.vaga} (${v.media}% de acertos)`, `rh:${sel.id}:${v.id}`);
        if (v.bonus) placar.bancoCreditar(v, v.bonus, 'RH: funcionário destaque', `rh:${sel.id}:${v.id}:destaque`);
      });
      expediente.contratar(rank.filter((v) => v.contratado), sel);
    },
  });
  // O expediente dos contratados (expediente-regras.js): o comunicado urgente numa aula seguinte e o horário de trabalho
  // (digitação da área); os contratados ficam guardados no disco do instrutor (rh-expediente).
  const expediente = criarExpediente({
    duracao: Number(process.env.CE_EXPEDIENTE_DURACAO) || undefined,
    ler: () => dados.ler('rh-expediente', null), salvar: (v) => dados.salvar('rh-expediente', v),
    pagar: (c, centavos, motivo, chave) => placar.bancoCreditar(c, centavos, motivo, chave),
  });
  // O Escape Room da Praça (cada aluno joga na sua tela): quanto mais tempo sobra no relógio, mais reais no Banco dos Jogos.
  const escape = criarEscape(undefined, {
    pagou: (quem, centavos, motivo, chave, limite) => placar.bancoPagarJogo(quem, centavos, motivo, chave, limite, 'escape'),
  });
  const corridas = criarCorridas(); // corrida de digitação da turma (só na memória, como a sala ao vivo)
  const gincanas = criarGincanas(); // gincana ao vivo (na memória; o resultado final fica guardado para o jornal)
  const negocio = criarNegocio(); // Do Campo ao Balcão: o jogo da hamburgueria (na memória; o resultado final fica guardado)
  // O placar dos jogos: anota as moedas de quem vence (o pódio das rodadas, os anos do Restaurante do Digão) até o
  // computador do aluno receber (fica no disco do instrutor).
  const placar = criarPlacar({ ler: () => dados.ler('placar-jogos', null), salvar: (v) => dados.salvar('placar-jogos', v) });
  const agar = criarAgar(undefined, undefined, { premiar: placar.premiarRodada, proficiencia: placar.proficienciaRodada, valores: placar.REGRAS.agar.podio }); // Agar da Turma: a arena das bolinhas de cada turma (só na memória)
  const cobrinha = criarCobrinha(undefined, undefined, { premiar: placar.premiarRodada, proficiencia: placar.proficienciaRodada, valores: placar.REGRAS.cobrinha.podio }); // Cobrinha da Turma (só na memória)
  // Tum-Tum, o quiz do coração (regras em app/jogos/tumtum/sala-regras.js): sozinho ou em sala com código; cada partida
  // que termina passa pelo placar (pódio em turma e proficiência no Banco dos Jogos). Só na memória.
  const tumtum = criarTumtumSalas({
    banco: BANCO_TUMTUM, MODOS: criarTumtumModos.MODOS,
    modos: criarTumtumModos({ banco: BANCO_TUMTUM, alternativas: alternativasTumtum, anatomia: ANATOMIA_TUMTUM }),
    aoTerminar: (partida) => placar.premiarTumtum(partida),
  });
  const ajudasContadas = new Set(); // monitor > colega : pedido (cada ajuda conta uma vez só)
  const exigirMonitor = (s) => {
    exigirSessao(s);
    const p = dados.ler(`progresso-${s.usuario.id}`, null);
    if (!p || !p.monitor) throw new Error('Só os monitores da turma veem os pedidos de ajuda.');
  };
  // Praça Escola: quem está onde e a conversa ficam na memória; o mural, a votação e as escolhas do instrutor, no disco.
  // A lista de alunos serve para a cidade que cresce: cada prédio acende quando metade da turma conclui o módulo dele.
  // As moedas de cada aluno (do progresso dele) aparecem para o instrutor na Rua da Turma.
  const praca = criarPraca({
    ler: () => dados.ler('praca', null), salvar: (v) => dados.salvar('praca', v), alunos: () => dados.listarUsuarios(),
    moedas: (id) => { const p = dados.ler(`progresso-${id}`, null); return p && p.carteira ? Number(p.carteira.saldo) || 0 : 0; },
  });
  const monitores = new Map(); // id -> { sim, em }: quem é monitor (lido do progresso no máximo a cada 30 s)
  function ehMonitor(u) {
    const c = monitores.get(u.id);
    if (c && Date.now() - c.em < 30000) return c.sim;
    const p = dados.ler(`progresso-${u.id}`, null);
    const sim = !!(p && p.monitor);
    monitores.set(u.id, { sim, em: Date.now() });
    return sim;
  }
  // Cofre da turma: cada aula concluída pelos alunos vale 4 moedas para a obra que a turma escolher.
  function cofreDaTurma() {
    let aulas = 0;
    for (const u of dados.listarUsuarios()) {
      if (u.papel === 'instrutor') continue;
      const p = dados.ler(`progresso-${u.id}`, null);
      aulas += Object.values((p && p.licoes) || {}).filter((r) => r && r.concluida && !r.dispensada).length;
    }
    const bonus = praca.bonus(); // os desafios da semana completados nos prédios da Praça Escola
    return { aulas, bonus, moedas: aulas * 4 + bonus, meta: 1500 };
  }
  const comCofre = (v) => ({ ...v, cofre: cofreDaTurma() });
  const guardarResumoGincana = (estado) => { if (estado && estado.fase === 'fim') { const r = gincanas.resumo(); if (r && r.participantes) dados.salvar('gincana-ultima', r); } return estado; };
  // Cada mensagem do instrutor vale por 15 minutos (quem entrar bem depois não vê um aviso velho); as últimas
  // ficam guardadas, para duas mensagens mandadas em seguida chegarem as duas.
  const mensagensAtuais = () => sala.mensagens.filter((m) => Date.now() - m.id < 15 * 60 * 1000);
  const mensagemAtual = () => mensagensAtuais().slice(-1)[0] || null;

  return {
    'usuarios:listar': () => dados.listarUsuarios(),
    'usuarios:existe-instrutor': () => dados.existeInstrutor(),
    'usuarios:primeiro-instrutor': (s, info) => {
      if (dados.existeInstrutor()) throw new Error('O instrutor já foi cadastrado.');
      s.usuario = dados.criarUsuario({ ...info, papel: 'instrutor', avatar: '👨‍🏫' });
      s.versaoSenha = dados.versaoSenha(s.usuario.id);
      return s.usuario;
    },
    'usuarios:criar': (s, info) => {
      exigirInstrutor(s);
      return dados.criarUsuario({ ...info, papel: info.papel === 'instrutor' ? 'instrutor' : 'aluno' });
    },
    'usuarios:trocar-senha': (s, id, segredo) => {
      exigirInstrutor(s);
      dados.trocarSenha(id, segredo);
      // Quem trocou a própria senha continua dentro; nos outros computadores, essa conta sai.
      if (id === s.usuario.id) s.versaoSenha = dados.versaoSenha(id);
      return true;
    },
    'usuarios:remover': (s, id) => {
      exigirInstrutor(s);
      if (id === s.usuario.id) throw new Error('Você não pode remover a si mesmo.');
      return dados.removerUsuario(id);
    },
    'sessao:entrar': async (s, id, segredo) => {
      s.usuario = await dados.entrar(id, segredo);
      s.versaoSenha = dados.versaoSenha(id);
      s.motivo = null;
      return s.usuario;
    },
    'sessao:sair': (s) => { if (s.usuario) { presencas.delete(s.usuario.id); praca.sair(s.usuario); agar.sair(s.usuario); cobrinha.sair(s.usuario); tumtum.sair(s.usuario); } s.usuario = null; s.motivo = null; return true; },
    'dados:ler': (s, chave, padrao) => dados.ler(conferirChave(s, chave), padrao),
    'dados:salvar': (s, chave, valor) => {
      const arquivo = conferirChave(s, chave);
      // Um colega pode entregar um e-mail (email:entregar) entre a hora em que a tela leu a caixa e a hora em que
      // ela grava: as mensagens que estão guardadas e que a tela ainda não conhece continuam na caixa.
      // As que o aluno apagou de vez (Lixeira) vêm em "apagadas" e não voltam.
      if (arquivo.startsWith('email-') && valor && Array.isArray(valor.mensagens)) {
        const guardada = dados.ler(arquivo, null);
        // O endereço é conferido aqui também: duas pessoas criando a conta ao mesmo tempo não ficam com o mesmo endereço.
        const dono = arquivo.slice('email-'.length);
        const endereco = valor.conta && String(valor.conta.endereco || '').toLowerCase();
        if (endereco && !(guardada && guardada.conta && guardada.conta.endereco === endereco)) {
          const ocupado = donoDoEndereco(endereco);
          if (ocupado && ocupado.id !== dono) throw new Error('Esse endereço já está em uso. Escolha outro nome de usuário.');
        }
        const conhecidas = new Set();
        const apagadas = new Set(Array.isArray(valor.apagadas) ? valor.apagadas : []);
        valor = { ...valor, mensagens: valor.mensagens.filter((m) => m && !conhecidas.has(m.id) && conhecidas.add(m.id)) };
        delete valor.apagadas;
        const chegaram = (guardada && Array.isArray(guardada.mensagens) ? guardada.mensagens : []).filter((m) => m && !conhecidas.has(m.id) && !apagadas.has(m.id));
        if (chegaram.length) valor = { ...valor, mensagens: valor.mensagens.concat(chegaram) };
        // A caixa não passa do limite por nenhum caminho (também pelo próprio computador do instrutor):
        // uma gravação que faria a caixa crescer além dele é recusada (as que diminuem a caixa sempre passam).
        const tamanho = JSON.stringify(valor).length;
        if (tamanho > LIMITE_CAIXA && tamanho > (guardada ? JSON.stringify(guardada).length : 0) + 4096) throw new Error(CAIXA_CHEIA);
        dados.salvar(arquivo, valor);
        anotarEndereco(dono, valor.conta);
        return true;
      }
      // O que o instrutor liberou fora da sequência ("liberadas"), a trilha, o modo desafio e a monitoria ("monitor" e
      // a contagem de "ajudas") só o instrutor e o servidor mudam: a gravação
      // do próprio aluno mantém o que está guardado (e uma gravação dele feita ao mesmo tempo não desfaz a mudança).
      if (arquivo.startsWith('progresso-') && s.usuario.papel !== 'instrutor' && valor && typeof valor === 'object') {
        const guardada = dados.ler(arquivo, null);
        valor = { ...valor };
        ['liberadas', 'trilha', 'modoDesafio', 'monitor', 'ajudas'].forEach((k) => { if (guardada && guardada[k]) valor[k] = guardada[k]; else delete valor[k]; });
      }
      return dados.salvar(arquivo, valor);
    },
    // Instrutor libera aulas fora da sequência para alunos (troca as liberações deles por estas). Com "trilha"
    // ("essencial" ou "completa"; vazio = a da escola), troca também a trilha deles; com "modoDesafio" ("sempre",
    // "nunca"; vazio = automático), o modo desafio (veja app/js/ritmo.js).
    'progresso:liberar': (s, ids, liberadas, trilha, modoDesafio) => {
      exigirInstrutor(s);
      const existem = new Set(dados.listarUsuarios().map((u) => u.id));
      const limpas = {};
      Object.entries(liberadas || {}).slice(0, 500).forEach(([k, v]) => { if (v) limpas[String(k).slice(0, 80)] = true; });
      (Array.isArray(ids) ? ids : []).filter((id) => existem.has(id)).forEach((id) => {
        const p = dados.ler(`progresso-${id}`, { licoes: {}, digitacao: {} });
        if (Object.keys(limpas).length) p.liberadas = limpas; else delete p.liberadas;
        if (trilha !== undefined) { if (trilha === 'essencial' || trilha === 'completa') p.trilha = trilha; else delete p.trilha; }
        if (modoDesafio !== undefined) { if (modoDesafio === 'sempre' || modoDesafio === 'nunca') p.modoDesafio = modoDesafio; else delete p.modoDesafio; }
        dados.salvar(`progresso-${id}`, p);
      });
      return true;
    },
    // Instrutor zera a contagem de "onde a turma trava" (depois de reescrever uma aula, por exemplo).
    'progresso:zerar-dificuldades': (s, ids) => {
      exigirInstrutor(s);
      (Array.isArray(ids) ? ids : []).forEach((id) => {
        const p = dados.ler(`progresso-${id}`, null);
        if (p && p.dificuldades) { delete p.dificuldades; dados.salvar(`progresso-${id}`, p); }
      });
      return true;
    },

    // E-mail entre alunos: o remetente só escreve na caixa do destinatário por aqui,
    // e só pode acrescentar uma mensagem na Caixa de entrada (nunca ler ou apagar as mensagens dele).
    'email:endereco-livre': (s, endereco) => {
      exigirSessao(s);
      const dono = donoDoEndereco(endereco);
      return !dono || dono.id === s.usuario.id;
    },
    'email:contatos': (s) => {
      exigirSessao(s);
      const existem = new Set(dados.listarUsuarios().map((u) => u.id));
      return [...enderecos()].filter(([, d]) => d.id !== s.usuario.id && existem.has(d.id)).map(([endereco, d]) => ({ nome: d.nome, endereco }));
    },
    'email:entregar': (s, mensagem) => {
      exigirSessao(s);
      // O remetente é sempre o dono da sessão: ninguém consegue mandar e-mail fingindo ser outra pessoa.
      enderecos();
      const minha = contas.get(s.usuario.id);
      if (!minha) throw new Error('Crie a sua conta de e-mail primeiro.');
      const para = String(mensagem.para || '').toLowerCase();
      const dono = donoDoEndereco(para);
      const caixa = dono && dados.ler(`email-${dono.id}`, null);
      if (!caixa || !caixa.conta) return { entregue: false };
      const anexos = Array.isArray(mensagem.anexos) ? mensagem.anexos.slice(0, 5) : [];
      if (JSON.stringify(anexos).length > LIMITE_ANEXOS) throw new Error('Os anexos ficaram grandes demais (o máximo é 10 MB). Mande menos arquivos ou arquivos menores.');
      const recebida = {
        id: `${Date.now()}${Math.random().toString(16).slice(2, 8)}`, pasta: 'entrada', lida: false, em: Date.now(),
        de: minha.endereco, deNome: minha.nome, para,
        assunto: String(mensagem.assunto || '').slice(0, 200), texto: String(mensagem.texto || '').slice(0, 20000), anexos,
      };
      if (JSON.stringify(caixa).length + JSON.stringify(recebida).length > LIMITE_CAIXA) {
        throw new Error(`A caixa de e-mail de ${caixa.conta.nome} está cheia. Peça para apagar de vez as mensagens antigas com anexos.`);
      }
      caixa.mensagens = (caixa.mensagens || []).concat(recebida);
      dados.salvar(`email-${dono.id}`, caixa);
      return { entregue: true, nome: caixa.conta.nome };
    },
    // Só as mensagens que a tela ainda não tem (o Correio confere de tempos em tempos sem baixar a caixa inteira).
    'email:novas': (s, conhecidas) => {
      exigirSessao(s);
      const ids = new Set(Array.isArray(conhecidas) ? conhecidas : []);
      const caixa = dados.ler(`email-${s.usuario.id}`, null);
      return caixa && Array.isArray(caixa.mensagens) ? caixa.mensagens.filter((m) => m && !ids.has(m.id)) : [];
    },

    // ---------- Aulas criadas pelo instrutor (valem para todos os alunos) ----------
    // ---------- Dados da escola (certificados e relatórios) ----------
    'escola:ler': (s) => { exigirSessao(s); return dadosDaEscola(); },
    'escola:salvar': (s, info = {}) => {
      exigirInstrutor(s);
      const guardada = dados.ler('escola', {});
      const texto = (v, n) => String(v || '').trim().slice(0, n);
      const cargas = {};
      Object.keys(ESCOLA_PADRAO.cargas).forEach((k) => {
        const h = Math.round(Number(info.cargas && info.cargas[k]));
        cargas[k] = h >= 1 && h <= 2000 ? h : ESCOLA_PADRAO.cargas[k];
      });
      dados.salvar('escola', { ...guardada, nome: texto(info.nome, 120), cidade: texto(info.cidade, 80), responsavel: texto(info.responsavel, 80), cargo: texto(info.cargo, 60), cargas });
      return dadosDaEscola();
    },
    // Trilha do curso para a escola toda: "essencial" (o padrão) ou "completa".
    'escola:trilha': (s, trilha) => {
      exigirInstrutor(s);
      if (trilha !== 'essencial' && trilha !== 'completa') throw new Error('Trilha inválida.');
      dados.salvar('escola', { ...dados.ler('escola', {}), trilha });
      return dadosDaEscola();
    },
    // Revisão rápida no primeiro login do dia (ligada por padrão).
    'escola:revisao': (s, ligada) => {
      exigirInstrutor(s);
      dados.salvar('escola', { ...dados.ler('escola', {}), revisao: ligada !== false });
      return dadosDaEscola();
    },
    // Número do certificado: o mesmo aluno e o mesmo curso ficam sempre com o mesmo número (reimprimir não gasta outro).
    'escola:certificado': (s, idAluno, idCurso) => {
      exigirInstrutor(s);
      if (!dados.listarUsuarios().some((u) => u.id === idAluno)) throw new Error('Aluno não encontrado.');
      const escola = dados.ler('escola', {});
      escola.certificados = escola.certificados || {};
      const chave = `${idAluno}:${String(idCurso).slice(0, 40)}`;
      if (!escola.certificados[chave]) {
        escola.ultimoCertificado = (escola.ultimoCertificado || 0) + 1;
        escola.certificados[chave] = { numero: escola.ultimoCertificado, emitidoEm: Date.now() };
        dados.salvar('escola', escola);
      }
      return escola.certificados[chave];
    },
    'escola:certificados': (s) => { exigirInstrutor(s); return dados.ler('escola', {}).certificados || {}; },

    'aulas:listar': (s) => { exigirSessao(s); return dados.ler('aulas-professor', []); },
    'aulas:salvar': (s, lista) => { exigirInstrutor(s); return salvarAulas(lista); },
    // Uma aula de cada vez, a partir da lista guardada: dois instrutores mexendo ao mesmo tempo não apagam a aula do outro.
    'aulas:gravar': (s, aula) => {
      exigirInstrutor(s);
      if (!aula || typeof aula.id !== 'string' || !aula.id) throw new Error('Aula inválida.');
      const lista = dados.ler('aulas-professor', []);
      return salvarAulas(lista.some((x) => x.id === aula.id) ? lista.map((x) => (x.id === aula.id ? aula : x)) : [...lista, aula]);
    },
    'aulas:apagar': (s, id) => { exigirInstrutor(s); return salvarAulas(dados.ler('aulas-professor', []).filter((x) => x.id !== id)); },

    // ---------- Sala de aula ao vivo ----------
    // Cada computador avisa de tempos em tempos o que o aluno está fazendo; a resposta diz se a tela deve
    // ficar pausada e se tem mensagem do instrutor.
    'sala:presenca': (s, atividade = {}) => {
      exigirSessao(s);
      // "ajuda": o aluno apertou "Não entendi". A hora é a deste computador (o relógio de cada PC pode estar diferente).
      const anterior = presencas.get(s.usuario.id);
      const pedido = Number(atividade.ajuda) || 0;
      const ajudaEm = !pedido ? 0 : anterior && anterior.pedidoAjuda === pedido ? anterior.ajudaEm : Date.now();
      // O monitor que foi ajudar continua anotado enquanto o pedido for o mesmo.
      const ajudante = pedido && anterior && anterior.pedidoAjuda === pedido ? anterior.ajudante || null : null;
      presencas.set(s.usuario.id, {
        usuario: { id: s.usuario.id, nome: s.usuario.nome, avatar: s.usuario.avatar, papel: s.usuario.papel, turma: s.usuario.turma || '' },
        pc: String(atividade.pc || s.pc || os.hostname()).slice(0, 60),
        atividade: {
          app: String(atividade.app || '').slice(0, 60), licao: String(atividade.licao || '').slice(0, 120),
          passo: String(atividade.passo || '').slice(0, 30), detalhe: String(atividade.detalhe || '').slice(0, 120),
        },
        pedidoAjuda: pedido, ajudaEm, ajudante,
        em: Date.now(),
      });
      const aluno = s.usuario.papel !== 'instrutor';
      // "mensagem" (só a última) continua para os computadores de aluno com a versão anterior do programa.
      return {
        pausada: sala.pausada && aluno, mensagens: aluno ? mensagensAtuais() : [], mensagem: aluno ? mensagemAtual() : null,
        corrida: aluno ? corridas.convite(s.usuario) : null,
        gincana: aluno ? gincanas.convite(s.usuario) : null,
        negocio: aluno ? negocio.convite(s.usuario) : null, // o professor abriu o Do Campo ao Balcão
        praca: aluno ? praca.convite(s.usuario) : null, // o instrutor chamou todos para a Praça Escola
        expediente: aluno ? expediente.chamado(s.usuario, atividade) : null, // o RH chamou o contratado para o horário de trabalho
        ajudante: ajudante ? ajudante.nome : null, // o monitor que está vindo ajudar
      };
    },
    'sala:turma': (s) => {
      exigirInstrutor(s);
      const agora = Date.now();
      return {
        pausada: sala.pausada,
        mensagem: mensagemAtual(),
        alunos: [...presencas.values()].filter((p) => agora - p.em < 45000).map((p) => ({
          usuario: p.usuario, pc: p.pc, atividade: p.atividade, em: p.em,
          ha: Math.round((agora - p.em) / 1000),
          ajudaHa: p.ajudaEm ? Math.round((agora - p.ajudaEm) / 1000) : null, // segundos desde o "Não entendi"
          ajudante: p.ajudante ? p.ajudante.nome : null, ajudado: !!(p.ajudante && p.ajudante.resolvido),
        })),
      };
    },
    'sala:pausar': (s, pausar) => { exigirInstrutor(s); sala.pausada = !!pausar; return sala.pausada; },
    'sala:mensagem': (s, texto) => {
      exigirInstrutor(s);
      const t = String(texto || '').trim().slice(0, 300);
      if (!t) { sala.mensagens = []; return null; }
      const ultima = sala.mensagens.slice(-1)[0];
      const m = { id: Math.max(Date.now(), ultima ? ultima.id + 1 : 0), texto: t, de: s.usuario.nome };
      sala.mensagens = mensagensAtuais().concat(m).slice(-5);
      return m;
    },

    // ---------- RH: a seleção da turma (regras em app/js/rh-regras.js) ----------
    // ---------- Tum-Tum (o jogo manda pelo quadro; o nome e a turma vêm da sessão) ----------
    ...Object.fromEntries(['criar', 'entrar', 'estado', 'comecar', 'responder', 'proxima', 'reiniciar', 'sair'].map((c) => [`tumtum:${c}`, (s, d = {}) => {
      exigirSessao(s);
      return tumtum[c](s.usuario, c === 'criar' ? { ...d, sozinho: !!d.sozinho } : d);
    }])),
    'escape:venceu': (s, dados) => { exigirSessao(s); return escape.venceu(s.usuario, dados); },
    'rh:criar': (s, opcoes = {}) => { exigirInstrutor(s); return rh.criar({ ...opcoes, por: s.usuario.nome }); },
    'rh:iniciar': (s) => { exigirInstrutor(s); return rh.iniciar(); },
    'rh:encerrar': (s) => { exigirInstrutor(s); return rh.encerrar(); },
    'rh:estado': (s) => { exigirSessao(s); return rh.estado(s.usuario); },
    'rh:entrar': (s) => { exigirSessao(s); return rh.entrar(s.usuario); },
    'rh:responder': (s, dados) => { exigirSessao(s); return rh.responder(s.usuario, dados); },
    'expediente:meu': (s) => { exigirSessao(s); return expediente.meu(s.usuario); },
    'expediente:comecar': (s) => { exigirSessao(s); return expediente.comecar(s.usuario); },
    'expediente:salvar': (s, d) => { exigirSessao(s); return expediente.salvar(s.usuario, d || {}); },
    'expediente:entregar': (s, d) => { exigirSessao(s); return expediente.entregar(s.usuario, d || {}); },
    'expediente:painel': (s) => { exigirInstrutor(s); return expediente.painel(); },
    'expediente:chamar': (s, d) => { exigirInstrutor(s); return expediente.chamar(d || {}); },
    'expediente:configurar': (s, d) => { exigirInstrutor(s); return expediente.configurar(d || {}); },
    'expediente:dispensar': (s, id) => { exigirInstrutor(s); return expediente.dispensar(id); },
    // ---------- Corrida de digitação (regras em app/js/corrida-regras.js) ----------
    'corrida:criar': (s, opcoes = {}) => { exigirInstrutor(s); return corridas.criar({ ...opcoes, por: s.usuario.nome }); },
    'corrida:largar': (s) => { exigirInstrutor(s); return corridas.largar(); },
    'corrida:encerrar': (s) => { exigirInstrutor(s); return corridas.encerrar(); },
    'corrida:estado': (s) => { exigirSessao(s); return corridas.estado(); },
    'corrida:entrar': (s) => { exigirSessao(s); return corridas.entrar(s.usuario); },
    'corrida:progresso': (s, dados) => { exigirSessao(s); return corridas.progresso(s.usuario, dados); },

    // ---------- Gincana ao vivo (regras em app/js/gincana-regras.js) ----------
    'gincana:criar': (s, opcoes = {}) => { exigirInstrutor(s); return gincanas.criar({ ...opcoes, por: s.usuario.nome }); },
    'gincana:comecar': (s) => { exigirInstrutor(s); return gincanas.comecar(); },
    'gincana:proxima': (s) => { exigirInstrutor(s); return guardarResumoGincana(gincanas.proxima()); },
    'gincana:encerrar': (s) => { exigirInstrutor(s); return guardarResumoGincana(gincanas.encerrar()); },
    'gincana:estado': (s) => { exigirSessao(s); return gincanas.estado(s.usuario); },
    'gincana:entrar': (s) => { exigirSessao(s); return gincanas.entrar(s.usuario); },
    'gincana:responder': (s, d) => { exigirSessao(s); return gincanas.responder(s.usuario, d); },
    'gincana:tarefa': (s, d) => { exigirSessao(s); return gincanas.tarefa(s.usuario, d); },
    'gincana:ultima': (s) => { exigirSessao(s); return dados.ler('gincana-ultima', null); },
    // ---------- Do Campo ao Balcão (regras em app/js/negocio-regras.js) ----------
    'negocio:estado': (s) => { exigirSessao(s); return negocio.estado(s.usuario); },
    'negocio:criar': (s, c = {}) => { exigirInstrutor(s); return negocio.criar(s.usuario, c); },
    'negocio:entrar': (s) => { exigirSessao(s); return negocio.entrar(s.usuario); },
    'negocio:sair': (s) => { exigirSessao(s); return negocio.sair(s.usuario); },
    'negocio:sortear': (s) => { exigirInstrutor(s); return negocio.sortear(s.usuario); },
    'negocio:atribuir': (s, d = {}) => { exigirInstrutor(s); return negocio.atribuir(s.usuario, d); },
    'negocio:escolher': (s, d = {}) => { exigirSessao(s); return negocio.escolherFuncao(s.usuario, d); },
    'negocio:comecar': (s) => { exigirInstrutor(s); return negocio.comecar(s.usuario); },
    'negocio:pausar': (s, sim) => { exigirInstrutor(s); return negocio.pausar(s.usuario, sim); },
    'negocio:acelerar': (s, sim) => { exigirInstrutor(s); return negocio.acelerar(s.usuario, sim); },
    'negocio:pular': (s, d = {}) => { exigirInstrutor(s); return negocio.pular(s.usuario, d); },
    'negocio:nivel': (s, n) => { exigirInstrutor(s); return negocio.nivel(s.usuario, n); },
    'negocio:evento': (s, d = {}) => { exigirInstrutor(s); return negocio.evento(s.usuario, d); },
    'negocio:encerrar': (s) => { exigirInstrutor(s); const r = negocio.encerrar(s.usuario); const z = negocio.resumo(); if (z) dados.salvar('negocio-ultimo', z); return r; },
    'negocio:fechar': (s) => { exigirInstrutor(s); return negocio.fechar(); },
    'negocio:votar': (s, v) => { exigirSessao(s); return negocio.votar(s.usuario, v); },
    'negocio:acao': (s, d = {}) => { exigirSessao(s); return negocio.acao(s.usuario, d); },
    'negocio:pedido': (s, d = {}) => { exigirSessao(s); return negocio.pedido(s.usuario, d); },
    'negocio:responder': (s, d = {}) => { exigirSessao(s); return negocio.responderPedido(s.usuario, d); },
    'negocio:falar': (s, d = {}) => { exigirSessao(s); return negocio.falar(s.usuario, d); },
    // ---------- Agar da Turma (regras em app/js/agar-regras.js) ----------
    'agar:estado': (s) => { exigirSessao(s); return agar.estado(s.usuario); },
    'agar:entrar': (s, d = {}) => { exigirSessao(s); return agar.entrar(s.usuario, d); },
    // A janela do jogo manda o mouse 10 vezes por segundo: a conta (que fica no disco) é conferida no máximo a cada
    // 5 s. Conta removida ou senha trocada continuam tirando o aluno, em até 5 s.
    'agar:jogar': (s, d = {}) => {
      if (!s.usuario || !s.agarConferidoEm || Date.now() - s.agarConferidoEm > 5000) { exigirSessao(s); s.agarConferidoEm = Date.now(); }
      return agar.jogar(s.usuario, d);
    },
    'agar:sair': (s) => { exigirSessao(s); return agar.sair(s.usuario); },
    'agar:configurar': (s, d = {}) => { exigirInstrutor(s); return agar.configurar(s.usuario, d); },
    // ---------- Cobrinha da Turma (regras em app/js/cobrinha-regras.js) ----------
    'cobrinha:estado': (s) => { exigirSessao(s); return cobrinha.estado(s.usuario); },
    'cobrinha:entrar': (s, d = {}) => { exigirSessao(s); return cobrinha.entrar(s.usuario, d); },
    // Como no Agar: 10 pedidos por segundo, então a conta (no disco) é conferida no máximo a cada 5 s.
    'cobrinha:jogar': (s, d = {}) => {
      if (!s.usuario || !s.cobrinhaConferidoEm || Date.now() - s.cobrinhaConferidoEm > 5000) { exigirSessao(s); s.cobrinhaConferidoEm = Date.now(); }
      return cobrinha.jogar(s.usuario, d);
    },
    'cobrinha:sair': (s) => { exigirSessao(s); return cobrinha.sair(s.usuario); },
    'cobrinha:configurar': (s, d = {}) => { exigirInstrutor(s); return cobrinha.configurar(s.usuario, d); },
    // ---------- Placar dos jogos: moedas para quem vence (regras em app/js/placar-regras.js) ----------
    // Sincronização do progresso (só o instrutor; veja src/sincronia.js e docs/SINCRONIZACAO.md)
    'sincronia:estado': (s) => { exigirInstrutor(s); return { ...sincronia.ver(), alunos: sincronia.alunos() }; },
    'sincronia:configurar': (s, c) => { exigirInstrutor(s); return sincronia.configurar(c || {}); },
    'sincronia:agora': async (s) => { exigirInstrutor(s); return sincronia.sincronizarAgora(); },
    'sincronia:cartao': (s, id) => { exigirInstrutor(s); return sincronia.gerarCartao(id); },
    'sincronia:importar': (s, texto) => { exigirInstrutor(s); return sincronia.importarCartao(texto); },
    'sincronia:ligar': (s, id, codigo) => { exigirInstrutor(s); return sincronia.ligar(id, codigo); },
    'placar:estado': (s, d = {}) => { exigirSessao(s); return placar.estado(s.usuario, d); },
    'placar:pendentes': (s) => { exigirSessao(s); return placar.pendentes(s.usuario); },
    'placar:recebi': (s, ids) => { exigirSessao(s); return placar.recebi(s.usuario, ids); },
    'placar:banco': (s, d = {}) => { exigirSessao(s); return placar.banco(s.usuario, d); },
    'placar:banco-sacar': (s) => { exigirSessao(s); return placar.bancoSacar(s.usuario); },
    'placar:digao': (s, d = {}) => { exigirSessao(s); return placar.digao(s.usuario, d); },
    'placar:premiar-digao': (s, d = {}) => { exigirInstrutor(s); return placar.premiarDigao(s.usuario, d); },

    // ---------- Monitoria: alunos que ajudam os colegas que apertaram "🙋 Não entendi" ----------
    'monitor:definir': (s, ids, ligar) => {
      exigirInstrutor(s);
      const existem = new Set(dados.listarUsuarios().filter((u) => u.papel === 'aluno').map((u) => u.id));
      (Array.isArray(ids) ? ids : []).filter((id) => existem.has(id)).forEach((id) => {
        const p = dados.ler(`progresso-${id}`, { licoes: {}, digitacao: {} });
        if (ligar) p.monitor = true; else delete p.monitor;
        dados.salvar(`progresso-${id}`, p);
      });
      return true;
    },
    'monitor:pedidos': (s) => {
      exigirMonitor(s);
      const agora = Date.now();
      return [...presencas.values()]
        .filter((p) => p.usuario.id !== s.usuario.id && p.usuario.papel !== 'instrutor' && p.pedidoAjuda && agora - p.em < 45000)
        .map((p) => ({
          id: p.usuario.id, nome: p.usuario.nome, avatar: p.usuario.avatar, turma: p.usuario.turma, pc: p.pc,
          app: p.atividade.app, licao: p.atividade.licao, passo: p.atividade.passo, ajudaHa: Math.round((agora - p.ajudaEm) / 1000),
          ajudante: p.ajudante ? p.ajudante.nome : null, euAjudo: !!(p.ajudante && p.ajudante.id === s.usuario.id), ajudado: !!(p.ajudante && p.ajudante.resolvido),
        }))
        .sort((a, b) => a.ajudado - b.ajudado || b.ajudaHa - a.ajudaHa);
    },
    'monitor:ajudar': (s, alvo) => {
      exigirMonitor(s);
      const p = presencas.get(String(alvo));
      if (!p || !p.pedidoAjuda || p.usuario.id === s.usuario.id) throw new Error('Esse colega já não está pedindo ajuda.');
      if (p.ajudante && p.ajudante.id !== s.usuario.id && !p.ajudante.resolvido) throw new Error(`${p.ajudante.nome} já está ajudando esse colega.`);
      p.ajudante = { id: s.usuario.id, nome: s.usuario.nome, em: Date.now() };
      return true;
    },
    'monitor:ajudei': (s, alvo) => {
      exigirMonitor(s);
      const p = presencas.get(String(alvo));
      if (!p || !p.ajudante || p.ajudante.id !== s.usuario.id) throw new Error('Primeiro clique em "🙋 Vou ajudar".');
      const chave = `${s.usuario.id}>${p.usuario.id}:${p.pedidoAjuda}`;
      const pr = dados.ler(`progresso-${s.usuario.id}`, { licoes: {}, digitacao: {} });
      if (!ajudasContadas.has(chave)) {
        ajudasContadas.add(chave);
        pr.ajudas = (pr.ajudas || 0) + 1;
        dados.salvar(`progresso-${s.usuario.id}`, pr);
      }
      p.ajudante = { ...p.ajudante, resolvido: true };
      return { ajudas: pr.ajudas || 0 };
    },

    // ---------- Missão da semana (o instrutor escolhe; vazio = automática) ----------
    'escola:missao': (s, missao) => {
      exigirInstrutor(s);
      const id = String((missao && missao.id) || '').slice(0, 40);
      dados.salvar('escola', { ...dados.ler('escola', {}), missao: id ? { id, semana: String(missao.semana || '').slice(0, 10), em: Date.now() } : null });
      return dadosDaEscola();
    },

    // ---------- Jornal da turma (regras em app/js/jornal-regras.js) ----------
    // ---------- Praça Escola (regras em app/js/praca-regras.js) ----------
    'praca:sincronizar': (s, eu, desde) => { exigirSessao(s); return praca.sincronizar(s.usuario, eu, desde, { monitor: ehMonitor(s.usuario) }); },
    'praca:sair': (s) => { exigirSessao(s); return praca.sair(s.usuario); },
    'praca:falar': (s, texto) => { exigirSessao(s); return praca.falar(s.usuario, texto); },
    'praca:gesto': (s, tipo) => { exigirSessao(s); return praca.gesto(s.usuario, tipo); },
    'praca:megafone': (s, texto) => { exigirInstrutor(s); return praca.megafone(s.usuario, texto); },
    'praca:configurar': (s, c) => { exigirInstrutor(s); return praca.configurar(s.usuario, c || {}); },
    'praca:chamar': (s) => { exigirInstrutor(s); return praca.chamar(s.usuario); },
    'praca:silenciar': (s, id, sim) => { exigirInstrutor(s); return praca.silenciar(s.usuario, id, !!sim); },
    'praca:mural': (s) => { exigirSessao(s); return praca.mural(); },
    'praca:recado': (s, texto) => { exigirSessao(s); return praca.recado(s.usuario, texto); },
    'praca:apagar-recado': (s, id) => { exigirInstrutor(s); return praca.apagarRecado(s.usuario, id); },
    'praca:votacao': (s) => { exigirSessao(s); return comCofre(praca.votacao(s.usuario)); },
    'praca:votar': (s, opcao) => { exigirSessao(s); return comCofre(praca.votar(s.usuario, opcao)); },
    'praca:encerrar-votacao': (s) => { exigirInstrutor(s); return comCofre(praca.encerrarVotacao(s.usuario)); },
    'praca:nova-votacao': (s) => { exigirInstrutor(s); return comCofre(praca.novaVotacao(s.usuario)); },
    'praca:mesa': (s, acao, casa) => { exigirSessao(s); return praca.mesa(s.usuario, acao, casa); },
    // O computador do aluno avisa os módulos que ele já concluiu (no login e a cada aula); a cidade da turma cresce.
    'praca:modulos': (s, lista) => { exigirSessao(s); return praca.informarModulos(s.usuario, lista); },
    'praca:cidade': (s, turma) => { exigirSessao(s); return praca.cidade(s.usuario, turma); },
    // O que cada prédio faz (tarefa do dia e desafio da semana) e a novela da cidade.
    'praca:tarefa': (s, lugar) => { exigirSessao(s); return praca.tarefa(s.usuario, lugar); },
    'praca:coleta': (s, acao, dado) => { exigirSessao(s); return praca.coletar(s.usuario, acao, dado || {}); },
    'praca:feira': (s) => { exigirSessao(s); return praca.feira(s.usuario); },
    'praca:feira-abrir': (s, d) => { exigirSessao(s); return praca.abrirBarraca(s.usuario, d || {}); },
    'praca:feira-fechar': (s) => { exigirSessao(s); return praca.fecharBarraca(s.usuario); },
    'praca:feira-comprar': (s, d) => { exigirSessao(s); return praca.comprar(s.usuario, d || {}); },
    'praca:feira-desfazer': (s, d) => { exigirSessao(s); return praca.desfazerCompra(s.usuario, d || {}); },
    'praca:feira-recebido': (s, ids) => { exigirSessao(s); return praca.vendasRecebidas(s.usuario, ids); },
    'praca:financas': (s) => { exigirInstrutor(s); return praca.financas(s.usuario); },
    'praca:entrevista': (s, respostas) => { exigirSessao(s); return praca.entrevista(s.usuario, respostas || {}); },
    'praca:entrevistas': (s) => { exigirInstrutor(s); return praca.entrevistas(s.usuario); },
    'praca:comentar-entrevista': (s, d) => { exigirInstrutor(s); return praca.comentarEntrevista(s.usuario, d || {}); },
    'praca:minha-entrevista': (s) => { exigirSessao(s); return praca.minhaEntrevista(s.usuario); },
    'praca:vagas': (s) => { exigirSessao(s); return praca.vagas(s.usuario); },
    'praca:criar-vaga': (s, v) => { exigirInstrutor(s); return praca.criarVaga(s.usuario, v || {}); },
    'praca:remover-vaga': (s, id) => { exigirInstrutor(s); return praca.removerVaga(s.usuario, String(id || '')); },
    'praca:fazer-tarefa': (s, lugar, resposta) => { exigirSessao(s); return praca.fazerTarefa(s.usuario, lugar, resposta); },
    'praca:novela': (s, turma) => { exigirSessao(s); return praca.novela(s.usuario, turma); },
    'praca:abrir-capitulo': (s, id, turma) => { exigirInstrutor(s); return praca.abrirCapitulo(s.usuario, id, turma); },
    'praca:resolver-pista': (s, id, resposta) => { exigirSessao(s); return praca.resolverPista(s.usuario, id, resposta); },
    'praca:revelar-final': (s, turma) => { exigirInstrutor(s); return praca.revelarFinal(s.usuario, turma); },
    // Eventos urgentes: o instrutor dispara e encerra; cada aluno ajuda do seu jeito.
    'praca:emergencia-iniciar': (s, tipo) => { exigirInstrutor(s); return praca.iniciarEmergencia(s.usuario, tipo); },
    'praca:emergencia-encerrar': (s) => { exigirInstrutor(s); return praca.encerrarEmergencia(s.usuario); },
    'praca:emergencia-acao': (s, acao, dado) => { exigirSessao(s); return praca.acaoEmergencia(s.usuario, acao, dado || {}); },
    // Hora da Praça (o horário das aulas) e eventos especiais (a vaquinha da turma; o Professor Virtual conduz).
    'praca:horario': (s) => { exigirSessao(s); return praca.horario(s.usuario); },
    'praca:configurar-horario': (s, h) => { exigirInstrutor(s); return praca.configurarHorario(s.usuario, h || {}); },
    'praca:testar-hora': (s) => { exigirInstrutor(s); return praca.testarHora(s.usuario); },
    'praca:loja': (s) => { exigirSessao(s); return praca.loja(s.usuario); },
    'praca:doar': (s, id, valor) => { exigirSessao(s); return praca.doar(s.usuario, id, valor); },
    'praca:especial-iniciar': (s, id) => { exigirInstrutor(s); return praca.iniciarEspecial(s.usuario, id); },
    'praca:especial-encerrar': (s) => { exigirInstrutor(s); return praca.encerrarEspecial(s.usuario); },
    'praca:bingo': (s) => { exigirSessao(s); return praca.bingo(s.usuario); },

    'jornal:enviar': (s, materia) => {
      exigirSessao(s);
      const r = jornalRegras.enviar(dados.ler('jornal', null), s.usuario, materia);
      dados.salvar('jornal', r.jornal);
      return r.materia;
    },
    'jornal:minhas': (s) => { exigirSessao(s); return jornalRegras.minhas(dados.ler('jornal', null), s.usuario); },
    'jornal:listar': (s) => { exigirInstrutor(s); return jornalRegras.normal(dados.ler('jornal', null)); },
    'jornal:status': (s, id, status) => { exigirInstrutor(s); const j = jornalRegras.mudarStatus(dados.ler('jornal', null), id, status); dados.salvar('jornal', j); return j; },
    'jornal:nova-edicao': (s) => { exigirInstrutor(s); const j = jornalRegras.novaEdicao(dados.ler('jornal', null)); dados.salvar('jornal', j); return j; },
  };
}

module.exports = { criarCanais, TIPOS_DE_DADOS };
