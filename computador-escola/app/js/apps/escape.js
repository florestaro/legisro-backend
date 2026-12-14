// Escape Room da Praça Escola: "Fuga da Sala de Informática". O aluno está trancado numa sala e explora os objetos:
// cada um esconde um cadeado (computador, arquivo, celular, cofre e a porta). Ele abre os 5 em qualquer ordem, em
// 10 minutos; quanto mais tempo sobra, mais reais ganha no Banco dos Jogos. As regras e o gabarito ficam no servidor
// da sala (app/js/escape-regras.js); aqui só aparece a sala.
window.CE = window.CE || {};

(function () {
  const seg = (ms) => Math.max(0, Math.ceil(ms / 1000));
  const mmss = (ms) => { const s = seg(ms); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const reais = (c) => `R$ ${((Number(c) || 0) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const falar = (t, v = 0.95) => { if (CE.voz && CE.voz.disponivel && CE.voz.disponivel()) CE.voz.falar(t, { forcar: true, velocidade: v }); };
  const SVGNS = 'http://www.w3.org/2000/svg';

  // Onde cada objeto fica na sala (em % da largura e da altura) e como ele se chama.
  const OBJETOS = {
    atalhos: { emoji: '🖥️', nome: 'Computador do professor', x: 27, y: 25, l: 17, a: 30 },
    arquivos: { emoji: '🗄️', nome: 'Arquivo de pastas', x: 4, y: 26, l: 15, a: 42 },
    golpe: { emoji: '📱', nome: 'Celular esquecido', x: 47, y: 38, l: 10, a: 18 },
    planilha: { emoji: '🔢', nome: 'Cofre da escola', x: 58, y: 38, l: 14, a: 30 },
    cifra: { emoji: '🚪', nome: 'A porta', x: 80, y: 12, l: 16, a: 62 },
  };

  // O fundo da sala, desenhado em SVG: parede, janela, piso, mesa, cofre e porta (a porta clara quando tudo abre).
  function fundo(livre) {
    const s = (nome, atr = {}, filhos = []) => { const e = document.createElementNS(SVGNS, nome); for (const k in atr) e.setAttribute(k, atr[k]); filhos.forEach((f) => e.appendChild(f)); return e; };
    const svg = s('svg', { viewBox: '0 0 800 460', class: 'esc-fundo', 'aria-hidden': 'true', preserveAspectRatio: 'none' });
    const defs = s('defs', {}, [
      s('linearGradient', { id: 'esc-parede', x1: 0, y1: 0, x2: 0, y2: 1 }, [s('stop', { offset: '0', 'stop-color': '#1b2640' }), s('stop', { offset: '1', 'stop-color': '#34466e' })]),
      s('linearGradient', { id: 'esc-piso', x1: 0, y1: 0, x2: 0, y2: 1 }, [s('stop', { offset: '0', 'stop-color': '#5b3d2e' }), s('stop', { offset: '1', 'stop-color': '#3a2619' })]),
      s('radialGradient', { id: 'esc-luz', cx: '50%', cy: '0%', r: '80%' }, [s('stop', { offset: '0', 'stop-color': '#fff4c2', 'stop-opacity': '.55' }), s('stop', { offset: '1', 'stop-color': '#fff4c2', 'stop-opacity': '0' })]),
      s('linearGradient', { id: 'esc-saida', x1: 0, y1: 0, x2: 0, y2: 1 }, [s('stop', { offset: '0', 'stop-color': '#fff8c4' }), s('stop', { offset: '1', 'stop-color': '#ffd54f' })]),
    ]);
    svg.appendChild(defs);
    svg.appendChild(s('rect', { x: 0, y: 0, width: 800, height: 300, fill: 'url(#esc-parede)' }));
    // faixa de rodapé e piso de tábuas
    svg.appendChild(s('rect', { x: 0, y: 292, width: 800, height: 14, fill: '#22304f' }));
    svg.appendChild(s('rect', { x: 0, y: 306, width: 800, height: 154, fill: 'url(#esc-piso)' }));
    for (let i = 0; i < 10; i++) svg.appendChild(s('line', { x1: i * 90, y1: 306, x2: i * 90 - 60 + i * 12, y2: 460, stroke: '#2b1b12', 'stroke-width': 1.5, opacity: '.55' }));
    // janela com a noite lá fora
    svg.appendChild(s('rect', { x: 300, y: 36, width: 150, height: 120, rx: 4, fill: '#0e1730', stroke: '#8fa3c9', 'stroke-width': 6 }));
    svg.appendChild(s('line', { x1: 375, y1: 36, x2: 375, y2: 156, stroke: '#8fa3c9', 'stroke-width': 4 }));
    svg.appendChild(s('line', { x1: 300, y1: 96, x2: 450, y2: 96, stroke: '#8fa3c9', 'stroke-width': 4 }));
    svg.appendChild(s('circle', { cx: 420, cy: 70, r: 14, fill: '#f5f1c9' }));
    [[320, 60], [345, 120], [400, 130], [330, 90], [430, 110]].forEach(([x, y]) => svg.appendChild(s('circle', { cx: x, cy: y, r: 1.8, fill: '#fff' })));
    // relógio de parede e quadro
    svg.appendChild(s('circle', { cx: 230, cy: 70, r: 26, fill: '#eceff1', stroke: '#455a64', 'stroke-width': 4 }));
    svg.appendChild(s('line', { x1: 230, y1: 70, x2: 230, y2: 54, stroke: '#263238', 'stroke-width': 3 }));
    svg.appendChild(s('line', { x1: 230, y1: 70, x2: 242, y2: 74, stroke: '#263238', 'stroke-width': 3 }));
    svg.appendChild(s('rect', { x: 500, y: 52, width: 90, height: 64, fill: '#2e7d32', stroke: '#6d4c41', 'stroke-width': 5 }));
    svg.appendChild(s('text', { x: 545, y: 90, 'text-anchor': 'middle', fill: '#e8f5e9', 'font-size': 18, 'font-family': 'monospace' }, [document.createTextNode('Ctrl+C')]));
    // a porta (vira luz quando tudo abre)
    svg.appendChild(s('rect', { x: 628, y: 70, width: 150, height: 236, rx: 6, fill: livre ? 'url(#esc-saida)' : '#6d4c41', stroke: '#3e2723', 'stroke-width': 6 }));
    if (!livre) {
      svg.appendChild(s('rect', { x: 644, y: 88, width: 118, height: 82, rx: 4, fill: '#7d5a4d', stroke: '#4e342e', 'stroke-width': 3 }));
      svg.appendChild(s('rect', { x: 644, y: 186, width: 118, height: 104, rx: 4, fill: '#7d5a4d', stroke: '#4e342e', 'stroke-width': 3 }));
      svg.appendChild(s('circle', { cx: 752, cy: 190, r: 7, fill: '#ffca28' }));
    }
    // o cofre
    svg.appendChild(s('rect', { x: 452, y: 214, width: 110, height: 92, rx: 6, fill: '#546e7a', stroke: '#263238', 'stroke-width': 5 }));
    svg.appendChild(s('circle', { cx: 507, cy: 252, r: 22, fill: '#78909c', stroke: '#263238', 'stroke-width': 4 }));
    svg.appendChild(s('line', { x1: 507, y1: 252, x2: 507, y2: 236, stroke: '#eceff1', 'stroke-width': 3 }));
    // a mesa
    svg.appendChild(s('rect', { x: 150, y: 236, width: 290, height: 16, rx: 3, fill: '#8d6e63', stroke: '#4e342e', 'stroke-width': 3 }));
    svg.appendChild(s('rect', { x: 164, y: 252, width: 12, height: 58, fill: '#6d4c41' }));
    svg.appendChild(s('rect', { x: 414, y: 252, width: 12, height: 58, fill: '#6d4c41' }));
    // tapete e a luz que cai do teto
    svg.appendChild(s('ellipse', { cx: 400, cy: 400, rx: 250, ry: 38, fill: '#7b1f2e', opacity: '.55' }));
    svg.appendChild(s('polygon', { points: '320,0 480,0 640,300 160,300', fill: 'url(#esc-luz)' }));
    return svg;
  }

  CE.registrarApp({
    id: 'escape', nome: 'Escape Room', icone: '🔐', semIcone: true, largura: 860, altura: 690,
    abrir(corpo) {
      corpo.classList.add('esc-app');
      const el = (...a) => CE.el(...a);
      let E = null, fechou = false, ocupado = false, tAtual = 0, aviso = '', falouFim = false, painel = null, rascunho = {};
      const erro = (e) => CE.avisar((e && e.message) || 'Não deu certo agora.');
      const chamar = (canal, ...args) => CE.api.chamar(canal, ...args);
      function usar(estado) { E = estado; tAtual = Date.now(); desenhar(); }
      async function atualizar() {
        if (ocupado || fechou) return;
        ocupado = true;
        try {
          const novo = await chamar('escape:estado');
          const mudou = !E || !!E.fim !== !!novo.fim || (E.sessao || '') !== (novo.sessao || '') || E.etapa !== novo.etapa;
          if (mudou) usar(novo); else { E = novo; tAtual = Date.now(); }
        } catch (e) { /* tenta de novo */ } finally { ocupado = false; }
      }
      const resta = () => (E && E.sessao && !E.fim ? Math.max(0, E.resta - (Date.now() - tAtual)) : 0);

      // ---------- tela de entrada ----------
      function inicio() {
        const f = (E && E.regras && E.regras.faixas) || [];
        return [el('div', { class: 'esc-capa', 'data-esc': 'inicio' }, el('div', { class: 'esc-porta' }, '🚪🔒'), el('h2', {}, 'Fuga da Sala de Informática'),
          el('p', {}, 'O professor foi almoçar e a porta da sala trancou! Explore a sala: o computador, o arquivo, o celular, o cofre e a porta escondem 5 cadeados. Abra todos, na ordem que quiser, em 10 minutos.')),
          el('ul', { class: 'esc-regras' },
            el('li', {}, '⏱️ Quanto mais tempo sobrar no relógio quando você escapar, mais reais você ganha.'),
            el('li', {}, `❌ Cada resposta errada tira ${seg(E ? E.penalidade : 15000)} segundos.`),
            el('li', {}, `💡 Cada dica tira ${seg(E ? E.custoDica : 30000)} segundos. Use só se precisar.`),
            el('li', {}, '🔁 Você pode jogar de novo: os cadeados mudam a cada vez.')),
          el('table', { class: 'esc-faixas' }, el('thead', {}, el('tr', {}, el('th', {}, 'Tempo que sobrou'), el('th', {}, 'Prêmio'))),
            el('tbody', {}, ...f.map((x) => el('tr', {}, el('td', {}, x.de >= 0.01 ? `mais de ${Math.round(x.de * 100)}% do relógio` : 'qualquer sobra'), el('td', {}, `${x.nome}: ${reais(x.valor)}`))),
              el('tr', {}, el('td', {}, `Não escapou (abriu ${E ? E.regras.minParticipacao : 2}+ cadeados)`), el('td', {}, `Participou: ${reais(E ? E.regras.participacao : 50)}`)))),
          el('p', { class: 'esc-nota' }, `Limite de ${reais(E ? E.regras.limiteDia : 2000)} por dia no Escape Room. O dinheiro vai para o 🏆 Banco dos Jogos.`),
          el('button', { class: 'botao grande', type: 'button', 'data-acao': 'esc-entrar', onclick: entrar }, '🔐 Entrar na sala')];
      }
      async function entrar() {
        falar('Atenção! A porta da sala trancou. Você tem dez minutos para abrir cinco cadeados. Explore a sala: clique no computador, no arquivo, no celular, no cofre e na porta. Quanto mais rápido você escapar, mais dinheiro você ganha no Banco dos Jogos. Boa sorte!');
        falouFim = false; painel = null; aviso = ''; rascunho = {};
        try { usar(await chamar('escape:iniciar')); } catch (e) { erro(e); }
      }

      // ---------- a sala ----------
      function topo() {
        return el('div', { class: 'esc-topo' },
          el('span', { class: 'esc-contador', 'data-esc': 'contador' }, `🔓 ${E.etapa} de ${E.total}`),
          el('span', { class: 'esc-tempo', 'data-esc': 'tempo' }, `⏱️ ${mmss(resta())}`),
          el('div', { class: 'esc-barra' }, el('i', { 'data-esc': 'barra', style: `width:${Math.min(100, resta() / E.duracao * 100)}%` })));
      }
      function sala() {
        const livre = E.etapa >= E.total;
        const cena = el('div', { class: 'esc-cena' + (painel ? ' com-painel' : ''), 'data-esc': 'jogo' }, fundo(livre));
        for (const c of E.cadeados) {
          const o = OBJETOS[c.id] || { emoji: '❓', nome: c.titulo, x: 10, y: 10, l: 12, a: 20 };
          const dica = c.dica ? ' (com dica)' : '';
          cena.appendChild(el('button', {
            class: 'esc-obj' + (c.aberto ? ' aberto' : ''), type: 'button', 'data-esc-obj': c.id, 'aria-label': `${o.nome}${c.aberto ? ', cadeado aberto' : ', cadeado fechado'}${dica}`,
            style: `left:${o.x}%;top:${o.y}%;width:${o.l}%;height:${o.a}%`, onclick: () => { painel = c.id; aviso = ''; desenhar(); },
          }, el('span', { class: 'em' }, o.emoji), el('span', { class: 'rot' }, o.nome), el('span', { class: 'tr' }, c.aberto ? '🔓' : '🔒')));
        }
        if (painel) cena.appendChild(cartao(E.cadeados.find((c) => c.id === painel)));
        return cena;
      }
      function cartao(c) {
        const o = OBJETOS[c.id] || {};
        const partes = [el('h3', {}, `${o.emoji || ''} ${c.titulo}`), el('p', { class: 'esc-enunciado' }, c.enunciado)];
        if (c.itens) partes.push(el('ul', { class: 'esc-itens' }, ...c.itens.map((t) => el('li', {}, t))));
        if (c.tabela) partes.push(el('table', { class: 'esc-tabela' }, el('thead', {}, el('tr', {}, el('th', {}, 'Item'), el('th', {}, 'Quantidade'), el('th', {}, 'Preço'))), el('tbody', {}, ...c.tabela.map((l) => el('tr', {}, ...l.map((x) => el('td', {}, x)))))));
        if (c.alfabeto) partes.push(el('div', { class: 'esc-alfabeto', 'aria-label': 'Alfabeto' }, ...c.alfabeto.split('').map((l) => el('span', {}, l))));
        if (c.dica) partes.push(el('p', { class: 'esc-dica', 'data-esc': 'dica' }, '💡 ' + c.dica));
        if (c.aberto) partes.push(el('p', { class: 'esc-aberto' }, '🔓 Este cadeado já está aberto!'));
        else if (c.tipo === 'opcao') partes.push(el('div', { class: 'esc-opcoes' }, ...c.opcoes.map((x) => el('button', { class: 'botao', type: 'button', 'data-esc-opcao': x, onclick: () => tentar(c, x) }, `É a ${x}`))));
        else {
          const campo = el('input', { class: 'campo grande esc-campo', type: 'text', inputmode: c.tipo === 'numero' ? 'numeric' : 'text', autocomplete: 'off', maxlength: c.tamanho || 8, placeholder: c.tipo === 'numero' ? 'Digite o número' : `${c.tamanho} letras`, 'data-esc': 'resposta', 'aria-label': 'Resposta do cadeado', value: rascunho[c.id] || '' });
          campo.addEventListener('input', () => { rascunho[c.id] = campo.value; const a = corpo.querySelector('[data-esc="erro"]'); if (a) a.textContent = ''; aviso = ''; });
          campo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); tentar(c, campo.value); } });
          partes.push(el('div', { class: 'esc-resp' }, campo, el('button', { class: 'botao', type: 'button', 'data-acao': 'esc-abrir', onclick: () => tentar(c, campo.value) }, '🔓 Abrir cadeado')));
          setTimeout(() => campo.focus(), 30);
        }
        partes.push(el('p', { class: 'esc-aviso', 'data-esc': 'erro', role: 'status' }, aviso));
        partes.push(el('div', { class: 'esc-pe' },
          el('button', { class: 'botao secundario', type: 'button', 'data-acao': 'esc-voltar', onclick: () => { painel = null; aviso = ''; desenhar(); } }, '↩️ Voltar à sala'),
          c.aberto ? null : el('button', { class: 'botao secundario', type: 'button', 'data-acao': 'esc-dica', disabled: !!c.dica, onclick: () => pedirDica(c) }, `💡 Dica (−${seg(E.custoDica)} s)`)));
        return el('div', { class: 'esc-painel', 'data-esc': 'painel', 'data-cadeado': c.id }, el('div', { class: 'esc-sala' }, ...partes));
      }
      async function tentar(c, valor) {
        if (ocupado || !E) return;
        if (!String(valor).trim()) { aviso = 'Digite a resposta antes de abrir.'; return desenhar(); }
        ocupado = true;
        try {
          const r = await chamar('escape:tentar', { id: c.id, resposta: valor });
          if (r && r.estado) {
            if (r.certo) { aviso = ''; painel = null; CE.avisar && CE.avisar('🔓 Cadeado aberto!'); }
            else if (r.certo === false) aviso = `❌ Não é essa. Você perdeu ${seg(E.penalidade)} segundos. Tente de novo!`;
            usar(r.estado);
          }
        } catch (e) { erro(e); } finally { ocupado = false; }
      }
      async function pedirDica(c) { if (ocupado) return; ocupado = true; try { usar(await chamar('escape:dica', { id: c.id })); } catch (e) { erro(e); } finally { ocupado = false; } }
      async function desistir() { if (ocupado) return; ocupado = true; try { painel = null; usar(await chamar('escape:desistir')); } catch (e) { erro(e); } finally { ocupado = false; } }

      function resultado() {
        const R = E.resultado || {};
        const escapou = R.motivo === 'escapou';
        if (!falouFim) {
          falouFim = true;
          falar(escapou ? `Você escapou! Sobraram ${seg(R.sobrou)} segundos. Confira o seu saldo no Banco dos Jogos, ao lado do coreto, no meio da praça.` : 'O tempo acabou, mas você aprendeu. Tente de novo!');
        }
        return [el('div', { class: 'esc-resultado ' + (escapou ? 'bom' : ''), 'data-esc': 'resultado' },
          el('div', { class: 'esc-porta' }, escapou ? '🚪✅' : '🚪🔒'),
          el('h2', {}, escapou ? '🎉 Você escapou!' : R.motivo === 'tempo' ? '⏰ O tempo acabou' : '🏳️ Você desistiu'),
          el('p', {}, escapou ? `Tempo: ${mmss(R.gasto)} · Sobraram ${mmss(R.sobrou)} · Erros: ${E.erros} · Dicas: ${E.dicas}.` : `Você abriu ${R.cadeados} de ${E.total} cadeados.`),
          R.faixa ? el('p', { class: 'esc-faixa' }, `${R.faixa}: ${R.pago > 0 ? `${reais(R.pago)} no Banco dos Jogos` : R.centavos > 0 ? 'seu limite de hoje no Escape Room já foi atingido' : ''}`) : el('p', {}, 'Dessa vez não deu para ganhar prêmio. Abra pelo menos 2 cadeados na próxima.'),
          el('div', { class: 'esc-pe' },
            el('button', { class: 'botao', type: 'button', 'data-acao': 'esc-banco', onclick: () => CE.janelas && CE.janelas.abrir('bancojogos') }, '🏆 Abrir o Banco dos Jogos'),
            el('button', { class: 'botao secundario', type: 'button', 'data-acao': 'esc-de-novo', onclick: entrar }, '🔁 Jogar de novo (cadeados novos)')))];
      }

      function desenhar() {
        if (fechou) return;
        corpo.textContent = '';
        if (!E || !E.sessao) corpo.append(...inicio());
        else if (E.fim) corpo.append(...resultado());
        else corpo.append(topo(), sala(), el('div', { class: 'esc-rodape' }, el('span', {}, 'Clique nos objetos da sala para ver os cadeados.'), el('button', { class: 'botao secundario', type: 'button', 'data-acao': 'esc-desistir', onclick: desistir }, '🏳️ Desistir')));
      }

      // o relógio anda sozinho na tela; de tempos em tempos confere com o servidor (que decide quando o tempo acaba)
      const relogio = setInterval(() => {
        if (fechou || !E || !E.sessao || E.fim) return;
        const r = resta();
        const t = corpo.querySelector('[data-esc="tempo"]'), b = corpo.querySelector('[data-esc="barra"]');
        if (t) { t.textContent = `⏱️ ${mmss(r)}`; t.classList.toggle('urgente', r < 60000); }
        if (b) b.style.width = `${Math.min(100, r / E.duracao * 100)}%`;
        if (r <= 0) atualizar();
      }, 250);
      const conferir = setInterval(() => { if (E && E.sessao && !E.fim) atualizar(); }, 8000);
      atualizar();
      return { aoFechar() { fechou = true; clearInterval(relogio); clearInterval(conferir); CE.voz && CE.voz.parar && CE.voz.parar(); return true; } };
    },
  });
})();
