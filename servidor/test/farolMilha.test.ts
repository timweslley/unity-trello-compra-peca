import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 23/12/2026 (Weslley): farol de milha não é o farol principal, mesmo com o lado igual.
const src = readFileSync(path.resolve(__dirname, '..', 'recursos', 'formulario.gs.js'), 'utf8');
const f = new Function('console', src + '\nreturn { cp_similar_, cp_maisParecida_, mg_mesmaBase_ };')({ log() {} }) as { mg_mesmaBase_: (a: string, b: string) => boolean; cp_similar_: (a: string, b: string) => number; cp_maisParecida_: (l: unknown[], p: unknown, u: object) => number };
const mesma = (a: string, b: string) => { const x = f.cp_similar_(a, b); expect(f.cp_similar_(b, a)).toBe(x); return x > 0; };

describe('farol x farol de milha (23/12/2026)', () => {
  it.each([['FAROL ESQUERDO', 'FAROL DE MILHA ESQ'], ['FAROL DIR', 'FAROL DE NEBLINA DIREITO'], ['FAROL ESQ', 'FAROL AUXILIAR ESQ'], ['FAROL', 'FAROL MILHA'],
    ['MOLDURA DO FAROL ESQ', 'MOLDURA DO FAROL DE MILHA ESQ'], ['FAROL LED ESQ', 'FAROL DE MILHA LED ESQ']])('%s x %s: peças diferentes', (a, b) => expect(mesma(a, b)).toBe(false));
  it.each([['FAROL ESQUERDO', 'FAROL ESQ'], ['FAROL DE MILHA ESQ', 'FAROL DE MILHA ESQUERDO COM LED'], ['FAROL DE NEBLINA DIR', 'FAROL NEBLINA DIREITO'],
    ['FAROL ESQ', 'FAROL LED ESQ'], ['PARACHOQUE DIANT', 'PARACHOQUE DIANTEIRO PRETO']])('%s x %s: continuam a mesma peça', (a, b) => expect(mesma(a, b)).toBe(true));
  it('com os dois no card, o orçamento casa cada um com o seu', () => {
    const card = [{ descricao: 'FAROL DE MILHA ESQ' }, { descricao: 'FAROL ESQ' }];
    expect(f.cp_maisParecida_(card, { descricao: 'FAROL ESQUERDO' }, {})).toBe(1);
    expect(f.cp_maisParecida_(card.slice(0, 1), { descricao: 'FAROL ESQUERDO' }, {})).toBe(-1);
  });
  // 29/12/2026: a mesma regra no pedido antigo (texto livre) que volta para cotação
  it('pedido antigo: farol e farol de milha são peças diferentes; o resto continua mais solto', () => {
    expect(f.mg_mesmaBase_('FAROL ESQ', 'FAROL DE MILHA ESQ')).toBe(false); expect(f.mg_mesmaBase_('FAROL DE NEBLINA DIR', 'FAROL DIREITO')).toBe(false);
    expect(f.mg_mesmaBase_('FAROL DE MILHA ESQ', 'FAROL MILHA ESQUERDO')).toBe(true); expect(f.mg_mesmaBase_('ESPELHO RETROVISOR ESQ', 'RETROVISOR LE')).toBe(true);
  });
});
