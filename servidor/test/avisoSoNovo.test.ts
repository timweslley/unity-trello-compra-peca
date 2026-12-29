import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 29/12/2026 — ⚠️ FALTA DADOS não marca a equipe de novo quando não há nada novo para ela. Dados inventados.
const src = readFileSync(path.resolve(__dirname, '..', 'recursos', 'formulario.gs.js'), 'utf8');
const mk = (prop = 'SIM') => new Function('console', src + '\nvd_prop_ = function (k, d) { return k === "VD_FD_SO_NOVO" ? ' + JSON.stringify(prop) + ' : d; };\nreturn { d: vd_fdSoDiminuiu_, g: vd_agruparTipo_ };')({ log() {} }) as { d: (a: string, b: string) => boolean; g: (f: string[]) => string[] };
const m = mk(), TIPO = 'falta o tipo de peça (GENUÍNO, ORIGINAL, PARALELO ou USADO)', ORDEM = 'nº da ordem (Databox) — abra a O.S.';
const itens = (...n: number[]) => m.g(n.map((i) => `item ${i} (PECA ${i}): ${TIPO}`)).join('|');

describe('⚠️ FALTA DADOS só avisa o que é novo', () => {
  it.each([
    ['nº da ordem preenchido', itens(1, 2, 3) + '|' + ORDEM, itens(1, 2, 3)],
    ['um item (sem agrupar) e a ordem preenchida', itens(1) + '|' + ORDEM, itens(1)],
    ['parte dos tipos marcada', itens(1, 2, 3), itens(2, 3)],
    ['sobrou um só', itens(1, 2, 3), itens(3)],
    ['o aviso PEÇA NOVA já disse', `peça nova (HASTE): ${TIPO}|peça nova (CAPA): ${TIPO}`, itens(1, 2)],
    ['PEÇA NOVA com código e tipo', `peça nova (FRISO): falta o código|peça nova (FRISO): ${TIPO}`, `item 4 (FRISO): falta o código|item 4 (FRISO): ${TIPO}`],
  ])('%s: não repete', (_n, a, b) => expect(m.d(a, b)).toBe(true));
  it.each([
    ['primeiro aviso', '', itens(1, 2)], ['estava completo', 'OK', itens(1, 2)], ['estava completo com observação', 'OK#x', itens(1, 2)],
    ['falta nova: ordem', itens(1, 2), itens(1, 2) + '|' + ORDEM], ['falta nova: outro item', itens(1, 2), itens(1, 2, 3)], ['outro item, mesma quantidade', itens(1, 2), itens(1, 4)],
    ['trocou uma falta por outra', ORDEM, 'chassi'], ['peça nova e também a ordem', `peça nova (HASTE): ${TIPO}`, itens(1) + '|' + ORDEM],
    ['mais peças que no aviso PEÇA NOVA', `peça nova (HASTE): ${TIPO}`, itens(1, 2)], ['observação nova', itens(1, 2), itens(1, 2) + '#tipo diferente do orçamento'],
  ])('%s: avisa', (_n, a, b) => expect(m.d(a, b)).toBe(false));
  it('VD_FD_SO_NOVO=NAO desliga', () => expect(mk('NAO').d(itens(1, 2, 3), itens(1, 2))).toBe(false));
});
