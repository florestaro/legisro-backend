(function () {
  const bin = atob(window.LUMEN_HTML_B64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const quadro = document.createElement('iframe');
  quadro.srcdoc = new TextDecoder('utf-8').decode(bytes);
  document.body.appendChild(quadro);
  let numero = 0, avisado = false, atual = null;
  setInterval(() => {
    let S = null;
    try { S = quadro.contentWindow.LumenEscape && quadro.contentWindow.LumenEscape.estado; } catch (e) { S = null; }
    if (!S) return;
    if (S !== atual) { atual = S; S.__id = Date.now().toString(36) + (++numero); avisado = false; }
    if (!avisado && !S.rodando && S.f && S.f.fim && S.tempo > 0) {
      avisado = true;
      parent.postMessage({ de: 'escape-lumen', venceu: { id: S.__id, restante: S.tempo, total: S.total } }, '*');
    }
  }, 500);
})();
