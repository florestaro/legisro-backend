// RH (Recursos Humanos) da Praça Escola: a seleção da turma para uma vaga. As regras ficam aqui, num lugar só: o
// computador do instrutor usa no servidor da sala (src/canais.js) e o modo de teste no navegador usa em app/js/api.js.
//
// Como funciona (merito e esforço, como no mercado de trabalho):
//  1. O instrutor abre a seleção (vaga e turma). Os alunos entram na sala e ficam "aguardando a entrada de todos".
//  2. Quando todos entram (ou o instrutor inicia), começa a contagem e as 5 provas, uma depois da outra, no mesmo
//     relógio para todo mundo: Ditado do cartório (o Professor Escola narra e o aluno digita enquanto ouve), Digitação,
//     Conferência de registros, Contas do balcão e Atendimento ao público. Cada prova vale de 0 a 100.
//  3. A seleção tem VAGAS (3, se o instrutor não mudar): os melhores do ranking são contratados e só eles recebem o
//     pagamento por produtividade (R$ 0,50 por ponto da média), creditado no Banco dos Jogos; o 1º lugar (mínimo 50
//     pontos) ganha ainda R$ 20 de destaque. Quem fez prova mas não ficou nas vagas não é contratado (nada é pago). A
//     aula termina ali; os contratados passam a ser chamados para o expediente (expediente-regras.js). Quem corrige é o
//     servidor (o gabarito não vai para o computador do aluno).
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else { raiz.CE = raiz.CE || {}; raiz.CE.rhRegras = fabrica(); }
})(typeof self !== 'undefined' ? self : this, function () {
  // O ditado começa com o preparo: o Professor Escola pede que todos se preparem e conta de 10 até 1; só depois narra.
  const PREPARO = 16000;
  const VAGAS_PADRAO = 3, VAGAS_MAX = 10, CONTAGEM_PADRAO = 20000, INTERVALO = 10000, TOLERANCIA = 3000, NOTA_MINIMA = 50, MAX_PARTICIPANTES = 60, PAGO_POR_PONTO = 50, BONUS_DESTAQUE = 2000;
  const texto = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const clamp = (n, a = 0, b = 100) => Math.max(a, Math.min(b, n));

  // ---------- sorteio com semente (todos os alunos da seleção recebem as mesmas questões) ----------
  function sorteio(semente) {
    let a = (Number(semente) || 1) >>> 0;
    const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.int = (n) => Math.floor(r() * n);
    r.escolhe = (l) => l[r.int(l.length)];
    r.embaralha = (l) => { const c = [...l]; for (let i = c.length - 1; i > 0; i--) { const j = r.int(i + 1); [c[i], c[j]] = [c[j], c[i]]; } return c; };
    return r;
  }
  const reais = (c) => `R$ ${(c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // ---------- os textos das provas ----------
  const DITADOS = [
    'Hoje cedo chegou ao cartório a dona Maria das Dores para pedir a segunda via da certidão de nascimento do filho. O escrevente conferiu o nome, a data e o número do livro, e carimbou o documento com muito cuidado.',
    'No balcão do cartório, o senhor Raimundo pediu o reconhecimento de firma de um contrato de venda de um terreno em Porto Velho. A atendente explicou que é preciso levar um documento com foto e assinar na frente dela.',
    'A atendente organizou os livros de registro por ordem de data e anotou cada protocolo no sistema. Quem trabalha em cartório precisa de atenção, paciência e letra clara, porque um erro pequeno pode atrapalhar a vida de uma família.',
  ];
  const COPIAS = [
    'O cartório de registro civil é o lugar onde se guardam os documentos mais importantes da vida de uma pessoa: o nascimento, o casamento e o falecimento. Quem trabalha ali precisa digitar com rapidez, mas sem errar nenhuma letra, nenhum número e nenhum acento.',
    'Para tirar a certidão de casamento, os noivos levam a identidade, o CPF e a certidão de nascimento. O escrevente confere cada dado, digita o termo no livro e entrega o documento com o selo e a assinatura do oficial responsável pelo cartório.',
  ];
  const REGISTROS = [
    ['Nome: Maria das Dores Silva', 'CPF: 123.456.789-00', 'Nascimento: 14/03/1985', 'Livro: A-045, folha 112', 'Mãe: Francisca Silva Souza', 'Pai: José Antônio Silva', 'Cidade: Porto Velho - RO', 'Protocolo: 2026/004871'],
    ['Nome: Raimundo Nonato Lima', 'CPF: 987.654.321-11', 'Nascimento: 02/09/1978', 'Livro: B-120, folha 033', 'Mãe: Antônia Lima Pereira', 'Pai: Manoel Nonato Lima', 'Cidade: Ji-Paraná - RO', 'Protocolo: 2026/005112'],
  ];
  // [cena, [opção boa (100), opção média (50), opção ruim (0)]]
  const ATENDIMENTOS = [
    ['Uma senhora de idade chega ao balcão e não sabe qual documento precisa levar para a certidão.', ['Cumprimentar com educação, explicar com calma a lista de documentos e entregar por escrito.', 'Dizer "está no cartaz" e chamar o próximo da fila.', 'Pedir para ela voltar quando souber o que precisa.']],
    ['Um cliente fica nervoso porque a fila está grande e reclama em voz alta.', ['Agradecer a paciência, pedir desculpas pela espera e continuar atendendo com atenção.', 'Fingir que não ouviu e seguir o trabalho.', 'Responder no mesmo tom e discutir com o cliente.']],
    ['Você percebe que digitou o nome de um cliente com uma letra errada no documento.', ['Avisar o responsável na hora, corrigir pelo procedimento certo e conferir de novo.', 'Deixar assim e torcer para ninguém notar.', 'Apagar escondido, sem registrar a correção.']],
    ['Um colega pede a sua senha do sistema para "adiantar o serviço".', ['Não compartilhar a senha e explicar que ela é pessoal e protege todo mundo.', 'Emprestar só dessa vez, porque ele prometeu devolver.', 'Passar a senha por mensagem e pedir segredo.']],
    ['Falta uma hora para fechar e chega uma pessoa com urgência, mas faltam documentos.', ['Explicar quais documentos faltam, anotar tudo e orientar a voltar logo cedo no dia seguinte.', 'Mandar embora sem dizer o que falta.', 'Aceitar o pedido incompleto para se livrar do problema.']],
    ['Você não sabe a resposta para a pergunta de um cliente.', ['Dizer que vai confirmar, perguntar a quem sabe e voltar com a resposta certa.', 'Inventar uma resposta que parece boa.', 'Dizer "isso não é comigo" e virar de costas.']],
    ['O cliente deixa a carteira com dinheiro cair no chão e sai sem perceber.', ['Pegar, chamar o cliente na hora e devolver na frente de todos.', 'Guardar na gaveta e esperar alguém vir procurar.', 'Ficar com o dinheiro, ninguém viu.']],
    ['Um cliente pergunta quanto custa um serviço e você acabou de atender o mesmo pedido, mas o preço mudou.', ['Conferir a tabela atual e informar o valor correto, mostrando o cartaz.', 'Dizer o valor de memória, sem conferir.', 'Dizer qualquer valor para terminar logo.']],
  ];

  // ---------- as 5 provas ----------
  const PROVAS = [
    { id: 'ditado', nome: 'Ditado do cartório', icone: '🎧', duracao: 120, descricao: 'Preparem-se: o Professor Escola conta de 10 até 1 e então vai narrar um texto. Digite o que você ouve, enquanto ele fala, com atenção às letras e aos acentos.' },
    { id: 'digitacao', nome: 'Digitação de documento', icone: '⌨️', duracao: 60, descricao: 'Copie o texto que aparece na tela o mais rápido que puder, sem errar. Velocidade e precisão valem pontos.' },
    { id: 'conferencia', nome: 'Conferência de registros', icone: '🔎', duracao: 90, descricao: 'Compare o registro original com a cópia e marque as linhas da cópia que têm algum erro.' },
    { id: 'contas', nome: 'Contas do balcão', icone: '🧮', duracao: 120, descricao: 'Resolva as contas do dia a dia do cartório: troco, taxas, desconto e parcelas. Cada acerto vale 20 pontos.' },
    { id: 'atendimento', nome: 'Atendimento ao público', icone: '🤝', duracao: 90, descricao: 'Escolha a melhor atitude em cada situação do balcão. Cada resposta vale até 20 pontos.' },
  ];

  // Cria o conteúdo (com gabarito) da seleção, a partir da semente.
  function montar(semente) {
    const r = sorteio(semente);
    const ditado = r.escolhe(DITADOS), copia = r.escolhe(COPIAS);
    // conferência: a cópia tem 4 linhas diferentes
    const orig = r.escolhe(REGISTROS), cop = [...orig], erradas = r.embaralha([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 4).sort((a, b) => a - b);
    for (const i of erradas) {
      const l = orig[i], d = l.search(/\d/);
      if (d >= 0 && r() < 0.6) { const dig = Number(l[d]); cop[i] = l.slice(0, d) + String((dig + 1 + r.int(8)) % 10) + l.slice(d + 1); }
      else { const letras = [...l.matchAll(/[a-zà-ú]/g)].map((m) => m.index).filter((k) => k > 6); const k = letras[r.int(letras.length)]; cop[i] = l.slice(0, k) + (l[k] === 'a' ? 'o' : 'a') + l.slice(k + 1); }
      if (cop[i] === l) cop[i] = l.slice(0, -1) + (l.slice(-1) === '0' ? '1' : '0');
    }
    // contas: 5 questões em centavos
    const q = [];
    { const preco = 1000 + r.int(30) * 50 + 50; const paga = [5000, 10000, 20000].find((n) => n > preco); q.push([`Uma certidão custa ${reais(preco)}. O cliente paga com uma nota de ${reais(paga)}. Quanto é o troco?`, paga - preco]); }
    { const a = 2500 + r.int(20) * 50, b = 1200 + r.int(20) * 50, c = 400 + r.int(10) * 50; q.push([`Registro ${reais(a)} + selo ${reais(b)} + cópia ${reais(c)}. Qual é o total?`, a + b + c]); }
    { const p = (20 + r.int(10) * 5) * 100; q.push([`A taxa é ${reais(p)}, e idosos têm 10% de desconto. Quanto o idoso paga?`, p - p / 10]); }
    { const t = (40 + r.int(15) * 4) * 100; q.push([`Um serviço de ${reais(t)} foi dividido em 4 parcelas iguais. Qual é o valor de cada parcela?`, t / 4]); }
    { const k = 6 + r.int(5), h = 4 + r.int(4); q.push([`O cartório atende ${k} pessoas por hora. Quantas pessoas atende em ${h} horas?`, k * h, true]); }
    const contas = q.map(([enunciado, certo, simples]) => {
      const fmt = simples ? (v) => String(v) : reais;
      const passo = simples ? 2 : 50 + r.int(3) * 50;
      const outros = [...new Set([certo + passo, certo - passo, certo + 2 * passo, certo - 3 * passo].filter((v) => v > 0 && v !== certo))].slice(0, 3);
      const todas = r.embaralha([certo, ...outros]);
      return { enunciado, opcoes: todas.map(fmt), certa: todas.indexOf(certo) };
    });
    // atendimento: 5 cenas, opções embaralhadas
    const atendimento = r.embaralha(ATENDIMENTOS).slice(0, 5).map(([cena, ops]) => {
      const pontos = [100, 50, 0], ordem = r.embaralha([0, 1, 2]);
      return { cena, opcoes: ordem.map((i) => ops[i]), pontos: ordem.map((i) => pontos[i]) };
    });
    return { ditado, copia, registro: { a: orig, b: cop, erradas }, contas, atendimento };
  }

  // distância de edição (Levenshtein) para o ditado
  function distancia(a, b) {
    const m = a.length, n = b.length;
    let ant = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const atual = [i];
      for (let j = 1; j <= n; j++) atual[j] = Math.min(ant[j] + 1, atual[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      ant = atual;
    }
    return ant[n];
  }
  const normaliza = (s) => String(s || '').replace(/\s+/g, ' ').trim();

  // Nota (0 a 100) de cada prova, a partir do que o aluno mandou.
  function corrigir(idx, c, resp, duracao) {
    if (resp == null) return 0;
    if (idx === 0) {
      const alvo = normaliza(c.ditado).toLowerCase(), dig = normaliza(String(resp.texto || '').slice(0, c.ditado.length * 2)).toLowerCase();
      return Math.round(clamp((1 - distancia(alvo, dig) / alvo.length) * 100));
    }
    if (idx === 1) {
      const alvo = c.copia, dig = String(resp.texto || '').slice(0, alvo.length);
      let certos = 0; for (let i = 0; i < dig.length; i++) if (dig[i] === alvo[i]) certos++;
      const ppm = (certos / 5) / (duracao / 60), precisao = dig.length ? certos / dig.length : 0;
      return Math.round(clamp(Math.min(100, (ppm / 30) * 100) * precisao));
    }
    if (idx === 2) {
      const marcadas = new Set((Array.isArray(resp.linhas) ? resp.linhas : []).map(Number).filter((n) => n >= 0 && n < 8));
      const certas = c.registro.erradas;
      let acertos = 0, erros = 0; for (const m of marcadas) (certas.includes(m) ? acertos++ : erros++);
      return Math.round(clamp(((acertos - erros * 0.5) / certas.length) * 100));
    }
    if (idx === 3) {
      const r = Array.isArray(resp.respostas) ? resp.respostas : [];
      return c.contas.reduce((n, q, i) => n + (Number(r[i]) === q.certa ? 20 : 0), 0);
    }
    if (idx === 4) {
      const r = Array.isArray(resp.respostas) ? resp.respostas : [];
      return Math.round(c.atendimento.reduce((n, q, i) => n + (q.pontos[Number(r[i])] || 0) / 5, 0));
    }
    return 0;
  }

  return function criarRH(relogio = () => Date.now(), opcoes = {}) {
    const CONTAGEM = opcoes.contagem != null ? opcoes.contagem : CONTAGEM_PADRAO; // a abertura (texto do Professor Escola) antes do tutorial
    const escala = Number(opcoes.escala) > 0 ? Number(opcoes.escala) : 1; // só para os testes: encurta as provas
    let atual = null, ultimoId = 0;
    const TREINO = opcoes.treino == null ? 60000 : Math.max(0, Number(opcoes.treino) || 0); // o tutorial de 1 minuto antes das provas
    const dur = (i) => Math.max(1, Math.round(PROVAS[i].duracao * escala) + (i === 0 ? PREPARO / 1000 : 0)); // o ditado ganha os segundos do preparo
    const naTurma = (s, u) => !s.turma || (u && u.turma === s.turma);

    // A linha do tempo: [{ i, ini, fim }] a partir do início.
    const linha = (s) => {
      let t = s.inicio + TREINO; const l = [];
      PROVAS.forEach((p, i) => { l.push({ i, ini: t, fim: t + dur(i) * 1000 }); t += dur(i) * 1000 + Math.round(INTERVALO * escala); });
      return l;
    };
    function fase(s, t = relogio()) {
      if (s.encerrada) return { fase: 'fim' };
      if (!s.inicio) return { fase: 'espera' };
      if (t < s.inicio) return { fase: 'contagem', resta: s.inicio - t };
      if (t < s.inicio + TREINO) return { fase: 'treino', resta: s.inicio + TREINO - t, ini: s.inicio, fim: s.inicio + TREINO };
      const l = linha(s);
      for (const x of l) {
        if (t < x.fim) return { fase: 'prova', indice: x.i, resta: x.fim - t, ini: x.ini, fim: x.fim };
        const prox = l[x.i + 1];
        if (prox && t < prox.ini) return { fase: 'intervalo', indice: x.i, proximo: prox.i, resta: prox.ini - t };
      }
      // a última prova acabou: espera as respostas que ainda estão a caminho pela rede e então apura
      return t < l[l.length - 1].fim + TOLERANCIA ? { fase: 'apurando' } : { fase: 'fim' };
    }
    const lista = (s) => [...s.participantes.values()];
    function notas(p, s) {
      return PROVAS.map((_, i) => corrigir(i, s.conteudo, p.respostas[i], dur(i)));
    }
    // fecha a seleção (uma vez): calcula o ranking e chama quem paga a contratação
    function fechar(s) {
      if (s.resultado) return s.resultado;
      const rank = lista(s).map((p) => {
        const n = notas(p, s);
        return { id: p.id, nome: p.nome, avatar: p.avatar, notas: n, media: Math.round(n.reduce((a, b) => a + b, 0) / PROVAS.length), entrouEm: p.entrouEm };
      }).sort((a, b) => (b.media - a.media) || (b.notas[0] - a.notas[0]) || (b.notas[1] - a.notas[1]) || (a.entrouEm - b.entrouEm) || a.nome.localeCompare(b.nome));
      // os VAGAS melhores (que fizeram pelo menos 1 ponto) são contratados e pagos por produtividade: R$ 0,50 por ponto
      // da média (100 pontos = R$ 50,00); o 1º (média de pelo menos 50) ainda ganha o bônus de "funcionário destaque".
      // Os demais não são contratados e não recebem.
      rank.forEach((x, i) => {
        x.lugar = i + 1; x.contratado = i < s.vagas && x.media > 0;
        x.pagamento = x.contratado ? x.media * PAGO_POR_PONTO : 0;
        x.destaque = x.contratado && i === 0 && x.media >= NOTA_MINIMA; x.bonus = x.destaque ? BONUS_DESTAQUE : 0;
      });
      const venc = rank.find((x) => x.destaque) || null;
      const contratados = rank.filter((x) => x.contratado).map((x) => ({ id: x.id, nome: x.nome, avatar: x.avatar, media: x.media, lugar: x.lugar }));
      s.resultado = { ranking: rank, contratados, vagas: s.vagas, destaque: venc ? { id: venc.id, nome: venc.nome, avatar: venc.avatar, media: venc.media } : null, notaMinima: NOTA_MINIMA, vaga: s.vaga, porPonto: PAGO_POR_PONTO, bonus: BONUS_DESTAQUE };
      try { if (opcoes.pagou) opcoes.pagou(rank, s); } catch (erro) { /* quem paga não derruba a seleção */ }
      return s.resultado;
    }

    function publica(usuario) {
      if (!atual) return null;
      const s = atual, t = relogio();
      const eu = usuario && s.participantes.get(usuario.id);
      // todos entraram? começa sozinho
      const esperados = opcoes.esperados ? Math.max(0, Number(opcoes.esperados(s.turma)) || 0) : 0;
      if (!s.inicio && !s.encerrada && s.participantes.size >= 1 && esperados > 0 && s.participantes.size >= esperados) s.inicio = t + CONTAGEM;
      const f = fase(s, t);
      const out = {
        id: s.id, vaga: s.vaga, vagas: s.vagas, turma: s.turma, por: s.por, agora: t, ...f, esperados, nota: NOTA_MINIMA,
        provas: PROVAS.map((p, i) => ({ id: p.id, nome: p.nome, icone: p.icone, duracao: dur(i), descricao: p.descricao })),
        participantes: lista(s).map((p) => ({ id: p.id, nome: p.nome, avatar: p.avatar, respondeu: PROVAS.map((_, i) => p.respostas[i] != null) })),
        entrou: !!eu, inicio: s.inicio, demo: s.demo, treino: TREINO, narraEm: s.inicio ? s.inicio + TREINO + PREPARO : null,
      };
      if (f.fase === 'prova') {
        const c = s.conteudo, i = f.indice;
        out.conteudo = i === 0 ? { ditado: c.ditado } : i === 1 ? { copia: c.copia }
          : i === 2 ? { a: c.registro.a, b: c.registro.b }
            : i === 3 ? { questoes: c.contas.map((q) => ({ enunciado: q.enunciado, opcoes: q.opcoes })) }
              : { questoes: c.atendimento.map((q) => ({ cena: q.cena, opcoes: q.opcoes })) };
      }
      if (f.fase === 'fim') {
        out.resultado = fechar(s);
        if (eu) out.meu = out.resultado.ranking.find((x) => x.id === eu.id) || null;
      }
      return out;
    }

    return {
      PROVAS, NOTA_MINIMA, VAGAS_PADRAO, PREPARO, PAGO_POR_PONTO, BONUS_DESTAQUE, montar, corrigir, distancia,
      // só para a demonstração no navegador: os colegas de teste precisam do gabarito para responder
      gabarito: () => (atual ? atual.conteudo : null),
      criar({ vaga, turma, por, semente, demo, vagas } = {}) {
        if (atual && !atual.encerrada && fase(atual).fase !== 'fim') throw new Error('Já tem uma seleção em andamento. Encerre antes de abrir outra.');
        ultimoId = Math.max(relogio(), ultimoId + 1);
        atual = {
          id: ultimoId, vaga: texto(vaga, 60) || 'Escrevente do Cartório', turma: texto(turma, 40), por: texto(por, 80),
          vagas: Math.max(1, Math.min(VAGAS_MAX, Math.floor(Number(vagas)) || VAGAS_PADRAO)),
          inicio: null, encerrada: false, demo: !!demo, participantes: new Map(), conteudo: montar(semente || ultimoId), resultado: null,
        };
        return publica();
      },
      iniciar() {
        if (!atual || atual.encerrada) throw new Error('Não tem seleção aberta. Abra uma seleção primeiro.');
        if (!atual.participantes.size) throw new Error('Ninguém entrou na sala ainda.');
        if (!atual.inicio) atual.inicio = relogio() + CONTAGEM;
        return publica();
      },
      encerrar() { if (atual) { atual.encerrada = true; fechar(atual); } return publica(); },
      estado: (usuario) => publica(usuario),
      // o convite vai junto com a presença do aluno (só enquanto a sala está aberta e ele não saiu)
      convite(usuario) {
        if (!atual || atual.encerrada || !naTurma(atual, usuario)) return null;
        const f = fase(atual);
        if (f.fase === 'fim') return null;
        const eu = atual.participantes.get(usuario && usuario.id);
        return { id: atual.id, vaga: atual.vaga, vagas: atual.vagas, fase: f.fase, entrou: !!eu };
      },
      entrar(usuario) {
        if (!atual || atual.encerrada || fase(atual).fase === 'fim') throw new Error('Não tem seleção aberta agora.');
        if (!naTurma(atual, usuario)) throw new Error(`Esta seleção é da turma ${atual.turma}.`);
        if (!atual.participantes.has(usuario.id)) {
          if (atual.inicio) throw new Error('A seleção já começou: não dá mais para entrar.');
          if (atual.participantes.size >= MAX_PARTICIPANTES) throw new Error('A sala está cheia.');
          atual.participantes.set(usuario.id, { id: usuario.id, nome: texto(usuario.nome, 60), avatar: texto(usuario.avatar, 8), entrouEm: relogio(), respostas: {} });
        }
        return publica(usuario);
      },
      // O aluno manda a resposta da prova que está valendo (pode mandar de novo até o fim do tempo; vale a última).
      responder(usuario, dados = {}) {
        const s = atual, t = relogio(), p = s && s.participantes.get(usuario.id);
        if (!p) throw new Error('Você não está nesta seleção.');
        const i = Math.floor(Number(dados.prova));
        if (!(i >= 0 && i < PROVAS.length) || !s.inicio) throw new Error('Essa prova ainda não começou.');
        const x = linha(s)[i];
        if (t < x.ini) throw new Error('Essa prova ainda não começou.');
        if (t > x.fim + TOLERANCIA || s.encerrada) throw new Error('O tempo dessa prova acabou.');
        if (i <= 1) p.respostas[i] = { texto: String(dados.texto || '').slice(0, 1200) };
        else if (i === 2) p.respostas[i] = { linhas: (Array.isArray(dados.linhas) ? dados.linhas : []).slice(0, 8) };
        else p.respostas[i] = { respostas: (Array.isArray(dados.respostas) ? dados.respostas : []).slice(0, 5).map((n) => Math.floor(Number(n))) };
        return { ok: true };
      },
    };
  };
});
