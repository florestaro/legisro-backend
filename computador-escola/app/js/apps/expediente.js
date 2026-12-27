// "Expediente": o horário de trabalho de quem foi contratado no RH (regras em app/js/expediente-regras.js, que roda no
// computador do instrutor). O aluno bate o ponto, digita as 3 ordens de serviço da sua área em 6 minutos e entrega; o
// salário cai no Banco dos Jogos. O instrutor vê os funcionários, chama na hora (um ou todos) e liga/desliga o chamado
// automático. O comunicado urgente que abre esta janela fica em app/js/sala.js.
window.CE = window.CE || {};

(function () {
  const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const reais = (c) => `R$ ${((Number(c) || 0) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const STATUS = { aguardando: '⏳ aguardando a próxima aula', chamado: '📣 chamado', trabalhando: '⌨️ trabalhando agora', entregue: '✅ trabalhou hoje' };

  CE.registrarApp({
    id: 'expediente', nome: 'Expediente', icone: '💼', semIcone: true, largura: 760, altura: 660,
    abrir(corpo) {
      corpo.classList.add('expediente-app', 'rh-app');
      const el = (...a) => CE.el(...a);
      const instrutor = CE.sessao.usuario && CE.sessao.usuario.papel === 'instrutor';
      const erro = (e) => CE.avisar((e && e.message) || 'Não deu certo agora.');
      let E = null, fechou = false, desvio = 0, textos = [], salvarTimer = null, entregando = false, chave = '';
      const agora = () => Date.now() + desvio;

      async function chamar(canal, ...a) { const r = await CE.api.chamar(canal, ...a); if (r && r.agora) desvio = r.agora - Date.now(); return r; }

      // ---------- o instrutor ----------
      function painel(P) {
        const auto = el('input', { type: 'checkbox', 'data-campo': 'exp-auto' }); auto.checked = P.auto;
        auto.addEventListener('change', () => chamar('expediente:configurar', { auto: auto.checked }).then(desenharPainel, erro));
        const espera = el('input', { class: 'campo', type: 'number', min: 0, max: 120, value: P.esperaMin, style: 'width:70px', 'data-campo': 'exp-espera' });
        espera.addEventListener('change', () => chamar('expediente:configurar', { esperaMin: Number(espera.value) }).then(desenharPainel, erro));
        const linhas = P.contratados.map((c) => el('tr', { 'data-funcionario': c.id },
          el('td', {}, `${c.avatar || '🙂'} ${c.nome}`), el('td', {}, `${c.icone} ${c.vaga}`), el('td', {}, new Date(c.contratadoEm).toLocaleDateString('pt-BR')),
          el('td', {}, STATUS[c.hoje] + (c.nota != null ? `: nota ${c.nota}, ${reais(c.pagamento)}` : '')),
          el('td', {}, el('button', { class: 'botao pequeno', type: 'button', 'data-acao': 'exp-chamar-um', disabled: c.hoje === 'entregue' || c.hoje === 'trabalhando', onclick: () => chamar('expediente:chamar', { ids: [c.id] }).then(desenharPainel, erro) }, '📣 Chamar'), ' ',
            el('button', { class: 'botao pequeno secundario', type: 'button', 'data-acao': 'exp-dispensar', onclick: () => { if (confirm(`Dispensar ${c.nome} do emprego?`)) chamar('expediente:dispensar', c.id).then(desenharPainel, erro); } }, 'Dispensar'))));
        return [el('h2', {}, '👷 Funcionários contratados pelo RH'),
          el('p', { class: 'exp-nota' }, `Quem foi contratado numa seleção do RH é chamado para o expediente numa aula seguinte: um comunicado urgente aparece no computador dele enquanto faz os exercícios (fora da Praça). O expediente são 3 ordens de serviço da área para digitar, em ${P.duracaoMin} minutos; o salário (R$ 0,30 por ponto, até R$ 30) cai no Banco dos Jogos. Um expediente por dia.`),
          el('div', { class: 'exp-config' }, el('label', {}, auto, ' Chamar sozinho, depois de '), espera, el('span', {}, ' minutos de aula (só em outro dia, não no dia da contratação)')),
          P.contratados.length
            ? el('table', { class: 'rh-tabela', 'data-exp': 'painel' }, el('thead', {}, el('tr', {}, ...['Funcionário', 'Vaga', 'Contratado em', 'Hoje', ''].map((x) => el('th', {}, x)))), el('tbody', {}, ...linhas))
            : el('p', { class: 'exp-nota', 'data-exp': 'vazio' }, 'Ainda não há ninguém contratado. Abra uma seleção no RH da Praça Escola.'),
          el('div', { class: 'dialogo-botoes' }, el('button', { class: 'botao', type: 'button', 'data-acao': 'exp-chamar-todos', disabled: !P.contratados.length, onclick: () => chamar('expediente:chamar', {}).then((x) => { CE.avisar('📣 Comunicado enviado: os funcionários vão receber o chamado em alguns segundos.'); desenharPainel(x); }, erro) }, '📣 Chamar todos para o expediente agora'))];
      }
      let ultimoPainel = '';
      async function desenharPainel(P) {
        if (fechou) return;
        try { P = P || await chamar('expediente:painel'); } catch (e) { corpo.replaceChildren(el('p', {}, e.message)); return; }
        const j = JSON.stringify(P);
        if (j === ultimoPainel) return; // não redesenha à toa (perderia o que o instrutor está digitando)
        ultimoPainel = j;
        corpo.replaceChildren(...painel(P));
      }

      // ---------- o funcionário ----------
      function enviarRascunho() { clearTimeout(salvarTimer); salvarTimer = setTimeout(() => chamar('expediente:salvar', { textos }).catch(() => {}), 1500); }
      async function entregar() {
        if (entregando) return; entregando = true;
        try { E = await chamar('expediente:entregar', { textos }); chave = ''; desenhar(); if (E && E.pagamento) CE.avisar(`💼 Expediente cumprido! ${reais(E.pagamento)} no Banco dos Jogos.`); CE.emitir('expediente:entregue', { nota: E && E.nota }); }
        catch (e) { erro(e); } finally { entregando = false; }
      }
      function telaLivre() {
        return [el('h2', {}, `${E.icone} Expediente ${E.local}`),
          el('p', { class: 'exp-nota' }, `Você é ${E.vaga}. Hoje você tem 3 ordens de serviço para digitar, em 6 minutos. Copie cada texto com atenção: letras, números, acentos e pontuação. O salário é de R$ 0,30 por ponto da nota (até R$ 30), no Banco dos Jogos.`),
          el('button', { class: 'botao grande', type: 'button', 'data-acao': 'exp-comecar', onclick: () => chamar('expediente:comecar').then((r) => { E = r; textos = (r.textos || []).slice(); chave = ''; desenhar(); }, erro) }, '🕘 Bater o ponto e começar')];
      }
      function telaTrabalho() {
        const partes = [el('div', { class: 'rh-topo' }, el('strong', {}, `${E.icone} ${E.vaga}: expediente ${E.local}`), el('span', { class: 'rh-tempo', 'data-exp': 'tempo' }, `⏱️ ${mmss(E.fim - agora())}`))];
        E.ordens.forEach((o, i) => {
          const area = el('textarea', { class: 'campo rh-texto', rows: 4, spellcheck: false, autocomplete: 'off', 'data-ordem': i, placeholder: 'Digite aqui a ordem de serviço…' });
          area.value = textos[i] || '';
          area.addEventListener('input', () => { textos[i] = area.value; enviarRascunho(); });
          area.addEventListener('paste', (ev) => { ev.preventDefault(); CE.avisar('Colar não vale: digite você mesmo!'); });
          partes.push(el('div', { class: 'exp-ordem' }, el('h4', {}, `📄 Ordem de serviço ${i + 1} de ${E.ordens.length}: ${o.titulo}`), el('blockquote', { class: 'rh-modelo', 'data-exp': 'modelo' }, o.texto), area));
        });
        partes.push(el('div', { class: 'dialogo-botoes' }, el('button', { class: 'botao', type: 'button', 'data-acao': 'exp-entregar', onclick: entregar }, '✅ Entregar o trabalho')));
        return partes;
      }
      function telaFim() {
        return [el('div', { class: 'rh-resultado bom', 'data-exp': 'resultado' }, el('h3', {}, '✅ Expediente cumprido!'),
          el('p', {}, `Nota do dia: ${E.nota} (${E.ordens.map((o, i) => `${o.titulo}: ${E.notas[i]}`).join(' · ')}).`),
          el('p', {}, `Salário: ${reais(E.pagamento)}, já creditado no 🏆 Banco dos Jogos.`),
          el('p', {}, 'Pode voltar para a sua aula. Até o próximo expediente!')),
        el('div', { class: 'dialogo-botoes' },
          el('button', { class: 'botao secundario', type: 'button', onclick: () => CE.janelas.abrir('bancojogos') }, '🏆 Ver o Banco dos Jogos'),
          el('button', { class: 'botao', type: 'button', 'data-acao': 'exp-voltar', onclick: () => CE.janelas.fechar('expediente') }, '↩️ Voltar para a aula'))];
      }
      function desenhar() {
        if (fechou) return;
        if (!E) { corpo.replaceChildren(el('h2', {}, '💼 Expediente'), el('p', { class: 'exp-nota', 'data-exp': 'sem' }, 'Você ainda não foi contratado. Participe da seleção no 💼 RH da Praça Escola: os melhores são contratados e chamados para trabalhar nas próximas aulas.')); return; }
        if (E.status === 'trabalhando' && agora() > E.fim) { entregar(); return; }
        const k = `${E.status}`;
        if (k === chave && E.status === 'trabalhando') { const t = corpo.querySelector('[data-exp="tempo"]'); if (t) t.textContent = `⏱️ ${mmss(E.fim - agora())}`; return; }
        chave = k;
        corpo.replaceChildren(...(E.status === 'livre' ? telaLivre() : E.status === 'trabalhando' ? telaTrabalho() : telaFim()));
        if (E.status === 'trabalhando') { const ta = corpo.querySelector('textarea'); if (ta && !textos.some(Boolean)) ta.focus(); }
      }
      async function inicio() {
        if (instrutor) return desenharPainel();
        try { E = await chamar('expediente:meu'); } catch (e) { E = null; }
        if (E && E.textos) textos = E.textos.slice();
        desenhar();
      }

      corpo.replaceChildren(el('p', {}, 'Abrindo o expediente…'));
      inicio();
      const timer = setInterval(() => { if (instrutor) desenharPainel(); else desenhar(); }, instrutor ? 4000 : 1000);
      return { aoFechar() { fechou = true; clearInterval(timer); if (E && E.status === 'trabalhando') { clearTimeout(salvarTimer); chamar('expediente:salvar', { textos }).catch(() => {}); } return true; } };
    },
  });
})();
