// Escape Room da Praça Escola: "Fuga da Sala de Informática". O aluno tem 10 minutos para abrir 5 cadeados com o que
// aprendeu no curso. Quanto mais tempo sobra, mais reais ele ganha no Banco dos Jogos. As regras e o gabarito ficam
// no servidor da sala (app/js/escape-regras.js); aqui só aparece a tela.
window.CE = window.CE || {};

(function () {
  const seg = (ms) => Math.max(0, Math.ceil(ms / 1000));
  const mmss = (ms) => { const s = seg(ms); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const reais = (c) => `R$ ${((Number(c) || 0) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const falar = (t, v = 0.95) => { if (CE.voz && CE.voz.disponivel && CE.voz.disponivel()) CE.voz.falar(t, { forcar: true, velocidade: v }); };

  CE.registrarApp({
    id: 'escape', nome: 'Escape Room', icone: '🔐', semIcone: true, largura: 820, altura: 660,
    abrir(corpo) {
      corpo.classList.add('esc-app');
      const el = (...a) => CE.el(...a);
      let E = null, fechou = false, ocupado = false, tAtual = 0, aviso = '', falouFim = false, vistaEtapa = -1;
      const erro = (e) => CE.avisar((e && e.message) || 'Não deu certo agora.');

      async function chamar(canal, ...args) {
        const r = await CE.api.chamar(canal, ...args);
        return r;
      }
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

      function inicio() {
        const f = (E && E.regras && E.regras.faixas) || [];
        return [el('div', { class: 'esc-capa', 'data-esc': 'inicio' }, el('div', { class: 'esc-porta' }, '🚪🔒'), el('h2', {}, 'Fuga da Sala de Informática'),
          el('p', {}, 'O professor foi almoçar e a porta da sala trancou! Você tem 10 minutos para abrir 5 cadeados usando o que aprendeu no curso: atalhos, arquivos, golpes, contas de planilha e uma mensagem cifrada.')),
          el('ul', { class: 'esc-regras' },
            el('li', {}, '⏱️ Quanto mais tempo sobrar no relógio quando você escapar, mais reais você ganha.'),
            el('li', {}, `❌ Cada resposta errada tira ${seg(E ? E.penalidade : 15000)} segundos.`),
            el('li', {}, `💡 Cada dica tira ${seg(E ? E.custoDica : 30000)} segundos. Use só se precisar.`),
            el('li', {}, '🔁 Você pode jogar de novo: os cadeados mudam a cada vez.')),
          el('table', { class: 'esc-faixas' }, el('thead', {}, el('tr', {}, el('th', {}, 'Tempo que sobrou'), el('th', {}, 'Prêmio'))),
            el('tbody', {}, ...f.map((x) => el('tr', {}, el('td', {}, `${Math.round(x.de * 100) >= 1 ? 'mais de ' + Math.round(x.de * 100) + '% do relógio' : 'qualquer sobra'}`), el('td', {}, `${x.nome}: ${reais(x.valor)}`))),
              el('tr', {}, el('td', {}, `Não escapou (abriu ${E ? E.regras.minParticipacao : 2}+ cadeados)`), el('td', {}, `Participou: ${reais(E ? E.regras.participacao : 50)}`)))),
          el('p', { class: 'esc-nota' }, `Limite de ${reais(E ? E.regras.limiteDia : 2000)} por dia no Escape Room. O dinheiro vai para o 🏆 Banco dos Jogos.`),
          el('button', { class: 'botao grande', type: 'button', 'data-acao': 'esc-entrar', onclick: entrar }, '🔐 Entrar na sala')];
      }
      async function entrar() {
        falar('Atenção! A porta da sala trancou. Você tem dez minutos para abrir cinco cadeados. Quanto mais rápido você escapar, mais dinheiro você ganha no Banco dos Jogos. Boa sorte!');
        falouFim = false; vistaEtapa = -1; aviso = '';
        try { usar(await chamar('escape:iniciar')); } catch (e) { erro(e); }
      }

      function cabecalho() {
        const total = E.total, cheios = E.etapa;
        return el('div', { class: 'esc-topo' },
          el('div', { class: 'esc-cadeados', 'data-esc': 'cadeados' }, ...Array.from({ length: total }, (_, i) => el('span', { class: i < cheios ? 'aberto' : i === cheios ? 'agora' : '' }, i < cheios ? '🔓' : '🔒'))),
          el('div', { class: 'esc-relogio' }, el('span', { class: 'esc-tempo', 'data-esc': 'tempo' }, `⏱️ ${mmss(resta())}`), el('div', { class: 'esc-barra' }, el('i', { 'data-esc': 'barra', style: `width:${Math.min(100, resta() / E.duracao * 100)}%` }))));
      }
      function cadeado() {
        const c = E.cadeado;
        const partes = [el('h3', {}, `${c.icone} ${c.titulo}`), el('p', { class: 'esc-enunciado' }, c.enunciado)];
        if (c.itens) partes.push(el('ul', { class: 'esc-itens' }, ...c.itens.map((t) => el('li', {}, t))));
        if (c.tabela) partes.push(el('table', { class: 'esc-tabela' }, el('thead', {}, el('tr', {}, el('th', {}, 'Item'), el('th', {}, 'Quantidade'), el('th', {}, 'Preço'))), el('tbody', {}, ...c.tabela.map((l) => el('tr', {}, ...l.map((x) => el('td', {}, x)))))));
        if (c.alfabeto) partes.push(el('div', { class: 'esc-alfabeto', 'aria-label': 'Alfabeto' }, ...c.alfabeto.split('').map((l) => el('span', {}, l))));
        if (E.dica) partes.push(el('p', { class: 'esc-dica', 'data-esc': 'dica' }, '💡 ' + E.dica));
        let campo = null;
        const enviar = (valor) => tentar(valor);
        if (c.tipo === 'opcao') {
          partes.push(el('div', { class: 'esc-opcoes' }, ...c.opcoes.map((o) => el('button', { class: 'botao', type: 'button', 'data-esc-opcao': o, onclick: () => enviar(o) }, `É a ${o}`))));
        } else {
          campo = el('input', { class: 'campo grande esc-campo', type: 'text', inputmode: c.tipo === 'numero' ? 'numeric' : 'text', autocomplete: 'off', maxlength: c.tamanho || 8, placeholder: c.tipo === 'numero' ? 'Digite o número' : c.tamanho ? `${c.tamanho} letras` : 'Resposta', 'data-esc': 'resposta', 'aria-label': 'Resposta do cadeado' });
          campo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); enviar(campo.value); } });
          partes.push(el('div', { class: 'esc-resp' }, campo, el('button', { class: 'botao', type: 'button', 'data-acao': 'esc-abrir', onclick: () => enviar(campo.value) }, '🔓 Abrir cadeado')));
        }
        partes.push(el('p', { class: 'esc-aviso', 'data-esc': 'erro', role: 'status' }, aviso));
        partes.push(el('div', { class: 'esc-pe' },
          el('button', { class: 'botao secundario', type: 'button', 'data-acao': 'esc-dica', disabled: !!E.dica, onclick: pedirDica }, `💡 Dica (−${seg(E.custoDica)} s)`),
          el('button', { class: 'botao secundario', type: 'button', 'data-acao': 'esc-desistir', onclick: desistir }, '🏳️ Desistir')));
        return { partes, campo };
      }
      async function tentar(valor) {
        if (ocupado || !E || !E.cadeado) return;
        if (!String(valor).trim()) { aviso = 'Digite a resposta antes de abrir.'; return desenhar(); }
        ocupado = true;
        try {
          const r = await chamar('escape:tentar', { etapa: E.etapa, resposta: valor });
          if (r && r.estado) {
            if (r.certo) { aviso = ''; CE.avisar && CE.avisar('🔓 Cadeado aberto!'); }
            else if (r.certo === false) aviso = `❌ Não é essa. Você perdeu ${seg(E.penalidade)} segundos. Tente de novo!`;
            usar(r.estado);
          }
        } catch (e) { erro(e); } finally { ocupado = false; }
      }
      async function pedirDica() { if (ocupado) return; ocupado = true; try { usar(await chamar('escape:dica')); } catch (e) { erro(e); } finally { ocupado = false; } }
      async function desistir() { if (ocupado) return; ocupado = true; try { aviso = ''; usar(await chamar('escape:desistir')); } catch (e) { erro(e); } finally { ocupado = false; }
      }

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
        const velho = corpo.querySelector('[data-esc="resposta"]');
        const digitado = velho && E && E.etapa === vistaEtapa ? velho.value : '';
        corpo.textContent = '';
        let campo = null;
        if (!E || !E.sessao) corpo.append(...inicio());
        else if (E.fim) corpo.append(...resultado());
        else {
          const c = cadeado(); campo = c.campo;
          corpo.append(cabecalho(), el('div', { class: 'esc-sala', 'data-esc': 'jogo' }, ...c.partes));
        }
        if (campo) { if (digitado) campo.value = digitado; vistaEtapa = E.etapa; setTimeout(() => campo.focus(), 30); }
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
