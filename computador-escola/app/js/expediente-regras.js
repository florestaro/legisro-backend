// EXPEDIENTE: o horário de trabalho de quem foi contratado no RH da Praça Escola. As regras ficam aqui, num lugar só:
// o computador do instrutor usa no servidor da sala (src/canais.js) e o modo de teste no navegador usa em app/js/api.js.
//
// Como funciona:
//  1. No fim da seleção do RH, os contratados (os 3 melhores, se o instrutor não mudar as vagas) ficam guardados no
//     computador do instrutor, com a vaga e a ÁREA (cartório, caixa, recepção do posto ou escritório).
//  2. Numa aula seguinte (outro dia), enquanto o contratado faz os exercícios normais FORA da Praça Escola, depois de
//     alguns minutos de aula chega um COMUNICADO URGENTE: "Você foi chamado para prestar o seu horário de trabalho".
//     O instrutor também pode chamar na hora (um ou todos), pelo RH.
//  3. O expediente: 3 ordens de serviço da área para digitar (6 minutos). Nota de 0 a 100 pela fidelidade ao texto;
//     o salário do expediente (R$ 0,30 por ponto, até R$ 30) cai no Banco dos Jogos. Um expediente por dia.
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else { raiz.CE = raiz.CE || {}; raiz.CE.expedienteRegras = fabrica(); }
})(typeof self !== 'undefined' ? self : this, function () {
  const DURACAO = 6 * 60 * 1000, TOLERANCIA = 30 * 1000, ORDENS = 3, POR_PONTO = 30, ESPERA_PADRAO = 10;
  const texto = (v, n) => String(v == null ? '' : v).trim().slice(0, n);

  // ---------- as áreas e as ordens de serviço ----------
  const AREAS = {
    cartorio: {
      nome: 'Cartório', local: 'no Cartório', icone: '📜', cargo: 'Escrevente do Cartório', reconhece: /cart[oó]rio|escrevente|registro|tabeli/i,
      ordens: [
        ['Certidão de nascimento', 'Certifico que no livro A-045, folha 112, foi registrado o nascimento de Maria das Dores Silva, nascida em 14 de março de 1985, em Porto Velho, Rondônia, filha de Francisca Silva Souza e de José Antônio Silva.'],
        ['Reconhecimento de firma', 'Reconheço por semelhança a firma de Raimundo Nonato Lima, CPF 987.654.321-11, no contrato de compra e venda de um terreno no bairro Nova Porto Velho. O cliente apresentou documento com foto.'],
        ['Protocolo do dia', 'Protocolo 2026/005112: pedido de segunda via da certidão de casamento de Antônia Lima Pereira. Taxa paga no caixa. Prazo de entrega: cinco dias úteis. Atendente responsável conferiu os dados.'],
        ['Certidão de casamento', 'Certifico que, no dia 20 de junho de 2026, foi celebrado neste cartório o casamento de Pedro Henrique Costa e Juliana Ferreira Lopes, sob o regime de comunhão parcial de bens.'],
        ['Aviso ao público', 'Atenção: para pedir a segunda via de qualquer certidão, traga um documento com foto e o CPF. O atendimento vai de segunda a sexta, das 8 às 14 horas. Idosos e gestantes têm prioridade.'],
        ['Registro de óbito', 'Registro do falecimento de Sebastião Rodrigues Neto, ocorrido em Ji-Paraná, Rondônia, aos 82 anos de idade. Declarante: Marta Rodrigues, filha. Livro C-018, folha 077.'],
      ],
    },
    caixa: {
      nome: 'Caixa do mercado', local: 'no Caixa do Mercado', icone: '🛒', cargo: 'Operador de Caixa', reconhece: /caixa|mercad|loja|vend|comérc|comerc|feira/i,
      ordens: [
        ['Cupom da cliente', 'Arroz tipo 1, 5 kg: R$ 27,90. Feijão carioca, 1 kg: R$ 8,49. Óleo de soja: R$ 7,99. Café, 500 g: R$ 18,90. Total da compra: R$ 63,28. Pago em dinheiro: R$ 70,00. Troco: R$ 6,72.'],
        ['Fechamento do caixa', 'Fechamento do caixa 3, turno da manhã: dinheiro R$ 1.245,50; cartão de débito R$ 2.310,00; cartão de crédito R$ 1.876,40; Pix R$ 980,00. Total do turno: R$ 6.411,90. Sem diferença no caixa.'],
        ['Troca de mercadoria', 'A cliente Rosa Andrade trocou um pacote de leite em pó vencido por outro dentro da validade. Não houve diferença de valor. A troca foi autorizada pelo fiscal de caixa às 10h40.'],
        ['Cartaz de oferta', 'Oferta da semana: banana prata a R$ 4,99 o quilo, tomate a R$ 6,49 o quilo e farinha de mandioca a R$ 9,90 o quilo. Ofertas válidas até sábado ou enquanto durarem os estoques.'],
        ['Aviso de segurança', 'Lembrete aos operadores: confira sempre as notas de 100 e de 200 reais, nunca deixe a gaveta aberta e não passe a sua senha do sistema para ninguém. Na dúvida, chame o fiscal.'],
        ['Pedido de entrega', 'Entrega para o cliente Jorge Batista, rua das Mangueiras, 455, bairro Embratel. Itens: duas caixas de água mineral, um fardo de refrigerante e um saco de carvão. Pagamento na entrega com cartão.'],
      ],
    },
    recepcao: {
      nome: 'Recepção do Posto de Saúde', local: 'na Recepção do Posto de Saúde', icone: '🏥', cargo: 'Recepcionista do Posto de Saúde', reconhece: /recep|posto|sa[uú]de|cl[ií]nic|hospital|enferm|atend/i,
      ordens: [
        ['Ficha da paciente', 'Paciente: Francisca Moreira da Silva. Data de nascimento: 03/05/1958. Cartão do SUS: 700 0012 3456 7890. Telefone: (69) 99999-1234. Motivo: consulta de rotina e renovação da receita de pressão.'],
        ['Agendamento', 'Consulta com o clínico geral marcada para terça-feira, dia 12, às 8h30, para o senhor Antônio Carlos Pereira. Trazer o cartão do SUS, um documento com foto e os exames anteriores.'],
        ['Campanha de vacinação', 'A campanha de vacinação contra a gripe vai até o dia 30. Podem se vacinar idosos, gestantes, crianças de 6 meses a 5 anos e profissionais de saúde. Leve a caderneta de vacinação.'],
        ['Recado para a enfermagem', 'A dona Lúcia Albuquerque ligou às 9h15 pedindo o resultado do exame de sangue do neto, Davi Albuquerque. O resultado chega na quinta-feira. Ela pediu que alguém ligue para avisar.'],
        ['Aviso da recepção', 'Atenção, pacientes: as fichas do dia são distribuídas a partir das 7 horas. Pessoas com mais de 60 anos, gestantes e pessoas com deficiência têm atendimento preferencial.'],
        ['Encaminhamento', 'Encaminho o paciente José Ribamar Costa, 47 anos, ao cardiologista do Hospital de Base, em Porto Velho, para avaliação de dor no peito durante esforço. Levar o eletrocardiograma.'],
      ],
    },
    escritorio: {
      nome: 'Escritório', local: 'no Escritório', icone: '🗂️', cargo: 'Auxiliar Administrativo', reconhece: /.*/,
      ordens: [
        ['Ofício', 'Ofício número 045/2026. Prezado senhor diretor, solicitamos o empréstimo do salão da escola no sábado, dia 14, das 8 às 12 horas, para o curso de informática da comunidade. Atenciosamente, a coordenação.'],
        ['Ata da reunião', 'Aos dez dias do mês de março, reuniram-se os membros da associação do bairro para tratar da limpeza da praça. Ficou decidido que o mutirão será no domingo, às 7 horas, com café para todos.'],
        ['E-mail para o fornecedor', 'Bom dia, senhor Marcos. Confirmamos o pedido de 20 resmas de papel A4 e 10 caixas de canetas azuis. A entrega pode ser feita na sexta-feira pela manhã. O pagamento será por boleto em 30 dias.'],
        ['Planilha de controle', 'Controle de materiais de março: papel A4, 20 resmas; canetas azuis, 10 caixas; grampeador, 2 unidades; pastas de arquivo, 50 unidades. Responsável pelo almoxarifado: Cláudia Santos.'],
        ['Recibo', 'Recebi da Associação Comunitária a quantia de R$ 350,00 (trezentos e cinquenta reais), referente ao conserto do telhado do salão. Porto Velho, 5 de abril de 2026. Assinatura: Josué Martins.'],
        ['Comunicado interno', 'Comunicamos a todos os funcionários que o expediente da próxima segunda-feira começa às 9 horas, por causa da manutenção da rede elétrica. Pedimos que desliguem os computadores ao sair.'],
      ],
    },
  };
  const ORDEM_AREAS = ['cartorio', 'caixa', 'recepcao', 'escritorio'];
  const areaDaVaga = (vaga) => ORDEM_AREAS.find((a) => AREAS[a].reconhece.test(String(vaga || ''))) || 'escritorio';

  // distância de edição (Levenshtein), para a nota de cada ordem de serviço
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
  const limpa = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  function notaOrdem(alvo, digitado) {
    const a = limpa(alvo), d = limpa(String(digitado || '').slice(0, a.length * 2));
    if (!d) return 0;
    return Math.round(Math.max(0, Math.min(1, 1 - distancia(a, d) / a.length)) * 100);
  }
  // sorteio fixo por dia e por pessoa: as mesmas ordens se o aluno fechar e abrir de novo
  function escolher(lista, semente, n) {
    let h = 2166136261; for (const ch of String(semente)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const idx = lista.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx.slice(0, n);
  }
  const reais = (c) => `R$ ${(c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return function criarExpediente(opcoes = {}) {
    const relogio = opcoes.relogio || (() => Date.now());
    const duracao = Number(opcoes.duracao) > 0 ? Number(opcoes.duracao) : DURACAO; // os testes encurtam
    const ler = opcoes.ler || (() => null), salvarDisco = opcoes.salvar || (() => {});
    let doc = null;
    const D = () => {
      if (!doc) {
        const v = ler() || {};
        doc = { contratados: v.contratados || {}, turnos: v.turnos || {}, chamadas: Array.isArray(v.chamadas) ? v.chamadas : [], auto: v.auto !== false, esperaMin: Number.isFinite(v.esperaMin) ? v.esperaMin : ESPERA_PADRAO };
      }
      return doc;
    };
    const gravar = () => { try { salvarDisco(D()); } catch { /* o disco não derruba a aula */ } };
    const dia = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const vistos = new Map(); // id -> { dia, desde }: desde quando o aluno está na aula hoje (só na memória)

    function ordensDe(c, d) {
      const A = AREAS[c.area] || AREAS.escritorio;
      return escolher(A.ordens, `${d}:${c.id}`, ORDENS).map((i) => ({ titulo: A.ordens[i][0], texto: A.ordens[i][1] }));
    }
    // fecha o turno (uma vez): dá a nota e paga
    function fecharTurno(c, t, agora) {
      if (t.status === 'entregue') return t;
      const ordens = ordensDe(c, t.dia);
      t.notas = ordens.map((o, i) => notaOrdem(o.texto, t.textos[i]));
      t.nota = Math.round(t.notas.reduce((a, b) => a + b, 0) / ordens.length);
      t.pagamento = t.nota * POR_PONTO;
      t.status = 'entregue'; t.entregueEm = agora;
      try { if (t.pagamento > 0 && opcoes.pagar) opcoes.pagar(c, t.pagamento, `Expediente ${AREAS[c.area].local}: ${t.nota} pontos`, `expediente:${t.dia}:${c.id}`); } catch { /* pagar não derruba */ }
      gravar();
      return t;
    }
    function turnoDe(id, agora) {
      const c = D().contratados[id]; if (!c) return null;
      const t = D().turnos[`${dia(agora)}:${id}`];
      if (t && t.status === 'trabalhando' && agora > t.fim + TOLERANCIA) fecharTurno(c, t, agora);
      return t || null;
    }
    function publico(c, t, agora) {
      const A = AREAS[c.area];
      const base = { vaga: c.vaga, area: c.area, nomeArea: A.nome, local: A.local, icone: A.icone, porPonto: POR_PONTO };
      if (!t) return { ...base, status: 'livre' };
      const out = { ...base, status: t.status, inicio: t.inicio, fim: t.fim, agora, ordens: ordensDe(c, t.dia), textos: t.textos };
      if (t.status === 'entregue') Object.assign(out, { notas: t.notas, nota: t.nota, pagamento: t.pagamento, texto: `Nota ${t.nota}: ${reais(t.pagamento)} no Banco dos Jogos.` });
      return out;
    }
    const exigirContratado = (u) => { const c = D().contratados[u && u.id]; if (!c) throw new Error('Você não está contratado. Faça a seleção no RH da Praça Escola.'); return c; };

    return {
      AREAS, ORDEM_AREAS, DURACAO: duracao, POR_PONTO, areaDaVaga, notaOrdem,
      // No fim da seleção do RH: guarda os contratados (um emprego por pessoa: um novo contrato troca o anterior).
      contratar(lista, sel = {}) {
        const agora = relogio(), area = areaDaVaga(sel.vaga);
        (lista || []).forEach((x) => {
          if (!x || !x.id || /^demo-/.test(x.id)) return;
          D().contratados[x.id] = { id: x.id, nome: texto(x.nome, 60), avatar: texto(x.avatar, 8), turma: texto(x.turma, 40), vaga: texto(sel.vaga, 60) || AREAS[area].cargo, area, lugar: x.lugar || 0, media: x.media || 0, contratadoEm: agora, selecao: sel.id || 0 };
        });
        gravar();
        return Object.keys(D().contratados).length;
      },
      // A cada batida da presença do aluno: devolve o chamado urgente, se for a hora.
      chamado(usuario, atividade = {}) {
        if (!usuario || usuario.papel === 'instrutor') return null;
        const agora = relogio(), hoje = dia(agora);
        const v = vistos.get(usuario.id);
        if (!v || v.dia !== hoje) vistos.set(usuario.id, { dia: hoje, desde: agora });
        const c = D().contratados[usuario.id];
        if (!c) return null;
        const t = turnoDe(usuario.id, agora);
        if (t && t.status === 'entregue') return null;
        const A = AREAS[c.area];
        const base = { id: `${hoje}:${c.id}`, vaga: c.vaga, area: c.area, nomeArea: A.nome, local: A.local, icone: A.icone };
        if (t && t.status === 'trabalhando') return { ...base, trabalhando: true };
        const manual = D().chamadas.find((x) => x.dia === hoje && x.em > c.contratadoEm && (!x.ids || x.ids.includes(c.id)));
        if (manual) return { ...base, id: `${base.id}:${manual.em}`, motivo: 'instrutor' }; // chamada nova do instrutor fura o "daqui a pouco"
        const naPraca = /pra[cç]a/i.test(String(atividade.app || ''));
        const desde = vistos.get(usuario.id).desde;
        if (D().auto && dia(c.contratadoEm) < hoje && !naPraca && agora - desde >= D().esperaMin * 60000) return { ...base, motivo: 'automatico' };
        return null;
      },
      comecar(usuario) {
        const c = exigirContratado(usuario), agora = relogio(), hoje = dia(agora);
        let t = turnoDe(usuario.id, agora);
        if (t && t.status === 'entregue') throw new Error('Você já cumpriu o expediente de hoje. Bom trabalho!');
        if (!t) { t = D().turnos[`${hoje}:${c.id}`] = { dia: hoje, inicio: agora, fim: agora + duracao, status: 'trabalhando', textos: [] }; gravar(); }
        return publico(c, t, agora);
      },
      // guarda o que já foi digitado (o computador do aluno manda de tempos em tempos)
      salvar(usuario, dados = {}) {
        const c = exigirContratado(usuario), agora = relogio(), t = turnoDe(usuario.id, agora);
        if (!t || t.status !== 'trabalhando') throw new Error('O expediente não está aberto.');
        t.textos = (Array.isArray(dados.textos) ? dados.textos : []).slice(0, ORDENS).map((x) => String(x || '').slice(0, 1500));
        return { ok: true, resta: t.fim - agora };
      },
      entregar(usuario, dados = {}) {
        const c = exigirContratado(usuario), agora = relogio(), t = turnoDe(usuario.id, agora);
        if (!t) throw new Error('O expediente não está aberto.');
        if (t.status === 'trabalhando' && Array.isArray(dados.textos)) t.textos = dados.textos.slice(0, ORDENS).map((x) => String(x || '').slice(0, 1500));
        fecharTurno(c, t, agora);
        return publico(c, t, agora);
      },
      meu(usuario) {
        const c = D().contratados[usuario && usuario.id]; if (!c) return null;
        const agora = relogio();
        return publico(c, turnoDe(c.id, agora), agora);
      },
      // ---------- o instrutor ----------
      painel() {
        const agora = relogio(), hoje = dia(agora);
        const lista = Object.values(D().contratados).map((c) => {
          const t = turnoDe(c.id, agora), A = AREAS[c.area];
          const ch = D().chamadas.some((x) => x.dia === hoje && x.em > c.contratadoEm && (!x.ids || x.ids.includes(c.id)));
          return { id: c.id, nome: c.nome, avatar: c.avatar, turma: c.turma, vaga: c.vaga, area: c.area, nomeArea: A.nome, icone: A.icone, contratadoEm: c.contratadoEm, lugar: c.lugar,
            hoje: t ? t.status : ch ? 'chamado' : 'aguardando', nota: t && t.status === 'entregue' ? t.nota : null, pagamento: t && t.status === 'entregue' ? t.pagamento : null };
        }).sort((a, b) => a.contratadoEm - b.contratadoEm || a.lugar - b.lugar);
        return { auto: D().auto, esperaMin: D().esperaMin, duracaoMin: Math.round(duracao / 60000), contratados: lista };
      },
      chamar({ ids } = {}) {
        const lista = Array.isArray(ids) && ids.length ? ids.map(String).filter((id) => D().contratados[id]) : null;
        if (!Object.keys(D().contratados).length) throw new Error('Ainda não há ninguém contratado. Faça uma seleção no RH.');
        D().chamadas = [...D().chamadas.filter((x) => x.dia >= dia(relogio() - 7 * 86400000)), { dia: dia(relogio()), em: relogio() + 1, ids: lista }];
        gravar();
        return this.painel();
      },
      configurar({ auto, esperaMin } = {}) {
        if (auto != null) D().auto = !!auto;
        if (esperaMin != null) D().esperaMin = Math.max(0, Math.min(120, Math.round(Number(esperaMin)) || 0));
        gravar();
        return this.painel();
      },
      dispensar(id) { delete D().contratados[String(id)]; gravar(); return this.painel(); },
    };
  };
});
