// "RH": a seleção da turma para uma vaga (regras em app/js/rh-regras.js, que roda no computador do instrutor). O aluno
// entra na sala ("aguardando a entrada de todos"), faz as 5 provas no mesmo relógio da turma (ditado narrado pelo
// Professor Escola, digitação, conferência de registros, contas do balcão e atendimento) e vê se foi contratado: são 3
// vagas (o instrutor pode mudar), só os melhores são contratados e pagos, e a aula termina ali. Os contratados são
// chamados para o expediente nas próximas aulas (apps/expediente.js).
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
      let tickPreparo = null, provaVista = -1, avisoVisto = '', respostas = {}, enviando = null, partesDitado = null;

      const ehInstr = () => !!papelInstrutor && !emDemo();
      const botaoFuncionarios = () => el('button', { class: 'botao secundario', type: 'button', 'data-acao': 'rh-funcionarios', onclick: () => CE.janelas.abrir('expediente') }, '👷 Funcionários e expediente');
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
        const vaga = el('input', { class: 'campo', 'data-campo': 'rh-vaga', value: 'Escrevente do Cartório', maxlength: 60, list: 'rh-vagas-sugeridas' });
        const sugestoes = el('datalist', { id: 'rh-vagas-sugeridas' }, ...['Escrevente do Cartório', 'Operador de Caixa', 'Recepcionista do Posto de Saúde', 'Auxiliar Administrativo'].map((v) => el('option', { value: v })));
        const turma = el('input', { class: 'campo', 'data-campo': 'rh-turma', placeholder: 'Turma (vazio: todas)', maxlength: 40 });
        const vagas = el('input', { class: 'campo', type: 'number', min: 1, max: 10, value: 3, style: 'width:64px', 'data-campo': 'rh-vagas' });
        return [
          el('p', { class: 'rh-nota' }, 'Abra uma seleção: os alunos entram na sala, esperam todo mundo chegar e fazem 5 provas ao mesmo tempo. Os melhores (até o número de vagas) são contratados e pagos por produtividade (R$ 0,50 por ponto da média; o 1º ganha mais R$ 20 de destaque) no Banco dos Jogos. Quem não ficou nas vagas não recebe. Os contratados são chamados para o expediente (digitação da área) nas próximas aulas.'),
          el('label', {}, 'Vaga: ', vaga, sugestoes), el('label', {}, ' Vagas: ', vagas), el('label', {}, ' Turma: ', turma),
          ...botaoDemo(), el('button', { class: 'botao', type: 'button', 'data-acao': 'rh-abrir', onclick: () => chamar('rh:criar', { vaga: vaga.value, turma: turma.value, vagas: Number(vagas.value) || 3 }).then(atualizar, erro) }, '📋 Abrir a seleção'),
          botaoFuncionarios(),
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

      // ---------- o tutorial de 1 minuto (motion graphics em CSS, narrado pelo Professor Escola) ----------
      const T = (t, d) => el('span', { class: 'rh-anim', style: `--d:${d}s` }, t);
      const linhaT = (a, b, d, cls = '') => el('div', { class: `rh-anim rh-linhat ${cls}`, style: `--d:${d}s` }, el('span', {}, a), el('strong', {}, b));
      const SLIDES = [
        { de: 0, titulo: '📜 O que é uma certidão', fala: 'No cartório ficam guardados os documentos mais importantes da vida: nascimento e casamento. Esta é uma certidão: tem nome, CPF, nascimento, livro, pais, cidade e protocolo. Cada letra e cada número precisam estar certos.',
          cena: () => el('div', { class: 'rh-certidao' }, el('div', { class: 'rh-anim rh-cert-titulo', style: '--d:.2s' }, 'CERTIDÃO DE NASCIMENTO'),
            ...[['Nome', 'Maria das Dores Silva'], ['CPF', '123.456.789-00'], ['Nascimento', '14/03/1985'], ['Livro / folha', 'A-045 / 112'], ['Pais', 'Francisca e José'], ['Cidade', 'Porto Velho - RO'], ['Protocolo', '2026/004871']].map(([a, b], k) => linhaT(a + ':', b, 1 + k * 0.9)),
            el('div', { class: 'rh-anim rh-carimbo', style: '--d:8s' }, '✔ CONFERIDO')) },
        { de: 12, titulo: '💰 A tabela de taxas (exemplo)', fala: 'Cada serviço do cartório tem um preço. Esta é uma tabela de exemplo: certidão, selo, cópia e reconhecimento de firma. Nas provas, os valores sempre estarão escritos na pergunta.',
          cena: () => el('div', { class: 'rh-tabelinha' }, ...[['📄 Certidão', 'R$ 15,00'], ['🔖 Selo', 'R$ 12,50'], ['🖨️ Cópia', 'R$ 4,50'], ['✍️ Reconhecer firma', 'R$ 8,00']].map(([a, b], k) => linhaT(a, b, 0.5 + k * 1.6, 'grande'))) },
        { de: 22, titulo: '🧮 Troco e total', fala: 'Troco: o que o cliente pagou menos o preço. Total: some todos os serviços. Veja os exemplos na tela e acompanhe a conta.',
          cena: () => el('div', { class: 'rh-contas' },
            el('div', { class: 'rh-conta' }, el('h4', {}, 'TROCO = pago − preço'), linhaT('Cliente paga', '💵 R$ 20,00', 0.5), linhaT('Certidão custa', '− R$ 15,00', 2.2), linhaT('Troco', '= R$ 5,00', 4.5, 'resultado')),
            el('div', { class: 'rh-conta' }, el('h4', {}, 'TOTAL = somar tudo'), linhaT('Certidão', 'R$ 15,00', 1), linhaT('Selo', '+ R$ 12,50', 2.8), linhaT('Cópia', '+ R$ 4,50', 4.6), linhaT('Total', '= R$ 32,00', 7, 'resultado'))) },
        { de: 33, titulo: '➗ Desconto, parcelas e multiplicação', fala: 'Desconto de dez por cento: divida o valor por dez e tire do preço. Parcelas: divida o valor pelo número de vezes. Para saber o total de pessoas atendidas, multiplique pessoas por horas.',
          cena: () => el('div', { class: 'rh-contas' },
            el('div', { class: 'rh-conta' }, el('h4', {}, '10% de desconto'), linhaT('R$ 50,00 ÷ 10', '= R$ 5,00', 0.8), linhaT('R$ 50,00 − R$ 5,00', '= R$ 45,00', 3, 'resultado')),
            el('div', { class: 'rh-conta' }, el('h4', {}, 'Parcelas'), linhaT('R$ 120,00 em 4 vezes', '÷ 4', 4), linhaT('Cada parcela', '= R$ 30,00', 6.5, 'resultado')),
            el('div', { class: 'rh-conta' }, el('h4', {}, 'Vezes (×)'), linhaT('8 pessoas por hora, 5 horas', '8 × 5', 7.5), linhaT('Total', '= 40 pessoas', 10, 'resultado'))) },
        { de: 46, titulo: '🔎 Conferir registros', fala: 'Na conferência, compare o original com a cópia, linha por linha. Procure letras trocadas, números diferentes e datas erradas.',
          cena: () => el('div', { class: 'rh-conf-ex' }, el('div', { class: 'rh-anim', style: '--d:.4s' }, el('h4', {}, 'Original'), el('p', {}, 'CPF: 123.456.789-00'), el('p', {}, 'Nome: Maria das Dores')),
            el('div', { class: 'rh-anim', style: '--d:2s' }, el('h4', {}, 'Cópia'), el('p', { class: 'rh-erro' }, 'CPF: 123.456.798-00 ❌'), el('p', {}, 'Nome: Maria das Dores ✅'))) },
        { de: 54, titulo: '🤝 Atendimento ao público', fala: 'No atendimento, seja educado, honesto e proteja os dados e as senhas. Agora, preparem-se: a primeira prova vai começar!',
          cena: () => el('div', { class: 'rh-cartoes' }, ...[['😊', 'Educação', 'cumprimente e escute'], ['🤝', 'Honestidade', 'diga a verdade e corrija erros'], ['🔒', 'Cuidado', 'dados e senhas são pessoais']].map(([i, a, b], k) => el('div', { class: 'rh-anim rh-cartao', style: `--d:${0.4 + k * 1.2}s` }, el('div', { class: 'rh-cartao-ic' }, i), el('strong', {}, a), el('small', {}, b)))) },
      ];
      let slideFalado = -1, fimFalado = false;
      function slideAtual() {
        const dec = Math.min(0.999, Math.max(0, (agora() - E.inicio) / E.treino)) * 60;
        let k = 0; SLIDES.forEach((x, i) => { if (dec >= x.de) k = i; });
        return k;
      }
      function treinoTela() {
        const k = slideAtual(), S = SLIDES[k];
        if (slideFalado !== k) { slideFalado = k; if (CE.voz && CE.voz.disponivel()) CE.voz.falar(S.fala, { forcar: true, velocidade: 1.15 }); }
        return [el('div', { class: 'rh-topo' }, el('strong', {}, '🎓 Treinamento rápido (1 minuto): veja antes de fazer as provas'), el('span', { class: 'rh-tempo', 'data-rh': 'treino-tempo' }, `⏱️ ${mmss(E.fim - agora())}`)),
          el('h3', { class: 'rh-slide-titulo' }, S.titulo), el('div', { class: 'rh-slide', 'data-rh': 'treino', 'data-slide': String(k) }, S.cena()),
          el('p', { class: 'rh-legenda', 'data-rh': 'legenda-treino' }, S.fala),
          el('div', { class: 'rh-passos' }, ...SLIDES.map((_, i) => el('i', { class: i === k ? 'on' : i < k ? 'feito' : '' })))];
      }
      const aberturaDe = (n) => `Atenção, candidatos! São ${n === 1 ? 'uma vaga' : `${n} vagas`}. ${n === 1 ? 'Quem fizer mais pontos será contratado' : `Os ${n} melhores serão contratados`} e pagos por produtividade: quanto mais perto de cem por cento de acertos, maior o pagamento, que vira crédito no Banco dos Jogos. Os contratados vão trabalhar nas próximas aulas. Boa sorte!`;
      let aberturaFalada = false;
      const reais = (c) => `R$ ${((Number(c) || 0) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      function contagem() {
        const n = Math.max(1, Math.ceil((E.inicio - agora()) / 1000));
        const ABERTURA = aberturaDe(E.vagas || 3);
        if (!aberturaFalada) { aberturaFalada = true; if (CE.voz && CE.voz.disponivel()) CE.voz.falar(ABERTURA, { forcar: true, velocidade: 0.9 }); }
        return [el('p', { class: 'rh-espera' }, '🎬 Todos entraram! Ouça o Professor Escola:'), el('p', { class: 'rh-abertura', 'data-rh': 'abertura' }, '💼 ' + ABERTURA),
          el('p', { class: 'rh-nota' }, 'O treinamento começa em:'), el('div', { class: 'rh-contagem', 'data-rh': 'contagem' }, String(n)), el('p', { class: 'rh-nota' }, `Cinco provas, uma depois da outra: ${E.provas.map((p) => p.icone + ' ' + p.nome).join(' · ')}`)];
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
          const preparando = i === 0 && agora() < E.narraEm;
          const area = el('textarea', { class: 'campo rh-texto', 'data-campo': 'rh-texto', rows: 7, spellcheck: false, autocomplete: 'off', placeholder: i === 0 ? 'Digite aqui o que o Professor Escola está narrando…' : 'Copie o texto aqui…' });
          area.value = r.texto || '';
          area.disabled = preparando;
          area.addEventListener('input', () => { r.texto = area.value; agendar(i); });
          area.addEventListener('paste', (ev) => { ev.preventDefault(); CE.avisar('Colar não vale: digite você mesmo!'); });
          if (i === 1) partes.push(el('blockquote', { class: 'rh-modelo', 'data-rh': 'modelo' }, c.copia));
          else if (preparando) partes.push(el('div', { class: 'rh-preparo', 'data-rh': 'preparo' }, el('p', {}, '🎧 Todos na sala, preparem-se! O Professor Escola vai ditar.'), el('div', { class: 'rh-contagem', 'data-rh': 'preparo-numero' }, '…')));
          else partes.push(el('p', { class: 'rh-voz', 'data-rh': 'voz' }, CE.voz && CE.voz.disponivel() ? '🔊 O Professor Escola está narrando. Ouça e digite!' : '🔇 Sem voz neste computador: leia a legenda abaixo e digite.'));
          if (i === 0 && !preparando && !(CE.voz && CE.voz.disponivel())) partes.push(el('blockquote', { class: 'rh-modelo', 'data-rh': 'legenda' }, c.ditado));
          partes.push(area);
          if (i === 0) preparoENarracao(c.ditado);
        } else if (i === 2) {
          r.linhas = r.linhas || [];
          partes.push(el('p', { class: 'rh-lembrete' }, '💡 Dica: compare linha por linha: letras trocadas, números diferentes e datas erradas.'));
          partes.push(el('div', { class: 'rh-conf' }, el('div', {}, el('h4', {}, 'Original'), ...c.a.map((l) => el('p', { class: 'rh-linha' }, l))),
            el('div', {}, el('h4', {}, 'Cópia: marque as linhas com erro'), ...c.b.map((l, k) => {
              const cx = el('input', { type: 'checkbox', 'data-linha': k }); cx.checked = r.linhas.includes(k);
              cx.addEventListener('change', () => { r.linhas = cx.checked ? [...new Set([...r.linhas, k])] : r.linhas.filter((x) => x !== k); enviar(i); });
              return el('label', { class: 'rh-linha rh-marca' }, cx, ' ', l);
            }))));
        } else {
          r.respostas = r.respostas || [];
          if (i === 3) partes.push(el('div', { class: 'rh-lembrete' }, '💡 Lembrete: TROCO = pago − preço · TOTAL = somar tudo · 10% de desconto = dividir por 10 e subtrair · PARCELA = dividir pelo número de vezes · VEZES = multiplicar.'));
          else partes.push(el('p', { class: 'rh-lembrete' }, '💡 Lembrete: educação, honestidade e cuidado com dados e senhas.'));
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
      // O ditado: primeiro o Professor Escola pede que todos se preparem e conta de 10 até 1 (todos no mesmo relógio, o do
      // servidor); no "agora" ele começa a narrar. Sem voz no computador, os números aparecem na tela e a legenda vem no "agora".
      function preparoENarracao(texto) {
        if (partesDitado === texto) return;
        partesDitado = texto;
        const voz = CE.voz && CE.voz.disponivel();
        const dizer = (t, v = 1.05) => { if (voz) CE.voz.falar(t, { forcar: true, velocidade: v }); };
        if (agora() < E.narraEm - 11000) dizer('Todos na sala, preparem-se! Eu vou ditar para vocês. Preparem-se!');
        let ultimo = null;
        clearInterval(tickPreparo);
        tickPreparo = setInterval(() => {
          if (fechou || !E || E.fase !== 'prova' || E.indice !== 0) { clearInterval(tickPreparo); return; }
          const resta = E.narraEm - agora(), n = Math.ceil(resta / 1000);
          if (n === ultimo) return;
          ultimo = n;
          if (resta > 0 && n <= 10) {
            const num = corpo.querySelector('[data-rh="preparo-numero"]'); if (num) num.textContent = String(n);
            dizer(String(n), 1.0);
          } else if (resta <= 0) {
            clearInterval(tickPreparo);
            corpo.dataset.chave = ''; // redesenha: libera a digitação e mostra a legenda (sem voz)
            desenhar();
            const ta = corpo.querySelector('[data-campo="rh-texto"]'); if (ta) ta.focus();
            if (voz) CE.voz.falar('Agora!', { forcar: true, velocidade: 1.0, aoTerminar: () => CE.voz.falar(texto, { forcar: true, velocidade: 0.8 }) });
          }
        }, 150);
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
        const nomes = R.contratados.map((x) => x.nome.split(' ')[0]);
        const lista = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}` : nomes[0] || '';
        if (!ehInstr() && E.meu) {
          const m = E.meu;
          if (!fimFalado) {
            fimFalado = true;
            const fala = m.contratado ? `Parabéns! Você foi contratado. O pagamento já caiu no Banco dos Jogos, ao lado do coreto. Fique atento: nas próximas aulas o RH vai chamar você para o seu horário de trabalho. A aula de hoje terminou.`
              : `Não foi desta vez. ${nomes.length ? `Foram contratados: ${lista}.` : ''} Continue treinando a digitação: na próxima seleção você pode ser contratado. A aula de hoje terminou.`;
            if (CE.voz && CE.voz.disponivel()) CE.voz.falar(fala, { forcar: true, velocidade: 0.9 });
          }
          if (m.contratado) {
            partes.push(el('div', { class: 'rh-resultado bom', 'data-rh': 'contratado' }, el('h3', {}, `🎉 Você foi contratado! (${m.lugar}º lugar de ${R.vagas} vagas)`),
              el('p', {}, `Vaga: ${R.vaga}. Produtividade: ${m.media}% de acertos. Pagamento: ${reais(m.pagamento)}${m.bonus ? ` + ${reais(m.bonus)} de ⭐ funcionário destaque` : ''}, já creditado no Banco dos Jogos.`),
              el('p', {}, '📣 Fique atento: nas próximas aulas, enquanto você faz os exercícios, o RH vai chamar você para o seu horário de trabalho (digitação da sua área). Cada expediente rende mais salário.'),
              el('button', { class: 'botao', type: 'button', 'data-acao': 'abrir-banco', onclick: () => CE.janelas && CE.janelas.abrir('bancojogos') }, '🏆 Abrir o Banco dos Jogos')));
          } else {
            partes.push(el('div', { class: 'rh-resultado', 'data-rh': 'nao-contratado' }, el('h3', {}, `Não foi desta vez (${m.lugar}º lugar)`),
              el('p', {}, `As ${R.vagas} vagas ficaram com quem fez mais pontos${nomes.length ? `: ${lista}` : ''}. Você fez ${m.media}% de acertos.`),
              el('p', {}, '💪 Continue treinando a digitação e as contas: na próxima seleção você pode ser contratado!')));
          }
        } else if (ehInstr()) {
          partes.push(el('div', { class: 'rh-resultado', 'data-rh': 'contratados' }, el('h3', {}, nomes.length ? `💼 Contratados (${nomes.length} de ${R.vagas} vagas): ${R.contratados.map((x) => `${x.avatar} ${x.nome}`).join(', ')}` : 'Ninguém foi contratado (ninguém fez pontos).'),
            el('p', {}, `Só os contratados foram pagos por produtividade (${reais(R.porPonto)} por ponto da média)${R.destaque ? `; ⭐ destaque: ${R.destaque.nome} (+${reais(R.bonus)})` : ''}. Eles serão chamados para o expediente nas próximas aulas.`), botaoFuncionarios()));
        }
        partes.push(el('div', { class: 'rh-aula-fim', 'data-rh': 'aula-encerrada' }, '🔔 A aula de hoje terminou. Obrigado a todos! Na próxima aula, os contratados serão chamados para trabalhar.'));
        partes.push(el('table', { class: 'rh-tabela', 'data-rh': 'ranking' }, el('thead', {}, el('tr', {}, el('th', {}, '#'), el('th', {}, 'Candidato'), ...E.provas.map((p) => el('th', {}, p.icone)), el('th', {}, 'Média'), el('th', {}, 'Pagamento'))),
          el('tbody', {}, ...R.ranking.map((x, k) => el('tr', { class: x.id === meuId ? 'eu' : '' }, el('td', {}, MEDALHA[k] || `${k + 1}º`), el('td', {}, `${x.avatar} ${x.nome}`), ...x.notas.map((n) => el('td', {}, String(n))), el('td', {}, el('strong', {}, String(x.media))), el('td', {}, x.contratado ? `💼 ${reais(x.pagamento + x.bonus)}${x.destaque ? ' ⭐' : ''}` : '—'))))));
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
          else if (E.fase === 'treino') partes.push(...treinoTela());
          else if (E.fase === 'prova') {
            if (provaVista !== E.indice) { provaVista = E.indice; if (E.indice !== 0) CE.voz && CE.voz.falar && !ehInstr() && CE.voz.falar(E.provas[E.indice].descricao, { forcar: true, velocidade: 1.1 }); }
            partes.push(...prova());
          } else if (E.fase === 'intervalo') { clearTimeout(enviando); partes.push(...intervalo()); }
          else if (E.fase === 'apurando') partes.push(el('p', { class: 'rh-espera' }, '🧾 O RH está conferindo as provas…'));
          else partes.push(...fim());
        }
        // não recria a tela de digitação a cada segundo (perderia o foco): só quando muda de fase ou de prova
        const chave = E ? `${E.fase}|${E.fase === 'treino' ? slideAtual() : ''}|${E.indice}|${E.indice === 0 && E.fase === 'prova' && agora() < E.narraEm ? 'prep' : 'ok'}|${E.participantes.length}|${E.entrou}|${E.resultado ? 1 : 0}` : 'sem';
        if (corpo.dataset.chave === chave && E && E.fase === 'prova') { const t = corpo.querySelector('[data-rh="tempo"]'); if (t) t.textContent = `⏱️ ${mmss(E.fim - agora())}`; if (ehInstr()) { const old = corpo.querySelector('[data-rh="painel"]'); if (old) old.replaceWith(painelRespostas()); } return; }
        if (corpo.dataset.chave === chave && E && E.fase === 'treino') { const t = corpo.querySelector('[data-rh="treino-tempo"]'); if (t) t.textContent = `⏱️ ${mmss(E.fim - agora())}`; return; }
        if (corpo.dataset.chave === chave && E && E.fase === 'contagem') { const c = corpo.querySelector('[data-rh="contagem"]'); if (c) { c.textContent = String(Math.max(1, Math.ceil((E.inicio - agora()) / 1000))); return; } }
        corpo.dataset.chave = chave;
        corpo.replaceChildren(topo, ...partes);
      }

      corpo.replaceChildren(el('p', { class: 'rh-nota' }, 'Abrindo o RH…'));
      atualizar();
      const timer = setInterval(atualizar, 1000);
      return { aoFechar() { fechou = true; clearInterval(timer); clearInterval(tickPreparo); clearTimeout(enviando); if (E && E.fase === 'prova') enviar(E.indice); CE.voz && CE.voz.parar && CE.voz.parar(); return true; } };
    },
  });
})();
