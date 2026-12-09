# Sincronização do progresso (PC da igreja ↔ link público)

Liga o progresso de cada aluno (aulas, digitação, medalhas, missões, moedas) entre dois lugares: o computador da igreja
(sala de aula, sem internet) e o link público (o aluno estuda em casa). **Está pronta, mas desligada por padrão**:
enquanto o instrutor não ligar, nada sai do computador.

## Como funciona, em uma frase

Cada aluno tem um **código** (ex.: `CE-7K4M-93X`), o mesmo nos dois lugares; o progresso dos dois lados é **juntado sem
perder nada** (o que foi feito em qualquer lugar vale) e **sem pagar moeda duas vezes**.

## Duas formas de levar o progresso

1. **Cartão de progresso (sem internet).** Programa → *Sincronizar progresso* → 🎫 *Cartão* grava um arquivo `.ce` (ou
   texto que começa com `CE1.`). No outro lugar: 📂 *Importar cartão*. Serve para pendrive, WhatsApp, impressão.
   Importar o mesmo cartão duas vezes não soma de novo; cartão estragado é recusado.
2. **Servidor (com internet).** O computador do instrutor é o único que fala com a internet: a cada 15 minutos
   (configurável, 5 a 240) envia o progresso e traz o que o aluno fez no link. Sem internet, avisa, deixa *pendente* e
   tenta de novo sozinho. Os outros 12 PCs da igreja **não precisam de internet**: guardam tudo no PC do instrutor
   (modo sala de aula) e ele sincroniza a turma toda.

## Ligar um aluno que já existe nos dois lugares

Cada instalação cria os alunos com código próprio. Para ligar a Ana do link (código `CE-7K4M-93X`) à Ana da igreja:
na igreja, linha da Ana → 🔗 *Ligar a um código* → digitar o código. O último caractere confere a digitação.
Alunos novos cadastrados em um lugar e criados no outro com *Ligar a um código* ficam unidos desde o começo.

## As regras de juntar (app/js/sincronia-regras.js)

| O quê | Regra |
|---|---|
| Aulas, digitação, medalhas, missões | O que foi feito em qualquer lugar vale (feito vence não feito; maior nota; listas sem repetir) |
| Moedas | `saldo = igreja + link − base`, em que *base* é o que os dois tinham na última sincronização; o prêmio com a mesma *chave* pago nos dois lados (a mesma aula) é descontado uma vez |
| `liberadas`, `trilha`, `modoDesafio`, `monitor`, `ajudas` | Só o instrutor muda: vale o do computador do instrutor |
| Banco das moedas, Praça, preferências | Vale o lado que sincronizou por último (**use o banco das moedas em um lugar só**) |

## Contrato do servidor (para quem for hospedar o link)

Um endpoint só. O servidor de referência (`scripts/servidor-sincronia.js`, Node 18+, sem dependências) implementa:

```
POST {url}/v1/salas/{sala}/alunos/{codigo}/sincronizar
Authorization: Bearer {token}
Content-Type: application/json

{ "v": 1, "progresso": { ... }, "base": { "saldo": 0, "chaves": {} }, "em": 1700000000000 }
```

Resposta `200`: `{ "v": 1, "codigo": "CE-…", "em": …, "progresso": { …já juntado… } }`.
`401` = token errado; `400` = corpo/código inválido; `413` = maior que 2 MB. O servidor junta o que recebe com o que
tem guardado (mesma regra acima) e devolve; o cliente adota a resposta. `GET /saude` responde `{ "ok": true }`.

Subir o servidor de referência:

```
SINCRONIA_TOKEN=uma-senha-forte-com-8+-letras PORTA=8787 node scripts/servidor-sincronia.js ./dados-sincronia
```

**Sempre atrás de HTTPS** (hospedagem com certificado ou proxy). Guarde `dados-sincronia/` em backup.

## Privacidade (LGPD)

- Pelo servidor vão **só o código e o progresso**. Nunca o nome, a senha, os arquivos nem o e-mail do aluno.
- O token fica só no computador do instrutor; a tela nunca o recebe de volta (aparece "guardada").
- Desligada por padrão. Alunos menores: avise os responsáveis antes de ligar e combine o que será guardado no servidor.
- O cartão de progresso leva o nome do aluno (para o instrutor reconhecer o arquivo): trate como dado pessoal.

## Instalar nos 13 PCs da igreja (hoje nenhum conectado)

1. Instale o programa nos 13 PCs (instalador normal) e ligue-os por cabo/switch (veja *Modo sala de aula*).
2. No PC do instrutor, use o Wi-Fi USB **só nele**; o programa dos alunos não precisa de internet.
3. Quando o link público existir: *Sincronizar progresso* → endereço do servidor, nome da sala (ex. `igreja`), senha → *Guardar* →
   marcar *Ligar a sincronização automática* → *Sincronizar agora*.
4. Nada mais muda para os alunos: eles continuam entrando no PC deles.

Testes: `npm run teste:sincronia` (regras, servidor de referência, cartão, sem internet) e
`xvfb-run -a npm run teste:sincronia-tela` (a janela e os canais, no programa de verdade).
