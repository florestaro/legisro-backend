// "RH": a seleção da turma para uma vaga (regras em app/js/rh-regras.js, que roda no computador do instrutor). O aluno
// entra na sala ("aguardando a entrada de todos"), faz as 5 provas no mesmo relógio da turma (ditado narrado pelo
// Professor Escola, digitação, conferência de registros, contas do balcão e atendimento) e vê se foi contratado.
// O instrutor abre a seleção, acompanha a sala e inicia (ou ela começa sozinha quando todos entram).
window.CE = window.CE || {};

(function () {
  const MEDALHA = ['🥇', '🥈', '🥉'];
  const seg = (ms) => Math.max(0, Math.ceil(ms / 1000));
  const mmss = (ms) => { const s = seg(ms); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  CE.registrarApp({
    id: 'rh', nome: 'RH', icone: '💼', semIcone: true, largura: 820, altura: 640,
    abrir(corpo) {
      corpo.classList.add('rh-app');
      const papelInstrutor = CE.sessao.usuario && CE.sessao.usuario.papel === 'instrutor';
      let E = null;
      // na demonstração do navegador a instrutora também é candidata
      const emDemo = () => !!(E && E.demo);
      const meuId = CE.sessao.usuario && CE.sessao.usuario.id;
      let desvio = 0, fechou = false, ocupado = false;
      let provaVista = -1, avisoVisto = '', respostas = {}, enviando = null, partesDitado = null;

      const ehInstr = () => !!papelInstrutor && !emDemo();
      const botaoDemo = () => (window.api ? [] : [el('button', { class: 'botao secundario', type: 'button', 'data-acao': 'rh-demo', onclick: () => { respostas = {}; partesDitado = null; provaVista = -1; corpo.dataset.chave = ''; chamar('rh:demo').then(atualizar, erro); } }, '🎬 Demonstração com 3 colegas de teste')]);
      const agora = () => Date.now() + desvio;
      const el = (...a) => CE.el(...a);
      const erro = (e) => CE.avisar((e && e.message) || 'Não deu certo agora.');

      async function chamar(canal, ...args) {
        const r = await CE.api.chamar(canal, ...args);
        if (r && r.agora) desvio = r.agora - Date.now();
        return r;
      }
      async function atualizar() {
        if (ocupado || fechou) return;
        ocupado = true;
        try { E = await chamar('rh:estado'); } catch (e) { E = null; } finally { ocupado = false; }
        if (!fechou) desenhar();
      }
      const enviar = (prova) => {
        const r = respostas[prova];
        if (!r || ehInstr()) return;
        chamar('rh:responder', { prova, ...r }).catch(() => {});
      };
      const agendar = (prova) => { clearTimeout(enviando); enviando = setTimeout(() => enviar(prova), 1200); };

      // ---------- as telas ----------
      function semSelecao() {
        if (!ehInstr()) return [el('p', { class: 'rh-nota', 'data-rh': 'sem' }, 'Não tem seleção aberta agora. Quando o professor abrir uma vaga, ela aparece aqui.'), ...botaoDemo()];
        const vaga = el('input', { class: 'campo', 'data-campo': 'rh-vaga', value: 'Escrevente do Cartório', maxlength: 60 });
        const turma = el('input', { class: 'campo', 'data-campo': 'rh-turma', placeholder: 'Turma (vazio: todas)', maxlength: 40 });
        return [
          el('p', { class: 'rh-nota' }, 'Abra uma seleção: os alunos entram na sala, esperam todo mundo chegar e fazem 5 provas ao mesmo tempo. A melhor média é contratada (mínimo 50 pontos) e ganha R$ 50 no Banco dos Jogos.'),
          el('label', {}, 'Vaga: ', vaga), el('label', {}, ' Turma: ', turma),
          ...botaoDemo(), el('button', { class: 'botao', type: 'button', 'data-acao': 'rh-abrir', onclick: () => chamar('rh:criar', { vaga: vaga.value, turma: turma.value }).then(atualizar, erro) }, '📋 Abrir a seleção'),
        ];
      }
      const lista = (o) => el('ul', { class: 'rh-lista', 'data-rh': 'sala' }, ...o.participantes.map((p) => el('li', { class: p.id === meuId ? 'eu' : '' }, `${p.avatar} ${p.nome}`)));
      function espera() {
        const faltam = Math.max(0, (E.esperados || 0) - E.participantes.length);
        const bloco = [el('p', { class: 'rh-espera', 'data-rh': 'espera' }, '⏳ Aguardando a entrada de todos para iniciar a prova'),
          el('p', { class: 'rh-nota' }, `${E.participantes.length} na sala${E.esperados ? ` de ${E.esperados} alunos conectados` : ''}${faltam ? `: faltam ${faltam}` : ''}.`), lista(E)];
        if (ehInstr()) {
          bloco.push(el('p', { class: 'rh-nota' }, 'A prova começa sozinha quando todos os alunos conectados entrarem. Ou você pode iniciar agora.'),
            el('button', { class: 'botao', type: 'button', 'data-acao': 'rh-iniciar', onclick: () => chamar('rh:iniciar').then(atualizar, erro) }, '▶️ Iniciar agora'));
        } else if (!E.entrou) {
          bloco.unshift(el('button', { class: 'botao', type: 'button', 'data-acao': 'rh-entrar', onclick: () => chamar('rh:entrar').then(atualizar, erro) }, `🚪 Entrar na sala: ${E.vaga}`));
        } else bloco.push(el('p', { class: 'rh-nota' }, 'Você está na sala. Fique aqui: ninguém começa antes de todos entrarem.'));
        return bloco;
      }
      function contagem() {
        const n = Math.max(1, Math.ceil((E.inicio - agora()) / 1000));
        return [el('p', { class: 'rh-espera' }, '🎬 Todos entraram! A prova começa em:'), el('div', { class: 'rh-contagem', 'data-rh': 'contagem' }, String(n)), el('p', { class: 'rh-nota' }, `Cinco provas, uma depois da outra: ${E.provas.map((p) => p.icone + ' ' + p.nome).join(' · ')}`)];
      }
      function cabecalho() {
        const p = E.provas[E.indice];
        const resta = E.fim - agora();
        return el('div', { class: 'rh-topo' }, el('strong', {}, `${p.icone} Prova ${E.indice + 1} de ${E.provas.length}: ${p.nome}`), el('span', { class: 'rh-tempo', 'data-rh': 'tempo' }, `⏱️ ${mmss(resta)}`));
      }
      function prova() {
        const i = E.indice, p = E.provas[i], c = E.conteudo || {};
        if (ehInstr()) return [cabecalho(), el('p', { class: 'rh-nota' }, p.descricao), painelRespostas()];
        if (!E.entrou) return [el('p', { class: 'rh-nota' }, 'A seleção já começou e você não entrou na sala. Na próxima, chegue cedo.')];
        const partes = [cabecalho(), el('p', { class: 'rh-nota' }, p.descricao)];
        const r = (respostas[i] = respostas[i] || {});
        if (i === 0 || i === 1) {
          const area = el('textarea', { class: 'campo rh-texto', 'data-campo': 'rh-texto', rows: 7, spellcheck: false, autocomplete: 'off', placeholder: i === 0 ? 'Digite aqui o que o Professor Escola está narrando…' : 'Copie o texto aqui…' });
          area.value = r.texto || '';
          area.addEventListener('input', () => { r.texto = area.value; agendar(i); });
          area.addEventListener('paste', (ev) => { ev.preventDefault(); CE.avisar('Colar não vale: digite você mesmo!'); });
          if (i === 1) partes.push(el('blockquote', { class: 'rh-modelo', 'data-rh': 'modelo' }, c.copia));
          else partes.push(el('p', { class: 'rh-voz', 'data-rh': 'voz' }, CE.voz && CE.voz.disponivel() ? '🔊 O Professor Escola está narrando. Ouça e digite!' : '🔇 Sem voz neste computador: leia a legenda abaixo e digite.'));
          if (i === 0 && !(CE.voz && CE.voz.disponivel())) partes.push(el('blockquote', { class: 'rh-modelo', 'data-rh': 'legenda' }, c.ditado));
          partes.push(area);
          if (i === 0) narrar(c.ditado);
        } else if (i === 2) {
          r.linhas = r.linhas || [];
          partes.push(el('div', { class: 'rh-conf' }, el('div', {}, el('h4', {}, 'Original'), ...c.a.map((l) => el('p', { class: 'rh-linha' }, l))),
            el('div', {}, el('h4', {}, 'Cópia: marque as linhas com erro'), ...c.b.map((l, k) => {
              const cx = el('input', { type: 'checkbox', 'data-linha': k }); cx.checked = r.linhas.includes(k);
              cx.addEventListener('change', () => { r.linhas = cx.checked ? [...new Set([...r.linhas, k])] : r.linhas.filter((x) => x !== k); enviar(i); });
              return el('label', { class: 'rh-linha rh-marca' }, cx, ' ', l);
            }))));
        } else {
          r.respostas = r.respostas || [];
          partes.push(...c.questoes.map((q, k) => el('fieldset', { class: 'rh-questao' }, el('legend', {}, `${k + 1}. ${q.enunciado || q.cena}`),
            ...q.opcoes.map((o, m) => {
              const rb = el('input', { type: 'radio', name: `q${i}-${k}`, 'data-questao': `${k}-${m}` }); rb.checked = r.respostas[k] === m;
              rb.addEventListener('change', () => { r.respostas[k] = m; enviar(i); });
              return el('label', { class: 'rh-opcao' }, rb, ' ', o);
            }))));
        }
        partes.push(el('p', { class: 'rh-nota' }, 'Suas respostas são enviadas sozinhas. Quando o tempo acabar, a próxima prova começa.'));
        return partes;
      }
      // o Professor Escola narra o ditado (uma vez); sem voz, a legenda aparece na tela
      function narrar(texto) {
        if (partesDitado === texto) return;
        partesDitado = texto;
        if (CE.voz && CE.voz.disponivel()) CE.voz.falar(texto, { forcar: true, velocidade: 0.95 });
      }
      function painelRespostas() {
        return el('table', { class: 'rh-tabela', 'data-rh': 'painel' }, el('thead', {}, el('tr', {}, el('th', {}, 'Aluno'), ...E.provas.map((p) => el('th', {}, p.icone)))),
          el('tbody', {}, ...E.participantes.map((x) => el('tr', {}, el('td', {}, `${x.avatar} ${x.nome}`), ...x.respondeu.map((v) => el('td', {}, v ? '✅' : '·'))))));
      }
      function intervalo() {
        const p = E.provas[E.proximo];
        return [el('p', { class: 'rh-espera' }, '☕ Intervalo'), el('p', {}, `Prova ${E.proximo + 1} em ${seg(E.resta)} segundos: ${p.icone} ${p.nome}`), el('p', { class: 'rh-nota' }, p.descricao), ...(ehInstr() ? [painelRespostas()] : [])];
      }
      function fim() {
        const R = E.resultado;
        const partes = [];
        if (!ehInstr() && E.meu) {
          partes.push(E.meu.contratado
            ? el('div', { class: 'rh-resultado bom', 'data-rh': 'contratado' }, el('h3', {}, '🎉 Parabéns! Você foi contratado!'), el('p', {}, `Vaga: ${R.vaga}. Sua média foi ${E.meu.media}, a maior da turma. Seu prêmio de R$ 50 já está no Banco dos Jogos.`))
            : el('div', { class: 'rh-resultado', 'data-rh': 'nao-contratado' }, el('h3', {}, 'Não foi dessa vez'), el('p', {}, `Sua média foi ${E.meu.media} e você ficou em ${E.meu.lugar}º lugar. ${R.contratado ? `Quem foi contratado fez ${R.contratado.media} pontos.` : `Ninguém chegou aos ${R.notaMinima} pontos da vaga.`} Treine e tente na próxima: o mérito vem do esforço!`)));
        } else if (ehInstr()) {
          partes.push(el('div', { class: 'rh-resultado' }, el('h3', {}, R.contratado ? `🎉 Contratado: ${R.contratado.avatar} ${R.contratado.nome} (média ${R.contratado.media})` : 'Ninguém atingiu a nota mínima: a vaga continua aberta.')));
        }
        partes.push(el('table', { class: 'rh-tabela', 'data-rh': 'ranking' }, el('thead', {}, el('tr', {}, el('th', {}, '#'), el('th', {}, 'Candidato'), ...E.provas.map((p) => el('th', {}, p.icone)), el('th', {}, 'Média'), el('th', {}, ''))),
          el('tbody', {}, ...R.ranking.map((x, k) => el('tr', { class: x.id === meuId ? 'eu' : '' }, el('td', {}, MEDALHA[k] || `${k + 1}º`), el('td', {}, `${x.avatar} ${x.nome}`), ...x.notas.map((n) => el('td', {}, String(n))), el('td', {}, el('strong', {}, String(x.media))), el('td', {}, x.contratado ? '✅ Contratado' : '—'))))));
        if (ehInstr()) partes.push(el('button', { class: 'botao', type: 'button', 'data-acao': 'rh-nova', onclick: () => { respostas = {}; partesDitado = null; provaVista = -1; chamar('rh:encerrar').then(atualizar, erro); } }, '📋 Nova seleção'));
        if (emDemo()) partes.push(...botaoDemo());
        return partes;
      }

      function desenhar() {
        const topo = el('h2', {}, '💼 RH: seleção de candidatos');
        let partes;
        if (!E) partes = semSelecao();
        else {
          partes = [el('p', { class: 'rh-vaga', 'data-rh': 'vaga' }, `Vaga: ${E.vaga}${E.turma ? ` · turma ${E.turma}` : ''}`)];
          if (E.fase === 'espera') partes.push(...espera());
          else if (E.fase === 'contagem') partes.push(...contagem());
          else if (E.fase === 'prova') {
            if (provaVista !== E.indice) { provaVista = E.indice; if (E.indice !== 0) CE.voz && CE.voz.falar && !ehInstr() && CE.voz.falar(E.provas[E.indice].descricao, { forcar: true, velocidade: 1.1 }); }
            partes.push(...prova());
          } else if (E.fase === 'intervalo') { clearTimeout(enviando); partes.push(...intervalo()); }
          else if (E.fase === 'apurando') partes.push(el('p', { class: 'rh-espera' }, '🧾 O RH está conferindo as provas…'));
          else partes.push(...fim());
        }
        // não recria a tela de digitação a cada segundo (perderia o foco): só quando muda de fase ou de prova
        const chave = E ? `${E.fase}|${E.indice}|${E.participantes.length}|${E.entrou}|${E.resultado ? 1 : 0}` : 'sem';
        if (corpo.dataset.chave === chave && E && E.fase === 'prova') { const t = corpo.querySelector('[data-rh="tempo"]'); if (t) t.textContent = `⏱️ ${mmss(E.fim - agora())}`; if (ehInstr()) { const old = corpo.querySelector('[data-rh="painel"]'); if (old) old.replaceWith(painelRespostas()); } return; }
        if (corpo.dataset.chave === chave && E && E.fase === 'contagem') { const c = corpo.querySelector('[data-rh="contagem"]'); if (c) { c.textContent = String(Math.max(1, Math.ceil((E.inicio - agora()) / 1000))); return; } }
        corpo.dataset.chave = chave;
        corpo.replaceChildren(topo, ...partes);
      }

      corpo.replaceChildren(el('p', { class: 'rh-nota' }, 'Abrindo o RH…'));
      atualizar();
      const timer = setInterval(atualizar, 1000);
      return { aoFechar() { fechou = true; clearInterval(timer); clearTimeout(enviando); if (E && E.fase === 'prova') enviar(E.indice); CE.voz && CE.voz.parar && CE.voz.parar(); return true; } };
    },
  });
})();
