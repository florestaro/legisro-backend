#!/usr/bin/env node
// Servidor de REFERÊNCIA da sincronização do progresso (o "link público" do Computador Escola).
// Guarda o progresso de cada aluno por sala e código (um arquivo JSON por aluno) e mescla o que os computadores enviam.
// É pequeno de propósito: serve para testar e para subir numa hospedagem simples (precisa só do Node 18+).
//
//   SINCRONIA_TOKEN=uma-senha-forte PORTA=8787 node scripts/servidor-sincronia.js [pasta-dos-dados]
//
// Use SEMPRE com HTTPS (hospedagem com certificado, ou um proxy na frente). Contrato: docs/SINCRONIZACAO.md.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sr = require('../app/js/sincronia-regras');

const LIMITE_CORPO = 2 * 1024 * 1024;

function criarServidor({ pasta, token, agora = () => Date.now() }) {
  if (!token || String(token).length < 8) throw new Error('Defina SINCRONIA_TOKEN com pelo menos 8 caracteres.');
  fs.mkdirSync(pasta, { recursive: true });
  const igual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
  const arquivo = (sala, codigo) => path.join(pasta, `${sala}__${codigo}.json`);

  const responder = (res, status, corpo) => { const t = JSON.stringify(corpo); res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(t) }); res.end(t); };

  return http.createServer((req, res) => {
    const m = /^\/v1\/salas\/([A-Za-z0-9_-]{1,60})\/alunos\/([A-Za-z0-9%-]{1,40})\/sincronizar$/.exec((req.url || '').split('?')[0]);
    if (req.url === '/saude') return responder(res, 200, { ok: true });
    if (!m || req.method !== 'POST') return responder(res, 404, { erro: 'Não encontrado.' });
    const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!igual(auth, token)) return responder(res, 401, { erro: 'Token inválido.' });
    const codigo = sr.normalizarCodigo(decodeURIComponent(m[2]));
    if (!codigo) return responder(res, 400, { erro: 'Código de aluno inválido.' });
    let tamanho = 0; const partes = [];
    req.on('data', (p) => { tamanho += p.length; if (tamanho > LIMITE_CORPO) { responder(res, 413, { erro: 'Muito grande.' }); req.destroy(); } else partes.push(p); });
    req.on('end', () => {
      if (res.writableEnded) return;
      let corpo;
      try { corpo = JSON.parse(Buffer.concat(partes).toString('utf8')); } catch { return responder(res, 400, { erro: 'JSON inválido.' }); }
      if (!corpo || corpo.v !== 1 || !corpo.progresso || typeof corpo.progresso !== 'object') return responder(res, 400, { erro: 'Corpo inválido.' });
      const destino = arquivo(m[1], codigo);
      let guardado = null;
      try { guardado = JSON.parse(fs.readFileSync(destino, 'utf8')); } catch { /* primeira vez deste aluno */ }
      // O servidor é o lado "b" (o computador do instrutor, "a", manda nos campos do instrutor). Quem enviou por último vale no resto.
      const novo = sr.mesclarProgresso(corpo.progresso, guardado ? guardado.progresso : {}, { base: corpo.base, instrutor: 'a', maisNovo: 'a' });
      const em = agora();
      const tmp = destino + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ codigo, em, progresso: novo }));
      fs.renameSync(tmp, destino);
      responder(res, 200, { v: 1, codigo, em, progresso: novo });
    });
  });
}

module.exports = { criarServidor };

if (require.main === module) {
  const porta = Number(process.env.PORTA) || 8787;
  const pasta = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dados-sincronia'));
  criarServidor({ pasta, token: process.env.SINCRONIA_TOKEN }).listen(porta, () => console.log(`Servidor de sincronização na porta ${porta}; dados em ${pasta}`));
}
