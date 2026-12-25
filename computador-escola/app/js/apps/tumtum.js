// "Tum-Tum, o quiz do coração": a janela do jogo. Abre pelo prédio do Tum-Tum na Praça Escola (💓, entre a Cobrinha e o
// Escape Room). O jogo é uma página (app/jogos/tumtum/index.html) que roda num quadro dentro da janela. Ela não fala com
// a rede: cada pedido dela (criar sala, responder, ...) chega aqui por postMessage e vai para os canais tumtum:* do
// servidor da sala (src/canais.js; no navegador de teste, app/js/api.js). Lá as regras contam os pontos e, no fim de
// cada partida, o placar paga as moedas (pódio em turma e Banco dos Jogos).
window.CE = window.CE || {};

(function () {
  const CANAIS = new Set(['criar', 'entrar', 'estado', 'comecar', 'responder', 'proxima', 'reiniciar', 'sair']);

  CE.registrarApp({
    id: 'tumtum', nome: 'Tum-Tum', icone: '💓', semIcone: true, largura: 460, altura: 760,
    abrir(corpo) {
      corpo.classList.add('tt-app');
      corpo.style.cssText = 'display:flex;flex-direction:column;padding:0;background:#05081a;';
      const quadro = CE.el('iframe', {
        class: 'tt-quadro', 'data-tumtum': 'quadro', title: 'Tum-Tum, o quiz do coração', src: 'jogos/tumtum/index.html',
        allow: 'autoplay', style: 'flex:1;width:100%;border:0;background:#05081a;',
      });
      corpo.append(quadro);
      let pagou = false;
      const ouvir = async (e) => {
        if (e.source !== quadro.contentWindow) return;
        const d = e.data || {};
        if (!d.tumtum || !CANAIS.has(d.canal)) return;
        const responder = (r) => { if (quadro.contentWindow) quadro.contentWindow.postMessage({ tumtumResposta: d.tumtum, ...r }, '*'); };
        try {
          const valor = await CE.api.chamar('tumtum:' + d.canal, d.dados || {});
          responder({ valor });
          // fim de partida com prêmio: o computador do aluno busca as moedas e avisa o banco
          if (valor && valor.fase === 'fim' && valor.premio && !pagou) {
            pagou = true;
            if (CE.premios) { CE.premios.buscar(); CE.premios.avisarBanco(); }
            CE.emitir('tumtum:fim', { premio: valor.premio });
          } else if (valor && valor.fase !== 'fim') pagou = false;
        } catch (erro) { responder({ erro: (erro && erro.message) || 'Não deu certo agora.' }); }
      };
      window.addEventListener('message', ouvir);
      return {
        aoFechar() {
          window.removeEventListener('message', ouvir);
          CE.api.chamar('tumtum:sair').catch(() => {});
          return true;
        },
      };
    },
  });
})();
