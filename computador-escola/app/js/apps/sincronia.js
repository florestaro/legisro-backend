// Sincronizar progresso (só o instrutor): liga o progresso do aluno do PC da igreja ao do link público.
//  • Cartão de progresso: um arquivo (ou texto) que leva o progresso de um lugar para o outro sem internet.
//  • Servidor: o computador do instrutor envia e traz o progresso sozinho quando houver internet (desligado por padrão).
// Cada aluno tem um código (ex.: CE-7K4M-93X), o mesmo nos dois lugares. Regras em sincronia-regras.js; agente em src/sincronia.js.
window.CE = window.CE || {};

(function () {
  const quando = (em) => (em ? new Date(em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'nunca');

  CE.registrarApp({
    id: 'sincronia', nome: 'Sincronizar progresso', icone: '🔄', largura: 760, altura: 620, soInstrutor: true,
    abrir(corpo) {
      corpo.classList.add('sincronia-app');
      let fechou = false;
      const campo = (rotulo, el) => CE.el('label', { class: 'sinc-campo' }, CE.el('span', {}, rotulo), el);

      async function desenhar() {
        let e;
        try { e = await CE.api.chamar('sincronia:estado'); } catch (erro) { corpo.replaceChildren(CE.el('p', {}, `⚠️ ${erro.message}`)); return; }
        if (fechou) return;
        const ativo = CE.el('input', { type: 'checkbox', 'data-campo': 'sinc-ativo' }); ativo.checked = e.ativo;
        const url = CE.el('input', { class: 'campo', 'data-campo': 'sinc-url', placeholder: 'https://sincronia.exemplo.com.br', value: e.url });
        const sala = CE.el('input', { class: 'campo', 'data-campo': 'sinc-sala', placeholder: 'igreja-turma1', value: e.sala });
        const token = CE.el('input', { class: 'campo', type: 'password', 'data-campo': 'sinc-token', placeholder: e.temToken ? '(guardada — digite só para trocar)' : 'senha da sincronização' });
        const salvar = async () => {
          try { await CE.api.chamar('sincronia:configurar', { ativo: ativo.checked, url: url.value, sala: sala.value, token: token.value }); CE.avisar(ativo.checked ? '🔄 Sincronização ligada.' : 'Sincronização guardada (desligada).'); desenhar(); } catch (erro) { CE.avisar(erro.message); ativo.checked = false; }
        };
        const u = e.ultimo;
        const estado = !e.ativo ? '⏸️ Desligada: nada sai deste computador.'
          : u ? `${u.ok ? '✅' : '⚠️'} Última: ${quando(u.em)} — ${u.enviados} aluno(s) em dia${u.trouxe ? `, ${u.trouxe} com novidades (${u.licoes} aulas, ${u.moedas} moedas)` : ''}${u.erro ? `. ${u.erro}` : ''}` : 'Ligada. Ainda não sincronizou.';
        const linhas = e.alunos.map((a) => CE.el('tr', {},
          CE.el('td', {}, a.nome), CE.el('td', { class: 'sinc-codigo' }, a.codigo),
          CE.el('td', {},
            CE.el('button', { class: 'botao secundario pequeno', type: 'button', 'data-acao': 'cartao', 'data-aluno': a.id, onclick: () => gerar(a) }, '🎫 Cartão'),
            CE.el('button', { class: 'botao secundario pequeno', type: 'button', 'data-acao': 'ligar', 'data-aluno': a.id, onclick: () => ligar(a) }, '🔗 Ligar a um código'))));
        corpo.replaceChildren(
          CE.el('p', { class: 'sinc-dica' }, 'Cada aluno tem um código, igual no PC da igreja e no link. O progresso (aulas, moedas, medalhas) é juntado sem perder nada. Só o código e o progresso viajam: nunca o nome, a senha, os arquivos nem o e-mail.'),
          CE.el('h3', {}, '1. Sem internet: cartão de progresso'),
          CE.el('div', { class: 'sinc-linha' },
            CE.el('button', { class: 'botao', type: 'button', 'data-acao': 'abrir-cartao', onclick: () => importar() }, '📂 Importar cartão (arquivo)'),
            CE.el('button', { class: 'botao secundario', type: 'button', 'data-acao': 'colar-cartao', onclick: () => colar() }, '📋 Colar texto do cartão')),
          CE.el('table', { class: 'sinc-tabela' }, CE.el('tbody', {}, ...linhas)),
          CE.el('h3', {}, '2. Com internet: servidor da sincronização'),
          CE.el('div', { class: 'sinc-grade' }, campo('Endereço do servidor', url), campo('Nome da sala', sala), campo('Senha (token)', token),
            CE.el('label', { class: 'sinc-campo' }, ativo, CE.el('span', {}, 'Ligar a sincronização automática'))),
          CE.el('div', { class: 'sinc-linha' },
            CE.el('button', { class: 'botao', type: 'button', 'data-acao': 'sinc-salvar', onclick: salvar }, '💾 Guardar'),
            CE.el('button', { class: 'botao secundario', type: 'button', 'data-acao': 'sinc-agora', disabled: !e.ativo, onclick: agora }, '🔄 Sincronizar agora')),
          CE.el('p', { class: 'sinc-estado', 'data-campo': 'sinc-estado' }, estado));
      }

      async function gerar(a) {
        try {
          const c = await CE.api.chamar('sincronia:cartao', a.id);
          const destino = await CE.api.chamar('arquivo:salvar-texto', { nome: c.nome, conteudo: c.texto, rotulo: 'Cartão de progresso', extensao: 'ce', tipo: 'text/plain;charset=utf-8' });
          if (destino) CE.avisar(`🎫 Cartão de ${a.nome} salvo. Leve no pendrive e use "Importar cartão" no outro lugar.`);
        } catch (erro) { CE.avisar(erro.message); }
      }
      async function aplicarTexto(texto) {
        try {
          const r = await CE.api.chamar('sincronia:importar', texto);
          CE.avisar(`✅ ${r.aluno}: ${r.mudou ? `+${r.licoes} aulas, +${r.medalhas} medalhas, ${r.moedas >= 0 ? '+' : ''}${r.moedas} moedas` : 'já estava em dia'}.`);
        } catch (erro) { CE.avisar(erro.message); }
      }
      async function importar() {
        try {
          const texto = await CE.api.chamar('arquivo:abrir-texto', { rotulo: 'Cartão de progresso', extensao: 'ce' });
          if (texto) await aplicarTexto(texto);
        } catch (erro) { CE.avisar(erro.message); }
      }
      async function colar() {
        const texto = await CE.perguntar('Cole aqui o texto do cartão (começa com CE1.):', '');
        if (texto) await aplicarTexto(texto);
      }
      async function ligar(a) {
        const codigo = await CE.perguntar(`Código que ${a.nome} tem no outro lugar (exemplo: CE-7K4M-93X):`, '');
        if (!codigo) return;
        try { await CE.api.chamar('sincronia:ligar', a.id, codigo); CE.avisar('🔗 Aluno ligado ao código.'); desenhar(); } catch (erro) { CE.avisar(erro.message); }
      }
      async function agora() {
        try { const r = await CE.api.chamar('sincronia:agora'); CE.avisar(r.ok ? '✅ Tudo sincronizado.' : `⚠️ ${r.erro || 'Algo falhou.'}`); } catch (erro) { CE.avisar(erro.message); }
        desenhar();
      }
      desenhar();
      return { aoFechar() { fechou = true; return true; } };
    },
  });
})();
