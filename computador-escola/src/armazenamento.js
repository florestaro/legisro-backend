// Armazenamento local em arquivos JSON.
// Cada "chave" vira um arquivo dentro da pasta de dados. No futuro (modo sala de aula),
// este módulo é o único ponto a trocar para gravar no computador do instrutor pela rede.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { novoCodigo, normalizarCodigo } = require('../app/js/sincronia-regras');

let pastaDados = null;

function iniciar(pasta) {
  pastaDados = pasta;
  fs.mkdirSync(pastaDados, { recursive: true });
}

function caminho(chave) {
  const seguro = String(chave).replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(pastaDados, seguro + '.json');
}

// Se o arquivo estiver estragado (problema no disco, por exemplo), usa a cópia de reserva:
// assim um cadastro novo nunca grava por cima da lista inteira de alunos.
function ler(chave, padrao = null) {
  const arquivo = caminho(chave);
  for (const c of [arquivo, arquivo + '.bak']) {
    try {
      return JSON.parse(fs.readFileSync(c, 'utf8'));
    } catch { /* tenta a cópia */ }
  }
  return padrao;
}

function salvar(chave, valor) {
  const destino = caminho(chave);
  const temporario = destino + '.tmp';
  const fd = fs.openSync(temporario, 'w');
  try {
    fs.writeFileSync(fd, JSON.stringify(valor, null, 2), 'utf8');
    fs.fsyncSync(fd); // garante que está no disco antes de trocar
  } finally {
    fs.closeSync(fd);
  }
  fs.copyFileSync(temporario, destino + '.bak'); // cópia de reserva com o mesmo conteúdo
  fs.renameSync(temporario, destino);
  return true;
}

// ---------- Usuários ----------

function gerarHash(segredo, sal = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(segredo), sal, 32).toString('hex');
  return { sal, hash };
}

// Conferir a senha em segundo plano: com a sala inteira entrando ao mesmo tempo, o computador do instrutor não trava.
function confere(segredo, usuario) {
  return new Promise((resolver, falhar) => crypto.scrypt(String(segredo), usuario.sal, 32, (erro, hash) => {
    if (erro) falhar(erro); else resolver(crypto.timingSafeEqual(hash, Buffer.from(usuario.hash, 'hex')));
  }));
}

// O 🧑‍🏫 (gravado como avatar do instrutor até a fase 3) o Windows 10 desenha como dois desenhos (🧑 e 🏫): mostra o 👨‍🏫.
const AVATAR_TROCADO = { '🧑‍🏫': '👨‍🏫' };

function publico(u) {
  return { id: u.id, nome: u.nome, papel: u.papel, turma: u.turma || '', avatar: AVATAR_TROCADO[u.avatar] || u.avatar || '🙂', crianca: !!u.crianca };
}

function listarUsuarios() {
  return ler('usuarios', []).map(publico);
}

function existeInstrutor() {
  return ler('usuarios', []).some((u) => u.papel === 'instrutor');
}

// Código do aluno: igual em todo lugar onde ele estuda (PC da igreja, link público). É o que liga as duas contas na sincronização.
function codigoLivre(usuarios) {
  let c;
  do { c = novoCodigo(() => crypto.randomInt(0, 1e9) / 1e9); } while (usuarios.some((u) => u.codigo === c));
  return c;
}

// Quem já estava cadastrado antes da sincronização ganha o código aqui (uma vez só).
function garantirCodigos() {
  const usuarios = ler('usuarios', []);
  if (!usuarios.some((u) => u.papel !== 'instrutor' && !u.codigo)) return false;
  usuarios.forEach((u) => { if (u.papel !== 'instrutor' && !u.codigo) u.codigo = codigoLivre(usuarios); });
  salvar('usuarios', usuarios);
  return true;
}

// Os alunos com o código de cada um (só o instrutor vê; não vai na lista pública de usuários).
function alunosComCodigo() {
  garantirCodigos();
  return ler('usuarios', []).filter((u) => u.papel !== 'instrutor').map((u) => ({ id: u.id, nome: u.nome, turma: u.turma || '', codigo: u.codigo }));
}

// Liga o aluno daqui ao código que ele tem no outro lugar.
function definirCodigo(id, codigo) {
  const c = normalizarCodigo(codigo);
  if (!c) throw new Error('Código inválido. Confira as letras e os números (exemplo: CE-7K4M-93X).');
  const usuarios = ler('usuarios', []);
  const u = usuarios.find((x) => x.id === id && x.papel !== 'instrutor');
  if (!u) throw new Error('Aluno não encontrado.');
  const outro = usuarios.find((x) => x.codigo === c && x.id !== id);
  if (outro) throw new Error(`Este código já é de ${outro.nome}.`);
  u.codigo = c;
  salvar('usuarios', usuarios);
  return c;
}

function criarUsuario({ nome, segredo, papel = 'aluno', turma = '', avatar = '🙂', crianca = false }) {
  nome = String(nome || '').trim();
  if (!nome) throw new Error('Informe o nome.');
  if (!segredo || String(segredo).length < 4) throw new Error('A senha precisa ter pelo menos 4 caracteres.');
  const usuarios = ler('usuarios', []);
  if (usuarios.some((u) => u.nome.toLowerCase() === nome.toLowerCase())) {
    throw new Error('Já existe alguém com esse nome.');
  }
  const novo = { id: crypto.randomUUID(), codigo: codigoLivre(usuarios), nome, papel, turma, avatar, crianca: !!crianca, ...gerarHash(segredo), criadoEm: Date.now() };
  usuarios.push(novo);
  salvar('usuarios', usuarios);
  return publico(novo);
}

async function entrar(id, segredo) {
  const usuario = ler('usuarios', []).find((u) => u.id === id);
  if (!usuario || !(await confere(segredo, usuario))) throw new Error('Senha incorreta. Tente de novo.');
  // O instrutor pode ter removido a conta (ou trocado a senha) enquanto a senha era conferida.
  const agora = ler('usuarios', []).find((u) => u.id === id);
  if (!agora) throw new Error('Usuário não encontrado.');
  if (agora.hash !== usuario.hash) throw new Error('Senha incorreta. Tente de novo.');
  return publico(usuario);
}

function trocarSenha(id, segredo) {
  if (!segredo || String(segredo).length < 4) throw new Error('A senha precisa ter pelo menos 4 caracteres.');
  const usuarios = ler('usuarios', []);
  const usuario = usuarios.find((u) => u.id === id);
  if (!usuario) throw new Error('Usuário não encontrado.');
  Object.assign(usuario, gerarHash(segredo));
  salvar('usuarios', usuarios);
  return true;
}

// Um pedaço do código da senha: muda quando a senha é trocada (as sessões abertas com a senha antiga acabam).
function versaoSenha(id) {
  const usuario = ler('usuarios', []).find((u) => u.id === id);
  return usuario ? usuario.hash.slice(0, 16) : null;
}

function removerUsuario(id) {
  salvar('usuarios', ler('usuarios', []).filter((u) => u.id !== id));
  return true;
}

module.exports = {
  iniciar, ler, salvar,
  listarUsuarios, alunosComCodigo, garantirCodigos, definirCodigo, existeInstrutor, criarUsuario, entrar, trocarSenha, removerUsuario, versaoSenha,
};
