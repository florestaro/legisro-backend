// Gera app/jogos/escape-lumen/lumen-html.js: o index.html do Lúmen, byte a byte (em base64), para a "ponte" (jogar.html)
// abri-lo num quadro do mesmo "endereço" e poder ler window.LumenEscape (arquivos locais de pastas diferentes não se leem).
// O index.html NUNCA é alterado. Rode de novo se ele mudar: node scripts/gerar-ponte-lumen.js
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const pasta = path.join(__dirname, '..', 'app', 'jogos', 'escape-lumen');
const bytes = fs.readFileSync(path.join(pasta, 'index.html'));
fs.writeFileSync(path.join(pasta, 'lumen-html.js'), `// Gerado por scripts/gerar-ponte-lumen.js (SHA-256 de index.html: ${crypto.createHash('sha256').update(bytes).digest('hex')}).\nwindow.LUMEN_HTML_B64 = "${bytes.toString('base64')}";\n`);
console.log('lumen-html.js gerado');
