"""Faz o Restaurante do Digão avisar o Computador Escola do resultado do jogo, para o placar dos jogos pagar moedas:
- no começo de everymonth() (a cada mês do jogo; o "mês 12" é o fechamento do ano), manda fscommand("digao",
  soldi + "|" + absyear + "|" + month);
- no começo de gameOver() (a rede faliu), manda fscommand("digao", "fim|" + soldi + "|" + absyear + "|" + month).
O Ruffle entrega o fscommand para app/jogos/restaurante-do-digao/jogo.js (addFSCommandHandler), que repassa para a
janela do programa. É o mesmo que escrever fscommand(...) no ActionScript: um GetURL2 para "FSCommand:digao".

O código novo entra no começo do corpo de cada função, dentro do DoAction do quadro 4 da linha do tempo principal.
Todo salto (Jump, If) que passa por cima do ponto de entrada e todo bloco que o contém (DefineFunction,
DefineFunction2, With, Try) são acertados. Rodar de novo num arquivo que já avisa não muda nada.
Uso: python3 -I avisar-placar.py ENTRADA.swf SAIDA.swf"""
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import swf  # noqa: E402

MARCA = b'FSCommand:digao\x00'


def ler_acoes(dados):
    """Lista as ações do bloco: (posição, código, posição do fim, conteúdo)."""
    acoes, i = [], 0
    while i < len(dados):
        codigo = dados[i]
        if codigo == 0:
            acoes.append((i, 0, i + 1, b''))
            i += 1
            continue
        if codigo >= 0x80:
            tam = struct.unpack_from('<H', dados, i + 1)[0]
            acoes.append((i, codigo, i + 3 + tam, dados[i + 3:i + 3 + tam]))
            i += 3 + tam
        else:
            acoes.append((i, codigo, i + 1, b''))
            i += 1
    return acoes


def cstr(b, p):
    f = b.index(b'\x00', p)
    return b[p:f].decode('latin-1'), f + 1


def campos_de_tamanho(codigo, conteudo):
    """Onde ficam (no conteúdo da ação) os tamanhos dos blocos que vêm logo depois dela."""
    if codigo == 0x9B:  # DefineFunction: nome, n params, params, codeSize
        _, p = cstr(conteudo, 0)
        n = struct.unpack_from('<H', conteudo, p)[0]
        p += 2
        for _ in range(n):
            _, p = cstr(conteudo, p)
        return [p]
    if codigo == 0x8E:  # DefineFunction2: nome, n params, registros, flags, (registro, nome) * n, codeSize
        _, p = cstr(conteudo, 0)
        n = struct.unpack_from('<H', conteudo, p)[0]
        p += 2 + 1 + 2
        for _ in range(n):
            _, p = cstr(conteudo, p + 1)
        return [p]
    if codigo == 0x94:  # With: size
        return [0]
    if codigo == 0x8F:  # Try: flags, trySize, catchSize, finallySize (os três blocos seguidos)
        return [1, 3, 5]
    return []


def nome_da_funcao(codigo, conteudo):
    if codigo in (0x9B, 0x8E):
        return cstr(conteudo, 0)[0]
    return None


def empurrar(*valores):
    """Push de textos (tipo 0)."""
    corpo = b''.join(b'\x00' + v.encode('latin-1') + b'\x00' for v in valores)
    return bytes([0x96]) + struct.pack('<H', len(corpo)) + corpo


def variavel(nome):
    return empurrar(nome) + b'\x1C'  # GetVariable


SOMA = b'\x47'  # Add2 (texto + número = texto)


def codigo_aviso(prefixo):
    # fscommand("digao", [prefixo +] soldi + "|" + absyear + "|" + month)
    c = empurrar('FSCommand:digao')
    if prefixo:
        c += empurrar(prefixo) + variavel('soldi') + SOMA
    else:
        c += variavel('soldi')
    for nome in ('absyear', 'month'):
        c += empurrar('|') + SOMA + variavel(nome) + SOMA
    c += bytes([0x9A]) + struct.pack('<H', 1) + b'\x00'  # GetURL2 (método 0: o fscommand)
    return c


def inserir(dados, pos, novo):
    """Põe `novo` na posição `pos` (início do corpo de uma função) e acerta saltos e blocos."""
    n = len(novo)
    mover = lambda x: x + n if x >= pos else x  # noqa: E731
    saida = bytearray(dados)
    for (ini, codigo, fim, conteudo) in ler_acoes(dados):
        if codigo in (0x99, 0x9D):  # Jump, If: deslocamento relativo ao fim da ação
            alvo = fim + struct.unpack('<h', conteudo)[0]
            novo_desl = mover(alvo) - mover(fim)
            if novo_desl != alvo - fim:
                if not -32768 <= novo_desl <= 32767:
                    raise SystemExit('salto longo demais')
                struct.pack_into('<h', saida, ini + 3, novo_desl)
        for k, campo in enumerate(campos_de_tamanho(codigo, conteudo)):
            tam = struct.unpack_from('<H', conteudo, campo)[0]
            # os blocos vêm em seguida, um depois do outro (no Try: try, catch, finally)
            antes = sum(struct.unpack_from('<H', conteudo, c)[0] for c in campos_de_tamanho(codigo, conteudo)[:k])
            ini_bloco = fim + antes
            if ini_bloco <= pos < ini_bloco + tam or (ini_bloco == pos and codigo in (0x9B, 0x8E)):
                if tam + n > 0xFFFF:
                    raise SystemExit('função grande demais')
                struct.pack_into('<H', saida, ini + 3 + campo, tam + n)
    return bytes(saida[:pos]) + novo + bytes(saida[pos:])


def main(entrada, saida):
    s = swf.abrir(entrada)
    feitos = []
    for t in s['tags']:
        codigo, dados = t
        if codigo != 12 or b'everymonth\x00' not in dados or b'gameOver\x00' not in dados:
            continue
        if MARCA in dados:
            print('o jogo já avisa o placar; nada a fazer')
            break
        for funcao, prefixo in (('everymonth', ''), ('gameOver', 'fim|')):
            alvo = [a for a in ler_acoes(dados) if nome_da_funcao(a[1], a[3]) == funcao]
            if len(alvo) != 1:
                raise SystemExit('não achei a função %s (%d)' % (funcao, len(alvo)))
            dados = inserir(dados, alvo[0][2], codigo_aviso(prefixo))
            feitos.append(funcao)
        # confere: as ações continuam lidas do começo ao fim, com as funções no lugar
        ler_acoes(dados)
        t[1] = dados
        break
    else:
        raise SystemExit('não achei o DoAction com everymonth e gameOver')
    swf.salvar(s, saida)
    if feitos:
        print('avisos no começo de: ' + ', '.join(feitos))
    print('gravado', saida, os.path.getsize(saida), 'bytes')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
