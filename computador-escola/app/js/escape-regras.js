// Escape Room da Praça Escola: "Fuga da Sala de Informática". O aluno está trancado na sala e tem 10 minutos para abrir
// os 5 cadeados (cada um usa algo do curso: atalhos, arquivos, golpes, contas de planilha e uma cifra). Quanto mais
// tempo sobrar no relógio, mais reais ele ganha no Banco dos Jogos. Errar custa tempo; pedir dica também.
// As regras ficam aqui, num lugar só: o servidor da sala (src/canais.js) e o modo de teste do navegador (app/js/api.js)
// usam este arquivo. O gabarito nunca sai daqui: quem corrige é sempre esta parte.
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else { raiz.CE = raiz.CE || {}; raiz.CE.escapeRegras = fabrica(); }
})(typeof self !== 'undefined' ? self : this, function () {
  const DURACAO = 600000;          // 10 minutos
  const PENALIDADE = 15000;        // cada resposta errada tira 15 segundos
  const CUSTO_DICA = 30000;        // cada dica tira 30 segundos
  const TOLERANCIA = 2000;         // folga da rede ao responder no último instante
  const LIMITE_DIA = 2000;         // no máximo R$ 20 por dia no Escape Room (centavos)
  // Quanto sobrou do relógio (fração) -> reais pagos (centavos) e o nome da faixa.
  const FAIXAS = [
    { de: 0.6, valor: 1000, nome: 'Mestre da fuga' },
    { de: 0.4, valor: 600, nome: 'Fuga rápida' },
    { de: 0.2, valor: 400, nome: 'Fuga na raça' },
    { de: 0.0001, valor: 200, nome: 'Escapou por pouco' },
  ];
  const PARTICIPACAO = 50;         // quem não escapou, mas abriu 2 cadeados ou mais, ganha R$ 0,50 pelo esforço
  const MIN_PARTICIPACAO = 2;

  // ---------- sorteio (o mesmo número sorteia o mesmo desafio) ----------
  function gerador(semente) {
    let s = (Number(semente) >>> 0) || 123456789;
    const prox = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    const inteiro = (a, b) => a + Math.floor(prox() * (b - a + 1));
    const um = (lista) => lista[Math.floor(prox() * lista.length)];
    const embaralha = (lista) => { const v = lista.slice(); for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(prox() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; } return v; };
    return { prox, inteiro, um, embaralha };
  }
  const limpa = (t) => String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const reais = (c) => `R$ ${(c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // ---------- os 5 cadeados ----------
  const ATALHOS = [['C', 'copiar'], ['V', 'colar'], ['X', 'recortar'], ['Z', 'desfazer'], ['S', 'salvar'], ['P', 'imprimir'], ['A', 'selecionar tudo'], ['F', 'procurar']];
  const EXTENSOES = [['.jpg', 'foto'], ['.png', 'foto'], ['.docx', 'texto'], ['.xlsx', 'planilha'], ['.pdf', 'pdf'], ['.mp3', 'música']];
  const NOMES_ARQ = ['aniversario', 'curriculo', 'viagem', 'contas', 'receita', 'trabalho', 'familia', 'recibo', 'aula', 'cartaz', 'festa', 'lista'];
  const GOLPES = [
    'URGENTE! Sua conta será bloqueada hoje. Clique em bit.ly/banc0-seguro e digite sua senha para evitar.',
    'Parabéns! Você ganhou um celular novo. Pague só a taxa de R$ 29,90 por Pix para receber o prêmio.',
    'Oi, mãe, troquei de número e o celular quebrou. Faz um Pix urgente para esta conta? Depois eu explico.',
    'Seu CPF tem valores esquecidos! Informe seu código do banco e a senha para sacar agora.',
    'Aqui é da central do banco. Para cancelar a compra de R$ 3.000, me passe o código que chegou por SMS.',
  ];
  const VERDADEIRAS = [
    'Oi! A reunião de pais é amanhã, às 19h, na escola. Leve o caderno de recados.',
    'Sua consulta no posto de saúde está confirmada para quinta, às 8h. Leve o cartão do SUS.',
    'A aula de informática de hoje será na sala 2. Traga o seu pen drive.',
    'Lembrete da biblioteca: o livro que você pegou vence na sexta. Você pode renovar no balcão.',
    'O boleto da escola vence dia 10. Você pode pagar no aplicativo do seu banco, sem pressa e sem taxa extra.',
  ];
  const PALAVRAS = ['TECLADO', 'INTERNET', 'ARQUIVO', 'MOUSE', 'SENHA', 'JANELA', 'PASTA', 'IMPRESSORA', 'PLANILHA', 'SEGURANCA'];
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const cifra = (palavra, n) => palavra.split('').map((c) => ABC[(ABC.indexOf(c) + n) % 26]).join('');

  function montar(semente) {
    const g = gerador(semente);
    // 1) Atalhos: três letras de atalhos (Ctrl + letra) que formam a senha
    const tres = g.embaralha(ATALHOS).slice(0, 3);
    const c1 = {
      id: 'atalhos', icone: '⌨️', titulo: 'Cadeado 1: o bilhete dos atalhos', tipo: 'texto', tamanho: 3,
      enunciado: 'Um bilhete grudado no teclado diz: "A senha são as 3 letras que, apertadas junto com a tecla Ctrl, fazem isto, nesta ordem:"',
      itens: tres.map((a, i) => `${i + 1}º: ${a[1]}`),
      dica: 'Pense nos atalhos do dia a dia: Ctrl + C copia, Ctrl + V cola... Descubra a letra de cada ação, na ordem do bilhete.',
      resposta: tres.map((a) => a[0]).join(''),
    };
    // 2) Arquivos: contar quantos arquivos de um tipo existem na pasta
    const tipo = g.um(['foto', 'texto', 'planilha']);
    const arquivos = [];
    const usados = new Set();
    for (let i = 0; i < 9; i++) {
      let nome; do { nome = g.um(NOMES_ARQ); } while (usados.has(nome + i) );
      usados.add(nome + i);
      arquivos.push(nome + g.um(EXTENSOES)[0]);
    }
    const tipoDe = (f) => EXTENSOES.find((e) => f.endsWith(e[0]))[1];
    if (!arquivos.some((f) => tipoDe(f) === tipo)) arquivos[0] = 'extra' + (tipo === 'foto' ? '.jpg' : tipo === 'texto' ? '.docx' : '.xlsx');
    const contagem = arquivos.filter((f) => tipoDe(f) === tipo).length;
    const dicaTipo = { foto: 'Fotos terminam em .jpg ou .png.', texto: 'Textos do Editor terminam em .docx.', planilha: 'Planilhas terminam em .xlsx.' }[tipo];
    const c2 = {
      id: 'arquivos', icone: '🗂️', titulo: 'Cadeado 2: a pasta secreta', tipo: 'numero',
      enunciado: `Na pasta do professor há os arquivos abaixo. A senha é a quantidade de arquivos que são ${tipo === 'foto' ? 'FOTOS' : tipo === 'texto' ? 'DOCUMENTOS DE TEXTO' : 'PLANILHAS'}.`,
      itens: arquivos,
      dica: dicaTipo + ' Conte só os que terminam assim.',
      resposta: String(contagem),
    };
    // 3) Golpe: qual das 3 mensagens é o golpe?
    const golpe = g.um(GOLPES);
    const boas = g.embaralha(VERDADEIRAS).slice(0, 2);
    const msgs = g.embaralha([{ t: golpe, golpe: true }, { t: boas[0] }, { t: boas[1] }]);
    const letra = 'ABC'[msgs.findIndex((m) => m.golpe)];
    const c3 = {
      id: 'golpe', icone: '🎣', titulo: 'Cadeado 3: a mensagem falsa', tipo: 'opcao', opcoes: ['A', 'B', 'C'],
      enunciado: 'Chegaram 3 mensagens no computador do professor. Só uma é golpe. A senha é a letra dela.',
      itens: msgs.map((m, i) => `${'ABC'[i]}: "${m.t}"`),
      dica: 'Golpe tem pressa, promete prêmio, pede senha, código ou Pix urgente. Mensagem de verdade não faz isso.',
      resposta: letra,
    };
    // 4) Planilha: a soma de uma lista de compras
    const prod = g.embaralha([['Caderno', 6, 12], ['Caneta', 1, 4], ['Mochila', 35, 70], ['Régua', 2, 6], ['Lápis', 1, 3], ['Tesoura', 5, 12]]).slice(0, 3);
    const linhas = prod.map(([n, a, b]) => ({ nome: n, qtd: g.inteiro(2, 6), preco: g.inteiro(a, b) }));
    const total = linhas.reduce((s, x) => s + x.qtd * x.preco, 0);
    const c4 = {
      id: 'planilha', icone: '🧮', titulo: 'Cadeado 4: o cofre da planilha', tipo: 'numero',
      enunciado: 'O cofre abre com o TOTAL da compra da escola. Multiplique a quantidade pelo preço de cada linha e some tudo (só os números, sem R$).',
      tabela: linhas.map((x) => [x.nome, `${x.qtd} un.`, `R$ ${x.preco}`]),
      dica: 'Na planilha seria =B2*C2 em cada linha e depois a SOMA. Faça cada conta e some os resultados.',
      resposta: String(total),
    };
    // 5) Cifra: a palavra escondida (cada letra andou N casas)
    const palavra = g.um(PALAVRAS), n = g.inteiro(1, 4);
    const c5 = {
      id: 'cifra', icone: '🔐', titulo: 'Cadeado 5: a porta cifrada', tipo: 'texto', tamanho: palavra.length,
      enunciado: `A porta tem uma palavra escondida. Cada letra foi trocada pela letra ${n} casa${n > 1 ? 's' : ''} à FRENTE no alfabeto. Volte ${n} casa${n > 1 ? 's' : ''} em cada letra e digite a palavra.`,
      itens: [cifra(palavra, n)],
      alfabeto: ABC,
      dica: `Exemplo: com ${n} casa${n > 1 ? 's' : ''}, a letra ${ABC[n]} volta a ser ${ABC[0]}. Ande para trás no alfabeto, letra por letra.`,
      resposta: palavra,
    };
    return [c1, c2, c3, c4, c5];
  }

  const publico = (c) => ({ id: c.id, icone: c.icone, titulo: c.titulo, tipo: c.tipo, tamanho: c.tamanho || 0, opcoes: c.opcoes || null, enunciado: c.enunciado, itens: c.itens || null, tabela: c.tabela || null, alfabeto: c.alfabeto || null });
  function faixaDe(sobrouMs) {
    const f = sobrouMs / DURACAO;
    return FAIXAS.find((x) => f >= x.de) || null;
  }

  return function criarEscape(relogio = () => Date.now(), opcoes = {}) {
    const sessoes = new Map(); // id do aluno -> sessão em andamento (ou a última, já terminada)
    let contador = 0;
    const duracao = opcoes.duracao != null ? opcoes.duracao : DURACAO;

    const restante = (s, t) => Math.max(0, s.inicio + duracao + s.perdido - t) ; // perdido: tempo tirado por erros e dicas
    function encerrar(s, t, motivo) {
      if (s.fim) return;
      s.fim = t; s.motivo = motivo;
      const sobrou = motivo === 'escapou' ? Math.max(0, s.inicio + duracao + s.perdido - t) : 0;
      let centavos = 0, faixa = null;
      if (motivo === 'escapou') { const f = faixaDe(sobrou * (DURACAO / duracao)); if (f) { centavos = f.valor; faixa = f.nome; } }
      else if (s.abertos.length >= MIN_PARTICIPACAO) { centavos = PARTICIPACAO; faixa = 'Participou'; }
      s.resultado = { motivo, sobrou, gasto: Math.max(0, t - s.inicio), cadeados: s.abertos.length, faixa, centavos, pago: 0 };
      try {
        if (centavos > 0 && opcoes.pagou) {
          const r = opcoes.pagou(s.usuario, centavos, `Escape Room: ${motivo === 'escapou' ? `fugiu com ${Math.ceil(sobrou / 1000)} s sobrando` : `abriu ${s.abertos.length} cadeado${s.abertos.length > 1 ? 's' : ''}`} (${faixa})`, `escape:${s.id}`, LIMITE_DIA);
          s.resultado.pago = r && r.centavos ? r.centavos : 0;
        }
      } catch (erro) { /* quem paga não derruba o jogo */ }
    }
    // o tempo acabou? fecha a sessão (também chamado ao consultar)
    function confere(s, t) { if (!s.fim && t >= s.inicio + duracao + s.perdido) encerrar(s, s.inicio + duracao + s.perdido, 'tempo'); }

    function visao(s, t) {
      confere(s, t);
      const out = {
        agora: t, sessao: s.id, duracao, penalidade: PENALIDADE, custoDica: CUSTO_DICA, etapa: s.abertos.length, total: s.cadeados.length,
        resta: s.fim ? 0 : restante(s, t), perdido: s.perdido, erros: s.erros, dicas: s.dicas,
        fim: !!s.fim,
        // a sala: todos os cadeados (sem resposta), em qualquer ordem; cada um mostra se já abriu e a dica, se foi pedida
        cadeados: s.cadeados.map((x) => ({ ...publico(x), aberto: s.abertos.includes(x.id), dica: s.dicas_.includes(x.id) ? x.dica : null })),
        regras: { faixas: FAIXAS.map((f) => ({ de: f.de, valor: f.valor, nome: f.nome })), participacao: PARTICIPACAO, minParticipacao: MIN_PARTICIPACAO, limiteDia: LIMITE_DIA },
      };
      if (s.fim) out.resultado = s.resultado;
      return out;
    }

    return {
      DURACAO, PENALIDADE, CUSTO_DICA, LIMITE_DIA, FAIXAS, PARTICIPACAO, montar, faixaDe, cifra,
      // começa uma fuga nova (ou continua a que está valendo)
      iniciar(usuario, semente) {
        const t = relogio();
        const antiga = sessoes.get(usuario.id);
        if (antiga) { confere(antiga, t); if (!antiga.fim) return visao(antiga, t); }
        contador += 1;
        const sem = semente != null ? semente : ((t ^ (contador * 2654435761)) >>> 0);
        const s = { id: `${usuario.id}-${t}-${contador}`, usuario: { id: usuario.id, nome: usuario.nome, avatar: usuario.avatar, turma: usuario.turma }, inicio: t, cadeados: montar(sem), abertos: [], dicas_: [], etapa: 0, perdido: 0, erros: 0, dicas: 0, fim: 0 };
        sessoes.set(usuario.id, s);
        return visao(s, t);
      },
      estado(usuario) {
        const s = sessoes.get(usuario.id);
        if (!s) return { agora: relogio(), sessao: null, duracao, penalidade: PENALIDADE, custoDica: CUSTO_DICA, regras: { faixas: FAIXAS.map((f) => ({ de: f.de, valor: f.valor, nome: f.nome })), participacao: PARTICIPACAO, minParticipacao: MIN_PARTICIPACAO, limiteDia: LIMITE_DIA } };
        return visao(s, relogio());
      },
      tentar(usuario, dados = {}) {
        const s = sessoes.get(usuario.id), t = relogio();
        if (!s) throw new Error('Você ainda não entrou na sala.');
        confere(s, t);
        if (s.fim) return { ok: false, fim: true, estado: visao(s, t) };
        const c = s.cadeados.find((x) => x.id === dados.id);
        if (!c || s.abertos.includes(c.id)) return { ok: false, estado: visao(s, t) };
        if (limpa(dados.resposta) === limpa(c.resposta)) {
          s.abertos.push(c.id); s.etapa = s.abertos.length;
          if (s.abertos.length >= s.cadeados.length) encerrar(s, t, 'escapou');
          return { ok: true, certo: true, id: c.id, estado: visao(s, t) };
        }
        s.erros += 1; s.perdido -= PENALIDADE;
        confere(s, t);
        return { ok: true, certo: false, id: c.id, estado: visao(s, t) };
      },
      dica(usuario, dados = {}) {
        const s = sessoes.get(usuario.id), t = relogio();
        if (!s) throw new Error('Você ainda não entrou na sala.');
        confere(s, t);
        const c = s.cadeados.find((x) => x.id === dados.id);
        if (!s.fim && c && !s.abertos.includes(c.id) && !s.dicas_.includes(c.id)) { s.dicas_.push(c.id); s.dicas += 1; s.perdido -= CUSTO_DICA; confere(s, t); }
        return visao(s, t);
      },
      desistir(usuario) {
        const s = sessoes.get(usuario.id), t = relogio();
        if (!s) return null;
        confere(s, t);
        if (!s.fim) encerrar(s, t, 'desistiu');
        return visao(s, t);
      },
      sair(usuario) { sessoes.delete(usuario.id); },
      gabarito(usuario) { const s = sessoes.get(usuario.id); return s ? s.cadeados.map((c) => c.resposta) : []; }, // só os testes e a demonstração usam
      reais,
    };
  };
});
