// Sala de aula em rede, do lado da tela: avisa o computador do instrutor o que o aluno está fazendo,
// mostra a tela de pausa e as mensagens do instrutor, e a janela "Rede da sala" (escolher o modo do computador).
window.CE = window.CE || {};

(function () {
  let timer = null;
  const mensagensVistas = new Map(); // id do aluno -> última mensagem do instrutor que ele já viu neste computador
  const $ = (id) => document.getElementById(id);

  // O que o aluno está fazendo agora (vai para o painel do instrutor). "ajuda": quando apertou "Não entendi"
  // (o pedido some quando ele passa para o próximo passo).
  let ajudaEm = 0;
  function atividade() {
    const app = CE.janelas.ativa();
    const s = CE.professor.situacao ? CE.professor.situacao() : null;
    return { app: app ? `${app.icone} ${app.nome}` : '🖥️ Área de trabalho', licao: s ? s.titulo : '', passo: s ? s.passo : '', ajuda: ajudaEm };
  }

  function marcarRede(ok, erro) {
    const icone = $('status-rede');
    if (!icone) return;
    icone.classList.toggle('erro', !ok);
    icone.title = ok ? icone.dataset.titulo || 'Rede da sala' : `⚠️ ${erro || 'Sem conexão com o computador do instrutor.'}`;
  }

  function pausar(ligado) {
    let tela = $('tela-pausa');
    if (ligado && !tela) {
      tela = CE.el('div', { id: 'tela-pausa', class: 'tela-pausa', role: 'dialog' },
        CE.el('div', { class: 'tela-pausa-icone' }, '⏸️'),
        CE.el('h1', {}, 'O professor pausou as telas'),
        CE.el('p', {}, 'Tire a mão do mouse e olhe para a frente 🙂'));
      document.body.append(tela);
      CE.voz.parar();
      CE.emitir('sala:pausada', { pausada: true });
    } else if (!ligado && tela) {
      tela.remove();
      CE.emitir('sala:pausada', { pausada: false });
    }
  }

  // Mensagens novas do instrutor: as que chegam juntas aparecem numa caixa só (e são lidas numa fala só).
  function mostrarMensagens(lista) {
    const quem = CE.sessao.usuario && CE.sessao.usuario.id;
    if (!quem) return;
    const novas = lista.filter((m) => m && m.id > (mensagensVistas.get(quem) || 0));
    if (!novas.length) return;
    mensagensVistas.set(quem, Math.max(...novas.map((m) => m.id)));
    const de = novas[novas.length - 1].de || 'Instrutor';
    const fundo = CE.el('div', { class: 'dialogo-fundo sala-mensagem' },
      CE.el('div', { class: 'dialogo' },
        CE.el('p', {}, novas.length > 1 ? `📢 Mensagens de ${de}:` : `📢 Mensagem de ${de}:`),
        ...novas.map((m) => CE.el('div', { class: 'sala-mensagem-texto', 'data-mensagem-sala': '' }, m.texto)),
        CE.el('div', { class: 'dialogo-botoes' }, CE.el('button', { class: 'botao', onclick: () => fundo.remove() }, 'OK, entendi'))));
    document.body.append(fundo);
    novas.forEach((m) => CE.emitir('sala:mensagem', { texto: m.texto }));
    // Uma fala só (uma fala nova cortaria a anterior); a mensagem do instrutor fala mesmo com a tela pausada.
    CE.voz.falar(`Mensagem do professor: ${novas.map((m) => m.texto).join('. ')}`, { mesmoPausado: true });
  }

  // Corrida de digitação: o convite aparece uma vez por corrida (o aluno pode entrar depois pela Digitação).
  const corridasVistas = new Map(); // id do aluno -> última corrida que ele já viu
  function convidarParaCorrida(convite) {
    const quem = CE.sessao.usuario && CE.sessao.usuario.id;
    if (!quem || !convite || convite.entrou || corridasVistas.get(quem) === convite.id) return;
    corridasVistas.set(quem, convite.id);
    document.querySelectorAll('.corrida-convite').forEach((d) => d.remove());
    const fundo = CE.el('div', { class: 'dialogo-fundo corrida-convite', 'data-convite-corrida': convite.id },
      CE.el('div', { class: 'dialogo' },
        CE.el('h3', {}, '🏁 Corrida de digitação!'),
        CE.el('p', {}, 'O professor abriu uma corrida. Todo mundo digita o mesmo texto ao mesmo tempo: quem chegar mais longe vence!'),
        CE.el('div', { class: 'dialogo-botoes' },
          CE.el('button', { class: 'botao secundario', onclick: () => fundo.remove() }, 'Agora não'),
          CE.el('button', { class: 'botao', 'data-acao': 'entrar-corrida', onclick: () => { fundo.remove(); CE.janelas.abrir('digitacao', { corrida: true }); } }, 'Entrar na corrida ▶'))));
    document.body.append(fundo);
    CE.emitir('sala:corrida', { id: convite.id });
    CE.voz.falar('O professor abriu uma corrida de digitação! Clique em Entrar na corrida.');
  }

  // Gincana ao vivo: o convite aparece uma vez por gincana (o aluno pode entrar depois pelo menu Iniciar › Gincana).
  const gincanasVistas = new Map();
  function convidarParaGincana(convite) {
    const quem = CE.sessao.usuario && CE.sessao.usuario.id;
    if (!quem || !convite || convite.entrou || gincanasVistas.get(quem) === convite.id || CE.janelas.estaAberta('gincana')) return;
    gincanasVistas.set(quem, convite.id);
    document.querySelectorAll('.gincana-convite').forEach((d) => d.remove());
    const fundo = CE.el('div', { class: 'dialogo-fundo gincana-convite', 'data-convite-gincana': convite.id },
      CE.el('div', { class: 'dialogo' },
        CE.el('h3', {}, `🏆 ${convite.titulo || 'Gincana!'}`),
        CE.el('p', {}, 'O professor abriu uma gincana: perguntas e tarefas valendo pontos. Vamos jogar?'),
        CE.el('div', { class: 'dialogo-botoes' },
          CE.el('button', { class: 'botao secundario', onclick: () => fundo.remove() }, 'Agora não'),
          CE.el('button', { class: 'botao', 'data-acao': 'entrar-gincana', onclick: () => { fundo.remove(); CE.janelas.abrir('gincana', { entrar: true }); } }, 'Entrar na gincana ▶'))));
    document.body.append(fundo);
    CE.emitir('sala:gincana', { id: convite.id });
    CE.voz.falar('O professor abriu uma gincana! Clique em Entrar na gincana.');
  }

  // Do Campo ao Balcão: o professor abriu o jogo da hamburgueria (o convite aparece uma vez por jogo).
  const negociosVistos = new Map();
  function convidarParaNegocio(convite) {
    const quem = CE.sessao.usuario && CE.sessao.usuario.id;
    if (!quem || !convite || convite.entrou || negociosVistos.get(quem) === convite.id || CE.janelas.estaAberta('negocio')) return;
    negociosVistos.set(quem, convite.id);
    document.querySelectorAll('.negocio-convite').forEach((d) => d.remove());
    const fundo = CE.el('div', { class: 'dialogo-fundo negocio-convite', 'data-convite-negocio': convite.id },
      CE.el('div', { class: 'dialogo' },
        CE.el('h3', {}, '🍔 Do Campo ao Balcão'),
        CE.el('p', {}, 'O professor abriu o jogo da hamburgueria da turma: roça, pasto, frigorífico, caminhão e lanchonete. Cada um cuida de um setor. Vamos?'),
        CE.el('div', { class: 'dialogo-botoes' },
          CE.el('button', { class: 'botao secundario', onclick: () => fundo.remove() }, 'Agora não'),
          CE.el('button', { class: 'botao', 'data-acao': 'entrar-negocio', onclick: () => { fundo.remove(); CE.janelas.abrir('negocio'); } }, 'Entrar no jogo ▶'))));
    document.body.append(fundo);
    CE.emitir('sala:negocio', { id: convite.id });
    CE.voz.falar('O professor abriu o jogo da hamburgueria! Clique em Entrar no jogo.');
  }

  // Praça Escola: o instrutor chamou todos para a praça (uma vez por chamada; quem já está na praça não recebe).
  const pracasVistas = new Map(); // aluno -> chamada já mostrada
  function convidarParaPraca(convite) {
    const quem = CE.sessao.usuario && CE.sessao.usuario.id;
    if (!quem || !convite || pracasVistas.get(quem) === convite.id || CE.janelas.estaAberta('praca')) return;
    pracasVistas.set(quem, convite.id);
    document.querySelectorAll('.praca-convite').forEach((d) => d.remove());
    // Evento urgente na praça (incêndio, rio transbordando, chuva forte): o convite pede ajuda.
    // Hora da Praça: faltando 15 minutos para a aula acabar, o Professor Virtual chama todo mundo.
    const e = convite.emergencia, h = convite.hora;
    const titulo = e ? `🚨 ${e.emoji} ${e.titulo}` : h ? '⏰ Hora da Praça Escola!' : '⛲ Todo mundo para a praça!';
    const texto = e ? 'A Praça Escola precisa de ajuda agora! Venha ajudar a turma.'
      : h ? `Faltam ${h.minutos} minutos para acabar a aula. Vamos para a praça: tarefa do dia nos prédios, pistas da novela e eventos especiais com as moedas da turma!`
        : 'O instrutor chamou a turma para a Praça Escola. Vamos?';
    const fundo = CE.el('div', { class: 'dialogo-fundo praca-convite' + (e ? ' emergencia' : h ? ' hora' : ''), 'data-convite-praca': convite.id },
      CE.el('div', { class: 'dialogo' },
        CE.el('h3', {}, titulo),
        CE.el('p', {}, texto),
        CE.el('div', { class: 'dialogo-botoes' },
          CE.el('button', { class: 'botao secundario', onclick: () => fundo.remove() }, 'Agora não'),
          CE.el('button', { class: 'botao', 'data-acao': 'ir-para-praca', onclick: () => { fundo.remove(); CE.janelas.abrir('praca'); } }, e ? 'Ir ajudar ▶' : 'Ir para a praça ▶'))));
    document.body.append(fundo);
    CE.emitir('sala:praca', { id: convite.id, emergencia: e ? e.tipo : null, hora: !!h });
    if (h && CE.professor && CE.professor.dizer) CE.professor.dizer(`⏰ Faltam ${h.minutos} minutos para acabar a aula! Hora da Praça Escola: clique em "Ir para a praça" e venha explorar com a turma.`);
    else CE.voz.falar(e ? `Atenção! ${e.titulo} Venha ajudar a turma na praça.` : 'O instrutor chamou todos para a praça.');
  }

  // Expediente (RH): o contratado é chamado para o horário de trabalho. Comunicado URGENTE por cima do que estiver fazendo;
  // "Daqui a pouco" adia 2 minutos (aí ele volta). Com a janela do expediente aberta, nada aparece.
  const expedienteAdiado = new Map(); // aluno -> { id, ate }
  function chamarParaExpediente(ch) {
    const quem = CE.sessao.usuario && CE.sessao.usuario.id;
    if (!quem || !ch || ch.trabalhando || CE.janelas.estaAberta('expediente') || document.querySelector('.expediente-chamado')) return;
    const adiado = expedienteAdiado.get(quem);
    if (adiado && adiado.id === ch.id && Date.now() < adiado.ate) return;
    const nome = (CE.sessao.usuario.nome || '').split(' ')[0];
    const fundo = CE.el('div', { class: 'dialogo-fundo expediente-chamado', role: 'alertdialog', 'data-expediente-chamado': ch.id },
      CE.el('div', { class: 'dialogo' },
        CE.el('div', { class: 'expediente-sirene' }, '🚨 COMUNICADO URGENTE DO RH 🚨'),
        CE.el('h3', {}, `${ch.icone} ${nome}, o RH chamou você para prestar o seu horário de trabalho!`),
        CE.el('p', {}, `O seu cargo: ${ch.vaga}. Hoje o seu trabalho é ${ch.local}: 3 ordens de serviço para digitar, em 6 minutos. O salário cai no Banco dos Jogos.`),
        CE.el('p', { class: 'expediente-dica' }, 'Salve o que você estava fazendo: a sua aula continua do mesmo ponto quando o expediente acabar.'),
        CE.el('div', { class: 'dialogo-botoes' },
          CE.el('button', { class: 'botao secundario', 'data-acao': 'expediente-depois', onclick: () => { expedienteAdiado.set(quem, { id: ch.id, ate: Date.now() + 120000 }); fundo.remove(); } }, 'Daqui a pouco (2 min)'),
          CE.el('button', { class: 'botao', 'data-acao': 'ir-trabalhar', onclick: () => { fundo.remove(); CE.janelas.abrir('expediente'); } }, '💼 Ir trabalhar agora ▶'))));
    document.body.append(fundo);
    CE.emitir('sala:expediente', { id: ch.id, area: ch.area });
    CE.voz.falar(`Comunicado urgente do RH! ${nome}, o RH chamou você para prestar o seu horário de trabalho ${ch.local}.`);
  }

  // Monitoria: o colega monitor avisou que vem ajudar (uma vez por pedido de ajuda).
  let monitorAvisado = null;
  function avisarMonitor(nome) {
    if (!nome) { monitorAvisado = null; return; }
    if (monitorAvisado === nome) return;
    monitorAvisado = nome;
    CE.avisar(`💁 ${nome}, monitor(a) da turma, está vindo te ajudar!`);
    CE.voz.falar(`${nome} está vindo te ajudar.`);
    CE.emitir('sala:monitor-vindo', { nome });
  }

  // Sem resposta do instrutor por uns 20 s (3 tentativas), a pausa sai sozinha: o aluno não fica com a tela travada.
  let falhasSeguidas = 0;
  let geracao = 0; // muda ao entrar e ao sair: resposta de uma presença antiga é ignorada
  async function avisar() {
    if (!CE.sessao.usuario) return;
    const minha = geracao;
    try {
      const r = await CE.api.chamar('sala:presenca', atividade());
      if (minha !== geracao || !CE.sessao.usuario) return;
      falhasSeguidas = 0;
      marcarRede(true);
      pausar(!!r.pausada);
      mostrarMensagens(r.mensagens || (r.mensagem ? [r.mensagem] : []));
      if (r.corrida && !document.getElementById('tela-pausa')) convidarParaCorrida(r.corrida);
      if (r.gincana && !document.getElementById('tela-pausa')) convidarParaGincana(r.gincana);
      if (r.negocio && !document.getElementById('tela-pausa')) convidarParaNegocio(r.negocio);
      if (r.praca && !document.getElementById('tela-pausa')) convidarParaPraca(r.praca);
      if (r.expediente && !document.getElementById('tela-pausa')) chamarParaExpediente(r.expediente);
      avisarMonitor(r.ajudante);
    } catch (e) {
      if (minha !== geracao) return;
      marcarRede(false, e.message);
      if (++falhasSeguidas >= 3) pausar(false);
    }
  }

  CE.sala = {
    async iniciar() {
      clearInterval(timer);
      geracao++;
      const st = await CE.api.chamar('sala:status').catch(() => ({ modo: 'local' }));
      const icone = $('status-rede');
      if (icone) {
        icone.hidden = st.modo === 'local';
        icone.dataset.titulo = st.modo === 'servidor' ? 'Computador do instrutor: atendendo a sala pela rede' : `Computador de aluno: ligado ao instrutor (${st.servidor})`;
        icone.title = icone.dataset.titulo;
      }
      await avisar();
      timer = setInterval(avisar, 8000);
    },
    // Ao sair: a pausa e a mensagem do instrutor não ficam na frente da tela de entrada.
    parar() { clearInterval(timer); geracao++; ajudaEm = 0; pausar(false); document.querySelectorAll('.sala-mensagem, .corrida-convite, .gincana-convite, .negocio-convite, .praca-convite, .expediente-chamado').forEach((d) => d.remove()); },
    avisarAgora: avisar,
    // "Não entendi": avisa o instrutor na hora (sem esperar a próxima presença).
    pedirAjuda() { ajudaEm = Date.now(); avisar(); },
    ajudaResolvida() { if (!ajudaEm) return; ajudaEm = 0; avisar(); }, // o pedido sai da Sala ao vivo na hora
  };

  // ---------- Janela "Rede da sala" (na tela de entrada) ----------
  const MODOS = [
    ['local', '🖥️', 'Este computador sozinho', 'Os dados dos alunos ficam neste computador mesmo.'],
    ['servidor', '👨‍🏫', 'Computador do INSTRUTOR', 'Guarda os dados de todos os alunos. Os outros computadores da sala se ligam nele pelo cabo de rede.'],
    ['aluno', '👩‍🎓', 'Computador de ALUNO', 'O aluno entra e salva tudo no computador do instrutor. Assim ele pode sentar em qualquer computador.'],
  ];
  CE.abrirRedeSala = async function (aoMudar) {
    const atual = await CE.api.chamar('sala:ler');
    let modo = atual.modo;
    const area = CE.el('div', { class: 'sala-detalhes' });
    const erro = CE.el('p', { class: 'login-erro' });
    const endereco = CE.el('input', { class: 'campo', 'data-campo': 'endereco', placeholder: 'Endereço do computador do instrutor (ex.: 192.168.0.10)', value: atual.servidor || '' });
    const codigo = CE.el('input', { class: 'campo', 'data-campo': 'codigo', inputmode: 'numeric', maxlength: '6', placeholder: 'Código da sala (6 números)' });
    const codigoAtual = CE.el('input', { class: 'campo', 'data-campo': 'codigo-atual', inputmode: 'numeric', maxlength: '6', placeholder: 'Código atual da sala' });
    const achados = CE.el('div', { class: 'sala-achados' });
    const opcoes = CE.el('div', { class: 'sala-modos' }, ...MODOS.map(([id, icone, nome, texto]) => CE.el('button', {
      class: 'sala-modo' + (id === modo ? ' escolhido' : ''), 'data-modo': id,
      onclick: (e) => { modo = id; opcoes.querySelectorAll('.sala-modo').forEach((b) => b.classList.toggle('escolhido', b === e.currentTarget)); desenhar(); },
    }, CE.el('span', { class: 'sala-modo-icone' }, icone), CE.el('b', {}, nome), CE.el('small', {}, texto))));
    function desenhar() {
      erro.textContent = '';
      const partes = [];
      if (modo === 'servidor' && atual.modo === 'servidor') {
        partes.push(CE.el('div', { class: 'sala-info' },
          CE.el('p', {}, 'Nos computadores dos alunos, escolha "Computador de ALUNO" e use:'),
          CE.el('p', {}, 'Endereço deste computador: ', CE.el('b', { 'data-ips': '' }, atual.ips.length ? atual.ips.join(' ou ') : '(sem rede)')),
          CE.el('p', {}, 'Código da sala: ', CE.el('b', { class: 'sala-codigo', 'data-codigo-sala': '' }, atual.codigo))));
      } else if (modo === 'servidor') {
        partes.push(CE.el('p', { class: 'sala-dica' }, 'Depois de salvar, aparecem o endereço deste computador e o código da sala para configurar os computadores dos alunos.'));
      }
      if (modo === 'aluno') {
        partes.push(CE.el('button', { class: 'botao secundario', 'data-acao': 'procurar-instrutor', onclick: async (e) => {
          e.currentTarget.disabled = true;
          achados.replaceChildren(CE.el('p', {}, '🔎 Procurando o computador do instrutor na rede…'));
          const lista = await CE.api.chamar('sala:procurar').catch(() => []);
          e.target.disabled = false;
          achados.replaceChildren(...(lista.length ? lista.map((s) => CE.el('button', { class: 'chip', 'data-achado': s.endereco, onclick: () => { endereco.value = `${s.endereco}:${s.porta}`; } }, `👨‍🏫 ${s.nome} (${s.endereco})`))
            : [CE.el('p', {}, 'Não achei. Confira se o computador do instrutor está ligado com o Computador Escola aberto, ou escreva o endereço abaixo.')]));
        } }, '🔎 Procurar o computador do instrutor'), achados, endereco, codigo);
      }
      if (atual.protegido && modo !== atual.modo) partes.push(CE.el('p', { class: 'sala-dica' }, 'Para mudar, digite o código atual da sala:'), codigoAtual);
      area.replaceChildren(...partes);
    }
    desenhar();
    const fundo = CE.el('div', { class: 'dialogo-fundo' },
      CE.el('div', { class: 'dialogo largo sala-dialogo' },
        CE.el('p', {}, '🖧 Rede da sala de aula'),
        CE.el('p', { class: 'sala-dica' }, `Este computador: ${atual.nomePc}`),
        opcoes, area, erro,
        CE.el('div', { class: 'dialogo-botoes' },
          CE.el('button', { class: 'botao secundario', onclick: () => fundo.remove() }, 'Fechar'),
          CE.el('button', { class: 'botao', 'data-acao': 'salvar-rede', onclick: async (e) => {
            erro.textContent = '';
            e.currentTarget.disabled = true;
            try {
              await CE.api.chamar('sala:salvar', { modo, servidor: endereco.value, codigo: codigo.value.trim(), codigoAtual: codigoAtual.value.trim() });
              fundo.remove();
              CE.avisar(modo === 'local' ? '🖥️ Este computador agora funciona sozinho.' : modo === 'servidor' ? '👨‍🏫 Este é o computador do instrutor. Abra "Rede da sala" de novo para ver o código.' : '👩‍🎓 Computador de aluno ligado ao instrutor!');
              if (aoMudar) aoMudar();
            } catch (er) { erro.textContent = er.message; }
            e.target.disabled = false;
          } }, 'Salvar'))));
    document.body.append(fundo);
  };

  // Com a tela pausada, o teclado também fica parado.
  document.addEventListener('keydown', (e) => { if ($('tela-pausa')) { e.preventDefault(); e.stopPropagation(); } }, true);

  document.addEventListener('DOMContentLoaded', () => {
    const icone = $('status-rede');
    if (icone) icone.addEventListener('click', () => CE.avisar(icone.title));
  });
})();
