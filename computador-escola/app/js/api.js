// Acesso ao processo principal. Quando a tela é aberta direto no navegador (sem Electron),
// usa o armazenamento do navegador — útil só para testar o visual.
window.CE = window.CE || {};

(function () {
  const temElectron = !!window.api;
  let idPergunta = 0;
  const ouvintesIA = {};

  if (temElectron) {
    window.api.aoReceberTrechoIA((id, trecho) => ouvintesIA[id] && ouvintesIA[id](trecho));
  }

  // Computador de aluno sem conexão com o instrutor: avisa (no máximo a cada 15 s) que algo não foi salvo.
  let ultimoAvisoRede = 0;
  async function chamar(canal, ...args) {
    const resultado = temElectron ? await window.api.chamar(canal, ...args) : await simulado(canal, ...args);
    if (!resultado.ok) {
      if (/^Sem conexão com o computador do instrutor/.test(resultado.erro) && canal !== 'sala:presenca' && CE.sessao && CE.sessao.usuario && Date.now() - ultimoAvisoRede > 15000) {
        ultimoAvisoRede = Date.now();
        if (CE.avisar) CE.avisar('⚠️ Sem conexão com o computador do instrutor: o que você fez agora pode não ter sido salvo. Chame o instrutor.');
      }
      // A conta foi aberta em outro computador, foi removida pelo instrutor, ou a sessão acabou: volta para a entrada.
      if (resultado.semSessao && CE.sessao && CE.sessao.usuario && CE.emitir) CE.emitir('sessao:perdida', { motivo: resultado.erro });
      throw new Error(resultado.erro);
    }
    return resultado.valor;
  }

  // ---------- Modo de teste no navegador ----------
  const ler = (k, p) => { try { const v = localStorage.getItem('ce-' + k); return v ? JSON.parse(v) : p; } catch { return p; } };
  const gravar = (k, v) => { try { localStorage.setItem('ce-' + k, JSON.stringify(v)); } catch { /* ignora */ } return true; };
  let atual = null;
  // Sala de aula no navegador de teste: só este computador (a rede só funciona no programa instalado).
  const salaTeste = { pausada: false, mensagem: null, presencas: {} };
  let rhTeste = null; // o RH no navegador de teste (regras em rh-regras.js)
  // paga o salário do RH no Banco dos Jogos; os colegas de teste (demo-) não têm conta
  const pagarRH = (rank, sel) => { rank.forEach((v) => { if (/^demo-/.test(v.id) || !v.contratado) return; placar().bancoCreditar(v, v.pagamento, `RH: contratado como ${sel.vaga} (${v.media}% de acertos)`, `rh:${sel.id}:${v.id}`); if (v.bonus) placar().bancoCreditar(v, v.bonus, 'RH: funcionário destaque', `rh:${sel.id}:${v.id}:destaque`); }); expediente().contratar(rank.filter((v) => v.contratado), sel); };
  let expedienteTeste = null; // o expediente dos contratados (regras em expediente-regras.js)
  const expediente = () => (expedienteTeste = expedienteTeste || CE.expedienteRegras({ ler: () => ler('rh-expediente', null), salvar: (v) => gravar('rh-expediente', v), pagar: (c, centavos, motivo, chave) => placar().bancoCreditar(c, centavos, motivo, chave) }));
  const rh = () => (rhTeste = rhTeste || CE.rhRegras(undefined, { escala: Number(window.CE_RH_ESCALA) || 1, esperados: () => 0, contagem: window.CE_RH_CONTAGEM ? Number(window.CE_RH_CONTAGEM) : undefined, pagou: pagarRH}));
  // O Escape Room (cada aluno na sua tela): no navegador, usa as mesmas regras do servidor.
  let escapeTeste = null;
  const escape = () => (escapeTeste = escapeTeste || CE.escapeRegras(undefined, { pagou: (quem, c, motivo, chave, limite) => placar().bancoPagarJogo(quem, c, motivo, chave, limite, 'escape') }));
  // 3 colegas de teste para ver o RH funcionando: um forte, um médio e uma que se atrapalha. As provas são 4x mais rápidas.
  let timerDemoRH = null;
  function demoRH() {
    clearInterval(timerDemoRH);
    rhTeste = CE.rhRegras(undefined, { escala: 0.25, esperados: () => 0, contagem: 14000, pagou: pagarRH });
    const bots = [{ id: 'demo-ana', nome: 'Ana (teste)', avatar: '👩', f: 0.95 }, { id: 'demo-bruno', nome: 'Bruno (teste)', avatar: '👨', f: 0.6 }, { id: 'demo-carla', nome: 'Carla (teste)', avatar: '🧑', f: 0.3 }];
    rhTeste.criar({ vaga: 'Escrevente do Cartório', turma: '', por: 'Demonstração', demo: true });
    bots.forEach((b) => rhTeste.entrar({ ...b, turma: '' }));
    rhTeste.entrar(atual);
    rhTeste.iniciar();
    const enviados = new Set();
    timerDemoRH = setInterval(() => {
      try {
        const st = rhTeste.estado(bots[0]);
        if (!st || st.fase === 'fim') { clearInterval(timerDemoRH); return; }
        if (st.fase !== 'prova') return;
        const g = rhTeste.gabarito(), i = st.indice;
        bots.forEach((b, n) => {
          const chave = `${b.id}:${i}`; if (enviados.has(chave)) return;
          if (st.resta > (st.fim - st.ini) * (1 - 0.35 - n * 0.1)) return; // cada um responde em um momento
          enviados.add(chave);
          const f = b.f;
          const piora = (t) => [...t].map((c, k) => ((k * 7 + n * 3) % 100) / 100 < f ? c : 'x').join('');
          if (i === 0) rhTeste.responder(b, { prova: 0, texto: piora(g.ditado.slice(0, Math.round(g.ditado.length * Math.min(1, f + 0.15)))) });
          else if (i === 1) rhTeste.responder(b, { prova: 1, texto: piora(g.copia.slice(0, Math.round(g.copia.length * f * 0.7))) });
          else if (i === 2) rhTeste.responder(b, { prova: 2, linhas: g.registro.erradas.slice(0, Math.max(1, Math.round(4 * f))) });
          else if (i === 3) rhTeste.responder(b, { prova: 3, respostas: g.contas.map((q, k) => (((k + n) % 5) / 5 < f ? q.certa : (q.certa + 1) % q.opcoes.length)) });
          else rhTeste.responder(b, { prova: 4, respostas: g.atendimento.map((q, k) => (((k + n) % 5) / 5 < f ? q.pontos.indexOf(100) : q.pontos.indexOf(50))) });
        });
      } catch (erro) { /* a demonstração não derruba o resto */ }
    }, 800);
    return rhTeste.estado(atual);
  }
  let corridasTeste = null; // a corrida de digitação no navegador de teste (regras em corrida-regras.js)
  const corridas = () => (corridasTeste = corridasTeste || CE.corridaRegras());
  let gincanasTeste = null; // a gincana no navegador de teste (regras em gincana-regras.js)
  const gincanas = () => (gincanasTeste = gincanasTeste || CE.gincanaRegras());
  // Praça Escola no navegador de teste: com colegas de demonstração andando e conversando (regras em praca-regras.js).
  let pracaTeste = null;
  const praca = () => (pracaTeste = pracaTeste || CE.pracaRegras({ ler: () => ler('praca', null), salvar: (v) => gravar('praca', v), demonstracao: true, alunos: () => ler('usuarios', []), moedas: (id) => Number(((ler('progresso:' + id, null) || {}).carteira || {}).saldo) || 0 }));
  const progressoAtual = () => (atual && ler('progresso:' + atual.id, null)) || {};
  // Cofre: as aulas concluídas de quem usa este navegador, mais as dos colegas de demonstração.
  const cofreTeste = () => { const aulas = 300 + Object.values(progressoAtual().licoes || {}).filter((r) => r && r.concluida && !r.dispensada).length; const bonus = praca().bonus(); return { aulas, bonus, moedas: aulas * 4 + bonus, meta: 1500 }; };
  // "Do Campo ao Balcão" no navegador de teste: só este computador (a função sem aluno, a IA faz).
  let negocioTeste = null;
  const negocio = () => (negocioTeste = negocioTeste || CE.negocioRegras());
  const soInstrutor = () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); };
  // Agar da Turma no navegador de teste: só este computador, com os robôs completando a arena.
  let agarTeste = null;
  const agar = () => (agarTeste = agarTeste || CE.agarRegras(undefined, undefined, { premiar: (...x) => placar().premiarRodada(...x), proficiencia: (...x) => placar().proficienciaRodada(...x), valores: placar().REGRAS.agar.podio }));
  // Cobrinha da Turma no navegador de teste: igual, com os robôs completando a arena.
  let cobrinhaTeste = null;
  const cobrinha = () => (cobrinhaTeste = cobrinhaTeste || CE.cobrinhaRegras(undefined, undefined, { premiar: (...a) => placar().premiarRodada(...a), proficiencia: (...a) => placar().proficienciaRodada(...a), valores: placar().REGRAS.cobrinha.podio }));
  // Tum-Tum no navegador de teste: as mesmas regras, só neste computador.
  let tumtumTeste = null;
  const tumtum = () => (tumtumTeste = tumtumTeste || CE.tumtumRegras({
    banco: BANCO, MODOS: CE.tumtumModos.MODOS, modos: CE.tumtumModos({ banco: BANCO, alternativas, anatomia: ANATOMIA }),
    aoTerminar: (partida) => placar().premiarTumtum(partida),
  }));
  // Placar dos jogos: as moedas de quem vence ficam anotadas até o aluno receber (no navegador, no próprio navegador).
  let placarTeste = null;
  const placar = () => (placarTeste = placarTeste || CE.placarRegras({ ler: () => ler('placar-jogos', null), salvar: (v) => gravar('placar-jogos', v) }));
  const guardarResumoGincana = (estado) => { if (estado && estado.fase === 'fim') { const r = gincanas().resumo(); if (r && r.participantes) gravar('gincana-ultima', r); } return estado; };

  async function simulado(canal, ...a) {
    try {
      const usuarios = ler('usuarios', []);
      const publico = (u) => ({ id: u.id, nome: u.nome, papel: u.papel, turma: u.turma || '', avatar: u.avatar === '🧑‍🏫' ? '👨‍🏫' : u.avatar, crianca: !!u.crianca });
      const criar = (info, papel) => {
        if (!info.nome || !info.nome.trim()) throw new Error('Informe o nome.');
        if (!info.segredo || info.segredo.length < 4) throw new Error('A senha precisa ter pelo menos 4 caracteres.');
        if (usuarios.some((u) => u.nome.toLowerCase() === info.nome.trim().toLowerCase())) throw new Error('Já existe alguém com esse nome.');
        const u = { id: String(Date.now()) + Math.random().toString(16).slice(2), nome: info.nome.trim(), papel, turma: info.turma || '', avatar: info.avatar || '🙂', crianca: !!info.crianca, segredo: info.segredo };
        usuarios.push(u); gravar('usuarios', usuarios); return publico(u);
      };
      const valor = {
        'usuarios:listar': () => usuarios.map(publico),
        'usuarios:existe-instrutor': () => usuarios.some((u) => u.papel === 'instrutor'),
        'usuarios:primeiro-instrutor': () => (atual = criar({ ...a[0], avatar: '👨‍🏫' }, 'instrutor')),
        'usuarios:criar': () => criar(a[0], a[0].papel === 'instrutor' ? 'instrutor' : 'aluno'),
        'usuarios:trocar-senha': () => { const u = usuarios.find((x) => x.id === a[0]); u.segredo = a[1]; return gravar('usuarios', usuarios); },
        'usuarios:remover': () => gravar('usuarios', usuarios.filter((u) => u.id !== a[0])),
        'sessao:entrar': () => {
          const u = usuarios.find((x) => x.id === a[0]);
          if (!u || u.segredo !== a[1]) throw new Error('Senha incorreta. Tente de novo.');
          return (atual = publico(u));
        },
        'sessao:sair': () => { if (agarTeste && atual) agarTeste.sair(atual); if (cobrinhaTeste && atual) cobrinhaTeste.sair(atual); if (tumtumTeste && atual) tumtumTeste.sair(atual); atual = null; return true; },
        'email:endereco-livre': () => !usuarios.some((u) => u.id !== (atual && atual.id) && (ler('email:' + u.id, {}).conta || {}).endereco === String(a[0]).toLowerCase()),
        'email:contatos': () => usuarios.filter((u) => u.id !== (atual && atual.id) && (ler('email:' + u.id, {}).conta))
          .map((u) => ({ nome: ler('email:' + u.id).conta.nome, endereco: ler('email:' + u.id).conta.endereco })),
        'email:entregar': () => {
          const para = String(a[0].para || '').toLowerCase();
          const u = usuarios.find((x) => (ler('email:' + x.id, {}).conta || {}).endereco === para);
          if (!u) return { entregue: false };
          const caixa = ler('email:' + u.id);
          const minha = (ler('email:' + atual.id, {}).conta) || {};
          caixa.mensagens = (caixa.mensagens || []).concat({ ...a[0], de: minha.endereco, deNome: minha.nome, id: String(Date.now()) + Math.random(), pasta: 'entrada', lida: false, em: Date.now(), para });
          gravar('email:' + u.id, caixa);
          return { entregue: true, nome: caixa.conta.nome };
        },
        'email:novas': () => ((atual && ler('email:' + atual.id, {}).mensagens) || []).filter((m) => !(a[0] || []).includes(m.id)),
        'dados:ler': () => ler(a[0], a[1]),
        'dados:salvar': () => gravar(a[0], a[1]),
        'ia:status': () => ({ estado: 'sem-modelo', detalhe: 'Modo de teste no navegador.' }),
        'ia:perguntar': () => CE.responderSemIA(a[1], a[2]),
        'app:sair': () => location.reload(),
        'janela:zoom': () => { document.documentElement.style.zoom = a[0]; return a[0]; },
        'aulas:listar': () => ler('aulas-professor', []),
        'aulas:salvar': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); return gravar('aulas-professor', a[0]); },
        'aulas:gravar': () => {
          if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.');
          const lista = ler('aulas-professor', []);
          return gravar('aulas-professor', lista.some((x) => x.id === a[0].id) ? lista.map((x) => (x.id === a[0].id ? a[0] : x)) : [...lista, a[0]]);
        },
        'aulas:apagar': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); return gravar('aulas-professor', ler('aulas-professor', []).filter((x) => x.id !== a[0])); },
        'sala:ler': () => ({ modo: 'local', navegador: true, servidor: '', codigo: '', protegido: false, nomePc: 'Navegador de teste', ips: [] }),
        'sala:status': () => ({ modo: 'local', conectado: null, erro: '' }),
        'sala:procurar': () => [],
        'sala:salvar': () => { throw new Error('A rede da sala só funciona no programa instalado nos computadores (não neste teste pelo navegador).'); },
        'sala:presenca': () => {
          if (!atual) throw new Error('Ninguém entrou no sistema.');
          salaTeste.presencas[atual.id] = { usuario: atual, pc: 'Este computador', atividade: a[0] || {}, em: Date.now() };
          return { pausada: salaTeste.pausada && atual.papel !== 'instrutor', mensagem: atual.papel !== 'instrutor' ? salaTeste.mensagem : null, corrida: atual.papel !== 'instrutor' ? corridas().convite(atual) : null, gincana: atual.papel !== 'instrutor' ? gincanas().convite(atual) : null, negocio: atual.papel !== 'instrutor' && negocioTeste ? negocioTeste.convite(atual) : null, praca: atual.papel !== 'instrutor' && pracaTeste ? pracaTeste.convite(atual) : null, expediente: expediente().chamado(atual, a[0] || {}) };
        },
        'sala:turma': () => ({ pausada: salaTeste.pausada, mensagem: salaTeste.mensagem, alunos: Object.values(salaTeste.presencas).filter((x) => Date.now() - x.em < 45000).map((x) => ({ ...x, ha: Math.round((Date.now() - x.em) / 1000), ajudaHa: x.atividade.ajuda ? Math.round((Date.now() - x.atividade.ajuda) / 1000) : null })) }),
        'escola:ler': () => {
          const e = ler('escola', {});
          return { nome: e.nome || '', cidade: e.cidade || '', responsavel: e.responsavel || '', cargo: e.cargo || 'Instrutor(a)', cargas: { n1: 40, n2: 40, n3: 40, n4: 40, n5: 60, cel: 20, cri: 30, digitacao1: 20, digitacao2: 20, digitacao3: 20, digitacao4: 20, ...(e.cargas || {}) }, trilha: e.trilha === 'completa' ? 'completa' : 'essencial', revisao: e.revisao !== false, missao: e.missao && e.missao.id ? e.missao : null };
        },
        'escola:revisao': () => {
          if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.');
          gravar('escola', { ...ler('escola', {}), revisao: a[0] !== false });
          return simulado('escola:ler').then((r) => r.valor);
        },
        'escola:trilha': () => {
          if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.');
          if (a[0] !== 'essencial' && a[0] !== 'completa') throw new Error('Trilha inválida.');
          gravar('escola', { ...ler('escola', {}), trilha: a[0] });
          return simulado('escola:ler').then((r) => r.valor);
        },
        'escola:salvar': () => {
          if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.');
          const info = a[0] || {}; const texto = (v, n) => String(v || '').trim().slice(0, n);
          const cargas = {};
          Object.entries(info.cargas || {}).forEach(([k, v]) => { const h = Math.round(Number(v)); if (h >= 1 && h <= 2000) cargas[k] = h; });
          gravar('escola', { ...ler('escola', {}), nome: texto(info.nome, 120), cidade: texto(info.cidade, 80), responsavel: texto(info.responsavel, 80), cargo: texto(info.cargo, 60), cargas });
          return simulado('escola:ler').then((r) => r.valor);
        },
        'escola:certificado': () => {
          if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.');
          const e = ler('escola', {}); e.certificados = e.certificados || {};
          const k = `${a[0]}:${a[1]}`;
          if (!e.certificados[k]) { e.ultimoCertificado = (e.ultimoCertificado || 0) + 1; e.certificados[k] = { numero: e.ultimoCertificado, emitidoEm: Date.now() }; gravar('escola', e); }
          return e.certificados[k];
        },
        'escola:certificados': () => ler('escola', {}).certificados || {},
        'progresso:liberar': () => {
          if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.');
          (a[0] || []).forEach((id) => {
            const p = ler('progresso:' + id, { licoes: {}, digitacao: {} });
            if (Object.keys(a[1] || {}).length) p.liberadas = a[1]; else delete p.liberadas;
            if (a[2] !== undefined) { if (a[2] === 'essencial' || a[2] === 'completa') p.trilha = a[2]; else delete p.trilha; }
            if (a[3] !== undefined) { if (a[3] === 'sempre' || a[3] === 'nunca') p.modoDesafio = a[3]; else delete p.modoDesafio; }
            gravar('progresso:' + id, p);
          });
          return true;
        },
        'progresso:zerar-dificuldades': () => {
          if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.');
          (a[0] || []).forEach((id) => { const p = ler('progresso:' + id, null); if (p) { delete p.dificuldades; gravar('progresso:' + id, p); } });
          return true;
        },
        // Imprimir ou salvar em PDF: no navegador, a janela de impressão do próprio navegador (lá dá para escolher "Salvar como PDF").
        'janela:pdf': () => { window.print(); return null; },
        'arquivo:salvar-texto': () => {
          const { nome, conteudo, tipo } = a[0] || {};
          const link = document.createElement('a');
          link.href = URL.createObjectURL(new Blob([conteudo], { type: tipo || 'text/plain;charset=utf-8' }));
          // Sem acentos no nome: alguns navegadores trocam um nome com acento por "download".
          link.download = String(nome || 'arquivo.txt').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w .,()-]/g, '_');
          document.body.append(link); link.click(); link.remove();
          setTimeout(() => URL.revokeObjectURL(link.href), 60000);
          return link.download;
        },
        'sala:pausar': () => (salaTeste.pausada = !!a[0]),
        // Demonstração (só no navegador): você é candidato e 3 colegas de teste entram e fazem as provas sozinhos.
        'rh:demo': () => { if (!atual) throw new Error('Entre primeiro.'); return demoRH(); },
        'escape:venceu': () => escape().venceu(atual, a[0]),
        'rh:criar': () => { soInstrutor(); return rh().criar({ ...(a[0] || {}), por: atual.nome }); },
        'rh:iniciar': () => { soInstrutor(); return rh().iniciar(); },
        'rh:encerrar': () => { soInstrutor(); return rh().encerrar(); },
        'rh:estado': () => rh().estado(atual),
        'rh:entrar': () => rh().entrar(atual),
        'rh:responder': () => rh().responder(atual, a[0]),
        'expediente:meu': () => expediente().meu(atual),
        'expediente:comecar': () => expediente().comecar(atual),
        'expediente:salvar': () => expediente().salvar(atual, a[0] || {}),
        'expediente:entregar': () => expediente().entregar(atual, a[0] || {}),
        'expediente:painel': () => { soInstrutor(); return expediente().painel(); },
        'expediente:chamar': () => { soInstrutor(); return expediente().chamar(a[0] || {}); },
        'expediente:configurar': () => { soInstrutor(); return expediente().configurar(a[0] || {}); },
        'expediente:dispensar': () => { soInstrutor(); return expediente().dispensar(a[0]); },
        'corrida:criar': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); return corridas().criar({ ...(a[0] || {}), por: atual.nome }); },
        'corrida:largar': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); return corridas().largar(); },
        'corrida:encerrar': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); return corridas().encerrar(); },
        'corrida:estado': () => corridas().estado(),
        'corrida:entrar': () => corridas().entrar(atual),
        'corrida:progresso': () => corridas().progresso(atual, a[0]),
        'gincana:criar': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); return gincanas().criar({ ...(a[0] || {}), por: atual.nome }); },
        'gincana:comecar': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); return gincanas().comecar(); },
        'gincana:proxima': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); return guardarResumoGincana(gincanas().proxima()); },
        'gincana:encerrar': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); return guardarResumoGincana(gincanas().encerrar()); },
        'gincana:estado': () => gincanas().estado(atual),
        'gincana:entrar': () => gincanas().entrar(atual),
        'gincana:responder': () => gincanas().responder(atual, a[0]),
        'gincana:tarefa': () => gincanas().tarefa(atual, a[0]),
        'gincana:ultima': () => ler('gincana-ultima', null),
        // Do Campo ao Balcão (regras em negocio-regras.js)
        'negocio:estado': () => (negocioTeste ? negocioTeste.estado(atual) : null),
        'negocio:criar': () => { soInstrutor(); return negocio().criar(atual, a[0] || {}); },
        'negocio:entrar': () => negocio().entrar(atual),
        'negocio:sair': () => negocio().sair(atual),
        'negocio:sortear': () => { soInstrutor(); return negocio().sortear(atual); },
        'negocio:atribuir': () => { soInstrutor(); return negocio().atribuir(atual, a[0] || {}); },
        'negocio:escolher': () => negocio().escolherFuncao(atual, a[0] || {}),
        'negocio:comecar': () => { soInstrutor(); return negocio().comecar(atual); },
        'negocio:pausar': () => { soInstrutor(); return negocio().pausar(atual, a[0]); },
        'negocio:acelerar': () => { soInstrutor(); return negocio().acelerar(atual, a[0]); },
        'negocio:pular': () => { soInstrutor(); return negocio().pular(atual, a[0] || {}); },
        'negocio:nivel': () => { soInstrutor(); return negocio().nivel(atual, a[0]); },
        'negocio:evento': () => { soInstrutor(); return negocio().evento(atual, a[0] || {}); },
        'negocio:encerrar': () => { soInstrutor(); const r = negocio().encerrar(atual); const z = negocio().resumo(); if (z) gravar('negocio-ultimo', z); return r; },
        'negocio:fechar': () => { soInstrutor(); return negocio().fechar(); },
        'negocio:votar': () => negocio().votar(atual, a[0]),
        'negocio:acao': () => negocio().acao(atual, a[0] || {}),
        'negocio:pedido': () => negocio().pedido(atual, a[0] || {}),
        'negocio:responder': () => negocio().responderPedido(atual, a[0] || {}),
        'negocio:falar': () => negocio().falar(atual, a[0] || {}),
        // Agar da Turma (regras em agar-regras.js)
        'agar:estado': () => agar().estado(atual),
        'agar:entrar': () => agar().entrar(atual, a[0] || {}),
        'agar:jogar': () => agar().jogar(atual, a[0] || {}),
        'agar:sair': () => (agarTeste ? agarTeste.sair(atual) : true),
        'agar:configurar': () => { soInstrutor(); return agar().configurar(atual, a[0] || {}); },
        // Cobrinha da Turma (regras em cobrinha-regras.js)
        ...Object.fromEntries(['criar', 'entrar', 'estado', 'comecar', 'responder', 'proxima', 'reiniciar', 'sair'].map((c) => [`tumtum:${c}`, () => {
          if (!atual) throw new Error('Ninguém entrou no sistema.');
          const d = a[0] || {};
          return tumtum()[c](atual, c === 'criar' ? { ...d, sozinho: !!d.sozinho } : d);
        }])),
        'cobrinha:estado': () => cobrinha().estado(atual),
        'cobrinha:entrar': () => cobrinha().entrar(atual, a[0] || {}),
        'cobrinha:jogar': () => cobrinha().jogar(atual, a[0] || {}),
        'cobrinha:sair': () => (cobrinhaTeste ? cobrinhaTeste.sair(atual) : true),
        'cobrinha:configurar': () => { soInstrutor(); return cobrinha().configurar(atual, a[0] || {}); },
        // Sincronizar progresso (regras em sincronia-regras.js). No navegador só funciona o cartão de progresso: o servidor é do programa instalado.
        'sincronia:estado': () => { soInstrutor(); const sr = CE.sincroniaRegras; let mudou = false; usuarios.forEach((u) => { if (u.papel !== 'instrutor' && !u.codigo) { u.codigo = sr.novoCodigo(); mudou = true; } }); if (mudou) gravar('usuarios', usuarios);
          return { ativo: false, url: '', sala: '', temToken: false, intervaloMin: 15, ultimo: null, pendentes: 0, demonstracao: true, alunos: usuarios.filter((u) => u.papel !== 'instrutor').map((u) => ({ id: u.id, nome: u.nome, turma: u.turma || '', codigo: u.codigo })) }; },
        'sincronia:configurar': () => { soInstrutor(); throw new Error('A sincronização com servidor só funciona no programa instalado. Aqui, use o cartão de progresso.'); },
        'sincronia:agora': () => { soInstrutor(); throw new Error('A sincronização com servidor só funciona no programa instalado.'); },
        'sincronia:cartao': () => { soInstrutor(); const u = usuarios.find((x) => x.id === a[0]); if (!u) throw new Error('Aluno não encontrado.');
          if (!u.codigo) { u.codigo = CE.sincroniaRegras.novoCodigo(); gravar('usuarios', usuarios); }
          return { aluno: u.nome, codigo: u.codigo, nome: `cartao-${u.codigo}.ce`, texto: CE.sincroniaRegras.criarCartao({ codigo: u.codigo, nome: u.nome, progresso: ler('progresso:' + u.id, { licoes: {}, digitacao: {} }) }) }; },
        'sincronia:importar': () => { soInstrutor(); const sr = CE.sincroniaRegras; const c = sr.lerCartao(a[0]); const u = usuarios.find((x) => x.codigo === c.codigo);
          if (!u) throw new Error(`Este cartão é de ${c.nome || 'um aluno'} (${c.codigo}), que não está cadastrado aqui. Use "Ligar a um código".`);
          const antes = ler('progresso:' + u.id, { licoes: {}, digitacao: {} }); const vistos = ler('sincronia-vistos', {});
          const marca = sr.marcaDaCarteira(c.progresso.carteira); const jaVisto = (vistos[u.codigo] || []).includes(marca);
          const remoto = jaVisto ? { ...c.progresso, carteira: antes.carteira } : c.progresso;
          const depois = sr.mesclarProgresso(antes, remoto, { base: jaVisto ? sr.baseDe(antes) : ler('sincronia-base', {})[u.codigo], instrutor: 'a' });
          gravar('progresso:' + u.id, depois); const bases = ler('sincronia-base', {}); bases[u.codigo] = sr.baseDe(depois); gravar('sincronia-base', bases);
          vistos[u.codigo] = [...(vistos[u.codigo] || []), marca, sr.marcaDaCarteira(depois.carteira)].slice(-20); gravar('sincronia-vistos', vistos);
          return { aluno: u.nome, codigo: u.codigo, mudou: sr.mudou(antes, depois), ...sr.resumo(antes, depois) }; },
        'sincronia:ligar': () => { soInstrutor(); const sr = CE.sincroniaRegras; const c = sr.normalizarCodigo(a[1]); if (!c) throw new Error('Código inválido. Confira as letras e os números (exemplo: CE-7K4M-93X).');
          const u = usuarios.find((x) => x.id === a[0]); if (!u) throw new Error('Aluno não encontrado.'); const o = usuarios.find((x) => x.codigo === c && x.id !== u.id); if (o) throw new Error(`Este código já é de ${o.nome}.`);
          u.codigo = c; gravar('usuarios', usuarios); return c; },
        'arquivo:abrir-texto': () => { const t = window.prompt('Cole aqui o texto do cartão de progresso (começa com CE1.):'); return t ? t.trim() : null; },
        // Placar dos jogos (regras em placar-regras.js)
        'placar:estado': () => placar().estado(atual, a[0] || {}),
        'placar:pendentes': () => placar().pendentes(atual),
        'placar:recebi': () => placar().recebi(atual, a[0]),
        'placar:banco': () => placar().banco(atual, a[0] || {}),
        'placar:banco-sacar': () => placar().bancoSacar(atual),
        'placar:digao': () => placar().digao(atual, a[0] || {}),
        'placar:premiar-digao': () => { soInstrutor(); return placar().premiarDigao(atual, a[0] || {}); },
        // Monitoria (no navegador de teste, os pedidos vêm das presenças guardadas aqui).
        'monitor:definir': () => {
          if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.');
          (a[0] || []).forEach((id) => { const p = ler('progresso:' + id, { licoes: {}, digitacao: {} }); if (a[1]) p.monitor = true; else delete p.monitor; gravar('progresso:' + id, p); });
          return true;
        },
        'monitor:pedidos': () => {
          if (!atual || !ler('progresso:' + atual.id, {}).monitor) throw new Error('Só os monitores da turma veem os pedidos de ajuda.');
          return Object.values(salaTeste.presencas).filter((x) => x.usuario.id !== atual.id && x.atividade && x.atividade.ajuda && Date.now() - x.em < 45000)
            .map((x) => ({ id: x.usuario.id, nome: x.usuario.nome, avatar: x.usuario.avatar, turma: x.usuario.turma, pc: x.pc, app: x.atividade.app, licao: x.atividade.licao, passo: x.atividade.passo,
              ajudaHa: Math.round((Date.now() - x.atividade.ajuda) / 1000), ajudante: x.ajudante ? x.ajudante.nome : null, euAjudo: !!(x.ajudante && x.ajudante.id === atual.id), ajudado: !!(x.ajudante && x.ajudante.resolvido) }));
        },
        'monitor:ajudar': () => {
          const x = salaTeste.presencas[a[0]];
          if (!x || !x.atividade.ajuda) throw new Error('Esse colega já não está pedindo ajuda.');
          x.ajudante = { id: atual.id, nome: atual.nome };
          return true;
        },
        'monitor:ajudei': () => {
          const x = salaTeste.presencas[a[0]];
          if (!x || !x.ajudante || x.ajudante.id !== atual.id) throw new Error('Primeiro clique em "🙋 Vou ajudar".');
          const p = ler('progresso:' + atual.id, { licoes: {}, digitacao: {} });
          if (!x.ajudante.resolvido) { p.ajudas = (p.ajudas || 0) + 1; gravar('progresso:' + atual.id, p); }
          x.ajudante = { ...x.ajudante, resolvido: true };
          return { ajudas: p.ajudas || 0 };
        },
        'escola:missao': () => {
          if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.');
          const id = String((a[0] && a[0].id) || '').slice(0, 40);
          gravar('escola', { ...ler('escola', {}), missao: id ? { id, semana: String(a[0].semana || '').slice(0, 10), em: Date.now() } : null });
          return simulado('escola:ler').then((r) => r.valor);
        },
        'jornal:enviar': () => { if (!atual) throw new Error('Ninguém entrou no sistema.'); const r = CE.jornalRegras.enviar(ler('jornal', null), atual, a[0]); gravar('jornal', r.jornal); return r.materia; },
        'jornal:minhas': () => CE.jornalRegras.minhas(ler('jornal', null), atual),
        'jornal:listar': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); return CE.jornalRegras.normal(ler('jornal', null)); },
        'jornal:status': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); const j = CE.jornalRegras.mudarStatus(ler('jornal', null), a[0], a[1]); gravar('jornal', j); return j; },
        'jornal:nova-edicao': () => { if (!atual || atual.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.'); const j = CE.jornalRegras.novaEdicao(ler('jornal', null)); gravar('jornal', j); return j; },
        'praca:sincronizar': () => { if (!atual) throw new Error('Ninguém entrou no sistema.'); return praca().sincronizar(atual, a[0], a[1], { monitor: !!progressoAtual().monitor }); },
        'praca:sair': () => (atual ? praca().sair(atual) : true),
        'praca:falar': () => praca().falar(atual, a[0]),
        'praca:gesto': () => praca().gesto(atual, a[0]),
        'praca:megafone': () => praca().megafone(atual, a[0]),
        'praca:configurar': () => praca().configurar(atual, a[0] || {}),
        'praca:chamar': () => praca().chamar(atual),
        'praca:silenciar': () => praca().silenciar(atual, a[0], !!a[1]),
        'praca:mural': () => praca().mural(),
        'praca:recado': () => praca().recado(atual, a[0]),
        'praca:apagar-recado': () => praca().apagarRecado(atual, a[0]),
        'praca:votacao': () => ({ ...praca().votacao(atual), cofre: cofreTeste() }),
        'praca:votar': () => ({ ...praca().votar(atual, a[0]), cofre: cofreTeste() }),
        'praca:encerrar-votacao': () => ({ ...praca().encerrarVotacao(atual), cofre: cofreTeste() }),
        'praca:nova-votacao': () => ({ ...praca().novaVotacao(atual), cofre: cofreTeste() }),
        'praca:mesa': () => praca().mesa(atual, a[0], a[1]),
        'praca:modulos': () => { if (!atual) throw new Error('Ninguém entrou no sistema.'); return praca().informarModulos(atual, a[0]); },
        'praca:cidade': () => { if (!atual) throw new Error('Ninguém entrou no sistema.'); return praca().cidade(atual, a[0]); },
        'praca:tarefa': () => praca().tarefa(atual, a[0]),
        'praca:coleta': () => praca().coletar(atual, a[0], a[1] || {}),
        'praca:feira': () => praca().feira(atual),
        'praca:feira-abrir': () => praca().abrirBarraca(atual, a[0] || {}),
        'praca:feira-fechar': () => praca().fecharBarraca(atual),
        'praca:feira-comprar': () => praca().comprar(atual, a[0] || {}),
        'praca:feira-desfazer': () => praca().desfazerCompra(atual, a[0] || {}),
        'praca:feira-recebido': () => praca().vendasRecebidas(atual, a[0]),
        'praca:financas': () => praca().financas(atual),
        'praca:entrevista': () => praca().entrevista(atual, a[0] || {}),
        'praca:entrevistas': () => praca().entrevistas(atual),
        'praca:comentar-entrevista': () => praca().comentarEntrevista(atual, a[0] || {}),
        'praca:minha-entrevista': () => praca().minhaEntrevista(atual),
        'praca:vagas': () => praca().vagas(atual),
        'praca:criar-vaga': () => praca().criarVaga(atual, a[0] || {}),
        'praca:remover-vaga': () => praca().removerVaga(atual, String(a[0] || '')),
        'praca:fazer-tarefa': () => praca().fazerTarefa(atual, a[0], a[1]),
        'praca:novela': () => praca().novela(atual, a[0]),
        'praca:abrir-capitulo': () => praca().abrirCapitulo(atual, a[0], a[1]),
        'praca:resolver-pista': () => praca().resolverPista(atual, a[0], a[1]),
        'praca:revelar-final': () => praca().revelarFinal(atual, a[0]),
        'praca:emergencia-iniciar': () => praca().iniciarEmergencia(atual, a[0]),
        'praca:emergencia-encerrar': () => praca().encerrarEmergencia(atual),
        'praca:emergencia-acao': () => praca().acaoEmergencia(atual, a[0], a[1] || {}),
        'praca:horario': () => praca().horario(atual),
        'praca:configurar-horario': () => praca().configurarHorario(atual, a[0] || {}),
        'praca:testar-hora': () => praca().testarHora(atual),
        'praca:loja': () => praca().loja(atual),
        'praca:doar': () => praca().doar(atual, a[0], a[1]),
        'praca:especial-iniciar': () => praca().iniciarEspecial(atual, a[0]),
        'praca:especial-encerrar': () => praca().encerrarEspecial(atual),
        'praca:bingo': () => praca().bingo(atual),
        'sala:mensagem': () => (salaTeste.mensagem = String(a[0] || '').trim() ? { id: Date.now(), texto: String(a[0]).trim().slice(0, 300), de: atual.nome } : null),
      }[canal];
      return { ok: true, valor: await valor() };
    } catch (erro) {
      return { ok: false, erro: erro.message };
    }
  }

  CE.api = {
    chamar,
    temElectron,
    // Pergunta ao professor; aoReceberTrecho recebe o texto aos poucos (quando há IA).
    async perguntarIA(pergunta, situacao, aoReceberTrecho) {
      const id = ++idPergunta;
      if (aoReceberTrecho) ouvintesIA[id] = aoReceberTrecho;
      try {
        return await chamar('ia:perguntar', id, pergunta, situacao);
      } finally {
        delete ouvintesIA[id];
      }
    },
  };
})();
