import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const src = readFileSync(path.resolve(__dirname, '..', 'recursos', 'formulario.gs.js'), 'utf8');
const fns = new Function('console', src + '\nreturn { vd_analisar_, vd_marcaGenerica_, vd_pneusSemMarca_ };')(console) as Record<string, (...a: unknown[]) => any>;

const cab = '**PALIO ATTRACTIVE 1.0 · 2013 · 1.0 FLEX 8V · PRETO · HDI**\nZZT9A01 · 8AP196271D4035364\n\n_Orçamento importado (HDI)_\n\nPEÇAS:\n';
const cabPart = '**GOL 1.0 · 2020/2021 · PRETO · PARTICULAR**\nZZT9A01 · 9BWAA45U0LT000001\n**TIPO:** PARTICULAR\n\nPEÇAS:\n';
const marca = (an: any) => an.faltas.filter((f: string) => /falta a marca do pneu/.test(f));

describe('pneu de seguradora precisa da marca (02/12/2026, Weslley — AXJ3164)', () => {
  it('seguradora: só IMPORTADO ou só 1ª LINHA vira falta', () => {
    expect(marca(fns.vd_analisar_(cab + '1. PNEU | 185/65R15 | IMPORTADO\n', 'ZZT9A01 PALIO PRETO HDI')).length).toBe(1);
    expect(marca(fns.vd_analisar_(cab + '1. PNEU | 185/65R15 | 1ª LINHA\n', 'ZZT9A01 PALIO PRETO HDI')).length).toBe(1);
  });
  it('seguradora: com a marca passa; "IMPORT" não é marca', () => {
    expect(marca(fns.vd_analisar_(cab + '1. PNEU | 185/65R15 | HIFLY\n', 'ZZT9A01 PALIO PRETO HDI')).length).toBe(0);
    expect(marca(fns.vd_analisar_(cab + '1. PNEU | 185/65R15 | IMPORT\n', 'ZZT9A01 PALIO PRETO HDI')).length).toBe(1);
    expect(fns.vd_marcaGenerica_('PIRELLI')).toBe(false);
    expect(fns.vd_marcaGenerica_('Sem marca')).toBe(true);
  });
  it('seguradora sem nada: uma falta só (a da marca), sem a antiga "categoria ou marca"', () => {
    const an = fns.vd_analisar_(cab + '1. PNEU | 185/65R15\n', 'ZZT9A01 PALIO PRETO HDI');
    expect(marca(an).length).toBe(1);
    expect(an.faltas.join(' | ')).not.toMatch(/falta categoria/);
  });
  it('particular (pedido ou peça 👤) e não comprar: regra antiga, categoria basta', () => {
    expect(marca(fns.vd_analisar_(cabPart + '1. PNEU | 185/65R15 | IMPORTADO\n', 'ZZT9A01 GOL PRETO PARTICULAR')).length).toBe(0);
    expect(marca(fns.vd_analisar_(cab + '1. PNEU | 185/65R15 | IMPORTADO | PARTICULAR @fulano\n', 'ZZT9A01 PALIO PRETO HDI')).length).toBe(0);
    expect(marca(fns.vd_analisar_(cab + '1. PNEU | 185/65R15 | IMPORTADO | NÃO COMPRAR: estoque\n', 'ZZT9A01 PALIO PRETO HDI')).length).toBe(0);
  });
  it('pneu já comprado fica como está', () => {
    const desc = cab + '1. PNEU | 185/65R15 | IMPORTADO\n\n=== COTAÇÃO (compras) ===\nCOMPRADO: PAULINHO PNEUS - PNEU 185/65R15 IMPORTADO - R$ 358,80 - 03/12\n';
    expect(marca(fns.vd_analisar_(desc, 'ZZT9A01 PALIO PRETO HDI')).length).toBe(0);
  });
  it('varredura: card de seguradora com pneu sem marca é apontado; particular e comprado não', () => {
    expect(fns.vd_pneusSemMarca_({ id: 'x', name: 'ZZT9A01 PALIO PRETO HDI', desc: cab + '1. PNEU | 185/65R15 | IMPORTADO\n', labels: [] }).length).toBe(1);
    expect(fns.vd_pneusSemMarca_({ id: 'x', name: 'ZZT9A01 PALIO PRETO HDI', desc: cab + '1. PNEU | 185/65R15 | PIRELLI\n', labels: [] }).length).toBe(0);
    expect(fns.vd_pneusSemMarca_({ id: 'x', name: 'ZZT9A01 GOL PRETO PARTICULAR', desc: cabPart + '1. PNEU | 185/65R15 | IMPORTADO\n', labels: [] }).length).toBe(0);
  });
});

// 31/12/2026 (revisão, ZZT9A16): a compra pelo formulário não escreve "COMPRADO:" — vira item do checklist PAGAS. O pneu com item
// no PAGAS (mesma medida) é "já comprado"; item em devolução (↩) ou de outra medida não conta.
describe('pneu comprado pelo formulário (item no PAGAS) fica como está (31/12/2026)', () => {
  const desc = cab + '1. PNEU | 185/65R15 | IMPORTADO | QTD 2\n';
  const card = (itens: string[]) => ({ id: 'x', name: 'ZZT9A01 PALIO PRETO HDI', desc, labels: [], checklists: [{ name: 'PAGAS', checkItems: itens.map((name) => ({ name, state: 'incomplete' })) }] });
  it('vd_analisar_ com opts.pagas e vd_pneusSemMarca_ com os checklists do card', () => {
    expect(marca(fns.vd_analisar_(desc, 'ZZT9A01 PALIO PRETO HDI', { pagas: ['PNEU 185/65R15 IMPORTADO - PNEUS ZETA - R$ 300,00'] })).length).toBe(0);
    expect(fns.vd_pneusSemMarca_(card(['PNEU 185/65R15 IMPORTADO - PNEUS ZETA - R$ 300,00'])).length).toBe(0);
    expect(fns.vd_pneusSemMarca_(card(['PNEU 195/55R16 IMPORTADO - PNEUS ZETA - R$ 300,00'])).length).toBe(1);
    expect(fns.vd_pneusSemMarca_(card(['PNEU 185/65R15 IMPORTADO - PNEUS ZETA - R$ 300,00 · ↩️ A DEVOLVER'])).length).toBe(1);
    expect(fns.vd_pneusSemMarca_(card([])).length).toBe(1);
  });
});
